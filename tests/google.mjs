// Browser integration test. All Supabase requests are intercepted in this isolated context.
// This checks our redirect, PKCE, consent and routing. It never contacts a Google account.
import { chromium, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { SUPABASE_URL, TERMS_VERSION } from '../config.js'
import { randomUUID } from 'node:crypto'
const url = process.env.TEST_URL
if (!url || !url.endsWith('/')) throw Error('Set TEST_URL ending in /')
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  headless: true,
  proxy: process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }
    : undefined,
})
try {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const user = {
    id: randomUUID(),
    aud: 'authenticated',
    app_metadata: { provider: 'google' },
    user_metadata: {},
    email: 'browser-test@example.com',
  }
  let receipt = null,
    profile = null,
    method,
    returnedUrl,
    codeVerifier = false,
    provider = true,
    cancel = false
  const base = {
    'Access-Control-Allow-Origin': new URL(url).origin,
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
  }
  await context.route(SUPABASE_URL + '/**', async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      path = u.pathname
    const data = (json) => route.fulfill({ json, headers: base })
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: base })
    if (path === '/auth/v1/settings') return data({ external: { google: provider } })
    if (path === '/auth/v1/authorize') {
      const q = u.searchParams
      method = q.get('code_challenge_method')
      returnedUrl = q.get('redirect_to')
      if (q.get('provider') !== 'google' || !q.get('code_challenge') || returnedUrl !== url)
        return route.abort()
      return route.fulfill({
        status: 302,
        headers: { location: url + (cancel ? '?error=access_denied' : '?code=simulation') },
      })
    }
    if (path === '/auth/v1/token') {
      const body = req.postDataJSON()
      codeVerifier =
        !!body.code_verifier && body.auth_code === 'simulation' && u.searchParams.get('grant_type') === 'pkce'
      return data({
        access_token: 'test-browser-access',
        token_type: 'bearer',
        refresh_token: 'test-browser-refresh',
        expires_in: 3600,
        user,
      })
    }
    if (path === '/auth/v1/user') return data(user)
    if (path === '/rest/v1/rpc/account_status') return data({ accepted_at: receipt, needs_code: false })
    if (path === '/rest/v1/rpc/accept_terms') {
      const body = req.postDataJSON()
      if (body.terms_version !== TERMS_VERSION || body.account_kind !== 'venue') return route.abort()
      profile = {
        id: user.id,
        kind: 'venue',
        published: true,
        city: '',
        name: 'Private browser fixture',
        dates: [],
      }
      receipt = new Date().toISOString()
      return data(receipt)
    }
    if (path === '/rest/v1/profiles') return data(profile ? [profile] : [])
    if (path.startsWith('/rest/v1/')) return data([])
    return route.abort()
  })
  await context.routeWebSocket('**/*', () => {})
  await page.goto(url + '#signup/venue')
  await page.locator('[data-do=google]').click()
  await expect(page.locator('#agree-terms')).toBeVisible({ timeout: 13000 })
  assert.equal(method?.toLowerCase(), 's256')
  assert.equal(returnedUrl, url)
  assert(codeVerifier)
  assert(!page.url().includes('?code='))
  await expect(page.locator('[name=kind]:checked')).toHaveValue('venue')
  await expect(page.locator('#agree')).not.toBeChecked()
  await page.locator('#agree-terms button[type=submit]').click()
  assert(!receipt)
  await page.locator('#agree').check()
  await page.locator('#agree-terms button[type=submit]').click()
  await expect(page.locator('main')).toContainText('Listed in Venues')
  await page.reload()
  await expect(page.locator('main')).toContainText('Listed in Venues')
  await context.clearCookies()
  await page.evaluate(() => localStorage.clear())
  cancel = true
  await page.goto(url + '?v=2#login')
  await page.locator('[data-do=google]').click()
  await expect(page.locator('main')).toContainText('Google sign-in was cancelled.')
  assert(!page.url().includes('access_denied'))
  provider = false
  await page.reload()
  await expect(page.locator('#auth')).toBeVisible()
  await expect(page.locator('#google-entry')).toBeHidden()
  assert.deepEqual(errors, [])
  console.log(
    'PASS simulated OAuth redirect, PKCE, role, required consent, session reload, cancellation and provider off',
  )
} finally {
  await browser.close()
}
