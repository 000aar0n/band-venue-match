// Repeatable browser checks. Supabase never receives a request from these contexts.
import { chromium, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { BUSINESS_NAME, SUPABASE_URL, TERMS_VERSION } from '../config.js'
import { existsSync } from 'node:fs'

const url = process.env.TEST_URL
if (!url?.endsWith('/')) throw Error('Set TEST_URL with a trailing slash.')
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  proxy: process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }
    : undefined,
})
const password = 'example only 135!'
const email = 'signup-check@example.com'
const headers = {
  'Access-Control-Allow-Origin': new URL(url).origin,
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
}
const submit = (p) => p.locator('#auth button[type=submit]').click()
async function scenario(kind, problem, width = 390) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height: 820 } })
  const p = await context.newPage()
  p.setDefaultTimeout(6500)
  const user = {
    id: randomUUID(),
    aud: 'authenticated',
    email,
    app_metadata: { provider: 'email' },
    user_metadata: {},
  }
  const profile = {
    id: user.id,
    kind,
    published: false,
    name: null,
    links: {},
    genres: [],
    models: [],
    photos: [],
    equipment: [],
    dates: [],
    nights: [],
  }
  const state = {
    registrations: 0,
    errors: [],
    codes: 0,
    tokens: 0,
    profiles: 0,
    requests: [],
    accepted: new Date().toISOString(),
  }
  p.on('pageerror', (err) => state.errors.push(err.message))
  await context.routeWebSocket('**/*', () => {})
  await context.route('**/*', async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      path = u.pathname
    if (u.origin === new URL(url).origin && req.method() === 'GET') return route.continue()
    if (u.origin !== SUPABASE_URL) return route.abort()
    const reply = (json, status = 200) => route.fulfill({ headers, json, status })
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (path === '/auth/v1/settings') return reply({ external: { google: false } })
    if (path === '/functions/v1/register') {
      state.registrations++
      const body = req.postDataJSON()
      state.requests.push([body.kind, body.email, body.agree, body.terms_version])
      if (problem === 'limit') return reply({ message: 'Too many attempts. Try again in an hour.' }, 429)
      if (problem === 'unavailable') return route.fulfill({ headers, status: 503, body: 'maintenance' })
      if (problem === 'duplicate' || state.registrations > 1)
        return reply({ message: 'Could not create this account. Check the details or try logging in.' }, 400)
      return reply({ message: 'Created' }, 201)
    }
    if (path === '/auth/v1/token') {
      state.tokens++
      if (problem === 'signin' && state.tokens === 1) return reply({ message: 'Sign-in interrupted' }, 400)
      return reply({
        access_token: 'test-only-access',
        refresh_token: 'test-only-refresh',
        expires_in: 3600,
        token_type: 'bearer',
        user,
      })
    }
    if (path === '/auth/v1/user') return reply(user)
    if (path === '/auth/v1/logout') return reply({})
    if (path === '/rest/v1/rpc/account_status')
      return reply({ accepted_at: state.accepted, needs_code: !state.codes })
    if (path === '/rest/v1/profiles') {
      state.profiles++
      if (problem === 'profile' && state.profiles === 1)
        return reply({ message: 'Profile read interrupted' }, 400)
      return reply([profile])
    }
    if (path === '/rest/v1/rpc/rotate_recovery_code') {
      state.codes++
      if (problem === 'code' && state.codes === 1) return reply({ message: 'Code setup interrupted' }, 400)
      return reply('1234567890abcdef'.repeat(2))
    }
    if (path.startsWith('/rest/v1/')) return reply([])
    return route.abort()
  })
  if (problem === 'success') {
    await p.goto(url)
    await expect(p.locator('.hero h1')).toHaveText(BUSINESS_NAME)
    await p.getByRole('link', { name: kind === 'band' ? 'I’m in a band' : 'I run a venue' }).click()
  } else await p.goto(url + '#signup/' + kind)
  await expect(p.locator('[name=kind]:checked')).toHaveValue(kind)
  await p.fill('[name=email]', email)
  await p.fill('[name=password]', password)
  await p.check('#agree')
  return {
    p,
    state,
    done: async () => {
      assert.deepEqual(state.errors, [])
      assert.equal(state.registrations, 1)
      assert.deepEqual(state.requests, [[kind, email, true, TERMS_VERSION]])
      await context.close()
    },
  }
}
try {
  for (const fault of ['signin', 'profile', 'code']) {
    const { p, state, done } = await scenario('venue', fault)
    await submit(p)
    if (fault === 'signin') {
      await expect(p).toHaveURL(/#login$/)
      await expect(p.locator('main')).toContainText('account was created')
      await expect(p.locator('[name=password]')).toHaveValue('')
      await p.fill('[name=email]', email)
      await p.fill('[name=password]', password)
      await submit(p)
    }
    if (fault === 'profile') {
      await p.getByRole('button', { name: 'Try again' }).click()
    }
    if (fault === 'code') {
      await p.getByRole('button', { name: 'Generate recovery code' }).click()
    }
    await expect(p.locator('#one-time')).toBeVisible()
    assert.equal(state.codes, fault === 'code' ? 2 : 1)
    await p.getByText('Continue to profile').click()
    await expect(p.locator('#edit')).toContainText('Tell us about your venue')
    await done()
    console.log('PASS signup resumes after interrupted ' + fault)
  }
  for (const fault of ['limit', 'duplicate', 'unavailable']) {
    const { p, state, done } = await scenario('band', fault)
    await submit(p)
    await expect(p.locator('#auth .error')).toContainText(
      fault === 'limit'
        ? 'Too many attempts'
        : fault === 'duplicate'
          ? 'logging in'
          : 'temporarily unavailable',
    )
    await expect(p.locator('#auth [type=submit]')).toBeEnabled()
    assert.equal(state.tokens, 0)
    await done()
    console.log('PASS registration error ' + fault)
  }
  for (const [kind, width] of [
    ['band', 320],
    ['venue', 390],
    ['venue', 1280],
  ]) {
    const { p, state, done } = await scenario(kind, 'success', width)
    await p.goto(url + '#signup')
    await expect(p.locator('[name=kind]:checked')).toHaveCount(0)
    await submit(p)
    await expect(p.locator('[name=kind]').first()).toBeFocused()
    await p.check('[name=kind][value="' + kind + '"]')
    await p.fill('[name=email]', 'wrong-address')
    await submit(p)
    await expect(p.locator('[name=email]')).toBeFocused()
    await p.fill('[name=email]', email)
    await p.fill('[name=password]', 'short')
    await submit(p)
    await expect(p.locator('[name=password]')).toBeFocused()
    await p.fill('[name=password]', password)
    const [terms] = await Promise.all([
      p.waitForEvent('popup'),
      p.locator('#auth a[href="terms.html"]').click(),
    ])
    await expect(terms.locator('article')).toHaveCount(10)
    await terms.close()
    await expect(p.locator('#agree')).not.toBeChecked()
    await submit(p)
    await expect(p.locator('#agree')).toBeFocused()
    await p.check('#agree')
    for (const longPassword of ['é'.repeat(38), 'x'.repeat(73)]) {
      await p.fill('[name=password]', longPassword)
      await submit(p)
      await expect(p.locator('#auth .error')).toContainText('72 bytes')
    }
    assert.equal(state.registrations, 0)
    await p.fill('[name=password]', password)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
    await p.locator('#auth').evaluate((form) => {
      form.requestSubmit()
      form.requestSubmit()
    })
    await expect(p.locator('#one-time')).toBeVisible()
    assert.equal(state.codes, 1)
    assert.equal(state.tokens, 1)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
    await p.getByText('Continue to profile').click()
    await expect(p.locator('#edit')).toContainText('Tell us about your ' + kind)
    await p.reload()
    await expect(p.locator('#edit')).toBeVisible()
    await expect(p.locator('#one-time')).toHaveCount(0)
    assert.equal(state.codes, 1)
    await p.goto(url + '#account')
    await p.getByRole('button', { name: 'Log out' }).click()
    await expect(p).toHaveURL(/#home$/)
    await expect(p.locator('#results')).toBeVisible()
    await p.goto(url + '#edit')
    await expect(p).toHaveURL(/#login$/)
    await expect(p.locator('#auth')).toBeVisible()
    await p.goto(url + '#home')
    await p.getByRole('button', { name: kind === 'band' ? 'Bands' : 'Venues', exact: true }).click()
    await expect(p.locator('#results')).toContainText('No ' + kind + 's listed yet.')
    await p.getByRole('searchbox').fill('unlisted')
    await expect(p.locator('#results')).toContainText('No results')
    await expect(p.locator('.open-call')).toHaveCount(0)
    await p.getByRole('button', { name: 'Clear filters' }).click()
    await p.getByRole('link', { name: kind === 'band' ? 'Add your band' : 'List your venue' }).click()
    await expect(p.locator('[name=kind]:checked')).toHaveValue(kind)
    assert.equal(state.registrations, 1)
    await done()
    console.log(
      'PASS homepage links, validation, terms, double submit, private ' +
        kind +
        ' profile, reload and logout at ' +
        width,
    )
  }
} finally {
  await browser.close()
}
