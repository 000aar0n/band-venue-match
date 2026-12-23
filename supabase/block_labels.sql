-- The blocker needs a recognizable label if they choose to unblock later.
alter table public.blocks add column profile_name text;
create function private.block_name() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.owner_id is distinct from auth.uid() then raise exception 'Not allowed'; end if;
 select p.name into new.profile_name from public.profiles p where p.id=new.target_id and p.published and private.allowed(p.id);
 return new;
end $$;
revoke execute on function private.block_name() from public,anon,authenticated;
create trigger remember_name before insert on public.blocks for each row execute function private.block_name();
alter table public.profiles add constraint profile_bounds check (
 cardinality(genres)<=40 and octet_length(genres::text)<=2048
 and cardinality(dates)<=3660 and cardinality(photos)<=6
 and cardinality(nights)<=7 and cardinality(equipment)<=4 and cardinality(models)<=3
 and array_position(genres,null) is null and array_position(photos,null) is null
 and array_position(dates,null) is null
);
alter table public.booking_requests add constraint equipment_limit check(cardinality(equipment)<=4);
