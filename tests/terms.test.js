import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { TERMS_VERSION } from '../config.js'
import { info, termsText, termsDownload, termsPage } from '../src/info.js'
import { termsLink, footer } from '../src/ui.js'
import { offer, requestView, gigView } from '../src/booking.js'

test('public and in-app Terms use the same dated text and have a working download', async () => {
  const page = await readFile('docs/terms.html', 'utf8')
  const download = await readFile('docs/' + termsDownload, 'utf8')
  assert(page.includes(termsPage(true)))
  assert(!page.includes('<script'))
  assert(page.includes('datetime="' + TERMS_VERSION + '"'))
  assert(page.includes('href="' + termsDownload + '" download'))
  assert.equal(download, termsText())
  assert(download.includes('Effective ' + TERMS_VERSION))
  assert(footer().includes(termsLink))
  for (const html of [page, info('terms')]) {
    const sections = Array.from(html.matchAll(/<article><h2>(.*?)<\/h2><p>(.*?)<\/p><\/article>/g))
    assert.equal(sections.length, 10)
    assert(sections.some((s) => s[1] === 'Availability and liability'))
    for (const [, heading, text] of sections)
      assert(download.includes(heading + '\n' + text.replaceAll('&amp;', '&')))
  }
})
test('both parties can read the Terms before sending, countering or accepting', () => {
  const venue = {
    id: 'v',
    name: 'Venue',
    kind: 'venue',
    dates: [],
    time_zone: 'America/Chicago',
    models: ['Flat fee'],
    equipment: [],
  }
  const band = { id: 'b', name: 'Band', kind: 'band', dates: [], minutes: 40 }
  const r = {
    id: 'r',
    proposer: 'v',
    status: 'pending',
    gig_date: '2099-01-01',
    set_time: '19:00',
    minutes: 40,
    amount: 350,
    model: 'Flat fee',
    time_zone: venue.time_zone,
    equipment: [],
  }
  const match = { requests: [r], gigs: [], person: venue }
  for (const html of [offer(band, venue), offer(venue, band, r), requestView(match, r, band)]) {
    assert(html.includes(termsLink))
    assert(
      html.indexOf(termsLink) <
        html.indexOf(html.includes('data-do="accept"') ? 'data-do="accept"' : 'type="submit"'),
    )
  }
  assert(gigView(match, { request_id: r.id, confirmed_at: '2098-12-12' }).includes(termsLink))
})
