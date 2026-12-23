create table private.signup_windows (
 source text primary key,
 attempts int not null,
 started timestamptz not null
);
alter table private.signup_windows enable row level security;
create function public.registration_slot(source_hash text) returns boolean language plpgsql security invoker set search_path='' as $$
declare hits int;
begin
 delete from private.signup_windows where started < now()-interval '1 hour';
 insert into private.signup_windows as w values(source_hash,1,now())
 on conflict (source) do update set attempts=w.attempts+1 returning attempts into hits;
 return hits<=12;
end $$;
grant usage on schema private to service_role;
grant insert,select,delete,update on private.signup_windows to service_role;
revoke execute on function public.registration_slot(text) from public,anon,authenticated;
grant execute on function public.registration_slot(text) to service_role;
