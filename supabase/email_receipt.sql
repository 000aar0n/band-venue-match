-- Admin registration can set app_metadata in a second write after creating auth.users.
-- Only capture the first server-attested signup version. User metadata cannot grant consent.
create or replace function private.new_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.raw_app_meta_data->>'ownership_verified' = 'false' and
    new.raw_app_meta_data->>'signup_terms' = private.terms_version() then
   insert into public.profiles(id,kind)
     values(new.id,case when new.raw_user_meta_data->>'kind'='venue' then 'venue' else 'band' end)
     on conflict(id) do nothing;
   insert into private.terms_acceptances(user_id,version) values(new.id,private.terms_version())
     on conflict do nothing;
 end if;
 return new;
end $$;
create trigger new_email_profile after update of raw_app_meta_data on auth.users for each row
when (old.raw_app_meta_data->>'signup_terms' is distinct from new.raw_app_meta_data->>'signup_terms')
execute function private.new_profile();
