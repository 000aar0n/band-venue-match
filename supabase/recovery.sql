-- One code per account. A reset must present the matching login email and secret.
create table private.recovery_codes (
 owner_id uuid primary key references auth.users on delete cascade,
 code_hash bytea unique not null,
 issued_at timestamptz not null default clock_timestamp()
);
alter table private.recovery_codes enable row level security;
revoke all on private.recovery_codes from public, anon, authenticated;

create function private.rotate_recovery_code() returns text
language plpgsql security definer set search_path='' as $$
declare
 token text := encode(extensions.gen_random_bytes(16),'hex');
begin
 if auth.uid() is null then raise exception 'Log in to generate a recovery code.'; end if;
 insert into private.recovery_codes(owner_id, code_hash)
 values(auth.uid(), sha256(convert_to(token,'UTF8')))
 on conflict(owner_id) do update set code_hash=excluded.code_hash,issued_at=excluded.issued_at;
 return token;
end $$;
create function public.rotate_recovery_code() returns text
language sql security invoker set search_path='' as $$ select private.rotate_recovery_code() $$;
revoke execute on function public.rotate_recovery_code(), private.rotate_recovery_code() from public,anon;
grant execute on function public.rotate_recovery_code(), private.rotate_recovery_code() to authenticated;

-- An atomic delete prevents two simultaneous requests from redeeming one code.
create function private.consume_recovery(login_email text, digest_hex text) returns uuid
language sql security definer set search_path='' as $$
 delete from private.recovery_codes c using auth.users u where c.owner_id=u.id
 and c.code_hash=decode(digest_hex,'hex') and lower(u.email)=lower(trim(login_email))
 and u.deleted_at is null returning c.owner_id
$$;
create function public.consume_recovery(login_email text, digest_hex text) returns uuid
language sql security invoker set search_path='' as $$ select private.consume_recovery(login_email,digest_hex) $$;
-- If Auth rejects a password, restore the consumed digest without replacing a newer code.
create function public.restore_recovery(account uuid, digest_hex text) returns void
language sql security invoker set search_path='' as $$
 insert into private.recovery_codes(owner_id,code_hash) values(account,decode(digest_hex,'hex'))
 on conflict do nothing
$$;
grant insert on private.recovery_codes to service_role;
revoke execute on function public.consume_recovery(text,text), private.consume_recovery(text,text),
 public.restore_recovery(uuid,text) from public,anon,authenticated;
grant execute on function public.consume_recovery(text,text), private.consume_recovery(text,text),
 public.restore_recovery(uuid,text) to service_role;
