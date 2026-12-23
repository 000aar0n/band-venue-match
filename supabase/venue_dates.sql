-- Exact dates apply to both kinds of profile. Weekday preferences never imply availability.
alter table public.profiles drop constraint profiles_check1, add constraint published_listing check (
 not published or (name is not null and city is not null and lat is not null and lon is not null
 and neighborhood is not null and cardinality(genres)>0 and low is not null and high is not null
 and case when kind='band' then radius is not null and members is not null and minutes is not null
 and draw is not null and pa is not null
 else capacity is not null and cardinality(models)>0 and age is not null end));
create or replace function private.summaries() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',kind,'name',name,'city',city,'genres',genres,'low',low,'high',high,
  'capacity',capacity,'draw',draw,'nights',nights,'dates',dates,'age',age,'minutes',minutes,
  'lat',lat,'lon',lon,'time_zone',time_zone)
 from public.profiles where published and not test_only and (auth.uid() is null or private.allowed(id)) order by name,id
$$;
alter publication supabase_realtime add table public.profiles;
