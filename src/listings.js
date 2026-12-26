import {
  btn,
  link,
  e,
  icon,
  facts,
  controls,
  choices,
  input,
  checks,
  title,
  submit,
  termsLink,
  name,
} from './ui.js'
import { genres, dateLabel, pay, upcoming, fit, musicURL, services, embed, normalize } from './domain.js'
import { money, score } from './profile.js'
import { bindPayFields } from './booking.js'

export const validKey = (key) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(key)
export const listingRoute = (s) => {
  const [page, key, ...extra] = (s || '').split('/')
  return !extra.length &&
    ((['call', 'press'].includes(page) && validKey(key)) || (['post', 'kit'].includes(page) && !key))
    ? s
    : ''
}
const back = (route, text) => `<div>${link(route, text, 'quiet', 'ChevronLeft')}</div>`
const zone = (c) => e(c.time_zone.replaceAll('_', ' '))
const stamp = (c) => dateLabel(c.gig_date) + ' · ' + c.set_time.slice(0, 5)
const copy = (path) => btn('copy-url', 'Copy link', 'secondary', 'Copy', path)
const gear = (c) => c.equipment.join(', ') || 'No equipment listed'
const manager = (me) => (me?.kind === 'band' ? 'My applications' : 'My calls')
const guest = (kind, text) =>
  `<div class="row join-here">${link('signup/' + kind, text, 'primary') + link('login', 'Log in', 'secondary')}</div>`
const finish = (role) =>
  `<section class="narrow">${title('Publish your ' + role + ' profile first')}<p>Your profile gives people the details they need to book a show.</p><div class="join-here">${link('edit', 'Complete my profile', 'primary')}</div></section>`

export function board(me, mine) {
  const venue = me?.kind === 'venue'
  return `<section class="wrap bill-board">
  ${back('home', 'Directory')}
  <div class="board-title"><div><h1>Open calls</h1>
   <p>${venue ? 'List a set you need to fill. Review the bands that apply.' : 'Find a date that works and apply with your band profile.'}</p></div>
   <div class="row">${!me || venue ? link('post', 'Post an open call', 'primary', 'Plus') : link('kit', 'My press kit', 'secondary', 'Music2')}</div>
  </div>
  ${me ? `<nav class="board-nav">${link('calls', 'All open calls', mine ? '' : 'current') + link('calls/mine', manager(me), mine ? 'current' : '')}</nav>` : ''}
  <form id="find-calls" role="search">
    <label class="searchbox">${icon('Search')}<input name="q" aria-label="Search venue or city" placeholder="Search venue or city" type="search"></label>
    <label class="searchbox"><select name="genre" aria-label="Genre"><option value="">All genres</option>${genres.map((g) => `<option>${e(g)}</option>`).join('')}</select></label>
    <label class="searchbox date">${icon('CalendarDays', 17)}<span>Any date</span><input type="date" aria-label="Date" name="date"></label>
    ${btn('reset-calls', 'Clear', 'quiet')}
  </form>
  <div id="call-results" aria-live="polite"></div></section>`
}
export function filterCalls(rows, me, mine, f) {
  return rows.filter(
    (c) =>
      (mine ? (me?.kind === 'band' ? c.application : me && c.venue_id === me.id) : !c.closed) &&
      (!f.date || c.gig_date === f.date) &&
      (!f.genre || c.genres.includes(f.genre)) &&
      (!f.q || normalize(c.name + ' ' + c.city).includes(normalize(f.q))),
  )
}
function label(c, me) {
  if (c.closed) return 'Closed'
  if (me && c.venue_id === me.id) return c.waiting ? c.waiting + ' to review' : 'Your call'
  return { applied: 'Applied', offered: 'Offer sent', passed: 'Declined' }[c.application] || ''
}
function ticket(c, me) {
  const status = label(c, me)
  const d = new Date(c.gig_date + 'T12:00')
  return `<a class="call-row" href="#call/${c.id}">
    <time datetime="${c.gig_date}"><span>${d.toLocaleDateString('en-US', { month: 'short' })}</span><b>${d.getDate()}</b><span>${d.getFullYear()}</span></time>
    <div class="call-who">${status ? `<small>${e(status)}</small>` : ''}<h2>${e(c.name)}</h2><p>${e(c.city)} · ${e(c.age)}</p></div>
    <div class="call-terms"><strong>${e(c.genres.join(' / '))}</strong><p>${d.toLocaleDateString('en-US', { weekday: 'short' })} · ${c.set_time.slice(0, 5)} local · ${c.minutes} min</p></div>
    <div class="call-pay"><strong>${pay(c)}</strong><p>${e(c.model)}</p></div>${icon('ArrowRight', 23)}</a>`
}
export function bindBoard(rows, me, mine, state = {}) {
  const f = document.querySelector('#find-calls')
  const out = document.querySelector('#call-results')
  for (const [key, value] of Object.entries(state)) f.elements[key].value = value
  const show = () => {
    const filters = Object.fromEntries(new FormData(f))
    Object.assign(state, filters)
    f.querySelector('.date').classList.toggle('filled', !!filters.date)
    const filtered = filterCalls(rows, me, mine, filters)
    const active = Object.values(filters).some(Boolean)
    const applied = mine && me.kind === 'band'
    const top = active
      ? 'No calls match these filters'
      : applied
        ? 'No applications yet'
        : mine
          ? 'You haven’t posted a call yet'
          : 'No open calls right now'
    const sub = active
      ? 'Try another date or city.'
      : applied
        ? 'Pick an open set and apply with your profile.'
        : !me
          ? 'In a band? Put your live video, music and open dates on one page to send to venues.'
          : me.kind === 'band'
            ? 'You can still pitch venues directly.'
            : 'Got a slot to fill? Pick a date, set the pay and invite bands to apply.'
    const action = active
      ? btn('reset-calls', 'Clear filters', 'secondary')
      : applied
        ? link('calls', 'Find an open call', 'secondary')
        : !me
          ? link('kit', 'Make a press kit', 'secondary', 'Music2')
          : me.kind === 'band'
            ? link('venues', 'Browse venues', 'secondary')
            : link('post', 'Post a date', 'secondary', 'CalendarDays')
    out.innerHTML = filtered.length
      ? filtered.map((c) => ticket(c, me)).join('')
      : `<div class="call-empty"><img src="case.svg" alt="" width="138" height="98"><div><h2>${top}</h2><p>${sub}</p>${action}</div></div>`
  }
  f.oninput = show
  f.onsubmit = (ev) => {
    ev.preventDefault()
    show()
  }
  f.closest('section').addEventListener('click', (ev) => {
    if (ev.target.closest('[data-do="reset-calls"]')) {
      f.reset()
      show()
    }
  })
  show()
}
export function posting(me) {
  if (!me)
    return `<section class="narrow">${back('calls', 'Open calls') + title('Post an open call')}<p>Sign in with a venue profile to list your date, set time and pay.</p>${guest('venue', 'Create a venue account')}</section>`
  if (me.kind !== 'venue')
    return `<section class="narrow">${title('Venues post open calls')}${link('calls', 'Find a set for your band', 'primary')}</section>`
  if (!me.published) return finish('venue')
  const dates = upcoming(me)
  return `<section class="narrow">${back('calls', 'Open calls') + title('Post an open call', me.name)}
 ${
   !dates.length
     ? `<p>Pick at least one open date on your venue calendar first.</p><div class="join-here">${link('edit/dates', 'Add open dates', 'primary', 'CalendarDays')}</div>`
     : `
 <form id="post-call" class="panel">
 <label>Open date<select name="gig_date" required>${dates.map((d) => `<option value="${d}">${dateLabel(d)}</option>`).join('')}</select></label>
 <p class="join-here">${link('edit/dates', 'Add another date')} · Times in ${zone(me)}</p>
 <div class="two">${input('set_time', 'Set time', 'time', '20:00') + input('minutes', 'Set length (min)', 'number', 45, 'required min="1" max="1440"')}</div>
 ${checks('genres', 'Genres for this set', me.genres, me.genres)}
 ${choices('model', 'Pay model', me.models, me.models[0], '')}
 <div id="pay"></div>
 ${facts({ 'Venue provides': gear(me), 'Age policy': me.age, Capacity: me.capacity })}
 <p>Anyone can see the venue, set details and pay in USD. Applications are private. Removing the date closes this call. Posting does not confirm a gig.</p>
 ${submit('Publish call', 'Plus')}</form>`
 }</section>`
}
export function bindPosting() {
  const f = document.querySelector('#post-call')
  if (f) bindPayFields(f.elements.model, f.querySelector('#pay'))
}
function applicants(c, rows) {
  const list = rows.filter((r) => r.band)
  return `<section class="applicants"><div class="between"><h2>Applications</h2>${btn('reload', 'Refresh', 'quiet')}</div>
 ${
   list.length
     ? list
         .map(
           (a) => `<article class="applicant">
 <small>${{ applied: c.closed ? 'Closed' : 'To review', offered: 'Offer sent', passed: 'Declined' }[a.status]}</small>
 <h3>${e(a.band.name)}</h3><p>${e(a.band.city)} · ${e(a.band.genres.join(', '))} · Draws ${a.band.draw}</p>
 <div class="row">${link('profile/' + a.band.id + '/call/' + c.id, 'View band', 'secondary')}
 ${
   a.request_id
     ? link('request/' + a.request_id, 'View request', 'primary')
     : a.status === 'applied' && !c.closed
       ? btn('review-offer', 'Send booking request', 'primary', 'Ticket', a.band.id) +
         btn('review-pass', 'Pass', 'quiet', '', a.band.id)
       : ''
 }</div></article>`,
         )
         .join('')
     : '<p>No applications yet.</p>'
 }</section>`
}
function bandAction(c, me) {
  if (!me) return guest('band', 'Join as a band to apply')
  if (me.kind !== 'band') return ''
  if (!me.published)
    return `<div class="join-here">${link('edit', 'Finish profile to apply', 'primary')}</div>`
  if (c.application === 'applied')
    return `<p>${c.closed ? 'This call has closed.' : 'Your application is with the venue.'}</p><div>${btn('review-withdraw', 'Withdraw application', 'secondary')}</div>`
  if (c.application === 'offered')
    return link('request/' + c.request_id, 'View booking request', 'primary', 'Ticket')
  if (c.application === 'passed') return '<p>The venue passed on this application.</p>'
  if (c.closed) return ''
  return `<p>${!me.dates.includes(c.gig_date) ? 'This date is missing from your calendar. Make sure you’re free. ' : ''}Applying shares your band profile. You can review any offer before you commit.</p>
 <div>${btn('review-apply', 'Apply for this set', 'primary', 'Send')}</div>`
}
export function detail(c, me, rows) {
  if (!c)
    return `<section class="narrow">${title('This call is unavailable')}<p>It may have closed or been removed.</p>${link('calls', 'Browse open calls', 'primary')}</section>`
  const owner = me && c.venue_id === me.id
  const flat = c.model === 'Flat fee'
  const room = { ...c, kind: 'venue', dates: [c.gig_date] }
  if (flat) room.low = room.high = Number(c.amount)
  const match = me?.kind === 'band' && me.published ? fit(me, room, c.gig_date) : null
  return `<section class="narrow show-detail">${back(owner || c.application ? 'calls/mine' : 'calls', owner || c.application ? manager(me) : 'Open calls')}
 <article class="set-sheet">
 ${title(c.name, c.closed ? 'Closed' : stamp(c))}
 ${c.closed ? `<b>${stamp(c)}</b>` : ''}
 <p>${e(c.city)} · ${e(c.age)} · ${c.capacity} capacity</p>
 ${facts({ Genres: c.genres.join(', '), 'Set length': c.minutes + ' min', 'Venue time': c.time_zone.replaceAll('_', ' '), [c.model]: pay(c), Provided: gear(c) })}
 </article>
 ${
   owner
     ? `<div class="row">${c.closed ? '' : copy('call/' + c.id) + btn('review-close', 'Close call', 'quiet danger')}</div>${applicants(c, rows)}`
     : `${bandAction(c, me)}
 ${match ? `<div>${score(match, true)}${flat ? '' : '<p class="score-note">For door deals the score uses the venue’s usual budget. Check the split above.</p>'}</div>` : ''}
 <div class="row">${me ? link('profile/' + c.venue_id + '/call/' + c.id, 'Venue profile', 'secondary') : ''}${!c.closed ? copy('call/' + c.id) : ''}</div>
 ${me ? controls(c.venue_id) : safety()}`
 }
 </section>`
}
function safety() {
  return `<p class="join-here">${link('login', 'Log in to report or block')} · ${link('contact', 'Contact support')}</p>`
}
export function confirmation(op, c, band) {
  const labels = {
    apply: [
      'Apply as a band',
      'The venue will see your band profile. You can withdraw before review.',
      'Send application',
    ],
    withdraw: ['Withdraw application?', 'This removes your application from the venue’s list.', 'Withdraw'],
    pass: ['Pass on this band?', 'The band will see that you declined.', 'Decline application'],
    close: [
      'Close this call?',
      'This stops new applications and hides the public link. Existing offers and confirmed gigs stay in place.',
      'Close call',
    ],
    offer: [
      'Send booking request?',
      'If accepted, this offer may bind you and the band. You arrange payment directly. Read the ' +
        termsLink +
        '.',
      'Send request',
    ],
  }
  const [heading, explain, action] = labels[op]
  return [
    heading,
    `<form id="call-confirm" data-id="${c.id}" data-op="${op}" data-band="${band?.id || ''}">
 <h3>${e(band?.name || c.name)}</h3><p>${stamp(c)} · ${zone(c)}<br>${c.minutes} min · ${pay(c)}<br>${e(gear(c))}</p><p>${explain}</p>
 ${submit(action)}${btn('close', 'Go back', 'quiet')}</form>`,
  ]
}

function kitContent(p) {
  const dates = upcoming(p)
  const media = Object.keys(services).filter((k) => musicURL(k, p.links?.[k]))
  const clip = embed(p.video)
  return `<article class="press-sheet">
    <div class="kit-cover">
     <div class="kit-mast"><strong>${name}</strong><span>Band press kit</span></div>
     <h1>${e(p.name)}</h1>
     <div class="kit-line"><b>${e(p.genres.join(' / '))}</b><span>${e(p.city)}</span></div>
    </div>
    <div class="kit-body">
     ${
       media.length || clip
         ? `<section class="kit-music"><h2>${clip ? 'Live performance' : 'Listen'}</h2>
      ${clip ? `<iframe src="${clip}" title="Live performance" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><a class="media-link" target="_blank" rel="noopener noreferrer" href="${e(musicURL('YouTube', p.video))}">Watch on YouTube</a>` : ''}
      <div class="row">${media.map((k) => `<a target="_blank" rel="noopener noreferrer" class="media-link" href="${e(musicURL(k, p.links[k]))}">${icon('Headphones', 17)}${e(k)}</a>`).join('')}</div>
     </section>`
         : ''
     }
     <section><h2>Live set</h2>${facts({ Members: p.members, 'Set length': p.minutes + ' min', 'Typical draw': p.draw + ' people', 'Travel radius': p.radius + ' miles', 'Fee range': money(p) })}</section>
     <section><h2>Stage needs</h2>${facts({ Sound: p.pa, Backline: p.backline || 'None listed' })}</section>
     <section class="kit-dates"><h2>Available dates</h2>${dates.length ? `<ul>${dates.map((d) => `<li>${dateLabel(d)}</li>`).join('')}</ul>` : '<p>No upcoming dates listed.</p>'}</section>
    </div></article>`
}
export function kitPage(p, me, token, manage = false) {
  if (manage && !me)
    return `<section class="narrow kit-entry">${back('calls', 'Open calls')}
  <div class="kit-cover"><div class="kit-mast"><strong>${name}</strong><span>For bands</span></div><h1>Press kit</h1><div class="kit-line"><b>One link for your next show</b></div></div>
  <p>Send venues your live video, music links, fee range, stage needs and open dates. Your kit stays up to date when you edit your band profile.</p>
  <p>Preview the page first. You choose when to share and can turn the link off any time.</p>
  ${guest('band', 'Create a band account')}</section>`
  if (manage && me?.kind !== 'band')
    return `<section class="narrow">${title('Press kits are for bands') + link('bands', 'Find bands', 'primary')}</section>`
  if (manage && !me.published) return finish('band')
  if (!p)
    return `<section class="narrow">${title('This press kit is unavailable')}<p>The band may have turned off sharing.</p>${link('home', 'Open directory', 'primary')}</section>`
  const owner = me?.id && me.id === p.id
  const media = embed(p.video) || Object.keys(services).some((k) => musicURL(k, p.links?.[k]))
  const path = 'press/' + token
  return `<section class="press-wrap">
 ${
   manage
     ? `<div class="kit-tools">${back('account', 'My account')}<h2>My press kit</h2>
 <p>${token ? 'Sharing is on. Anyone with the link can see this page and future profile edits.' : 'Sharing is off. Preview what someone with the link will see. Edits to your profile update the kit.'}</p>
 ${media ? '' : '<p>Add music or a live video in your profile to let bookers hear your set.</p>'}
 <div class="row">${token ? copy(path) + link(path, 'View shared page', 'secondary') + btn('revoke-kit', 'Turn off link', 'quiet danger') : btn('publish-kit', 'Turn on sharing', 'primary', 'Copy')}
 ${link('edit', 'Edit profile', 'quiet', 'Pencil')}</div></div>`
     : ''
 }
 ${kitContent(p)}
 ${token ? `<p class="print-link">Booking and current availability · <a href="#${path}"></a></p>` : ''}
 <div class="kit-actions">
 ${
   !manage && !owner
     ? `<div><h2>Book ${e(p.name)}</h2>
 ${!me ? guest('venue', 'Join as a venue') : me.kind === 'venue' ? `<div class="row join-here">${me.published ? link('offer/' + p.id, 'Send booking request', 'primary', 'Ticket') : link('edit', 'Finish profile to book', 'primary')}${link('profile/' + p.id, 'View band', 'secondary')}</div>` : link('profile/' + p.id, 'View band', 'secondary')}</div>`
     : ''
 }
 <div class="row">${!manage ? copy(path) : ''}${btn('print-kit', 'Print or save PDF', 'secondary', 'Printer')}${!manage && owner ? link('kit', 'Manage link', 'quiet') : ''}</div>
 ${!owner ? (me ? controls(p.id) : safety()) : ''}
 </div></section>`
}
