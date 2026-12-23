import { createClient } from 'npm:@supabase/supabase-js@2.121.0'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
}
const respond = (status: number, message: string) =>
  new Response(JSON.stringify({ message }), { status, headers })
const sha = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return respond(405, 'POST required.')
  try {
    const { email, password, code } = await req.json()
    const token = typeof code === 'string' ? code.replace(/[\s-]/g, '').toLowerCase() : ''
    if (typeof email !== 'string' || email.length > 254 || !/^[0-9a-f]{32}$/.test(token))
      return respond(400, 'Check your email and recovery code.')
    if (
      typeof password !== 'string' ||
      password.length < 10 ||
      new TextEncoder().encode(password).length > 72
    )
      return respond(400, 'Use at least 10 characters and at most 72 bytes for your password.')
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const source =
      req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown'
    const source_hash = 'reset:' + (await sha(new Date().toISOString().slice(0, 10) + source))
    const slot = await admin.rpc('registration_slot', { source_hash })
    if (slot.error) return respond(503, 'Recovery is temporarily unavailable.')
    if (!slot.data) return respond(429, 'Too many attempts. Try again in an hour.')
    const digest_hex = await sha(token)
    const claim = await admin.rpc('consume_recovery', { login_email: email, digest_hex })
    if (claim.error) return respond(503, 'Recovery is temporarily unavailable.')
    if (!claim.data) return respond(400, 'Check your email and recovery code. Each code works once.')
    const { error } = await admin.auth.admin.updateUserById(claim.data, { password })
    if (error) {
      if (error.status && error.status >= 400 && error.status < 500) {
        const restored = await admin.rpc('restore_recovery', { account: claim.data, digest_hex })
        if (!restored.error) return respond(400, 'Choose a different password and try again.')
      }
      return respond(503, 'Reset could not be confirmed. Try logging in or contact support.')
    }
    return respond(200, 'Password reset.')
  } catch {
    return respond(400, 'Recovery could not be confirmed. Try logging in or contact support.')
  }
})
