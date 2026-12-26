import { createClient } from '@supabase/supabase-js'
import { startGoogle, finishGoogle } from './oauth.js'
import { TERMS_VERSION, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_ANON_KEY } from '../config.js'
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: false },
})
export const googleLogin = (role) => startGoogle(db.auth, role)
export const googleReturn = () => finishGoogle(db.auth)
export async function googleEnabled() {
  try {
    const response = await fetch(SUPABASE_URL + '/auth/v1/settings', {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    })
    return response.ok && (await response.json()).external?.google === true
  } catch {
    return false
  }
}
export const accountStatus = () => result(db.rpc('account_status'))
export const acceptTerms = (kind) =>
  result(db.rpc('accept_terms', { terms_version: TERMS_VERSION, account_kind: kind }))
async function result(op) {
  const { data, error } = await op
  if (error) throw new Error(error.message)
  return data
}
async function list(query) {
  let rows = []
  for (;;) {
    const part = await result(query().range(rows.length, rows.length + 499))
    rows.push(...part)
    if (part.length < 500) return rows
  }
}
function checkPassword(value) {
  if (new TextEncoder().encode(value).length > 72)
    throw Error('Use a shorter password. The maximum is 72 bytes.')
}
async function accountAction(action, data) {
  checkPassword(data.password)
  const r = await fetch(SUPABASE_URL + '/functions/v1/' + action, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })
  if (!r.ok) {
    const body = await r.json().catch(() => null)
    throw new Error(body?.message || 'This service is temporarily unavailable. Try again.')
  }
}
export const recover = (email, code, password) => accountAction('recover', { email, code, password })
export const rotateCode = () => result(db.rpc('rotate_recovery_code'))
export const register = (email, password, kind, agree) =>
  accountAction('register', { email, password, kind, agree, terms_version: TERMS_VERSION })
export async function authenticate(email, password) {
  return (await result(db.auth.signInWithPassword({ email, password }))).user
}
export const logout = () => result(db.auth.signOut({ scope: 'local' }))
export const password = (value) => {
  checkPassword(value)
  return result(db.auth.updateUser({ password: value }))
}
export const session = async () => (await result(db.auth.getSession())).session?.user
export const watchSession = (fn) =>
  db.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') setTimeout(() => fn(session?.user), 0)
  })
export const profile = (id) => result(db.from('profiles').select('*').eq('id', id).maybeSingle())
export const saveDraft = (id, changes) =>
  result(db.from('profiles').update(changes).eq('id', id).eq('published', false).select().single())
export const save = (id, p) => result(db.from('profiles').update(p).eq('id', id).select().single())
export const directory = (kind, me) =>
  list(() =>
    me
      ? db.from('profiles').select('*').eq('kind', kind).eq('published', true).order('name').order('id')
      : db.rpc('directory'),
  ).then((l) => l.filter((x) => x.kind === kind))
export const savedProfiles = () =>
  list(() =>
    db
      .from('saved_profiles')
      .select('target_id,gig_date,target:profiles!saved_profiles_target_id_fkey(*)')
      .order('created_at', { ascending: false })
      .order('target_id'),
  ).then((rows) => rows.filter((r) => r.target))
export const saveListing = (target_id, gig_date) =>
  result(db.from('saved_profiles').insert({ target_id, gig_date: gig_date || null }))
export const unsaveListing = (id) => result(db.from('saved_profiles').delete().eq('target_id', id))
export const action = (op, other_id, payload = {}) => result(db.rpc('respond', { op, other_id, payload }))
export const report = (target_id, reason) => result(db.from('reports').insert({ target_id, reason }))
export const contact = (data) => result(db.from('contact').insert(data))
export const send = (match_id, body) =>
  result(db.from('messages').insert({ match_id, body }).select().single())
export const messages = (match) =>
  list(() => db.from('messages').select('*').eq('match_id', match).order('created_at').order('id'))
export const blocked = () => result(db.from('blocks').select('target_id,profile_name'))
export async function inbox(user) {
  const [matches, requests, gigs] = await Promise.all(
    ['matches', 'booking_requests', 'bookings'].map((t) =>
      list(() =>
        db
          .from(t)
          .select('*')
          .order(t === 'matches' ? 'updated_at' : t === 'bookings' ? 'confirmed_at' : 'created_at', {
            ascending: false,
          })
          .order('id'),
      ),
    ),
  )
  const ids = matches.map((m) => (m.band_id === user ? m.venue_id : m.band_id))
  const people = []
  for (let i = 0; i < ids.length; i += 80)
    people.push(
      ...(await result(
        db
          .from('profiles')
          .select('*')
          .in('id', ids.slice(i, i + 80)),
      )),
    )
  return matches.map((m, i) => ({
    ...m,
    other: ids[i],
    person: people.find((p) => p.id === ids[i]),
    requests: requests.filter((r) => r.match_id === m.id),
    gigs: gigs.filter((g) => g.match_id === m.id),
  }))
}
export function listen(onchange, status) {
  const ch = db.channel('inbox-' + crypto.randomUUID())
  for (const table of ['messages', 'matches', 'booking_requests', 'bookings', 'profiles'])
    ch.on('postgres_changes', { event: '*', schema: 'public', table }, (e) => onchange(table, e.new))
  ch.subscribe(status)
  return () => db.removeChannel(ch)
}
const bucket = db.storage.from('rooms')
export async function upload(id, file) {
  const filename = id + '/' + crypto.randomUUID() + '.webp'
  await result(bucket.upload(filename, file, { contentType: 'image/webp' }))
  return filename
}
export const remove = (paths) => result(bucket.remove(paths))
export const photos = async (p) =>
  p?.photos?.length
    ? (
        await result(
          bucket.createSignedUrls(
            p.photos.filter((f) => f.startsWith(p.id + '/')),
            600,
          ),
        )
      )
        .map((o) => o.signedUrl)
        .filter(Boolean)
    : []
let cities
export async function locations() {
  if (!cities) {
    cities = fetch('./cities.json?v=2')
      .then((r) => {
        if (!r.ok) throw new Error('Could not load the city list. Try again online.')
        return r.json()
      })
      .catch((err) => {
        cities = null
        throw err
      })
  }
  return cities
}

// A public call or kit is read through a narrow projection. Only owners can manage their links.
export const calls = () => list(() => db.rpc('call_board', { call_key: null }))
export const callById = async (call_key) => (await result(db.rpc('call_board', { call_key })))[0]
export const postCall = (listing) => result(db.from('open_calls').insert(listing).select('id').single())
export const closeCall = (id) =>
  result(db.from('open_calls').update({ closed: true }).eq('id', id).select('id').single())
export const applications = (id) =>
  list(() =>
    db
      .from('call_applications')
      .select('status,request_id,band:profiles!call_applications_band_id_fkey(*)')
      .eq('call_id', id)
      .order('applied_at')
      .order('band_id'),
  )
export const callAction = (command, listing, applicant = null) =>
  result(db.rpc('call_action', { command, listing, applicant }))
export const kitLink = () => result(db.from('press_kits').select('token').maybeSingle())
export const publishKit = (band_id) =>
  result(db.from('press_kits').insert({ band_id }).select('token').single())
export const revokeKit = (id) => result(db.from('press_kits').delete().eq('band_id', id))
export const pressKit = (kit_key) => result(db.rpc('press_kit', { kit_key }))

export async function waitingApplications(id) {
  const { count, error } = await db
    .from('call_applications')
    .select('call_id,open_calls!inner(venue_id)', { head: true, count: 'exact' })
    .eq('status', 'applied')
    .eq('open_calls.venue_id', id)
    .eq('open_calls.closed', false)
    .gt('open_calls.starts_at', new Date().toISOString())
  if (error) throw new Error(error.message)
  return count
}
