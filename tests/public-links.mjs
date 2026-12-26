// Public visitor flows use intercepted API responses. They never create a listing.
import { chromium, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { SUPABASE_URL } from '../config.js'
const url = process.env.TEST_URL
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const token = randomUUID(),
  id = randomUUID()
const call = {
  id,
  name: 'Venue test',
  city: 'Austin',
  genres: ['Indie'],
  gig_date: '2099-02-03',
  time_zone: 'America/Chicago',
  set_time: '19:30:00',
  minutes: 45,
  model: 'Flat fee',
  amount: 350,
  age: 'All ages',
  capacity: 150,
  equipment: ['Stage'],
}
const kit = {
  name: 'Band test',
  city: 'Austin',
  genres: ['Indie'],
  links: { Spotify: 'https://open.spotify.com/artist/example' },
  video: 'https://youtu.be/abcdefghijk',
  dates: [call.gig_date],
  members: 4,
  draw: 60,
  radius: 40,
  minutes: 45,
  low: 200,
  high: 400,
  pa: 'Needs PA',
}
const headers = {
  'Access-Control-Allow-Origin': new URL(url).origin,
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}
try {
  const p = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 320, height: 800 } })
  p.setDefaultTimeout(6000)
  await p.route('https://www.youtube-nocookie.com/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '' }),
  )
  await p.route(SUPABASE_URL + '/**', async (r) => {
    const req = r.request()
    if (req.method() === 'OPTIONS') return r.fulfill({ headers, body: '' })
    const endpoint = new URL(req.url()).pathname.split('/').pop()
    const json =
      endpoint === 'press_kit'
        ? req.postDataJSON().kit_key === token
          ? kit
          : null
        : endpoint === 'call_board'
          ? [call]
          : endpoint === 'settings'
            ? { external: { google: false } }
            : []
    return r.fulfill({ headers, json })
  })
  await p.goto(url + '#press/' + token)
  await expect(p.locator('.kit-cover')).toContainText(kit.name)
  await expect(p.locator('iframe')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/abcdefghijk',
  )
  await expect(p.locator('a[href*="spotify.com"]')).toHaveText('Spotify')
  await expect(p.locator('.kit-tools')).toHaveCount(0)
  await p.emulateMedia({ media: 'print' })
  await expect(p.locator('.print-link')).toContainText(url + '#press/' + token)
  await expect(p.locator('iframe')).toBeHidden()
  await expect(p.locator('.kit-actions')).toBeHidden()
  await p.emulateMedia({ media: 'screen' })
  await p.getByRole('link', { name: 'Join as a venue' }).click()
  await expect(p.locator('[name="kind"]:checked')).toHaveValue('venue')
  await p.goto(url + '#calls')
  await p.locator('.call-row').click()
  await expect(p.locator('.show-detail')).toContainText('$350')
  await p.getByRole('link', { name: 'Join as a band to apply' }).click()
  await expect(p.locator('[name="kind"]:checked')).toHaveValue('band')
  expect(await p.evaluate(() => sessionStorage.getItem('listing-return'))).toBe('call/' + id)
  await p.goto(url + '#kit')
  await p.getByRole('link', { name: 'Create a band account' }).click()
  await expect(p.locator('[name="kind"]:checked')).toHaveValue('band')
  console.log('PASS guest press kit, print, media links, call browsing and role selection')
} finally {
  await browser.close()
}
