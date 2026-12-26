import {
  btn,
  link,
  icon,
  choices,
  checks,
  input,
  area,
  submit,
  e,
  empty,
  title,
  facts,
  controls,
  termsLink,
} from './ui.js'
import { dateInZone, dateLabel, sharedDates, upcoming, gear, models, pay } from './domain.js'
import { avatar, where } from './profile.js'
const label = (m) => m.person?.name || 'Unavailable profile'
const pending = (m) => m.requests.find((r) => r.status === 'pending')
export function needsReply(m, me) {
  const r = pending(m)
  return Boolean(
    me &&
    m.person &&
    m.status !== 'blocked' &&
    (r ? r.proposer !== me.id : m.status === 'pitched' && me.kind === 'venue'),
  )
}
const stamp = (r) => dateLabel(r.gig_date) + ' · ' + r.set_time.slice(0, 5)
const terms = (r) =>
  facts({
    'Gig date': dateLabel(r.gig_date),
    'Set time': r.set_time.slice(0, 5) + ' local time',
    'Time zone': r.time_zone?.replaceAll('_', ' '),
    'Set length': r.minutes + ' minutes',
    'Pay model': r.model,
    'Band pay': pay(r),
    'Venue provides': r.equipment.join(', ') || 'Nothing listed',
  })
export function offer(p, me, r, preferred) {
  const zone = r?.time_zone || me.time_zone
  const firstDay = dateInZone(zone)
  const [band, venue] = me.kind === 'band' ? [me, p] : [p, me]
  const common = sharedDates(band, venue)
  const open = upcoming(venue, firstDay)
  return `<section class="narrow">${title(r ? 'Counteroffer' : 'Booking request', p.name)}
 <p>${r ? 'Change the date or pay. Other terms stay the same.' : 'Set times use the venue’s local clock. All amounts are in USD.'}</p>
 <form class="panel" id="offer" data-open="${e(JSON.stringify(open))}" data-person="${p.id}" data-request="${r?.id || ''}">
 ${input('gig_date', 'Gig date', 'date', r?.gig_date || preferred || common[0] || open[0], `required min="${firstDay}"`)}
 ${
   open.length
     ? `<fieldset><legend>Venue dates</legend><div class="chips">${open
         .slice(0, 10)
         .map(
           (d) =>
             `<button type="button" class="secondary date-option" data-pick="${d}">${dateLabel(d)}${common.includes(d) ? ' · Both free' : ''}</button>`,
         )
         .join('')}</div></fieldset>`
     : ''
 }
 <p class="date-note"></p>
 ${
   !r
     ? `<p>${common.length ? 'Shared dates include ' + common.slice(0, 4).map(dateLabel).join(', ') : 'No shared date listed. The band can propose another.'}</p>
 <div class="two">${input('set_time', 'Set time', 'time', '20:00')}${input('minutes', 'Set length (min)', 'number', p.minutes, 'required min="1" max="1440"')}</div>
 <p>Time zone: ${e(zone?.replaceAll('_', ' '))}</p>
 ${checks('equipment', 'What the venue provides', gear, me.equipment)}
 ${choices('model', 'Pay model', me.models, me.models[0], '')}`
     : `${terms(r)}<input type="hidden" name="model" value="${e(r.model)}">`
 }
 <div id="pay"></div>
 <p class="booking-notice">If accepted, this offer may bind the band and venue. You arrange payment directly. Read the ${termsLink}.</p>
 ${submit(r ? 'Send counteroffer' : 'Send booking request', 'Send')}</form></section>`
}
export function bindPay(r) {
  const model = document.querySelector('[name="model"]'),
    box = document.querySelector('#pay')
  const dayField = document.querySelector('#offer [name=gig_date]')
  const buttons = [...document.querySelectorAll('[data-pick]')]
  function showDate() {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.pick === dayField.value))
    const dates = JSON.parse(dayField.form.dataset.open)
    document.querySelector('.date-note').textContent =
      dayField.value && !dates.includes(dayField.value)
        ? 'The venue has not listed this date. You can still propose it for approval.'
        : ''
  }
  for (const b of buttons)
    b.onclick = () => {
      dayField.value = b.dataset.pick
      showDate()
    }
  dayField.oninput = showDate
  showDate()
  bindPayFields(model, box, r)
}
export function bindPayFields(model, box, r) {
  function render() {
    const flat = model.value === models[0],
      door = model.value === models[1]
    box.innerHTML =
      (door
        ? '<input type="hidden" name="amount" value="0">'
        : input(
            'amount',
            flat ? 'Flat fee ($)' : 'Guarantee ($)',
            'number',
            r?.amount,
            'required min="0" max="9999999" step=".01"',
          )) +
      (flat
        ? ''
        : input(
            'percentage',
            'Band share of door (%)',
            'number',
            r?.percentage,
            'required min="0" max="100" step=".01"',
          )) +
      (!flat && !door ? '<p>The band receives whichever amount is higher.</p>' : '')
  }
  model.onchange = render
  render()
}
export function requestView(m, r, me) {
  const recipient = r.proposer !== me.id
  const gig = m.gigs.find((g) => g.request_id === r.id)
  return `<section class="narrow">${title('Booking request', label(m))}
 <article class="panel"><h3>${r.status === 'pending' ? (recipient ? 'Waiting for your reply' : 'Sent for review') : e(r.status)}</h3>${terms(r)}
 ${r.status === 'pending' && recipient ? `<p class="booking-notice">Accepting confirms the gig and may create a binding agreement between the band and venue. Check the date and pay first. Read the ${termsLink}.</p><div class="row">${btn('accept', 'Accept and confirm gig', 'primary', 'Check', r.id)}${link('counter/' + r.id, 'Change offer', 'secondary', 'Pencil')}${btn('decline', 'Decline', 'secondary', 'X', r.id)}</div>` : ''}
 ${r.status === 'pending' && !recipient ? '<p>Waiting for their answer. Check Matches for updates.</p>' : ''}
 ${gig ? link('gig/' + gig.id, 'View gig', 'primary', 'Ticket') : ''}
 </article>${m.status === 'matched' ? link('chat/' + m.id, 'Open chat', 'secondary', 'MessageCircle') : ''}${link('matches', 'All matches', 'quiet')}</section>`
}
export function gigView(m, g) {
  const r = m.requests.find((r) => r.id === g.request_id)
  return `<section class="narrow">${title(g.cancelled_at ? 'Cancelled gig' : 'Confirmed gig', stamp(r))}
 <article class="panel stub"><span class="ticket">${icon('Ticket', 30)}${e(g.venue_name)}</span>
 <h2>${e(g.band_name)}</h2><p>${e(g.venue_area)} · ${e(g.venue_city)} · ${e(g.age)}</p>
 ${terms(r)}<p>Agreed ${new Date(g.confirmed_at).toLocaleDateString()}. Payment is arranged directly. ${termsLink}</p>
 ${g.cancelled_at ? `<p class="danger">Cancelled by ${e(g.cancelled_by === m.band_id ? g.band_name : g.venue_name)} on ${new Date(g.cancelled_at).toLocaleDateString()}</p><p>${e(g.reason)}</p>` : ''}
 <div class="row">${m.status === 'matched' ? link('chat/' + m.id, 'Open chat', 'secondary', 'MessageCircle') : ''}
 ${g.cancelled_at ? '' : btn('calendar', 'Add to calendar', 'secondary', 'CalendarDays', g.id) + btn('cancel', 'Cancel gig', 'quiet danger', '', g.id)}</div>${g.cancelled_at ? '' : '<p class="calendar-note">Open the downloaded file in your calendar. Later changes won’t sync.</p>'}</article>${link('gigs', 'All gigs', 'quiet')}</section>`
}
export function dashboard(page, me, matches) {
  const band = me.kind === 'band',
    gigs = page === 'gigs',
    chats = page === 'chats'
  const heading = gigs ? 'Your gigs' : chats ? 'Messages' : 'Matches & offers'
  const active = matches.filter(
    (m) =>
      m.person &&
      m.status !== 'blocked' &&
      (chats ? m.status === 'matched' : m.status !== 'declined' || m.requests.length),
  )
  if (!chats) active.sort((a, b) => Number(needsReply(b, me)) - Number(needsReply(a, me)))
  const rows = gigs
    ? matches
        .flatMap((m) => m.gigs.map((g) => ({ m, g, r: m.requests.find((r) => r.id === g.request_id) })))
        .sort((a, b) => a.r.gig_date.localeCompare(b.r.gig_date))
        .map(
          ({ m, g, r }) =>
            `<a class="panel gig-card" href="#gig/${g.id}"><small>${g.cancelled_at ? 'Cancelled' : 'Confirmed'}</small><h3>${e(g.band_name)} at ${e(g.venue_name)}</h3><p>${stamp(r)} · ${pay(r)}</p></a>`,
        )
    : active.map((m) => {
        const r = pending(m)
        const status =
          m.status === 'pitched'
            ? band
              ? 'Pitch sent'
              : 'New pitch'
            : m.status === 'matched'
              ? 'Matched'
              : m.status === 'declined'
                ? 'Declined'
                : 'Booking request'
        const reply = !chats && needsReply(m, me)
        return `<article class="panel ${reply ? 'reply-needed' : ''}">
   ${reply ? '<small class="reply-label">Your reply needed</small>' : ''}
   <a href="#profile/${m.other}" class="row">${avatar(m.person)}<div><h3>${e(label(m))}</h3>${where(m.person)}</div></a><small>${status}</small>
   ${r && !chats ? `<p>${stamp(r)} · ${pay(r)}${r.proposer === me.id ? '<br>Waiting for a reply' : ''}</p>` : ''}
   <div class="row">
   ${m.status === 'pitched' && !band ? btn('match', 'Accept pitch', 'primary', 'Check', m.other) + btn('pass', 'Decline', 'secondary', '', m.other) : ''}
   ${m.status === 'matched' ? link('chat/' + m.id, 'Open chat', 'secondary', 'MessageCircle') : ''}
   ${r ? link('request/' + r.id, 'View request', 'primary', 'Ticket') : !band && !chats ? link('offer/' + m.other, 'Send booking request', 'primary', 'Ticket') : ''}</div>
   ${!chats && m.requests.length ? `<details><summary>Offer history</summary>${m.requests.map((r) => link('request/' + r.id, dateLabel(r.gig_date) + ' · ' + r.status, 'quiet')).join('')}</details>` : ''}
   </article>`
      })
  return `<section class="wrap content">${title(heading)}${page === 'matches' ? `<p>${link('calls/mine', band ? 'My applications' : 'Review open calls')}</p>` : ''}${rows.length && page === 'matches' ? '<p>Check new pitches and booking requests here. Accepting a pitch opens chat. Accepting a booking confirms a gig.</p>' : ''}${rows.length ? `<div class="grid">${rows.join('')}</div>` : empty(gigs ? 'CalendarDays' : chats ? 'MessageCircle' : 'Handshake', gigs ? 'No gigs yet' : chats ? 'No conversations yet' : 'No matches yet', gigs ? 'Accepted bookings will appear here.' : chats ? 'Chat opens once both sides agree to match.' : band ? 'Open a venue and choose Send pitch. You’ll see their reply here.' : 'Open a band and choose Send booking request. You’ll see their reply here.', link(band ? 'venues' : 'bands', band ? 'Find venues' : 'Find bands', 'primary'))}</section>`
}
export function chat(m, me) {
  const r = pending(m)
  return `<section class="narrow chat">
 <div class="row"><a class="row" href="#profile/${m.other}">${avatar(m.person)}<h2>${e(label(m))}</h2></a>${controls(m.other)}</div>
 ${r ? link('request/' + r.id, 'View request', 'quiet', 'Ticket') : me.kind === 'venue' ? link('offer/' + m.other, 'Send booking request', 'quiet', 'Ticket') : ''}
 <div class="thread" id="thread" role="log" aria-live="polite"></div>
 <form id="send"><p class="error" role="alert"></p><div class="composer"><input autocomplete="off" maxlength="2000" name="body" required aria-label="Message" placeholder="Write a message"><button type="submit" class="primary" aria-label="Send message">${icon('Send')}</button></div></form></section>`
}
export function bubbles(rows, me) {
  return (
    rows
      .map(
        (r) =>
          `<div class="bubble ${r.sender_id === me.id ? 'mine' : ''}"><div>${e(r.body)}</div><time>${new Date(r.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></div>`,
      )
      .join('') ||
    empty('MessageCircle', 'You matched', 'You can now discuss a show. Keep personal details private.')
  )
}
