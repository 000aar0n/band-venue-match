import { choices, input, checks, submit, title, btn, link, icon, e, facts, tags, controls } from './ui.js'
import {
  genres,
  gear,
  models,
  nights,
  services,
  upcoming,
  dateInZone,
  today,
  dateLabel,
  musicURL,
  normalize,
  embed,
  fit,
} from './domain.js'
import * as api from './data.js'
export const money = (p) => ' $' + p.low.toLocaleString() + ' to $' + p.high.toLocaleString()
export const avatar = (p) => {
  const initials = p.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase()
  return `<span class="avatar" aria-hidden="true">${e(initials)}</span>`
}
export const where = (p) => `<span class="place">${icon('MapPin', 16)}${e(p.city)}</span>`
export const score = (m, short = false) => {
  if (!m) return ''
  const top = m.reasons.concat(m.missing).slice(0, 3)
  return `<div class="reasons"><b>${m.score}% match</b>${top.map((t) => `<span>${icon(m.reasons.includes(t) ? 'Check' : 'CircleAlert', 15)}${e(t)}</span>`).join('')}</div>
 <details class="breakdown" ${short ? '' : 'open'}><summary>How this score works</summary>
 ${m.breakdown.map(({ label, earned, max, rule, reason }) => `<div><strong>${label} <span>${earned} / ${max}</span></strong><p>${e(reason)}. ${e(rule)}</p></div>`).join('')}
 <p>A score estimates fit. Chat opens only when both sides agree. ${link('how', 'How to match')}</p></details>`
}
function dateList(p, selected = '', full = false) {
  const open = upcoming(p)
  const show = selected && open.includes(selected) ? [selected, ...open.filter((d) => d !== selected)] : open
  const formatted = show.map(
    (d) => `<time datetime="${d}" ${selected === d ? 'class="picked-day"' : ''}>${dateLabel(d)}</time>`,
  )
  return `<div class="date-list"><strong>${icon('CalendarDays', 17)}${p.kind === 'band' ? 'Available dates' : 'Open dates'}</strong>
 ${formatted.length ? formatted.slice(0, full ? 10 : 2).join('') : '<span>No upcoming dates listed</span>'}
 ${formatted.length > (full ? 10 : 2) ? `<details><summary>More dates</summary>${formatted.slice(full ? 10 : 2).join('')}</details>` : ''}
 ${p.kind === 'venue' && p.nights?.length ? `<span>Preferred days · ${e(p.nights.join(', '))}</span>` : ''}</div>`
}
export const saveButton = (id, saved) =>
  `<button type="button" class="save-profile" data-do="save-listing" aria-pressed="${!!saved}" data-value="${id}">${icon('Heart', 18)}${saved ? 'Saved' : 'Save'}</button>`
export const card = (p, me, date, saved = false, fromSaved = false) => {
  const match = fit(me, p, date),
    own = me && me.id === p.id,
    band = p.kind === 'band'
  const path = me ? 'profile/' + p.id + (fromSaved ? '/saved' : '') : 'signup/' + (band ? 'venue' : 'band')
  const action = own ? 'View my profile' : me ? 'View profile' : 'Join to see match'
  const photo = p.photos?.length ? `<div class="room" data-photo="${p.id}"></div>` : ''
  return `<article class="panel card">
  ${photo}
  <div class="listing-summary">
   ${own ? '<small>Your listing</small>' : ''}
   <div class="row">${avatar(p)}<div><h3>${me ? link(path, p.name) : e(p.name)}</h3>${where(p)}</div></div>
   ${tags(p.genres)}
   <p>${band ? 'Draws ' + p.draw + ' · ' + p.minutes + ' min' : p.capacity + ' capacity · ' + e(p.age)}<br>${band ? 'Fee' : 'Budget'} ·${money(p)}</p>
  </div>
  ${dateList(p, date)}
  <div class="listing-next">
   ${score(match, true)}
   <div class="card-actions">${link(path, action, me ? 'primary' : 'secondary')}${me && me.kind !== p.kind ? saveButton(p.id, saved) : ''}</div>
  </div>
  </article>`
}
export async function loadPictures(target, p, one = false) {
  const urls = await api.photos(p)
  target.innerHTML = urls
    .slice(0, one ? 1 : 6)
    .map((url) => `<img src="${e(url)}" alt="Room at ${e(p.name)}" loading="lazy">`)
    .join('')
}
export function profileView(p, me, m, date, saved = false, fromSaved = false, callId = null) {
  const band = p.kind === 'band',
    own = p.id === me.id
  const pending = m?.requests.find((r) => r.status === 'pending')
  const base = { Genres: p.genres.join(', '), [band ? 'Fee' : 'Budget']: money(p) }
  const details = band
    ? {
        ...base,
        Members: p.members,
        'Typical draw': p.draw + ' people',
        'Set length': p.minutes + ' minutes',
        Travel: p.radius + ' miles',
        Sound: p.pa,
        Backline: p.backline || 'No needs listed',
      }
    : {
        ...base,
        Capacity: p.capacity,
        'Venue provides': p.equipment.join(', ') || 'No equipment',
        Pay: p.models.join(', '),
        'Age policy': p.age,
      }
  const urls = Object.keys(services).filter((s) => musicURL(s, p.links[s]))
  const video = embed(p.video)
  let actions = ''
  if (own)
    actions =
      link('edit', 'Edit profile', 'primary', 'Pencil') +
      (band
        ? link('kit', 'My press kit', 'secondary', 'Music2')
        : link('post', 'Post an open call', 'secondary', 'Plus'))
  else if (me.kind !== p.kind) {
    if (!me.published) actions = link('edit', 'Complete your profile', 'primary')
    else {
      if (m?.status === 'matched') actions += link('chat/' + m.id, 'Message', 'secondary', 'MessageCircle')
      if (pending) actions += link('request/' + pending.id, 'View request', 'primary', 'Ticket')
      else if (band) {
        if (m?.status === 'pitched')
          actions +=
            btn('match', 'Accept pitch', 'primary', 'Check', p.id) +
            btn('pass', 'Decline', 'secondary', '', p.id)
        actions += link(
          'offer/' + p.id + (date ? '/' + date : ''),
          'Send booking request',
          'primary',
          'CalendarDays',
        )
      } else if (m?.status === 'pitched') actions += link('matches', 'Pitch sent', 'secondary', 'Check')
      else if (m?.status !== 'matched') actions += btn('pitch', 'Send pitch', 'primary', 'Send', p.id)
    }
  }
  if (me.kind !== p.kind) actions += saveButton(p.id, saved)
  return `<section class="narrow listing-detail"><div class="return-link">${callId ? link('call/' + callId, 'Back to open call', 'quiet', 'ChevronLeft') : link(fromSaved ? 'saved' : p.kind + 's', fromSaved ? 'Back to saved' : 'Back to ' + p.kind + 's', 'quiet', 'ChevronLeft')}</div>${title(p.name, p.kind)}<p>${e(p.neighborhood)} · ${e(p.city)}</p>
 ${!own && me.published && me.kind !== p.kind && !pending && m?.status !== 'matched' ? `<p>${band ? 'Send the date and pay you have in mind. The band can accept, decline or suggest a change.' : m?.status === 'pitched' ? 'You’ve sent a pitch. Check Matches for a reply.' : 'A pitch tells this venue you’d like to play here. If they say yes, you can message each other.'}</p>` : ''}
 <div class="row">${actions}</div>${date ? '<p class="saved-day">Selected date · ' + dateLabel(date) + '</p>' : ''}${dateList(p, date, true)}${score(fit(me, p, date), true)}
 <div class="gallery" id="pictures"></div>
 <article class="panel">${facts(details)}
 ${urls.length ? `<div class="row">${urls.map((s) => `<a class="secondary" target="_blank" rel="noopener noreferrer" href="${e(musicURL(s, p.links[s]))}">${icon('Music2')}${s}</a>`).join('')}</div>` : ''}
 ${video ? `<h3>Live performance</h3><iframe title="Live performance" loading="lazy" allowfullscreen src="${video}" referrerpolicy="strict-origin-when-cross-origin"></iframe>` : ''}</article>
 ${own ? '' : controls(p.id)}</section>`
}
const numeric = (name, label, p, min = 0, max = 10000000) =>
  input(name, label, 'number', p[name], `required min="${min}" max="${max}"`)
const stepNames = ['Basics', 'Show details', 'Dates', 'Review']
function photoFields(p) {
  return `<div id="pictures" class="gallery"></div>
 ${
   p.photos.length
     ? checks(
         'remove',
         'Choose any photos to remove',
         p.photos.map((_, i) => 'Photo ' + (i + 1)),
       )
     : ''
 }`
}
export function editor(p) {
  const band = p.kind === 'band'
  const location = `<div class="city">${input('city', 'City', 'text', p.city, 'required autocomplete="off" placeholder="Type your city and choose a result"')}<div id="localities"></div></div>`
  const label = band ? 'band' : 'venue'
  return `<section class="narrow setup">
    ${
      p.published
        ? title('Edit your profile', p.kind)
        : `<div class="setup-progress"><div class="between"><small>${label} profile</small><span id="step-number"></span></div>
    <ol>${stepNames.map((t) => `<li>${t}</li>`).join('')}</ol></div>`
    }
    <form id="edit" novalidate>
    <section data-section="0">
      <h2 tabindex="-1">${p.published ? 'Basics' : 'Tell us about your ' + label}</h2>
      <p>Choose a city from the list. Use your neighborhood only. Never enter a home address.</p>
      ${input('name', band ? 'Band name' : 'Venue name', 'text', p.name, 'required maxlength="80"')}
      ${location}
      ${input('neighborhood', 'Neighborhood', 'text', p.neighborhood, 'required maxlength="64" autocomplete="off"')}
      ${checks('genres', band ? 'What do you play? Pick one or more.' : 'What music do you book? Pick one or more.', genres, p.genres)}
    </section>
    <section data-section="1">
      <h2 tabindex="-1">${band ? 'Your live show' : 'Your room'}</h2>
      ${
        band
          ? `<div class="two">${numeric('members', 'Band members', p, 1, 1000)}${numeric('minutes', 'Set length (minutes)', p, 1, 1440)}</div>
      ${numeric('draw', 'How many fans do you usually bring?', p, 0, 1000000)}
      ${numeric('radius', 'How far will you travel (miles)?', p, 0, 25000)}`
          : `<div class="two">${numeric('capacity', 'Room capacity', p, 1, 1000000)}${choices('age', 'Age policy', ['All ages', '18+', '21+'], p.age)}</div>`
      }
      <fieldset><legend>${band ? 'What do you charge per show?' : 'What can you pay per show?'}</legend>
      <p>Use US dollars. For a fixed amount, enter it twice.</p>
      <div class="two">${numeric('low', 'Minimum ($)', p)}${numeric('high', 'Maximum ($)', p)}</div></fieldset>
      ${
        band
          ? `<label>Who supplies the sound system?<select required name="pa"><option value="">Choose one</option>
      <option value="Needs PA" ${p.pa === 'Needs PA' ? 'selected' : ''}>We need the venue’s PA</option>
      <option value="Brings PA" ${p.pa === 'Brings PA' ? 'selected' : ''}>We bring our own PA</option></select></label>
      ${input('backline', 'Other equipment you need (optional)', 'text', p.backline, 'maxlength="300" placeholder="Drum kit, amps or other gear"')}`
          : `${checks('models', 'How do you pay bands?', models, p.models)}
      <details class="explain"><summary>What do these options mean?</summary><p><b>Flat fee</b> pays a fixed amount. <b>Door split</b> pays a share of ticket sales. <b>Guarantee versus door</b> pays the higher of the fixed amount or the share.</p></details>
      ${checks('equipment', 'What do you provide? (optional)', gear, p.equipment)}
      <p>PA means a sound system. Backline includes gear like amps and drums.</p>`
      }
    </section>
    <section data-section="2" id="availability">
      <h2 tabindex="-1">${band ? 'When can you play?' : 'Open dates'}</h2>
      <p>Tap any date ${band ? 'you can play' : 'you can host a gig'}. Tap again to remove it. You can add more later.</p>
      <div id="calendar"></div>
      ${band ? '' : checks('nights', 'Preferred weekdays (optional)', nights, p.nights) + '<p>These show your usual schedule. Only dates you choose above count for matching.</p>'}
      ${
        band
          ? `<details class="extras" ${p.video || Object.keys(p.links).length ? 'open' : ''}><summary>Add music or video (optional)</summary>
        <div><p>Paste links from any services you use.</p>
        ${Object.keys(services)
          .map((s) => input(s, s, 'url', p.links[s], 'maxlength="500" placeholder="https://"'))
          .join('')}
        ${input('video', 'Live performance on YouTube', 'url', p.video, 'maxlength="512" placeholder="https://youtu.be/..."')}</div></details>`
          : `<details class="extras" ${p.photos.length ? 'open' : ''}><summary>Room and stage photos (optional)</summary>
        <div><p>Add up to six JPG, PNG or WebP photos, 5 MB each. Keep private details out of view.</p>
        <div id="existing">${photoFields(p)}</div>
        <label>Add photos<input name="photos" type="file" multiple accept="image/webp,image/jpeg,image/png"></label></div></details>`
      }
    </section>
    ${
      p.published
        ? ''
        : `<section data-section="3"><h2 tabindex="-1">Ready to publish?</h2>
      <p>Check your details. Use Back to change anything.</p>
      <div id="review"></div></section>`
    }
    <p class="save-help" id="save-help" aria-live="polite"></p>
    <div class="publish-bar">
    ${p.published ? link('account', 'Cancel', 'quiet') : '<button type="button" id="previous" class="secondary">Back</button>'}
    ${submit(p.published ? 'Save changes' : 'Next', 'Check')}</div></form></section>`
}
function review(p) {
  const band = p.kind === 'band'
  return `<article class="sheet">
 <h3>${e(p.name)}</h3><p>${e(p.neighborhood)} · ${e(p.city)}</p>
 ${tags(p.genres)}
 ${dateList(p, '', true)}
 ${facts({
   [band ? 'Fee per show' : 'Budget']: money(p),
   ...(band
     ? {
         'Band members': p.members,
         'Fans per show': p.draw,
         Travel: p.radius + ' miles',
         'Set length': p.minutes + ' minutes',
         'Sound system': p.pa,
         'Other gear': p.backline || 'None listed',
         'Music links': Object.keys(p.links).join(', ') || 'None yet',
         'Live video': p.video ? 'Added' : 'None yet',
       }
     : {
         Capacity: p.capacity,
         'Age policy': p.age,
         Payment: p.models.join(', '),
         Equipment: p.equipment.join(', ') || 'None listed',
         Photos: p.photos.length,
       }),
 })}</article>`
}
export async function citySearch(q, target, choose) {
  target.replaceChildren()
  if (!q.trim()) return
  const cities = await api.locations(),
    key = normalize(q)
  if (target.previousElementSibling.querySelector('input').value !== q) return
  target.replaceChildren()
  const found = []
  for (const row of cities) {
    if (normalize(row[0]).startsWith(key)) found.push(row)
    if (found.length === 8) break
  }
  if (!found.length) target.innerHTML = '<p>Try the nearest larger city.</p>'
  found.forEach((row) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = row[0]
    b.onclick = () => {
      choose(row)
      target.replaceChildren()
    }
    target.append(b)
  })
}
export function bindEditor(p) {
  const form = document.getElementById('edit'),
    band = p.kind === 'band'
  let selected = p.city ? [p.city, p.lat, p.lon, p.time_zone] : null
  const city = form.elements.city
  city.oninput = () => {
    selected = null
    citySearch(city.value, document.getElementById('localities'), (r) => {
      selected = r
      city.value = r[0]
      draw()
    }).catch((err) => (form.querySelector('.error').textContent = err.message))
  }
  city.onkeydown = (ev) => {
    if (ev.key === 'Enter' && !selected) {
      ev.preventDefault()
      const choices = form.querySelectorAll('#localities button')
      if (choices.length === 1) choices[0].click()
      else choices[0]?.focus()
    }
  }
  const currentDate = () => dateInZone(selected?.[3])
  const dates = new Set(upcoming(p))
  const month = new Date(currentDate() + 'T12:00')
  month.setDate(1)
  function draw() {
    const start = currentDate()
    const cal = document.getElementById('calendar'),
      year = month.getFullYear(),
      m = month.getMonth()
    let html = `<div class="cal-head"><button type="button" aria-label="Previous month">${icon('ChevronLeft')}</button><strong>${month.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</strong><button type="button" aria-label="Next month">${icon('ChevronRight')}</button></div><div class="days">${nights.map((n) => '<span>' + n + '</span>').join('')}${'<span></span>'.repeat(month.getDay())}`
    for (let i = 1; i <= new Date(year, m + 1, 0).getDate(); i++) {
      const d = today(new Date(year, m, i))
      html += `<button type="button" data-date="${d}" aria-label="${dateLabel(d)}" aria-pressed="${dates.has(d)}" ${d < start ? 'disabled' : ''}>${i}</button>`
    }
    cal.innerHTML =
      html +
      '</div><p aria-live="polite">' +
      (dates.size
        ? '<strong>Selected dates</strong><br>' + [...dates].sort().map(dateLabel).join(' · ')
        : 'No dates selected yet.') +
      '</p>'
    cal.querySelectorAll('button').forEach(
      (b, i) =>
        (b.onclick = () => {
          const d = b.dataset.date
          if (d) dates.has(d) ? dates.delete(d) : dates.add(d)
          else month.setMonth(m + (i ? 1 : -1))
          draw()
        }),
    )
  }
  draw()
  const firstTime = !p.published
  const panels = [...form.querySelectorAll('[data-section]')]
  const submitButton = form.querySelector('button[type="submit"]')
  const previous = form.querySelector('#previous')
  const help = form.querySelector('#save-help')
  const error = form.querySelector('.error')
  const reloadImages = () => {
    if (!band && p.photos.length) loadPictures(form.querySelector('#pictures'), p).catch(() => {})
  }
  reloadImages()
  let step = !p.name ? 0 : p.low == null ? 1 : p.dates.length ? 3 : 2
  function showStep(move = false) {
    if (!firstTime) {
      help.textContent = 'Saving updates your public listing.'
      return
    }
    panels.forEach((panel, i) => (panel.hidden = i !== step))
    document.querySelectorAll('.setup-progress li').forEach((li, i) => {
      li.classList.toggle('done', i < step)
      if (i === step) li.setAttribute('aria-current', 'step')
      else li.removeAttribute('aria-current')
    })
    document.getElementById('step-number').textContent = 'Step ' + (step + 1) + ' of 4'
    if (step === 3) form.querySelector('#review').innerHTML = review(p)
    help.textContent =
      step === 3
        ? 'Publish to share your profile, including dates and pricing. Your email stays private.'
        : step === 0
          ? 'Next saves your progress privately. You decide when to publish.'
          : 'Saved through the previous step. Your profile is still private.'
    error.textContent = ''
    previous.hidden = !step
    const label = ['Next: show details', 'Next: dates', 'Review profile', 'Publish profile'][step]
    submitButton.innerHTML = e(label) + icon(step === 3 ? 'Check' : 'ChevronRight')
    if (move) {
      panels[step].querySelector('h2').focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }
  if (firstTime)
    previous.onclick = () => {
      if (step && !submitButton.disabled) {
        step--
        showStep(true)
      }
    }
  showStep()
  function invalid(key, message) {
    const field = form.querySelector('[name="' + key + '"]')
    const details = field.closest('details')
    if (details) details.open = true
    const target = field.closest('fieldset') || field.closest('label')
    const msg = document.createElement('p')
    msg.className = 'field-help error'
    msg.role = 'alert'
    msg.textContent = message
    target.insertAdjacentElement('afterend', msg)
    field.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'center' })
    return null
  }
  return async (fd) => {
    form.querySelectorAll('.field-help').forEach((el) => el.remove())
    const active = (i) => !firstTime || step === i
    if (firstTime && step === 3) {
      if (!form.isConnected) return
      return api.saveDraft(p.id, { published: true })
    }
    for (const field of form.querySelectorAll('input,select')) {
      if (field.closest('[data-section]')?.hidden) continue
      if (!field.checkValidity() || (field.required && !field.value.trim())) {
        return invalid(field.name, field.validationMessage || 'Fill in this field to continue.')
      }
    }
    const data = {}
    if (active(0)) {
      data.name = fd.get('name').trim()
      data.neighborhood = fd.get('neighborhood').trim()
      if (!selected || selected[0] !== city.value) {
        const cities = await api.locations()
        const exact = cities.filter(([name]) => normalize(name) === normalize(city.value))
        if (exact.length === 1) {
          selected = exact[0]
          city.value = selected[0]
        } else return invalid('city', 'Choose a city from the suggestions. Try typing the first few letters.')
      }
      if (!selected[3]) {
        const rows = await api.locations()
        selected = rows.find((r) => r[0] === city.value && r[1] === p.lat && r[2] === p.lon) || selected
      }
      ;[data.city, data.lat, data.lon, data.time_zone] = selected
      if (!data.time_zone) return invalid('city', 'Choose your city again to set the local time zone.')
      if (/^\d+[ -]+[A-Za-z]/.test(data.neighborhood))
        return invalid('neighborhood', 'Enter only the neighborhood, without a street number.')
      data.genres = fd.getAll('genres')
      if (!data.genres.length) return invalid('genres', 'Pick at least one music style.')
    }
    if (active(1)) {
      const fields = [
        'low',
        'high',
        ...(band ? ['radius', 'members', 'minutes', 'draw', 'pa', 'backline'] : ['capacity', 'age']),
      ]
      fields.forEach((k) => (data[k] = fd.get(k).trim()))
      if (Number(data.low) > Number(data.high))
        return invalid('high', 'The maximum must be at least the minimum.')
      if (!band) {
        data.equipment = fd.getAll('equipment')
        data.models = fd.getAll('models')
        if (!data.models.length) return invalid('models', 'Choose at least one way to pay a band.')
      }
    }
    let removed = [],
      added = []
    if (active(2)) {
      data.dates = [...dates].filter((d) => d >= currentDate()).sort()
      if (band) {
        data.video = fd.get('video').trim()
        data.links = {}
        for (const s of Object.keys(services)) {
          const v = fd.get(s).trim()
          if (v && !musicURL(s, v))
            return invalid(s, 'Paste the full link from ' + s + ' starting with https://.')
          if (v) data.links[s] = v
        }
        if (data.video && !embed(data.video))
          return invalid('video', 'Paste a YouTube link to a live performance.')
      } else {
        data.nights = fd.getAll('nights')
        removed = p.photos.filter((_, i) => fd.getAll('remove').includes('Photo ' + (i + 1)))
        data.photos = p.photos.filter((k) => !removed.includes(k))
        const files = fd.getAll('photos').filter((f) => f.size)
        if (
          data.photos.length + files.length > 6 ||
          files.some((f) => f.size > 5242880 || !['image/png', 'image/webp', 'image/jpeg'].includes(f.type))
        )
          throw Error('Choose up to six JPG, PNG or WebP images under 5 MB each.')
        try {
          for (const file of files) {
            const bitmap = await createImageBitmap(file)
            const canvas = document.createElement('canvas'),
              ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
            canvas.width = Math.round(bitmap.width * ratio)
            canvas.height = Math.round(bitmap.height * ratio)
            canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
            bitmap.close()
            const clean = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86))
            if (!clean) throw Error('Could not process photo.')
            added.push(await api.upload(p.id, clean))
          }
        } catch (err) {
          if (added.length) await api.remove(added)
          throw err
        }
        data.photos.push(...added)
      }
    }
    let saved
    try {
      saved = await (firstTime ? api.saveDraft : api.save)(p.id, data)
    } catch (err) {
      if (added.length) await api.remove(added).catch(() => {})
      throw err
    }
    if (removed.length) await api.remove(removed).catch(() => {})
    if (!form.isConnected) return
    if (firstTime) {
      Object.assign(p, saved)
      if (!band && step === 2) {
        form.elements.photos.value = ''
        form.querySelector('#existing').innerHTML = photoFields(p)
        reloadImages()
      }
      step++
      showStep(true)
    }
    return saved
  }
}
