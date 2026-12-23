-- Personal shortlist. Saving a listing neither contacts the other party nor opens chat.
create table public.saved_profiles (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  gig_date date,
  created_at timestamptz not null default now(),
  primary key (owner_id, target_id),
  check (owner_id <> target_id)
);
create index saved_profiles_target_idx on public.saved_profiles(target_id);
alter table public.saved_profiles enable row level security;
revoke all on public.saved_profiles from public, anon, authenticated;
grant select, delete on public.saved_profiles to authenticated;
grant insert(target_id, gig_date) on public.saved_profiles to authenticated;

create policy saved_visible_to_owner on public.saved_profiles for select to authenticated using (
  owner_id = (select auth.uid()) and exists (
    select from public.profiles p where p.id = target_id and p.published
  )
);
create policy save_other_side on public.saved_profiles for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (
    select from public.profiles p join public.profiles me on me.id = (select auth.uid())
    where p.id = target_id and p.published and p.kind <> me.kind
    and (gig_date is null or gig_date = any(p.dates))
  )
);
create policy remove_own_save on public.saved_profiles for delete to authenticated using (
  owner_id = (select auth.uid())
);

create function private.remove_blocked_saves() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.saved_profiles
    where (owner_id = new.owner_id and target_id = new.target_id)
       or (owner_id = new.target_id and target_id = new.owner_id);
  return new;
end $$;
revoke execute on function private.remove_blocked_saves() from public, anon, authenticated;
create trigger clear_pair_on_block after insert on public.blocks
for each row execute function private.remove_blocked_saves();
