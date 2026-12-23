-- Keep a server-timed receipt for each version. Never derive assent from a login.
create table private.terms_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default clock_timestamp(),
  primary key(user_id,version)
);
alter table private.terms_acceptances enable row level security;
revoke all on private.terms_acceptances from public,anon,authenticated;

create function private.terms_version() returns text language sql immutable
set search_path='' as $$ select '2026-12-23'::text $$;
revoke execute on function private.terms_version() from public,anon,authenticated;

create function private.receipt() returns timestamptz language sql stable security definer
set search_path='' as $$
 select accepted_at from private.terms_acceptances
 where user_id=(select auth.uid()) and version=private.terms_version()
$$;
create function public.terms_receipt() returns timestamptz language sql stable security invoker
set search_path='' as $$ select private.receipt() $$;

-- Google creates an Auth identity before we know if the user is a band or a venue.
-- Only the registration function may supply an email-signup receipt via app_metadata.
create or replace function private.new_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.raw_app_meta_data->>'ownership_verified' = 'false' and
    new.raw_app_meta_data->>'provider' = 'email' then
   insert into public.profiles(id,kind) values(new.id,case when new.raw_user_meta_data->>'kind'='venue' then 'venue' else 'band' end);
   if new.raw_app_meta_data->>'signup_terms' = private.terms_version() then
     insert into private.terms_acceptances(user_id,version) values(new.id,private.terms_version());
   end if;
 end if;
 return new;
end $$;

-- The existing instant password flow does not prove the user's email ownership.
-- Disallow an OAuth link to that account even if Auth tried to link it by email.
create function private.check_google_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.provider='google' and exists (
   select from auth.users u where u.id=new.user_id and u.raw_app_meta_data->>'ownership_verified'='false'
 ) then
   raise exception 'Use the original password sign-in for this account.';
 end if;
 return new;
end $$;
revoke execute on function private.check_google_identity() from public,anon,authenticated;
create trigger protect_password_identity before insert or update of user_id,provider on auth.identities
 for each row execute function private.check_google_identity();

create function private.accept_terms(terms_version text,account_kind text) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare
  account uuid := auth.uid();
  existing text;
begin
 if account is null then raise exception 'Sign in first.'; end if;
 if terms_version is distinct from private.terms_version() then
   raise exception 'Please refresh and review the latest Terms.';
 end if;
 if account_kind is null or account_kind not in ('band','venue') then
   raise exception 'Choose Band or Venue.';
 end if;
 insert into public.profiles(id,kind) values(account,account_kind) on conflict(id) do nothing;
 select kind into existing from public.profiles where id=account;
 if existing is distinct from account_kind then raise exception 'Account type is already set.'; end if;
 insert into private.terms_acceptances(user_id,version) values(account,terms_version)
 on conflict do nothing;
 return private.receipt();
end $$;
create function public.accept_terms(terms_version text,account_kind text) returns timestamptz
language sql security invoker set search_path='' as $$ select private.accept_terms(terms_version,account_kind) $$;
revoke execute on function private.receipt(), public.terms_receipt(), private.accept_terms(text,text),
 public.accept_terms(text,text) from public,anon;
grant execute on function private.receipt(), public.terms_receipt(), private.accept_terms(text,text),
 public.accept_terms(text,text) to authenticated;

-- The browser cannot bypass these checks by writing directly to the Data API.
create policy accepted_to_edit on public.profiles as restrictive for update to authenticated
 using ((select private.receipt()) is not null) with check ((select private.receipt()) is not null);
create policy accepted_to_chat on public.messages as restrictive for insert to authenticated
 with check ((select private.receipt()) is not null);
create policy accepted_to_save on public.saved_profiles as restrictive for insert to authenticated
 with check ((select private.receipt()) is not null);
create policy accepted_to_upload on storage.objects as restrictive for insert to authenticated
 with check (bucket_id <> 'rooms' or (select private.receipt()) is not null);
-- Keep blocking and existing cancellations available even if the terms change.
alter function private.act(text,uuid,jsonb) rename to apply_gig_action;
revoke execute on function private.apply_gig_action(text,uuid,jsonb) from public,anon,authenticated;
create function private.act(op text,other_id uuid,payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
begin
 if op not in ('cancel','block','unblock') and private.receipt() is null then
   raise exception 'Please review and accept the current Terms before booking.';
 end if;
 return private.apply_gig_action(op,other_id,payload);
end $$;
revoke execute on function private.act(text,uuid,jsonb) from public,anon;
grant execute on function private.act(text,uuid,jsonb) to authenticated;
create or replace function public.respond(op text,other_id uuid,payload jsonb default '{}') returns uuid
language sql security invoker set search_path='' as $$ select private.act(op,other_id,payload) $$;
