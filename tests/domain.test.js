import test from 'node:test'
import assert from 'node:assert/strict'
import { fit, day, filterProfiles, distance, pay, embed, musicURL, models } from '../src/domain.js'
import { e, footer, header, hero } from '../src/ui.js'
import { readFile } from 'node:fs/promises'
import { BUSINESS_NAME, TERMS_VERSION } from '../config.js'
const date = '2099-05-22'
const common = {
  published: true,
  lat: 30.27,
  lon: -97.74,
  city: 'Austin, TX, US',
  genres: ['Folk', 'Rock'],
  low: 400,
  high: 600,
}
const band = { ...common, name: 'Band', kind: 'band', draw: 80, radius: 50, dates: [date] }
const venue = { ...common, name: 'Venue', kind: 'venue', capacity: 150, dates: [date], nights: [day(date)] }
test('matching works both ways, same-side and anonymous scores are omitted', () => {
  assert.equal(fit(band, venue).score, 100)
  assert.equal(fit(venue, band).score, 100)
  assert.equal(fit(band, band), null)
  assert.equal(fit(null, venue), null)
})
test('all five factors use independent weights', () => {
  for (const [change, points] of [
    [{ genres: [] }, 30],
    [{ lat: 34 }, 20],
    [{ capacity: 50 }, 15],
    [{ high: 380, low: 20 }, 20],
    [{ dates: [] }, 15],
  ]) {
    const result = fit(band, { ...venue, ...change })
    assert.equal(result.score, 100 - points)
    assert.equal(result.missing.length, 1)
  }
  assert.equal(fit(band, venue, '2099-05-23').score, 85)
  assert.equal(fit({ ...band, draw: 45 }, { ...venue, low: 600 }).score, 100)
})
test('directory filters include overlapping fees and exact capacity bounds', () => {
  const chosen = {
    city: 'aust',
    genre: 'Rock',
    min: 600,
    max: 700,
    distance: 50,
    small: 150,
    large: 150,
    date,
  }
  assert.equal(filterProfiles([venue], chosen, band).length, 1)
  for (const change of [
    { q: 'No' },
    { city: 'Paris' },
    { min: 601 },
    { max: 399 },
    { small: 151 },
    { large: 149 },
    { genre: 'Punk' },
    { date: '2099-05-23' },
  ])
    assert.equal(filterProfiles([venue], { ...chosen, ...change }, band).length, 0)
  assert.equal(filterProfiles([band], { date, small: 60 }, venue).length, 1)
  assert.equal(filterProfiles([venue], chosen, { lat: 42, lon: -80 }).length, 0)
  assert.equal(distance(band, { lat: 30.27, lon: -97.74 }), 0)
})
test('display the band amount in all three pay models', () => {
  const values = models.map((model) => pay({ model, amount: 500, percentage: 65 }))
  assert.deepEqual(values, ['$500', '65% of the door', '$500 or 65% of the door, whichever is higher'])
})
test('untrusted strings cannot supply embed HTML or off-site music links', () => {
  assert.equal(embed('https://youtu.be/abcdefghijk'), 'https://www.youtube-nocookie.com/embed/abcdefghijk')
  assert.equal(embed('https://youtube.com.evil.test/watch?v=abcdefghijk'), '')
  assert.equal(musicURL('Bandcamp', 'javascript:alert(1)'), '')
  assert.equal(e('<img src=x>'), '&lt;img src=x&gt;')
})
test('Pages output has the configured name, install icons and relative links', async () => {
  const manifest = JSON.parse(await readFile('docs/app.webmanifest', 'utf8'))
  assert.equal(manifest.name, BUSINESS_NAME)
  assert.equal(manifest.start_url, './')
  assert.deepEqual(
    manifest.icons.map((i) => i.sizes),
    ['192x192', '512x512'],
  )
  for (const i of manifest.icons) assert((await readFile('docs/' + i.src)).length)
  const root = await readFile('docs/index.html', 'utf8')
  assert(!root.includes('__NAME__'))
  assert(!/ (src|href)="\//.test(root))
})

test('The poster, navigation and published terms all use the configured name', async () => {
  for (const html of [hero(), header(null, 'home'), footer()]) {
    assert(html.replace(/<[^>]*>/g, '').includes(e(BUSINESS_NAME)))
  }
  const root = await readFile('docs/index.html', 'utf8')
  const terms = await readFile('docs/terms.html', 'utf8')
  const download = await readFile(`docs/terms-${TERMS_VERSION}.txt`, 'utf8')
  assert(root.includes(`<title>${e(BUSINESS_NAME)}</title>`))
  assert(terms.includes(`<title>Terms of Service | ${e(BUSINESS_NAME)}</title>`))
  assert.equal(download.split('\n')[0], BUSINESS_NAME)
})

test('preferred weekdays do not open dates and every score explains its points', () => {
  const preferencesOnly = { ...venue, dates: [] }
  const datesOnly = { ...venue, nights: [] }
  assert.equal(fit(band, preferencesOnly).score, 85)
  assert.equal(filterProfiles([preferencesOnly], { date }, band).length, 0)
  assert.equal(filterProfiles([datesOnly], { date }, band).length, 1)
  const match = fit(band, datesOnly)
  assert.equal(match.score, 100)
  assert.deepEqual(match.dates, [date])
  assert.deepEqual(
    match.breakdown.map((item) => item.earned),
    [30, 20, 15, 20, 15],
  )
  assert.equal(fit(band, { ...venue, dates: ['2099-05-29'] }).score, 85)
})

test('a comparison keeps open dates, flags withdrawn ones and escapes names', async () => {
  const { compareView, selectedDay } = await import('../src/shortlist.js')
  const first = { ...venue, id: 'first', name: 'A & B', equipment: ['Stage'], models: ['Flat fee'] }
  const second = { ...first, id: 'second', name: 'Second', capacity: 500, dates: [] }
  const rows = [first, second].map((target) => ({ target, gig_date: date }))
  const html = compareView(band, rows)
  assert.equal(selectedDay(second, date), '')
  assert.equal(selectedDay(first, date), date)
  for (const value of [
    'A &amp; B',
    'Second',
    '100%',
    '70%',
    'No longer open',
    '500 people',
    '150 people',
    'profile/first/saved',
  ])
    assert(html.includes(value), value)
})
test('incoming pitches and offers come first and blocked matches need no reply', async () => {
  const { dashboard, needsReply } = await import('../src/booking.js')
  const me = { ...venue, id: 'owner' }
  const waiting = { person: band, status: 'matched', other: 'other', requests: [] }
  const pitch = { ...waiting, person: { ...band, name: 'Incoming' }, status: 'pitched' }
  const reply = (proposer) => ({ ...waiting, requests: [{ status: 'pending', proposer }] })
  assert(needsReply(pitch, me))
  assert(!needsReply(pitch, band))
  assert(!needsReply(reply('owner'), me))
  assert(needsReply(reply('other'), me))
  assert(!needsReply({ ...pitch, status: 'blocked' }, me))
  const html = dashboard('matches', me, [waiting, pitch])
  assert(html.indexOf('Incoming') < html.indexOf('>Band<'))
})
test('the event uses the stored instant, preserves Unicode, omits pay and rejects cancellations', async () => {
  const { calendarEvent } = await import('../src/calendar.js')
  const g = {
    id: 'a',
    confirmed_at: '2026-12-02T22:13:10Z',
    band_name: 'á'.repeat(51) + '\nX-KEY:bad',
    venue_name: 'A, B; C',
  }
  const r = { starts_at: '2027-01-01T20:30:00-06:00', minutes: 45, amount: 525 }
  const text = calendarEvent(g, r)
  assert(text.includes('DTSTART:20270102T023000Z'))
  assert(text.includes('DTEND:20270102T031500Z'))
  assert(!text.includes('525'))
  assert(!text.includes('\nX-KEY:bad'))
  assert(text.replaceAll('\r\n ', '').includes('A\\, B\\; C'))
  assert(text.split('\r\n').every((line) => Buffer.byteLength(line) <= 75))
  assert.throws(() => calendarEvent({ ...g, cancelled_at: g.confirmed_at }, r))
})
