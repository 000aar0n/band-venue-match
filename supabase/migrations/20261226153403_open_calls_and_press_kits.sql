-- A listing describes one dated set. An application is private and is not a message.
create table public.open_calls (
 id uuid primary key default gen_random_uuid(),
 venue_id uuid not null default auth.uid() references public.profiles on delete cascade,
 gig_date date not null,
 set_time time not null check (set_time < time '24:00' and extract(second from set_time)=0),
 time_zone text not null,
 starts_at timestamptz not null,
 minutes integer not null check (minutes between 1 and 1440),
 genres text[] not null check (cardinality(genres) between 1 and 40),
 model text not null check(model in ('Flat fee','Door split','Guarantee versus door')),
 amount numeric(10,2) not null check(amount>=0 and amount<10000000),
 percentage numeric(5,2),
 equipment text[] not null,
 closed boolean not null default false,
 check(case when model='Flat fee' then percentage is null else percentage is not null and percentage between 0 and 100 end),
 check(model <> 'Door split' or amount=0)
);
create index on public.open_calls(venue_id);
create index on public.open_calls(starts_at,id) where not closed;
create table public.call_applications (
 call_id uuid not null references public.open_calls on delete cascade,
 band_id uuid not null references public.profiles on delete cascade,
 applied_at timestamptz not null default now(),
 status text not null default 'applied' check(status in ('applied','passed','offered')),
 request_id uuid references public.booking_requests on delete set null,
 primary key (call_id,band_id)
);
create index on public.call_applications(band_id);
create index on public.call_applications(request_id);
create table public.press_kits (
 band_id uuid primary key default auth.uid() references public.profiles on delete cascade,
 token uuid not null unique default gen_random_uuid()
);
alter table public.open_calls enable row level security;
alter table public.call_applications enable row level security;
alter table public.press_kits enable row level security;
revoke all on public.open_calls,public.call_applications,public.press_kits from public,anon,authenticated;
grant select on public.open_calls,public.call_applications,public.press_kits to authenticated;
grant insert(gig_date,set_time,minutes,genres,model,amount,percentage),update(closed) on public.open_calls to authenticated;
grant insert(band_id),delete on public.press_kits to authenticated;
create policy read_calls on public.open_calls for select to authenticated using(
 venue_id=(select auth.uid()) or (not closed and starts_at>now() and exists(
 select from public.profiles p where p.id=venue_id and p.published))
);
create policy post_calls on public.open_calls for insert to authenticated with check(
 venue_id=(select auth.uid()) and (select private.receipt()) is not null);
create policy close_calls on public.open_calls for update to authenticated using(
 venue_id=(select auth.uid()) and not closed) with check(closed and venue_id=(select auth.uid()));
create policy read_applications on public.call_applications for select to authenticated using(
 band_id=(select auth.uid()) or (
 exists(select from public.open_calls c where c.id=call_id and c.venue_id=(select auth.uid()))
 and exists(select from public.profiles b where b.id=band_id and b.published))
);
create policy kit_owner on public.press_kits for select to authenticated using(band_id=(select auth.uid()));
create policy stop_sharing on public.press_kits for delete to authenticated using(band_id=(select auth.uid()));
create policy start_sharing on public.press_kits for insert to authenticated with check(
 band_id=(select auth.uid()) and (select private.receipt()) is not null and exists(
 select from public.profiles p where p.id=(select auth.uid()) and p.kind='band' and p.published));

-- Serialize posting with calendar edits and booking acceptance. No client-supplied venue, zone or gear.
create function private.call_details() returns trigger language plpgsql security invoker set search_path='' as $$
declare v public.profiles;
begin
 select * into v from public.profiles where id=auth.uid() and kind='venue' and published for update;
 if not found then raise exception 'Publish a venue profile first.'; end if;
 if not new.gig_date=any(v.dates) then raise exception 'Choose an open date on your calendar.'; end if;
 if not new.model=any(v.models) or not new.genres <@ v.genres then
  raise exception 'Choose genres and pay from your venue profile.';
 end if;
 new.time_zone:=v.time_zone;
 new.equipment:=v.equipment;
 return new;
end $$;
create function private.check_call_slot() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select from public.open_calls c where c.venue_id=auth.uid() and not c.closed and
    (c.starts_at,c.minutes * interval '1 minute') overlaps (new.starts_at,new.minutes * interval '1 minute'))
 or exists(select from public.bookings g join public.matches m on m.id=g.match_id
   join public.booking_requests r on r.id=g.request_id where m.venue_id=auth.uid() and g.cancelled_at is null and
   (r.starts_at,r.minutes * interval '1 minute') overlaps (new.starts_at,new.minutes * interval '1 minute'))
 then raise exception 'This set overlaps another call or a confirmed gig.'; end if;
 return new;
end $$;
create trigger a_details before insert on public.open_calls for each row execute function private.call_details();
create trigger b_time before insert on public.open_calls for each row execute function private.set_gig_time();
create trigger c_slot before insert on public.open_calls for each row execute function private.check_call_slot();

-- Public reads use a field allowlist. No account IDs, applicant lists, addresses or private media for guests.
create function private.call_board(call_key uuid) returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',c.id,'gig_date',c.gig_date,'set_time',c.set_time,'minutes',c.minutes,
  'genres',c.genres,'equipment',c.equipment,'model',c.model,'amount',c.amount,'percentage',c.percentage,
  'name',v.name,'capacity',v.capacity,'city',v.city,'age',v.age,'time_zone',c.time_zone,
  'closed',c.closed or c.starts_at<=now()) ||
  case when auth.uid() is null then '{}'::jsonb else jsonb_build_object('venue_id',v.id,'lat',v.lat,'lon',v.lon,
    'low',v.low,'high',v.high,'application',a.status,'request_id',a.request_id,
    'waiting',case when v.id=auth.uid() then (select count(*) from public.call_applications ca
       join public.profiles b on b.id=ca.band_id where ca.call_id=c.id and ca.status='applied'
       and b.published and private.allowed(b.id)) end) end
 from public.open_calls c join public.profiles v on v.id=c.venue_id
 left join public.call_applications a on a.call_id=c.id and a.band_id=auth.uid()
 where (call_key is null or c.id=call_key) and v.published and private.can_view(v.test_only)
 and (auth.uid() is null or private.allowed(v.id))
 and ((not c.closed and c.starts_at>now()) or v.id=auth.uid() or a.band_id=auth.uid())
 order by c.starts_at,c.id
$$;
create function public.call_board(call_key uuid default null) returns setof jsonb language sql stable security invoker set search_path='' as $$
 select * from private.call_board(call_key)
$$;
create function private.press_kit(kit_key uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',p.name,'city',p.city,'genres',p.genres,'links',p.links,'video',p.video,
   'minutes',p.minutes,'draw',p.draw,'members',p.members,'low',p.low,'high',p.high,'radius',p.radius,
   'pa',p.pa,'backline',p.backline,'dates',array(select d from unnest(p.dates) d where d>=current_date-1))
   || case when auth.uid() is null then '{}'::jsonb else jsonb_build_object('id',p.id) end
 from public.press_kits k join public.profiles p on p.id=k.band_id
 where k.token=kit_key and p.kind='band' and p.published and private.can_view(p.test_only)
 and (auth.uid() is null or private.allowed(p.id))
$$;
create function public.press_kit(kit_key uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select private.press_kit(kit_key)
$$;
revoke execute on function private.press_kit(uuid),public.press_kit(uuid),private.call_board(uuid),public.call_board(uuid) from public;
grant execute on function private.press_kit(uuid),public.press_kit(uuid),private.call_board(uuid),public.call_board(uuid) to anon,authenticated;

-- Only a band can submit or withdraw its own application. Only the venue can respond.
-- Reuse the booking transaction so an application alone cannot open chat or confirm a show.
create function private.call_action(command text,listing uuid,applicant uuid) returns uuid
 language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid(); band uuid; venue uuid; c public.open_calls; result uuid;
begin
 if actor is null or private.receipt() is null then raise exception 'Sign in and accept the Terms first.'; end if;
 band:=case when command in ('apply','withdraw') then actor else applicant end;
 select venue_id into venue from public.open_calls where id=listing;
 if venue is null or band is null or actor not in (venue,band) or
  (command in ('pass','offer') and actor<>venue) then raise exception 'Call unavailable.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(band,venue)::text||greatest(band,venue)::text,0));
 select * into c from public.open_calls where id=listing for update;
 if not found or not exists(select from public.profiles b,public.profiles v
  where b.id=band and b.kind='band' and v.id=venue and b.test_only=v.test_only
  and b.published and v.published and private.allowed(b.id) and private.allowed(v.id))
 then raise exception 'Two published profiles are required.'; end if;
 if command='withdraw' then
  delete from public.call_applications where call_id=c.id and band_id=actor and status='applied';
  if not found then raise exception 'This application has already been reviewed.'; end if;
  return listing;
 end if;
 if c.closed or c.starts_at<=clock_timestamp() then raise exception 'This call has closed.'; end if;
 if command='apply' then
  insert into public.call_applications(call_id,band_id) values(c.id,actor) on conflict do nothing;
  if not found then raise exception 'You already applied to this call.'; end if;
  return listing;
 end if;
 if command is null or command not in ('offer','pass') or not exists(
  select from public.call_applications where call_id=c.id and band_id=band and status='applied')
 then raise exception 'No pending application found.'; end if;
 if command='offer' then
  if exists(select from public.call_applications a join public.booking_requests r on r.id=a.request_id
    join public.booking_requests pending on pending.match_id=r.match_id and pending.status='pending'
    where a.call_id=c.id and r.status in ('pending','countered'))
  then raise exception 'Another band is reviewing an offer for this call.'; end if;
  result:=private.act('request',band,to_jsonb(c));
 end if;
 update public.call_applications set status=case when command='offer' then 'offered' else 'passed' end,
 request_id=result where call_id=c.id and band_id=band;
 return coalesce(result,listing);
end $$;
create function public.call_action(command text,listing uuid,applicant uuid default null) returns uuid
 language sql security invoker set search_path='' as $$ select private.call_action(command,listing,applicant) $$;
revoke execute on function private.call_action(text,uuid,uuid),public.call_action(text,uuid,uuid) from public,anon;
grant execute on function private.call_action(text,uuid,uuid),public.call_action(text,uuid,uuid) to authenticated;

create function private.retire_listings() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='venue' then
  update public.open_calls set closed=true where venue_id=new.id and not closed and (
   not new.published or not gig_date=any(new.dates) or time_zone is distinct from new.time_zone
   or not model=any(new.models) or not genres <@ new.genres or not equipment <@ new.equipment);
 elsif not new.published then
  delete from public.press_kits where band_id=new.id;
  delete from public.call_applications where band_id=new.id and status='applied';
 end if;
 return new;
end $$;
create trigger retire_listings after update of published,dates,time_zone,models,genres,equipment on public.profiles
 for each row execute function private.retire_listings();
create function private.fill_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.open_calls c set closed=true from public.matches m,public.booking_requests r
 where m.id=new.match_id and r.id=new.request_id and c.venue_id=m.venue_id and not c.closed and
 (c.starts_at,c.minutes * interval '1 minute') overlaps (r.starts_at,r.minutes * interval '1 minute');
 return new;
end $$;
create trigger fill_slot after insert on public.bookings for each row execute function private.fill_slot();
create function private.remove_application() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.call_applications a using public.open_calls c where c.id=a.call_id and a.status='applied'
 and ((a.band_id=new.owner_id and c.venue_id=new.target_id) or (a.band_id=new.target_id and c.venue_id=new.owner_id));
 return new;
end $$;
create trigger remove_application after insert on public.blocks for each row execute function private.remove_application();
revoke execute on function private.retire_listings(),private.fill_slot(),private.remove_application(),
 private.call_details(),private.check_call_slot() from public,anon,authenticated;
