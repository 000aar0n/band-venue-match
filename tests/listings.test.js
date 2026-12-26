import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { detail, kitPage, filterCalls, listingRoute, confirmation, posting } from '../src/listings.js'
import { termsLink } from '../src/ui.js'
const shared = {
  city: 'Montréal',
  genres: ['Rock'],
  published: true,
  dates: ['2099-03-12'],
  low: 300,
  high: 500,
  lat: 45,
  lon: -73,
}
const band = {
  ...shared,
  id: randomUUID(),
  name: 'Test <Band>',
  kind: 'band',
  minutes: 45,
  members: 3,
  draw: 80,
  radius: 50,
  links: { Spotify: 'https://open.spotify.com/artist/example', SoundCloud: 'javascript:alert(1)' },
  video: 'https://youtu.be/abcdefghijk',
  neighborhood: 'PRIVATE VALUE',
}
const venue = {
  ...shared,
  id: randomUUID(),
  name: 'Test Venue',
  kind: 'venue',
  time_zone: 'America/Toronto',
  age: 'All ages',
  capacity: 150,
  models: ['Flat fee'],
  equipment: ['Stage'],
}
const call = {
  ...venue,
  id: randomUUID(),
  venue_id: venue.id,
  model: 'Flat fee',
  gig_date: venue.dates[0],
  set_time: '19:00',
  amount: 200.5,
  minutes: 50,
  closed: false,
}
test('The board separates open listings, owner history and applications, with exact date filters', () => {
  const old = { ...call, closed: true, application: 'offered' }
  const rows = [old, call]
  assert.deepEqual(filterCalls(rows, null, false, { q: 'montreal', genre: 'Rock', date: call.gig_date }), [
    call,
  ])
  assert.deepEqual(filterCalls(rows, band, false, { date: '2099-03-13' }), [])
  assert.deepEqual(filterCalls(rows, venue, true, {}), rows)
  assert.deepEqual(filterCalls(rows, band, true, {}), [old])
  assert.deepEqual(filterCalls(rows, band, false, { genre: 'Jazz' }), [])
})
test('Only published bands can apply, with actual flat pay used for the score', () => {
  const page = detail(call, band, [])
  assert(page.includes('$200.50') && page.includes('80% match'))
  assert(page.includes('review-apply'))
  assert(page.includes('data-do="block"') && page.includes('data-do="report"'))
  assert(!detail({ ...call, closed: true }, band, []).includes('review-apply'))
  assert(!detail(call, venue, []).includes('review-apply'))
  assert(!detail(call, null, []).includes('review-apply'))
  assert(!detail(call, { ...band, published: false }, []).includes('review-apply'))
  assert(confirmation('offer', call, band)[1].includes(termsLink))
  assert(!posting({ ...venue, dates: [] }).includes('id="post-call"'))
})
test('Press kits escape names, allow only supported media, and omit private details', () => {
  const kit = kitPage(band, null, randomUUID())
  assert(kit.includes('&lt;Band&gt;'))
  assert(kit.includes('https://www.youtube-nocookie.com/embed/abcdefghijk'))
  assert(kit.includes(band.links.Spotify))
  assert(!kit.includes('javascript:') && !kit.includes(band.neighborhood) && !kit.includes(band.id))
  assert(kitPage(null, null, randomUUID()).includes('unavailable'))
  assert(kitPage(band, band, null, true).includes('Sharing is off'))
})
test('A login can only resume an internal press kit or call route', () => {
  for (const path of ['post', 'kit', 'press/' + randomUUID(), 'call/' + randomUUID()])
    assert.equal(listingRoute(path), path)
  for (const path of [
    'https://example.com',
    'press/invalid',
    'call/' + randomUUID() + '/more',
    'profile/secret',
  ])
    assert.equal(listingRoute(path), '')
})
