-- Freeze the venue's time zone on the original request and every counter.
alter table public.profiles add column time_zone text check(length(time_zone) between 1 and 80);
grant update(time_zone) on public.profiles to authenticated;
alter table public.booking_requests add column time_zone text, add column starts_at timestamptz;

create function private.set_gig_time() returns trigger
language plpgsql security invoker set search_path='' as $$
declare wall timestamp := new.gig_date + new.set_time;
begin
 if new.time_zone is null or new.time_zone !~ '^[A-Za-z]+/[A-Za-z_0-9+/-]+$' then
   raise exception 'Choose the venue city again and save the profile.';
 end if;
 new.starts_at := wall at time zone new.time_zone;
 if new.starts_at at time zone new.time_zone <> wall then
   raise exception 'The clocks change at that time. Choose a different set time.';
 end if;
 if new.starts_at <= clock_timestamp() then
   raise exception 'Choose a future set time in the venue’s time zone.';
 end if;
 return new;
end $$;
revoke execute on function private.set_gig_time() from public, anon, authenticated;
create trigger check_gig_time before insert on public.booking_requests
 for each row execute function private.set_gig_time();
-- This project had no requests at migration. For a populated database,
-- backfill existing rows from verified venue time zones before enforcing NOT NULL.
alter table public.booking_requests alter column starts_at set not null, alter column time_zone set not null;
create or replace function private.act(op text,other_id uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 b public.profiles; v public.profiles; m public.matches; r public.booking_requests;
 gig public.bookings; out_id uuid; tm date; dollars numeric; pct numeric; equipment_list text[];
begin
 if me is null or other_id is null or me=other_id then raise exception 'Choose another profile.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(me,other_id)::text||greatest(me,other_id)::text,0));
 select * into m from public.matches where (band_id=me and venue_id=other_id) or (venue_id=me and band_id=other_id) for update;
 if not exists(select 1 from public.profiles a,public.profiles b2 where a.id=me and b2.id=other_id and a.test_only=b2.test_only) then
  raise exception 'Profile unavailable.';
 end if;
 if op='cancel' then
  update public.bookings set cancelled_by=me,cancelled_at=now(),reason=nullif(trim(payload->>'reason'),'')
    where id=(payload->>'id')::uuid and match_id=m.id and cancelled_at is null and length(trim(payload->>'reason'))>0 returning * into gig;
  if not found then raise exception 'Enter a reason for a confirmed gig.'; end if;
  return gig.id;
 elsif op='block' then
  insert into public.blocks(owner_id,target_id) values(me,other_id) on conflict do nothing;
  update public.matches set status='blocked',updated_at=now() where id=m.id;
  update public.booking_requests set status='withdrawn' where match_id=m.id and status='pending';
  return other_id;
 elsif op='unblock' then
  delete from public.blocks where owner_id=me and target_id=other_id;
  if found and private.allowed(other_id) and m.status='blocked' then update public.matches set status='declined',updated_at=now() where id=m.id; end if;
  return other_id;
 end if;
 if not private.allowed(other_id) then raise exception 'Profile unavailable.'; end if;
 select * into b from public.profiles where id in(me,other_id) and kind='band' and published;
 select * into v from public.profiles where id in(me,other_id) and kind='venue' and published;
 if b.id is null or v.id is null then raise exception 'A complete band and venue profile are required.'; end if;
 if op='pitch' and me=b.id and coalesce(m.status,'declined')='declined' then
  insert into public.matches(band_id,venue_id,status) values(b.id,v.id,'pitched')
   on conflict(band_id,venue_id) do update set status='pitched',updated_at=now() returning id into out_id;
  return out_id;
 elsif op in ('match','pass') and me=v.id and m.status='pitched' then
  update public.matches set status=case when op='match' then 'matched' else 'declined' end,updated_at=now() where id=m.id;
  return m.id;
 elsif op='request' and me=v.id then
  if exists(select from public.booking_requests where match_id=m.id and status='pending') then raise exception 'You already have a pending request.'; end if;
  insert into public.matches as old(band_id,venue_id,status) values(b.id,v.id,'requested')
    on conflict(band_id,venue_id) do update set status=case when old.status in ('pitched','matched') then 'matched' else 'requested' end,updated_at=now() returning * into m;
  if not (payload->>'model'=any(v.models)) then raise exception 'Select an offered pay model.'; end if;
  select array(select jsonb_array_elements_text(payload->'equipment')) into equipment_list;
  tm:=(payload->>'gig_date')::date;
  insert into public.booking_requests(match_id,proposer,gig_date,set_time,minutes,model,amount,percentage,equipment,time_zone)
   values(m.id,me,tm,(payload->>'set_time')::time,(payload->>'minutes')::int,payload->>'model',
   (payload->>'amount')::numeric,(payload->>'percentage')::numeric,equipment_list,v.time_zone) returning id into out_id;
  return out_id;
 end if;
 select * into r from public.booking_requests where match_id=m.id and id=(payload->>'id')::uuid and status='pending' for update;
 if r.id is null or r.proposer=me then raise exception 'Only the recipient can answer a pending offer.'; end if;
 if op='decline' then
  update public.booking_requests set status='declined' where id=r.id;
  update public.matches set status=case when status='requested' then 'declined' else status end,updated_at=now() where id=m.id;
  return m.id;
 elsif op='counter' then
  tm:=(payload->>'gig_date')::date; dollars:=(payload->>'amount')::numeric; pct:=(payload->>'percentage')::numeric;
  if (tm=r.gig_date and dollars=r.amount and pct is not distinct from r.percentage) then raise exception 'Choose a new date or amount.'; end if;
  update public.booking_requests set status='countered' where id=r.id;
  insert into public.booking_requests(match_id,proposer,gig_date,set_time,minutes,model,amount,percentage,equipment,time_zone)
   values(m.id,me,tm,r.set_time,r.minutes,r.model,dollars,pct,r.equipment,r.time_zone) returning id into out_id;
  return out_id;
 elsif op='accept' then
  if r.starts_at<=clock_timestamp() then raise exception 'This set time has passed. Counter with a new date.'; end if;
  perform id from public.profiles where id in(b.id,v.id) order by id for update;
  if exists(select from public.bookings g join public.booking_requests q on q.id=g.request_id join public.matches x on x.id=g.match_id
     where g.cancelled_at is null and (x.band_id=b.id or x.venue_id=v.id)
     and (q.starts_at,q.minutes * interval '1 minute') overlaps (r.starts_at,r.minutes * interval '1 minute')) then
   raise exception 'This slot overlaps a confirmed set. Counter with a new date.'; end if;
  update public.matches set status='matched',updated_at=now() where id=m.id;
  update public.booking_requests set status='accepted' where id=r.id;
  insert into public.bookings(request_id,match_id,band_name,venue_name,venue_city,venue_area,age)
   values(r.id,m.id,b.name,v.name,v.city,v.neighborhood,v.age) returning id into out_id;
  return out_id;
 end if;
 raise exception 'This action is unavailable.';
end $$;
