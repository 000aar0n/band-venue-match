-- Only an administrator can mark a test profile. Keep QA profiles out of the public directory.
alter table public.profiles add column test_only boolean not null default false;
create function private.can_view(is_test boolean) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select p.test_only from public.profiles p where id=auth.uid()),false)=is_test
$$;
revoke execute on function private.can_view(boolean) from public,anon;
grant execute on function private.can_view(boolean) to authenticated;
create policy tests_separate on public.profiles as restrictive for select to authenticated using (private.can_view(test_only));
create or replace function private.summaries() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',kind,'name',name,'city',city,'genres',genres,'low',low,'high',high,
  'capacity',capacity,'draw',draw,'nights',nights,'dates',dates,'age',age,'minutes',minutes,'lat',lat,'lon',lon)
 from public.profiles where published and not test_only and (auth.uid() is null or private.allowed(id)) order by name,id
$$;
