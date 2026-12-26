import { chromium, expect } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { TERMS_VERSION, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config.js'
import assert from 'node:assert/strict'
const url = process.env.TEST_URL,
  dir = process.env.QA_DIR
if (!url?.endsWith('/') || !dir) throw Error('Set TEST_URL and QA_DIR outside the checkout.')
const stage = process.argv[2]
const stages = [
  'layout',
  'create',
  'signin',
  'consent',
  'profiles',
  'listings',
  'call-controls',
  'saved',
  'dates',
  'booking',
  'extras',
  'direct',
  'recovery',
  'shortcuts',
  'cleanup',
]
if (!stages.includes(stage)) throw Error('Choose a test stage from ' + stages.join(', '))
await mkdir(dir, { recursive: true, mode: 0o700 })
const file = dir + '/logins.json'
let accounts
try {
  if (stage !== 'layout') accounts = JSON.parse(await readFile(file, 'utf8'))
  if (stage === 'create') throw Error('Use a new QA directory for each test run.')
} catch (err) {
  if (stage !== 'create' || err.code !== 'ENOENT') throw err
  accounts = ['band', 'venue'].map((kind) => ({
    email: 'qa-' + kind + '-' + randomBytes(6).toString('hex') + '@example.com',
    password: 'X3!' + randomBytes(19).toString('hex'),
    kind,
  }))
  await writeFile(file, JSON.stringify(accounts), { mode: 0o600, flag: 'wx' })
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless: true,
  proxy: process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }
    : undefined,
})
const errors = [],
  events = []
const active = []
async function page(width) {
  const p = await browser.newPage({ viewport: { width, height: 905 } })
  active.push(p)
  p.setDefaultTimeout(14000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 160))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname)
  })
  p.on('websocket', (s) => {
    s.on('framereceived', ({ payload }) => {
      if (String(payload).includes('postgres_changes')) events.push('update')
    })
    s.on('socketerror', (e) => console.log('websocket', e))
  })
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  return p
}
const click = (p, s) => p.getByText(s, { exact: true }).filter({ visible: true }).first().click()
const see = async (p, s, timeout = 15000) => expect(p.locator('main')).toContainText(s, { timeout })
const field = (p, n) => p.locator('[name="' + n + '"]')
const fill = (p, n, v) => field(p, n).fill(String(v))
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
  const sizes = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
  console.log(name, ...sizes)
  assert(sizes[0] >= sizes[1], 'Overflow ' + name)
}
const route = async (p, path) => {
  await p.goto(url + '#' + path)
  await p.waitForURL('**/#' + path)
}
async function auth(p, a, create = false) {
  if (create) {
    await click(p, a.kind === 'band' ? 'I’m in a band' : 'I run a venue')
    await expect(p.locator('#auth [name=kind]:checked')).toHaveValue(a.kind)
    await p.getByRole('button', { name: 'Show password' }).click()
    await expect(field(p, 'password')).toHaveAttribute('type', 'text')
    await p.getByRole('button', { name: 'Hide password' }).click()
  } else await route(p, 'login')
  await fill(p, 'email', a.email)
  await fill(p, 'password', a.password)
  if (create) {
    await expect(field(p, 'agree')).not.toBeChecked()
    await p.locator('#auth button[type=submit]').click()
    await expect(field(p, 'agree')).toHaveJSProperty('checked', false)
    assert.equal(await field(p, 'agree').evaluate((el) => el.validity.valueMissing), true)
    await field(p, 'agree').check()
  }
  await p.locator('#auth button[type=submit]').click()
  if (create) {
    await p.waitForURL('**/#backup', { timeout: 26000 })
    a.recovery = await p.locator('#one-time').textContent()
    assert(/^([A-F0-9]{4}-){7}[A-F0-9]{4}$/.test(a.recovery))
    assert(
      await p.evaluate(() => {
        const code = document.querySelector('#one-time').textContent.toLowerCase().replaceAll('-', '')
        const saved = JSON.stringify([localStorage, sessionStorage, location.href])
          .toLowerCase()
          .replaceAll('-', '')
        return !saved.includes(code)
      }),
      'Recovery code should never be stored by the browser app',
    )
    await writeFile(file, JSON.stringify(accounts), { mode: 0o600 })
    await click(p, 'Continue to profile')
    await expect(p.locator('#edit')).toContainText('Tell us about your ' + a.kind)
    await expect(p.locator('#one-time')).toHaveCount(0)
  }
  await p.waitForURL(/#(home|edit)$/, { timeout: 22000 })
  console.log(a.kind, create ? 'signed up' : 'logged in')
}
async function db(a) {
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.signInWithPassword({ email: a.email, password: a.password })
  if (error) throw error
  const p = await client.from('profiles').select().eq('id', data.user.id).single()
  if (!p.data?.test_only) throw Error('Admin must isolate the test accounts before testing.')
  assert.equal(p.data.kind, a.kind)
  if (stage === 'signin') assert.equal(p.data.published, false)
  const first = await client.rpc('terms_receipt')
  assert.ifError(first.error)
  assert(first.data)
  const status = await client.rpc('account_status')
  assert.ifError(status.error)
  assert.equal(status.data.needs_code, false)
  assert.equal(Date.parse(status.data.accepted_at), Date.parse(first.data))
  const stale = await client.rpc('accept_terms', { terms_version: 'outdated', account_kind: a.kind })
  assert(stale.error)
  const retry = await client.rpc('accept_terms', { terms_version: TERMS_VERSION, account_kind: a.kind })
  assert.ifError(retry.error)
  assert.equal(retry.data, first.data)
  return { client, id: data.user.id }
}
let dates = []
async function profile(p, band) {
  await route(p, 'edit')
  await see(p, 'Basics')
  const next = async () => p.locator('#edit button[type=submit]').click()
  await expect(p.locator('#step-number')).toHaveText('Step 1 of 4')
  await shot(p, band ? 'band-setup' : 'venue-setup')
  await next()
  await expect(p.locator('.field-help')).toBeVisible()
  const name = band ? 'Test Band' : 'Test Venue'
  await fill(p, 'name', name)
  await fill(p, 'city', 'Austin, TX')
  await p.getByRole('button', { name: 'Austin, TX, US', exact: true }).click()
  await fill(p, 'neighborhood', band ? 'East Austin' : 'Downtown')
  await next()
  await see(p, 'Pick at least one music style.')
  await p.locator('input[value="Indie"]').check()
  await next()
  await expect(p.locator('#step-number')).toHaveText('Step 2 of 4')
  await p.reload()
  await expect(p.locator('#step-number')).toHaveText('Step 2 of 4')
  await click(p, 'Back')
  await expect(field(p, 'name')).toHaveValue(name)
  await expect(p.locator('input[value="Indie"]')).toBeChecked()
  await next()
  await expect(p.locator('#step-number')).toHaveText('Step 2 of 4')
  console.log('Draft resumed after a reload, previous values preserved')
  const fields = {
    low: band ? 400 : 350,
    high: band ? 600 : 700,
    ...(band ? { radius: 50, draw: 80, members: 4, minutes: 45, backline: 'Drum kit' } : { capacity: 150 }),
  }
  for (const [k, v] of Object.entries(fields)) await fill(p, k, v)
  if (band) await field(p, 'pa').selectOption('Needs PA')
  else {
    for (const v of ['Stage', 'PA', 'Sound engineer', 'Flat fee', 'Door split', 'Guarantee versus door'])
      await p.locator('input[value="' + v + '"]').check()
    await field(p, 'age').selectOption('All ages')
  }
  await shot(p, band ? 'band-details' : 'venue-details')
  await next()
  await expect(p.locator('#step-number')).toHaveText('Step 3 of 4')
  if (band) {
    await p.getByLabel('Next month').click()
    const days = p.locator('button[data-date][aria-label^="Fri"]')
    for (const i of [0, 1]) {
      dates.push(await days.nth(i).getAttribute('data-date'))
      await days.nth(i).click()
    }
    await writeFile(dir + '/dates.json', JSON.stringify(dates))
  } else {
    await p.getByLabel('Next month').click()
    for (const d of dates) await p.locator('[data-date="' + d + '"]').click()
    for (const day of ['Fri', 'Sat']) await p.locator('input[value="' + day + '"]').check()
    await p.locator('details.extras summary').click()
    if (!(await p.locator('#pictures img').count()))
      await field(p, 'photos').setInputFiles('docs/icon-192.png')
  }
  await shot(p, band ? 'band-form' : 'venue-form')
  await next()
  await expect(p.locator('#step-number')).toHaveText('Step 4 of 4')
  await expect(p.locator('#review')).toContainText(name)
  await shot(p, band ? 'band-review' : 'venue-review')
  await click(p, 'Publish profile')
  await p.waitForURL('**/#home', { timeout: 20000 })
  console.log('Published', name)
}
async function run() {
  if (stage === 'layout') {
    const p = await page(1440)
    await p.locator('#results .card, #results .empty').first().waitFor()
    await expect(p.locator('#results')).not.toContainText('Test Venue')
    await click(p, 'Bands')
    await p.locator('#results .card, #results .empty').first().waitFor()
    await expect(p.locator('#results')).not.toContainText('Test Band')
    await click(p, 'Venues')
    await p.locator('#results .card, #results .empty').first().waitFor()
    console.log('Public directory loaded, private test profiles excluded')
    await shot(p, 'desktop')
    for (const width of [320, 375, 390, 393, 414, 620, 621, 768, 960, 1024]) {
      await p.setViewportSize({ width, height: 850 })
      await shot(p, 'home-' + width)
    }
    for (const routeName of [
      'terms',
      'privacy',
      'safety',
      'faq',
      'contact',
      'login',
      'signup',
      'recover',
      'how',
      'bands',
      'venues',
    ]) {
      await route(p, routeName)
      await p.locator('main h1,main h2').first().waitFor()
      await shot(p, routeName)
    }
    await p.waitForFunction(
      async () => (await navigator.serviceWorker.ready).active?.state === 'activated',
      null,
      { timeout: 18000 },
    )
    console.log('service worker activated')
    const session = await p.context().newCDPSession(p)
    const { installabilityErrors } = await session.send('Page.getInstallabilityErrors')
    console.log('Installability errors', installabilityErrors)
    assert.deepEqual(
      installabilityErrors.filter((e) => !e.errorId.includes('incognito')),
      [],
    )
    return
  }
  const b = await page(390),
    v = await page(1200)
  if (stage === 'create') {
    for (const [i, a] of accounts.entries()) await auth(i ? v : b, a, true)
    console.log('QA addresses', ...accounts.map((a) => a.email))
    return
  }
  const band = await db(accounts[0]),
    venue = await db(accounts[1])
  if (stage === 'cleanup') {
    const { data: profile } = await venue.client.from('profiles').select().eq('id', venue.id).single()
    if (profile.photos.length) {
      const { error } = await venue.client.storage.from('rooms').remove(profile.photos)
      assert(!error)
    }
    for (const a of [band, venue]) {
      const { error } = await a.client
        .from('profiles')
        .update({ published: false, photos: [] })
        .eq('id', a.id)
      assert(!error)
      await a.client.auth.signOut()
    }
    return
  }
  if (stage === 'signin') {
    await route(b, 'login')
    await fill(b, 'email', accounts[0].email)
    await fill(b, 'password', randomBytes(12).toString('hex'))
    await b.locator('#auth button[type=submit]').click()
    await see(b, 'email and password didn’t match')
    await expect(b.locator('#auth button[type=submit]')).toBeEnabled()
    await auth(b, accounts[0])
    await b.reload()
    await expect(b.locator('#edit')).toContainText('Tell us about your band')
    await route(b, 'account')
    await click(b, 'Log out')
    await expect(b).toHaveURL(/#home$/, { timeout: 16000 })
    await expect(b.locator('#results')).toBeVisible()
    await route(b, 'edit')
    await b.waitForURL('**/#login')
    await expect(b.locator('#auth')).toBeVisible()
    await route(v, 'signup/venue')
    await fill(v, 'email', accounts[1].email)
    await fill(v, 'password', randomBytes(12).toString('hex'))
    await field(v, 'agree').check()
    await v.locator('#auth button[type=submit]').click()
    await see(v, 'Could not create this account')
    await auth(v, accounts[1])
    await v.reload()
    await expect(v.locator('#edit')).toContainText('Tell us about your venue')
    console.log('Private roles, incorrect password, retry, reload, logout protection and duplicate signup OK')
    return
  }
  if (stage === 'recovery') {
    const a = accounts[0],
      code = a.recovery
    const password = 'N3!' + randomBytes(16).toString('hex')
    const reset = async (p, email, enteredCode) => {
      await route(p, 'login')
      await click(p, 'Forgot password?')
      await fill(p, 'email', email)
      await fill(p, 'code', enteredCode)
      await fill(p, 'password', password)
      await p.locator('#recover button[type=submit]').click()
    }
    await reset(v, accounts[1].email, code)
    await see(v, 'Check your email and recovery code')
    console.log('Two different accounts cannot use the same recovery code')
    await reset(b, a.email, code)
    await b.waitForURL('**/#backup', { timeout: 22000 })
    a.password = password
    a.recovery = await b.locator('#one-time').textContent()
    assert(a.recovery.length === 39 && a.recovery !== code)
    await writeFile(file, JSON.stringify(accounts), { mode: 0o600 })
    await click(b, 'Continue to directory')
    await see(b, 'My listing')
    await reset(v, a.email, code)
    await see(v, 'Check your email and recovery code')
    await db(a)
    await db(accounts[1])
    console.log('Password reset, replacement code, replay refusal and login OK')
    return
  }
  await Promise.all([auth(b, accounts[0]), auth(v, accounts[1])])
  if (stage === 'consent') {
    for (const p of [b, v]) {
      await route(p, 'account')
      await see(p, 'Terms of Service')
      await see(p, TERMS_VERSION)
      await see(p, 'Accepted on')
      await p.locator('.agreement-receipt a').click()
      await see(p, 'Availability and liability')
    }
    console.log(
      'Accepted terms visible in both accounts. Idempotent receipts and stale version rejection passed.',
    )
    return
  }
  if (stage === 'profiles') {
    await profile(b, true)
    await profile(v, false)
    await see(b, 'Listed in Bands')
    await see(v, 'Listed in Venues')
    await see(b, 'Test Venue', 35000)
    console.log('Band saw new venue without reloading')
    await click(v, 'Venues')
    await see(v, 'Your listing')
    await see(v, 'View my profile')
    await click(b, 'Bands')
    await see(b, 'Your listing')
    await click(b, 'Venues')
    await click(v, 'Bands')
    await see(b, '100% match')
    await see(v, '100% match')
    await shot(b, 'venue-card')
    await shot(v, 'band-card')
    return
  }
  dates = JSON.parse(await readFile(dir + '/dates.json'))
  if (stage === 'call-controls') {
    const confirm = async (p, label) =>
      p.locator('dialog').getByRole('button', { name: label, exact: true }).click()
    await route(v, 'post')
    await field(v, 'gig_date').selectOption(dates[1])
    await field(v, 'model').selectOption('Guarantee versus door')
    await fill(v, 'amount', '400')
    await fill(v, 'percentage', '65')
    await v.locator('#post-call [type=submit]').click()
    await see(v, 'No applications yet.')
    await see(v, '$400 or 65%')
    const call = new URL(v.url()).hash.slice(1)
    await v.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await click(v, 'Copy link')
    await expect(v.locator('#notice')).toContainText('Link copied')
    assert.equal(await v.evaluate(() => navigator.clipboard.readText()), url + '#' + call)
    await route(b, call)
    await click(b, 'Apply for this set')
    await confirm(b, 'Send application')
    await see(b, 'Withdraw application')
    await route(v, 'home')
    await see(v, '1 application to review')
    await click(v, '1 application to review')
    await v.locator('.call-row').filter({ hasText: '1 to review' }).click()
    await click(v, 'Pass')
    await confirm(v, 'Decline application')
    await see(v, 'Declined')
    await b.reload()
    await see(b, 'The venue passed')
    await click(v, 'Close call')
    await confirm(v, 'Close call')
    await see(v, 'Closed')
    await route(b, 'calls')
    await expect(b.locator('main a[href="#' + call + '"]')).toHaveCount(0)
    console.log('Door deal, copy link, venue alert, decline and manual close passed')
    return
  }
  if (stage === 'listings') {
    const submit = async (p, id) => p.locator('#' + id + ' button[type=submit]').click()
    const confirm = async (p, label) =>
      p.locator('dialog').getByRole('button', { name: label, exact: true }).click()
    const callDate = dates[0]
    await route(b, 'account')
    await click(b, 'My press kit')
    await see(b, 'Sharing is off')
    await click(b, 'Turn on sharing')
    await confirm(b, 'Create public link')
    await see(b, 'Sharing is on')
    const path = (await b.getByText('View shared page', { exact: true }).getAttribute('href')).slice(1)
    assert.match(path, /^press\/[0-9a-f-]{36}$/)
    await shot(b, 'kit-preview')
    await route(v, path)
    await see(v, 'Test Band')
    await see(v, 'Drum kit')
    await expect(v.locator('main')).not.toContainText('East Austin')
    await shot(v, 'kit-shared')
    await v.emulateMedia({ media: 'print' })
    await expect(v.locator('.kit-actions')).toBeHidden()
    await expect(v.locator('.print-link a')).toHaveText(url + '#' + path)
    await v.pdf({ path: dir + '/kit.pdf', format: 'A4' })
    await v.emulateMedia({ media: 'screen' })
    await click(v, 'Send booking request')
    await expect(v.locator('#offer')).toBeVisible()
    const anon = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } })
    const kit_key = path.split('/')[1]
    const anonKit = await anon.rpc('press_kit', { kit_key })
    assert.ifError(anonKit.error)
    assert.equal(anonKit.data, null, 'test kits cannot leak into anonymous access')
    assert.equal((await venue.client.from('press_kits').select()).data.length, 0)
    assert((await venue.client.from('press_kits').insert({ band_id: venue.id })).error)
    console.log('Private kit, opt-in, shared page, booking link and test isolation passed')
    await route(v, 'home')
    await v.locator('.calls-tab').click()
    await v.locator('main').getByText('Post an open call', { exact: true }).click()
    await expect(field(v, 'gig_date')).toHaveValue(callDate)
    await field(v, 'model').selectOption('Door split')
    await expect(field(v, 'percentage')).toBeVisible()
    await field(v, 'model').selectOption('Flat fee')
    await fill(v, 'amount', '495.50')
    await shot(v, 'post')
    await submit(v, 'post-call')
    await see(v, 'No applications yet.')
    const key = new URL(v.url()).hash.split('/')[1]
    await shot(v, 'owner')
    const slot = {
      gig_date: callDate,
      set_time: '20:10',
      minutes: 20,
      model: 'Flat fee',
      amount: 400,
      genres: ['Indie'],
    }
    assert((await venue.client.from('open_calls').insert(slot)).error?.message.includes('overlaps'))
    assert((await band.client.from('open_calls').insert(slot)).error)
    assert.equal(
      (await band.client.from('open_calls').update({ closed: true }).eq('id', key).select()).data.length,
      0,
    )
    const guests = await anon.rpc('call_board', { call_key: key })
    assert.ifError(guests.error)
    assert.equal(guests.data.length, 0)
    assert((await anon.rpc('call_action', { command: 'apply', listing: key })).error)
    await route(b, 'home')
    await b.locator('.calls-tab').click()
    await b.locator('.call-row').first().waitFor()
    await shot(b, 'board')
    await field(b, 'genre').selectOption('Metal')
    await see(b, 'No calls match')
    await click(b, 'Clear filters')
    await fill(b, 'q', 'Austin')
    await fill(b, 'date', callDate)
    await b.locator('.call-row').first().click()
    await see(b, 'Apply for this set')
    await shot(b, 'detail')
    const apply = async () => {
      await click(b, 'Apply for this set')
      await confirm(b, 'Send application')
      await see(b, 'Your application is with the venue')
    }
    await apply()
    const action = (client, command) =>
      client.rpc('call_action', { command, listing: key, applicant: band.id })
    assert((await action(band.client, 'apply')).error)
    assert((await action(band.client, 'offer')).error)
    assert((await action(venue.client, 'apply')).error)
    assert(
      (await band.client.from('call_applications').update({ status: 'offered' }).eq('call_id', key)).error,
    )
    await click(b, 'Withdraw application')
    await confirm(b, 'Withdraw')
    await see(b, 'Apply for this set')
    await apply()
    await click(v, 'Refresh')
    await see(v, 'Test Band')
    await shot(v, 'inbox')
    await click(v, 'View band')
    await click(v, 'Back to open call')
    await see(v, 'Test Band')
    await v.locator('[data-do="review-offer"]').first().click()
    await expect(v.locator('dialog')).toContainText('$495.5')
    await confirm(v, 'Send request')
    await see(v, 'Sent for review')
    await b.reload()
    await click(b, 'View booking request')
    await see(b, 'Waiting for your reply')
    const req = (await band.client.from('booking_requests').select().eq('status', 'pending').single()).data
    assert.equal(req.amount, 495.5)
    assert.equal(req.minutes, 45)
    assert.equal(req.gig_date, callDate)
    assert.deepEqual(req.equipment, ['Stage', 'PA', 'Sound engineer'])
    assert(
      (await band.client.from('messages').insert({ match_id: req.match_id, body: 'Before match' })).error,
    )
    await click(b, 'Accept and confirm gig')
    await see(b, 'Confirmed gig')
    await see(b, '$495.50')
    await shot(b, 'call-gig')
    await route(v, 'call/' + key)
    await see(v, 'Closed')
    await expect(v.locator('[data-do="review-close"]')).toHaveCount(0)
    assert((await action(band.client, 'apply')).error)
    console.log(
      'Application, withdrawal, private review, role checks, pending chat denial, gig and call closure passed',
    )
    await route(b, 'kit')
    await click(b, 'Turn off link')
    await confirm(b, 'Turn off link')
    await see(b, 'Sharing is off')
    await route(v, path)
    await see(v, 'This press kit is unavailable')
    console.log('Link revoked')
    return
  }
  if (stage === 'saved') {
    const save = '[data-do="save-listing"]'
    const atDate = '[data-do="ondate"][data-value="' + dates[1] + '"]'
    for (const [p, account] of [
      [b, band],
      [v, venue],
    ]) {
      await see(p, '100% match')
      await p.locator(atDate).click()
      await expect(field(p, 'date')).toHaveValue(dates[1])
      await p.locator('.card ' + save).click()
      await expect(p.locator('.card ' + save)).toHaveAttribute('aria-pressed', 'true')
      await p.reload()
      await expect(p.locator('.card ' + save)).toHaveAttribute('aria-pressed', 'true')
      await click(p, 'Saved')
      await see(p, 'Private to you')
      await expect(p.locator('.card time').first()).toHaveAttribute('datetime', dates[1])
      await click(p, 'Compare')
      await expect(p.locator('.comparison')).toContainText('100%')
      await expect(p.locator('.comparison')).toContainText('Austin')
      await shot(p, p === b ? 'compare-phone' : 'compare-desktop')
      await p.locator('.comparison a').click()
      await see(p, 'Selected date')
      const res = await account.client.from('saved_profiles').select()
      assert.ifError(res.error)
      assert.equal(res.data.length, 1)
      assert.equal(res.data[0].owner_id, account.id)
      assert.equal(res.data[0].gig_date, dates[1])
      if (p === b) {
        const privateRows = await venue.client.from('saved_profiles').select()
        assert.ifError(privateRows.error)
        assert.deepEqual(privateRows.data, [])
        await p.locator('main ' + save).click()
        await expect(p.locator('main ' + save)).toHaveAttribute('aria-pressed', 'false')
        await click(p, 'Back to saved')
        await see(p, 'No saved venues yet')
      } else {
        await click(p, 'Send booking request')
        await expect(field(p, 'gig_date')).toHaveValue(dates[1])
      }
      const m = await account.client.from('matches').select()
      assert.deepEqual(m.data, [])
    }
    console.log('Private saves, persistence, removal, date transfer and comparison OK')
    return
  }
  if (stage === 'shortcuts') {
    await see(b, '100% match')
    const dateButton = b.locator('[data-do="ondate"][data-value="' + dates[1] + '"]')
    await dateButton.click()
    await expect(field(b, 'date')).toHaveValue(dates[1])
    await expect(dateButton).toHaveAttribute('aria-pressed', 'true')
    await expect(b.locator('.card time').first()).toHaveAttribute('datetime', dates[1])
    await click(b, 'How this score works')
    const img = b.locator('.room img')
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0)
    await shot(b, 'scores')
    await dateButton.click()
    await expect(field(b, 'date')).toHaveValue('')
    await click(b, 'Bands')
    await see(b, 'Your listing')
    await click(b, 'View my profile')
    await see(b, 'Available dates')
    await v.setViewportSize({ width: 375, height: 812 })
    await click(v, 'Manage dates')
    await expect(v.locator('#availability h2')).toBeInViewport()
    await expect(v.locator('.publish-bar button')).toBeInViewport()
    await v.getByLabel('Next month').click()
    await v.screenshot({ path: dir + '/calendar.png' })
    await v.locator('input[value="Fri"]').check()
    await v.locator('input[value="Sat"]').check()
    await v.locator('#edit button[type=submit]').click()
    await v.waitForURL('**/#home')
    await route(b, 'venues')
    await see(b, 'Preferred days · Fri, Sat')
    const pending = (await band.client.from('booking_requests').select().eq('status', 'pending').single())
      .data
    if (pending)
      await band.client.rpc('respond', { op: 'decline', other_id: venue.id, payload: { id: pending.id } })
    const expired = await venue.client.rpc('respond', {
      op: 'request',
      other_id: band.id,
      payload: {
        gig_date: '2001-01-10',
        set_time: '20:00',
        minutes: 30,
        model: 'Flat fee',
        amount: 500,
        equipment: [],
      },
    })
    assert.match(expired.error.message, /future set time/)
    const booked = (
      await venue.client
        .from('booking_requests')
        .select()
        .eq('status', 'accepted')
        .eq('gig_date', dates[1])
        .single()
    ).data
    assert.equal(booked.time_zone, 'America/Chicago')
    assert.equal(
      new Date(booked.starts_at).toLocaleString('en-US', {
        timeZone: 'America/Chicago',
        hourCycle: 'h23',
        hour: '2-digit',
        minute: '2-digit',
      }),
      '20:00',
    )
    console.log(
      'Date shortcuts, owner card, mobile calendar, saved preferences, past date refusal and venue clock OK',
    )
    return
  }
  if (stage === 'dates') {
    await see(b, '100% match')
    await see(b, 'Open dates')
    await see(b, 'Preferred days · Fri, Sat')
    const img = b.locator('.room img')
    await expect(img).toBeVisible()
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0)
    const unlisted = new Date(dates[0] + 'T12:00:00Z')
    unlisted.setUTCDate(unlisted.getUTCDate() + 1)
    await fill(b, 'date', unlisted.toISOString().slice(0, 10))
    await see(b, 'No results')
    await fill(b, 'date', dates[0])
    await see(b, '100% match')
    await click(b, 'How this score works')
    for (const s of ['30 / 30', '20 / 20', '15 / 15', 'Both calendars']) await see(b, s)
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0)
    await shot(b, 'scores')
    await click(b, 'How matching works')
    await see(b, 'When does chat open?')
    await route(v, 'edit')
    await v.getByLabel('Next month').click()
    for (const d of dates)
      await expect(v.locator('[data-date="' + d + '"]')).toHaveAttribute('aria-pressed', 'true')
    await v.locator('input[value="Fri"]').uncheck()
    await v.locator('input[value="Sat"]').uncheck()
    await v.locator('#edit button[type=submit]').click()
    await v.waitForURL('**/#home')
    await see(v, '100% match')
    await route(b, 'venues')
    await see(b, '100% match')
    await expect(b.locator('.card')).not.toContainText('Preferred days')
    console.log('Specific dates, optional weekdays, photo, score breakdown and persistence OK')
    return
  }
  if (stage === 'booking') {
    await see(b, 'Test Venue')
    await click(b, 'View profile')
    await see(b, 'Send pitch')
    await shot(b, 'room-profile')
    await click(b, 'Send pitch')
    await see(b, 'Pitch sent')
    const m = (await band.client.from('matches').select('*').single()).data
    assert(m.status === 'pitched')
    const bad = await band.client.from('messages').insert({ match_id: m.id, body: 'Before match' })
    assert(bad.error)
    console.log('unmatched message denied', bad.error.code)
    const tamper = await band.client.from('profiles').update({ name: 'Wrong' }).eq('id', venue.id).select()
    assert(!tamper.data?.length)
    console.log('cross-account edit denied')
    await expect(v.locator('#reply-alert')).toContainText('1 request needs your reply', { timeout: 35000 })
    await click(v, '1 request needs your reply')
    await expect(v.locator('.reply-needed').first()).toContainText('Your reply needed')
    await click(v, 'Accept pitch')
    await see(v, 'Matched')
    await expect(v.locator('.reply-dot')).toHaveCount(0)
    await click(v, 'Send booking request')
    await expect(field(v, 'gig_date')).toHaveValue(dates[0])
    await v.locator('[data-pick="' + dates[1] + '"]').click()
    await expect(field(v, 'gig_date')).toHaveValue(dates[1])
    await v.locator('[data-pick="' + dates[0] + '"]').click()
    await fill(v, 'gig_date', dates[0])
    await fill(v, 'set_time', '20:30')
    await fill(v, 'minutes', '45')
    await fill(v, 'amount', '525')
    await click(v, 'Send booking request')
    await see(v, 'Sent for review')
    await shot(v, 'request')
    const request = (await venue.client.from('booking_requests').select().eq('status', 'pending').single())
      .data
    const self = await venue.client.rpc('respond', {
      op: 'accept',
      other_id: band.id,
      payload: { id: request.id },
    })
    assert(self.error)
    console.log('proposer approval denied', self.error.message)
    await route(b, 'matches')
    await b.reload()
    await click(b, 'View request')
    await click(b, 'Accept and confirm gig')
    await see(b, 'Confirmed gig')
    await route(v, 'gigs')
    await v.locator('.gig-card').click()
    for (const p of [v, b]) {
      for (const text of [
        'Confirmed gig',
        'Test Band',
        'Test Venue',
        '20:30',
        'America/Chicago',
        '45 minutes',
        'Flat fee',
        '$525',
        'Stage, PA, Sound engineer',
      ])
        await see(p, text)
      await shot(p, p === b ? 'gig-mobile' : 'gig-desktop')
      const [download] = await Promise.all([p.waitForEvent('download'), click(p, 'Add to calendar')])
      const cal = await readFile(await download.path(), 'utf8')
      assert.equal(download.suggestedFilename(), 'gig-' + dates[0] + '.ics')
      assert(cal.includes('SUMMARY:Test Band at Test Venue'))
      const start = Date.parse(request.starts_at)
      const iso = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
      assert(cal.includes('DTSTART:' + iso(start)))
      assert(cal.includes('DTEND:' + iso(start + 45 * 60000)))
      assert(!cal.includes('$525'))
      await click(p, 'Open chat')
      await see(p, 'You matched')
    }
    await fill(b, 'body', 'Is soundcheck at 6?')
    await b.getByLabel('Send message').click()
    await see(v, 'Is soundcheck at 6?')
    await fill(v, 'body', 'Yes, see you at 6.')
    await v.getByLabel('Send message').click()
    await see(b, 'Yes, see you at 6.')
    await shot(b, 'chat-mobile')
    await shot(v, 'chat-desktop')
    await b.reload()
    await see(b, 'Yes, see you at 6.')
    console.log('persisted chat, realtime frames', events.length)
    return
  }
  if (stage === 'direct') {
    await route(b, 'account')
    await b.locator('[data-do="unblock"]').click()
    await expect(b.locator('#notice')).toHaveText('Profile unblocked.', { timeout: 8000 })
    await route(b, 'venues')
    await see(b, '100% match')
    await field(b, 'genre').selectOption('Blues')
    await see(b, 'No results')
    await field(b, 'genre').selectOption('Indie')
    await see(b, '100% match')
    await fill(b, 'date', dates[0])
    await click(b, 'Filters')
    await fill(b, 'distance', 25)
    await fill(b, 'city', 'Austin')
    await fill(b, 'min', 400)
    await fill(b, 'max', 500)
    await fill(b, 'small', 100)
    await fill(b, 'large', 180)
    await click(b, 'Apply filters')
    await see(b, 'Test Venue')
    await shot(b, 'filtered')
    await click(b, 'Clear filters')
    await see(b, 'Test Venue')
    assert.deepEqual((await venue.client.from('saved_profiles').select()).data, [])
    console.log('directory filters and clearing saves after a block OK')
    await route(v, 'bands')
    await click(v, 'View profile')
    await click(v, 'Send booking request')
    await fill(v, 'gig_date', dates[1])
    await field(v, 'model').selectOption('Door split')
    await fill(v, 'percentage', 75)
    await click(v, 'Send booking request')
    await see(v, 'Sent for review')
    await route(b, 'matches')
    await click(b, 'View request')
    await see(b, '75% of the door')
    const m = (await band.client.from('matches').select().single()).data
    assert.equal(m.status, 'requested')
    assert((await band.client.from('messages').insert({ match_id: m.id, body: 'Unmatched' })).error)
    await click(b, 'Accept and confirm gig')
    await see(b, 'Confirmed gig')
    await see(b, '75% of the door')
    await shot(b, 'door')
    assert.equal((await band.client.from('matches').select().single()).data.status, 'matched')
    console.log('direct booking matches on acceptance')
    const overlapping = await venue.client.rpc('respond', {
      op: 'request',
      other_id: band.id,
      payload: {
        gig_date: dates[1],
        set_time: '20:15',
        minutes: 50,
        model: 'Flat fee',
        amount: 500,
        equipment: [],
      },
    })
    assert(!overlapping.error)
    const conflict = await band.client.rpc('respond', {
      op: 'accept',
      other_id: venue.id,
      payload: { id: overlapping.data },
    })
    assert.match(conflict.error.message, /overlaps/)
    console.log('overlap prevented')
    return
  }
  if (stage === 'extras') {
    await route(v, 'matches')
    await click(v, 'Send booking request')
    await fill(v, 'gig_date', dates[1])
    await field(v, 'model').selectOption('Guarantee versus door')
    await fill(v, 'amount', 400)
    await fill(v, 'percentage', 60)
    await click(v, 'Send booking request')
    await see(v, 'Sent for review')
    await route(b, 'matches')
    await click(b, 'View request')
    await click(b, 'Change offer')
    await fill(b, 'amount', 450)
    await click(b, 'Send counteroffer')
    await see(b, 'Sent for review')
    await route(v, 'matches')
    await click(v, 'View request')
    await see(v, '$450 or 60%')
    await click(v, 'Decline')
    await see(v, 'Matched')
    console.log('counter and decline OK')
    await route(b, 'chats')
    await click(b, 'Open chat')
    await see(b, 'Yes, see you at 6.')
    await click(b, 'Report')
    await fill(b, 'reason', 'QA test only')
    await click(b, 'Send report')
    await expect(b.locator('#notice')).toContainText('Report sent')
    const { data } = await venue.client.from('reports').select()
    assert.equal(data.length, 0)
    await click(b, 'Block')
    await b.getByRole('button', { name: 'Block profile' }).click()
    await see(b, 'No matches yet')
    const m = (await venue.client.from('matches').select('*').single()).data
    assert.equal(m.status, 'blocked')
    assert((await venue.client.from('messages').insert({ match_id: m.id, body: 'Blocked' })).error)
    assert.equal((await venue.client.from('messages').select()).data.length, 0)
    console.log('reports private, blocked chat denied')
    await route(b, 'gigs')
    await b.locator('.gig-card').click()
    await click(b, 'Cancel gig')
    await fill(b, 'reason', 'QA schedule change')
    await b.locator('dialog button[type=submit]').click()
    await see(b, 'Cancelled gig')
    await expect(b.locator('[data-do="calendar"]')).toHaveCount(0)
    await route(v, 'gigs')
    await v.locator('.gig-card').click()
    await see(v, 'QA schedule change')
    await shot(v, 'cancelled')
    console.log('both see cancellation after block')
    return
  }
}
try {
  await run()
  assert.deepEqual(errors, [])
  console.log('PASS', stage)
} catch (err) {
  console.error(err.message, errors)
  for (const p of active) console.log('Failed stage', stage, new URL(p.url()).hash.split('/')[0])
  process.exitCode = 1
} finally {
  await browser.close()
}
