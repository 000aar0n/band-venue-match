create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 kind text not null check (kind in ('band','venue')),
 name text check (length(trim(name)) between 1 and 80),
 city text check(length(city) between 1 and 120 and city !~ '^[0-9]+ '),
 neighborhood text check (length(trim(neighborhood)) between 1 and 64 and neighborhood !~ '^[0-9]+[ -]+[[:alpha:]]'),
 lat numeric(5,2) check(lat between -90 and 90),
 lon numeric(5,2) check(lon between -180 and 180),
 genres text[] not null default '{}',
 low integer check(low between 0 and 10000000),
 high integer check(high between low and 10000000),
 radius int check(radius between 0 and 25000),
 members int check(members between 1 and 1000),
 minutes int check(minutes between 1 and 1440),
 draw int check(draw between 0 and 1000000),
 links jsonb not null default '{}' check(jsonb_typeof(links) = 'object' and octet_length(links::text) < 4096),
 video text check(length(video)<=512),
 pa text check(pa in ('Needs PA','Brings PA')),
 backline text check(length(backline)<=300),
 dates date[] not null default '{}',
 capacity int check(capacity between 1 and 1000000),
 nights text[] not null default '{}' check(nights <@ array['Sun','Mon','Tue','Wed','Thu','Fri','Sat']),
 equipment text[] not null default '{}' check(equipment <@ array['Stage','PA','Backline','Sound engineer']),
 models text[] not null default '{}' check(models <@ array['Flat fee','Door split','Guarantee versus door']),
 age text check(age in ('All ages','18+','21+')),
 photos text[] not null default '{}' check(cardinality(photos)<=6),
 published boolean not null default false,
 check (not published or (name is not null and city is not null and lat is not null and lon is not null
    and neighborhood is not null and cardinality(genres)>0 and low is not null and high is not null
    and case when kind='band' then radius is not null and members is not null and minutes is not null
        and draw is not null and pa is not null
        else capacity is not null and cardinality(nights)>0 and cardinality(models)>0 and age is not null end))
);
create function private.new_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,kind) values(new.id,case when new.raw_user_meta_data->>'kind'='venue' then 'venue' else 'band' end);
 return new;
end $$;
create trigger new_profile after insert on auth.users for each row execute function private.new_profile();

create table public.blocks (
 owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
 target_id uuid not null references public.profiles on delete cascade,
 primary key(owner_id,target_id), check(owner_id<>target_id)
);
create index on public.blocks(target_id);
create table public.reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
 target_id uuid not null references public.profiles on delete cascade,
 reason text not null check(length(trim(reason)) between 3 and 1500),
 created_at timestamptz default now() not null,check(reporter_id<>target_id)
);
create index on public.reports(reporter_id);
create index on public.reports(target_id);
create table public.contact (
 id uuid primary key default gen_random_uuid(),
 user_id uuid default auth.uid() references auth.users on delete set null,
 email text not null check(email ~ '^[^ @]+@[^ @]+[.][^ @]+$' and length(email)<=254),
 subject text not null check(length(subject) between 1 and 80),
 body text not null check(length(trim(body)) between 5 and 2000),
 created_at timestamptz default now() not null
);
create index on public.contact(user_id);
create table public.matches (
 id uuid primary key default gen_random_uuid(),
 band_id uuid not null references public.profiles on delete cascade,
 venue_id uuid not null references public.profiles on delete cascade,
 status text not null check(status in ('pitched','requested','matched','declined','blocked')),
 updated_at timestamptz not null default now(),unique(band_id,venue_id),check(band_id<>venue_id)
);
create index on public.matches(venue_id);
create table public.messages (
 id uuid primary key default gen_random_uuid(),
 match_id uuid not null references public.matches on delete cascade,
 sender_id uuid not null default auth.uid() references public.profiles on delete cascade,
 body text not null check(length(trim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
create index on public.messages(match_id,created_at);
create index on public.messages(sender_id);
create table public.booking_requests (
 id uuid primary key default gen_random_uuid(),
 match_id uuid not null references public.matches on delete cascade,
 proposer uuid not null references public.profiles on delete cascade,
 status text not null default 'pending' check(status in ('pending','declined','countered','accepted','withdrawn')),
 gig_date date not null,
 set_time time not null,
 minutes int not null check(minutes between 1 and 1440),
 model text not null check(model in ('Flat fee','Door split','Guarantee versus door')),
 amount numeric(10,2) not null check(amount>=0 and amount<10000000),
 percentage numeric(5,2),
 equipment text[] not null check(equipment <@ array['Stage','PA','Backline','Sound engineer']),
 created_at timestamptz not null default clock_timestamp(),
 check(case when model='Flat fee' then percentage is null else percentage is not null and percentage between 0 and 100 end)
);
create unique index one_pending on public.booking_requests(match_id) where status='pending';
create index on public.booking_requests(match_id);
create index on public.booking_requests(proposer);
create table public.bookings (
 id uuid primary key default gen_random_uuid(),
 request_id uuid unique not null references public.booking_requests on delete cascade,
 match_id uuid not null references public.matches on delete cascade,
 band_name text not null, venue_name text not null, venue_city text not null, venue_area text not null,
 age text not null, confirmed_at timestamptz not null default now(),
 cancelled_by uuid references public.profiles on delete cascade,
 cancelled_at timestamptz,reason text check(length(trim(reason)) between 1 and 1000)
);
create index on public.bookings(match_id);
create index on public.bookings(cancelled_by);

create function private.allowed(other_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not exists(select 1 from public.blocks
 where (owner_id=auth.uid() and target_id=other_id) or (target_id=auth.uid() and owner_id=other_id))
$$;

alter table public.profiles enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.contact enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.booking_requests enable row level security;
alter table public.bookings enable row level security;

revoke all on public.profiles,public.blocks,public.reports,public.contact,public.matches,public.messages,public.booking_requests,public.bookings from anon,authenticated,public;
grant select on public.profiles,public.blocks,public.reports,public.matches,public.messages,public.booking_requests,public.bookings to authenticated;
grant update(name,city,neighborhood,lat,lon,genres,low,high,radius,members,minutes,draw,links,video,pa,backline,dates,capacity,nights,equipment,models,age,photos,published) on public.profiles to authenticated;
grant insert(target_id,reason) on public.reports to authenticated;
grant insert(match_id,body) on public.messages to authenticated;
grant insert(email,subject,body) on public.contact to anon,authenticated;
create policy directory on public.profiles for select to authenticated using (id=(select auth.uid()) or (published and private.allowed(id)));
create policy own_profile on public.profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy own_blocks on public.blocks for select to authenticated using(owner_id=(select auth.uid()));
create policy own_reports on public.reports for select to authenticated using(reporter_id=(select auth.uid()));
create policy send_reports on public.reports for insert to authenticated with check(reporter_id=(select auth.uid()) and exists(select from public.profiles p where p.id=target_id and p.published));
create policy contact_form on public.contact for insert to anon,authenticated with check(user_id is not distinct from (select auth.uid()));
create policy participants on public.matches for select to authenticated using ((select auth.uid()) in (band_id,venue_id));
create policy read_messages on public.messages for select to authenticated using (exists(select from public.matches m where m.id=match_id and m.status='matched'));
create policy write_messages on public.messages for insert to authenticated with check(sender_id=(select auth.uid()) and exists(select from public.matches m where m.id=match_id and m.status='matched'));
create policy read_requests on public.booking_requests for select to authenticated using(exists(select from public.matches m where m.id=match_id));
create policy read_bookings on public.bookings for select to authenticated using(exists(select from public.matches m where m.id=match_id));

-- The public preview contains only opted-in directory summaries. No contact details or user IDs.
create function private.summaries() returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',kind,'name',name,'city',city,'genres',genres,'low',low,'high',high,
  'capacity',capacity,'draw',draw,'nights',nights,'dates',dates,'age',age,'minutes',minutes,'lat',lat,'lon',lon)
 from public.profiles where published and (auth.uid() is null or private.allowed(id)) order by name,id
$$;
create function public.directory() returns setof jsonb language sql stable security invoker set search_path='' as $$select * from private.summaries()$$;

-- Only this transaction can change consent, proposals and bookings. Pair-level locks also serialize blocking.
create function private.act(op text,other_id uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 b public.profiles; v public.profiles; m public.matches; r public.booking_requests;
 gig public.bookings; out_id uuid; tm date; dollars numeric; pct numeric; equipment_list text[];
begin
 if me is null or other_id is null or me=other_id then raise exception 'Choose another profile.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(me,other_id)::text||greatest(me,other_id)::text,0));
 select * into m from public.matches where (band_id=me and venue_id=other_id) or (venue_id=me and band_id=other_id) for update;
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
  if private.allowed(other_id) then update public.matches set status='declined',updated_at=now() where id=m.id; end if;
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
  if tm < current_date-1 then raise exception 'Pick an upcoming date.'; end if;
  insert into public.booking_requests(match_id,proposer,gig_date,set_time,minutes,model,amount,percentage,equipment)
   values(m.id,me,tm,(payload->>'set_time')::time,(payload->>'minutes')::int,payload->>'model',
   (payload->>'amount')::numeric,(payload->>'percentage')::numeric,equipment_list) returning id into out_id;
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
  if tm<current_date-1 or (tm=r.gig_date and dollars=r.amount and pct is not distinct from r.percentage) then raise exception 'Choose a new date or amount.'; end if;
  update public.booking_requests set status='countered' where id=r.id;
  insert into public.booking_requests(match_id,proposer,gig_date,set_time,minutes,model,amount,percentage,equipment)
   values(m.id,me,tm,r.set_time,r.minutes,r.model,dollars,pct,r.equipment) returning id into out_id;
  return out_id;
 elsif op='accept' then
  if r.gig_date<current_date-1 then raise exception 'This date has passed.'; end if;
  perform id from public.profiles where id in(b.id,v.id) order by id for update;
  if exists(select from public.bookings g join public.booking_requests q on q.id=g.request_id join public.matches x on x.id=g.match_id
     where g.cancelled_at is null and (x.band_id=b.id or x.venue_id=v.id)
     and (q.gig_date+q.set_time,q.minutes * interval '1 minute') overlaps (r.gig_date+r.set_time,r.minutes * interval '1 minute')) then
   raise exception 'This slot overlaps a confirmed set. Counter with a new date.'; end if;
  update public.matches set status='matched',updated_at=now() where id=m.id;
  update public.booking_requests set status='accepted' where id=r.id;
  insert into public.bookings(request_id,match_id,band_name,venue_name,venue_city,venue_area,age)
   values(r.id,m.id,b.name,v.name,v.city,v.neighborhood,v.age) returning id into out_id;
  return out_id;
 end if;
 raise exception 'This action is unavailable.';
end $$;
create function public.respond(op text,other_id uuid,payload jsonb default '{}') returns uuid language sql security invoker set search_path='' as $$
 select private.act(op,other_id,payload)
$$;
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.respond(text,uuid,jsonb),public.directory() from public,anon,authenticated;
grant usage on schema private to anon;
grant execute on function public.directory(),private.summaries() to anon,authenticated;
grant execute on function private.allowed(uuid),private.act(text,uuid,jsonb),public.respond(text,uuid,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('rooms','rooms',false,5242880,array['image/jpeg','image/webp','image/png']);
create policy venue_upload on storage.objects for insert to authenticated with check(bucket_id='rooms' and
 (storage.foldername(name))[1]=(select auth.uid())::text and exists(select from public.profiles where id=(select auth.uid()) and kind='venue'));
create policy venue_photos on storage.objects for select to authenticated using(bucket_id='rooms' and
 ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select from public.profiles p where p.published and p.id::text=(storage.foldername(storage.objects.name))[1] and storage.objects.name=any(p.photos))));
create policy venue_remove on storage.objects for delete to authenticated using(bucket_id='rooms' and (storage.foldername(name))[1]=(select auth.uid())::text);
alter publication supabase_realtime add table public.messages, public.matches, public.booking_requests, public.bookings;
