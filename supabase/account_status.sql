-- Allow a signed-in member to resume setup after a lost connection.
-- No profile ID is accepted and no recovery secret or digest is returned.
create function private.account_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'accepted_at', private.receipt(),
   'needs_code', exists(
     select 1 from auth.users u
     where u.id = (select auth.uid())
       and u.raw_app_meta_data->>'ownership_verified' = 'false'
       and not exists (select 1 from private.recovery_codes c where c.owner_id = u.id)
   )
 )
$$;

create function public.account_status() returns jsonb
language sql stable security invoker set search_path='' as $$
 select private.account_status()
$$;

revoke execute on function private.account_status(), public.account_status() from public, anon;
grant execute on function private.account_status(), public.account_status() to authenticated;
