// Instant password registration. Email is a login identifier, never evidence of identity.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0'
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
}
const reply = (status: number, message: string) =>
  new Response(JSON.stringify({ message }), { status, headers })
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return reply(405, 'POST required')
  try {
    const { email, password, kind, terms_version, agree } = await req.json()
    if (agree !== true || terms_version !== '2026-12-23')
      return reply(400, 'Refresh the page, then read and accept the current Terms of Service.')
    if (
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !['band', 'venue'].includes(kind) ||
      typeof password !== 'string' ||
      password.length < 10 ||
      new TextEncoder().encode(password).length > 72
    )
      return reply(400, 'Check your email, password and account type.')
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const source =
      req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown'
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(new Date().toISOString().slice(0, 10) + source),
    )
    const { data, error } = await admin.rpc('registration_slot', {
      source_hash: Array.from(new Uint8Array(digest)).join('-'),
    })
    if (error) return reply(503, 'Registration is temporarily unavailable.')
    if (!data) return reply(429, 'Too many attempts. Try again in an hour.')
    const result = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { kind },
      app_metadata: { ownership_verified: false, signup_terms: terms_version },
    })
    if (result.error) return reply(400, 'Could not create this account. Check the details or try logging in.')
    return reply(201, 'Created')
  } catch {
    return reply(400, 'Could not process signup.')
  }
})
