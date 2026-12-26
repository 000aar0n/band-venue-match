import { TERMS_VERSION } from '../config.js'
import { downloadCalendar } from './calendar.js'
import * as api from './data.js'
import { genres, filterProfiles, fit, today, dateLabel, upcoming, distance } from './domain.js'
import {
  termsLink,
  icon,
  e,
  btn,
  link,
  input,
  submit,
  area,
  empty,
  title,
  hero,
  directoryInvite,
  header,
  footer,
  name,
} from './ui.js'
import { info } from './info.js'
import { editor, bindEditor, card, profileView, loadPictures, citySearch, saveButton } from './profile.js'
import { savedView, compareView, selectedDay } from './shortlist.js'
import {
  board,
  bindBoard,
  posting,
  bindPosting,
  detail,
  confirmation,
  kitPage,
  validKey,
  listingRoute,
} from './listings.js'
import { dashboard, chat, bubbles, offer, bindPay, gigView, requestView, needsReply } from './booking.js'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('dialog')
let user,
  me,
  items = [],
  saved = [],
  sortBy = '',
  chosenDate = '',
  inboxUpdate = 0,
  kind = 'venue',
  profiles = [],
  filters = {},
  origin,
  saveProfile,
  seq = 0,
  stop,
  chatID,
  loadingChat = 0,
  toastTimer,
  refreshTimer,
  currentPage,
  threadText,
  recoveryCode,
  needsCode = false,
  accountError,
  refreshing = 0,
  lastCheck = 0,
  agreementTime,
  googleRole,
  loginNotice = '',
  changingSession = false,
  shownCall,
  applicants = []
const callFilters = [{}, {}]
const route = () => location.hash.slice(1).split('/')
const findMatch = (id) => items.find((m) => m.other === id)
const findOffer = (id) => items.find((m) => m.requests.some((r) => r.id === id))
const findGig = (id) => items.find((m) => m.gigs.some((g) => g.id === id))
const getOffer = (m, id) => m?.requests.find((r) => r.id === id)
const close = () => {
  modal.close()
  modal.innerHTML = ''
}
function go(to) {
  if (location.hash === '#' + to) render()
  else location.hash = to
}
// Only resume internal listing routes after login, terms, recovery and profile setup.
function accountDestination() {
  if (!me?.published) return 'edit'
  const path = listingRoute(sessionStorage.getItem('listing-return'))
  sessionStorage.removeItem('listing-return')
  return path || 'home'
}
function friendlyError(error) {
  const text = error.message || ''
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(text))
    return 'We couldn’t connect. Check your internet and try again.'
  if (/invalid login credentials/i.test(text))
    return 'That email and password didn’t match. Check both or choose Forgot password.'
  if (/jwt expired|session missing/i.test(text)) return 'Please log in again to continue.'
  if (/violates|json object requested|invalid input syntax|row.level security/i.test(text))
    return 'We couldn’t save that. Check your details and try again.'
  return text || 'Something went wrong. Please try again.'
}
function toast(text) {
  clearTimeout(toastTimer)
  $('#notice').textContent = text
  $('#notice').hidden = false
  toastTimer = setTimeout(() => ($('#notice').hidden = true), 4000)
}
function dialog(t, inner) {
  modal.innerHTML = `<div class="between"><h2>${e(t)}</h2><button type="button" aria-label="Close" class="quiet" data-do="close">${icon('X')}</button></div>${inner}`
  modal.showModal()
}
function passwordControl(label, creating = false) {
  return `<div class="password-field">
  ${input('password', label, 'password', '', creating ? 'required minlength="10" autocomplete="new-password" placeholder="At least 10 characters"' : 'required autocomplete="current-password"')}
  <button type="button" class="quiet" data-do="reveal" aria-label="Show password">Show</button></div>`
}
function roles(role) {
  return `<fieldset><legend>What would you like to do?</legend><div class="two roles">${['band', 'venue'].map((k) => `<label><input type="radio" name="kind" value="${k}" required ${role === k ? 'checked' : ''}><span>${icon(k === 'band' ? 'Guitar' : 'Building2', 26)}${k === 'band' ? 'Find venues' : 'Find bands'}<em>${k === 'band' ? 'I’m in a band' : 'I run a venue'}</em></span></label>`).join('')}</div></fieldset>`
}
function consent() {
  return `<div class="consent"><input name="agree" id="agree" type="checkbox" required><label for="agree">I agree to the ${termsLink} and have read the <a href="#privacy" target="_blank" rel="noopener">Privacy Policy</a>.</label></div>`
}
function reviewTerms() {
  return `<section class="narrow auth">${title(me ? 'Review the Terms' : 'Finish signing up')}
 <p>Signed in as ${e(user.email)}. ${me ? 'Review the updated Terms to continue.' : 'Choose one account type. Your profile stays private until you publish it.'}</p>
 <form class="panel" id="agree-terms">
 ${me ? '' : roles(googleRole)}
 <p>Bookings are agreements between the band and the venue. Check the date, pay and safety arrangements before you agree to play.</p>
 ${consent()}
 ${submit('Agree and continue')}${btn('logout', 'Log out', 'quiet')}
 </form></section>`
}
function auth(signup, role) {
  return `<section class="narrow auth">${title(signup ? 'Let’s get started' : 'Welcome back')}${signup ? '<p>Choose what you do. You can review your profile before anyone sees it.</p>' : ''}
 ${loginNotice ? `<p class="error" role="alert">${e(loginNotice)}</p>` : ''}
 <form class="panel" id="auth">
 ${signup ? roles(role) : ''}
 <div id="google-entry" hidden>
 <button type="button" data-do="google"><img src="google-signin.png" alt="Sign in with Google" width="180" height="40"></button>
 <p>${signup ? 'Review the Terms after Google sign-in.' : 'If you joined with a password, use it below.'}</p>
 <div class="or">or use email</div></div>
 ${input('email', 'Email', 'email', '', 'required autocomplete="email" maxlength="254"')}
 ${passwordControl(signup ? 'Choose a password' : 'Password', signup)}
 ${signup ? `<p>Use your own email. We don’t verify it. Save your recovery code on the next screen for password resets.</p>${consent()}` : ''}
 ${submit(signup ? 'Create account' : 'Log in')}
 ${signup ? '' : link('recover', 'Forgot password?')}
 <p>${signup ? 'Already have an account? ' + link('login', 'Log in') : 'New here? ' + link('signup', 'Create an account')}</p>
 </form></section>`
}
async function enableGoogle() {
  const entry = $('#google-entry')
  if (entry && (await api.googleEnabled()) && entry.isConnected) entry.hidden = false
}
function recoveryForm() {
  return `<section class="narrow auth">${title('Reset password')}
 <form class="panel" id="recover">
 <p>Use the one-time code you saved when you joined or generated in Account. We don’t send email resets.</p>
 ${input('email', 'Email', 'email', '', 'required autocomplete="email" maxlength="254"')}
 ${input('code', 'Recovery code', 'password', '', 'required autocomplete="off" maxlength="65"')}
 ${passwordControl('New password', true)}
 ${submit('Reset password')}${link('login', 'Back to login')}${link('contact', 'Account help')}</form></section>`
}
function backupPage() {
  if (!recoveryCode)
    return `<section class="narrow auth">${title('Finish account setup')}
  <div class="panel"><p>You’re signed in. We couldn’t load your recovery code. Generate one now so you can reset your password later.</p>
  ${btn('rotate', 'Generate recovery code', 'primary')} ${btn('logout', 'Log out', 'secondary')}</div></section>`
  const dest = me.published ? 'home' : 'edit'
  return `<section class="narrow auth">${title('Save your recovery code')}
 <div class="panel"><p>If you forget your password, this code gets you back in. Write it down or copy it to a safe place.</p>
 <code id="one-time">${e(recoveryCode)}</code>
 ${btn('copy', 'Copy code', 'secondary')}
 <p>Keep it private. You’ll only see it once. You can get a new code in My account.</p>
 ${link(dest, me.published ? 'Continue to directory' : 'Continue to profile', 'primary')}</div></section>`
}
async function newCode() {
  const owner = user.id
  const code = await api.rotateCode()
  if (user?.id !== owner) return
  recoveryCode = code.match(/.{4}/g).join('-').toUpperCase()
  needsCode = false
  go('backup')
}

async function loadAccount() {
  const [profile, status] = await Promise.all([api.profile(user.id), api.accountStatus()])
  if (!profile && status.accepted_at) throw Error('Your profile couldn’t load. Try again to continue.')
  me = profile
  agreementTime = status.accepted_at
  needsCode = status.needs_code
}

async function finishSetup() {
  if (needsCode) {
    try {
      await newCode()
    } catch {
      if (user && needsCode) go('backup')
    }
  } else go(accountDestination())
}

function connectionProblem(err) {
  window.addEventListener('online', () => location.reload(), { once: true })
  main.innerHTML =
    '<section class="narrow">' +
    empty(
      'CircleAlert',
      user ? 'You’re signed in' : 'Connection problem',
      user ? 'Your profile couldn’t load. Try again to continue.' : friendlyError(err),
      btn('reconnect', 'Try again', 'primary') + btn('logout', 'Log out', 'secondary'),
    ) +
    '</section>'
}
const isSaved = (id) => saved.some((s) => s.target_id === id)
function updateReplies(rows) {
  const pending = rows.filter((m) => needsReply(m, me)).length
  for (const a of document.querySelectorAll('header [href="#matches"]')) {
    a.querySelector('.reply-dot')?.remove()
    if (pending)
      a.insertAdjacentHTML(
        'beforeend',
        `<span class="reply-dot" aria-label="${pending} need a reply">${pending}</span>`,
      )
  }
  const callout = $('#reply-alert')
  if (callout)
    callout.innerHTML = pending
      ? link(
          'matches',
          pending === 1 ? '1 request needs your reply' : pending + ' requests need your reply',
          'reply-link',
          'Inbox',
        )
      : ''
}
async function checkReplies() {
  if (!me?.published) return
  const id = me.id,
    mark = ++inboxUpdate
  try {
    const [rows, applications] = await Promise.all([
      api.inbox(id),
      me.kind === 'venue' ? api.waitingApplications(id).catch(() => null) : null,
    ])
    if (mark === inboxUpdate && me?.id === id && $('#call-alert') && applications !== null)
      $('#call-alert').innerHTML = applications
        ? link(
            'calls/mine',
            applications === 1 ? '1 application to review' : applications + ' applications to review',
            'reply-link',
            'Inbox',
          )
        : ''
    if (mark === inboxUpdate && me?.id === id) {
      items = rows
      updateReplies(rows)
    }
  } catch {}
}
function directoryStatus() {
  return `${me ? '<div id="reply-alert"></div><div id="call-alert"></div>' : ''}<div class="directory-status">
 ${me ? (me.published ? `<div><strong>${e(me.name)}</strong> · Listed in ${me.kind === 'venue' ? 'Venues' : 'Bands'} · ${link('profile/' + me.id, 'My listing')} · ${link('edit', 'Edit')} · ${link('edit/dates', upcoming(me).length ? 'Manage dates' : 'Add dates')} · ${me.kind === 'band' ? link('kit', 'My press kit') : link('calls/mine', 'My calls')}</div>` : `<div>Your profile is private. ${link('edit', 'Finish and publish')}</div>`) : ''}
 <div>${link('how', 'How matching works')}</div>
 </div>`
}
function discovery(home) {
  const tabs = ['venue', 'band']
    .map(
      (option) =>
        `<button data-do="kind" data-value="${option}" type="button" aria-pressed="${kind === option}">${option === 'venue' ? 'Venues' : 'Bands'}</button>`,
    )
    .join('')
  return `${home ? hero() : ''}<section class="wrap explore ${home ? '' : 'standalone'}" aria-label="Directory">
 ${home ? '' : title('Directory')}
 <div class="toolbar">
 <div class="switch" role="group" aria-label="Directory views">${tabs}${link('calls', 'Open calls', 'calls-tab')}</div>
 <form id="search" class="search" role="search">
 <label class="searchbox">${icon('Search', 19)}<input type="search" aria-label="Search" name="q" value="${e(filters.q)}" placeholder="Search city or name" autocomplete="off"></label>
 <label class="searchbox"><select aria-label="Genre" name="genre"><option value="">All genres</option>${genres.map((g) => `<option ${g === filters.genre ? 'selected' : ''}>${e(g)}</option>`).join('')}</select></label>
 <label class="searchbox date ${filters.date ? 'filled' : ''}">${icon('CalendarDays', 17)}<span>Any date</span><input type="date" aria-label="Date" name="date" min="${today()}" value="${e(filters.date)}"></label>
 ${btn('filters', 'Filters', 'secondary', 'SlidersHorizontal')}</form></div>
 ${directoryStatus()}<div id="results" aria-live="polite"><p class="loading">Loading directory…</p></div></section>`
}
function showResults() {
  if (!$('#results') || $('#results').dataset.unavailable) return
  const active = Object.values(filters).some(Boolean)
  const rankable = me?.published && me.kind !== kind
  const order = sortBy || (rankable ? 'fit' : 'soonest')
  const options = [
    ...(rankable ? [['fit', 'Best match']] : []),
    ['soonest', 'Earliest date'],
    ...(me?.city ? [['near', 'Closest first']] : []),
    ['low', kind === 'venue' ? 'Highest budget' : 'Lowest fee'],
  ]
  const calendars = filterProfiles(profiles, { ...filters, date: '' }, origin || me)
  const dates = [...new Set(calendars.flatMap((p) => upcoming(p)))].sort()
  const buttons = dates.length
    ? `<div class="date-index"><strong>${kind === 'venue' ? 'Open dates' : 'Available dates'}</strong><div>${dates.map((d) => `<button class="secondary date-option" aria-pressed="${d === filters.date}" type="button" data-do="ondate" data-value="${d}">${dateLabel(d)}</button>`).join('')}</div></div>`
    : ''
  const list = filterProfiles(calendars, { date: filters.date }, origin || me)
    .map((p) => ({ p, score: fit(me, p, filters.date)?.score || 0 }))
    .sort((a, b) => {
      if (order === 'near') return distance(me, a.p) - distance(me, b.p)
      if (order === 'low') return kind === 'venue' ? b.p.high - a.p.high : a.p.low - b.p.low
      const dates = (upcoming(a.p)[0] || 'z').localeCompare(upcoming(b.p)[0] || 'z')
      return order === 'fit' ? b.score - a.score || dates : dates || b.score - a.score
    })
  const scroll = $('.date-index > div')?.scrollLeft || 0
  $('#results').innerHTML =
    '<div class="result-bar">' +
    buttons +
    (active || list.length > 1
      ? `<div class="result-tools">
      ${active ? btn('clear', 'Clear filters', 'quiet', 'X') : ''}
      ${list.length > 1 ? `<label>Sort by<select name="order" aria-label="Sort results">${options.map(([value, label]) => `<option value="${value}" ${value === order ? 'selected' : ''}>${label}</option>`).join('')}</select></label>` : ''}</div>`
      : '') +
    '</div>' +
    (list.length
      ? `<div class="grid">${list.map(({ p }) => card(p, me, filters.date, isSaved(p.id))).join('')}</div>`
      : active
        ? empty('Search', 'No results', 'Try a different city, date or genre.')
        : !me
          ? directoryInvite(kind)
          : empty(
              kind === 'venue' ? 'Building2' : 'Guitar',
              'No ' + kind + 's listed yet',
              'Published ' + kind + ' profiles will appear here.',
              me.published ? '' : link('edit', 'Finish profile', 'primary'),
            ))
  const sort = $('[name="order"]')
  if (sort)
    sort.onchange = () => {
      sortBy = sort.value
      showResults()
      $('[name="order"]')?.focus({ preventScroll: true })
    }
  if ($('.date-index > div')) $('.date-index > div').scrollLeft = scroll
  document.querySelectorAll('[data-photo]').forEach((el) =>
    loadPictures(
      el,
      profiles.find((p) => p.id === el.dataset.photo),
      true,
    ).catch(() => el.remove()),
  )
}
async function refreshDirectory(force = false) {
  const token = seq
  const result = $('#results')
  if (!result) return
  const run = ++refreshing
  let list, stars
  try {
    if (!navigator.onLine) throw Error('Connect to the internet to load current listings.')
    ;[list, stars] = await Promise.all([api.directory(kind, me), me ? api.savedProfiles() : []])
  } catch (error) {
    if (seq !== token || run !== refreshing || !result.isConnected) return
    result.dataset.unavailable = 'true'
    result.innerHTML = empty(
      'CircleAlert',
      navigator.onLine ? 'Couldn’t load the directory' : 'You’re offline',
      friendlyError(error),
      btn('reload', 'Try again', 'secondary'),
    )
    lastCheck = 0
    return
  }
  if (seq !== token || run !== refreshing || !result.isConnected) return
  if (result.dataset.unavailable) {
    delete result.dataset.unavailable
    force = true
  }
  lastCheck = Date.now()
  if (
    force ||
    JSON.stringify(profiles) !== JSON.stringify(list) ||
    JSON.stringify(stars) !== JSON.stringify(saved)
  ) {
    saved = stars
    profiles = list
    showResults()
  }
}
function checkDirectory() {
  if (!document.hidden && $('#results') && Date.now() - lastCheck > 8000) {
    refreshDirectory().catch(() => {})
    checkReplies()
  }
}
window.addEventListener('online', () => {
  if ($('#results')) {
    refreshDirectory(true)
    checkReplies()
  }
})
document.addEventListener('visibilitychange', checkDirectory)
setInterval(checkDirectory, 30000)
async function browse(home) {
  main.innerHTML = discovery(home)
  checkReplies()
  const form = $('#search')
  form.onsubmit = (ev) => {
    ev.preventDefault()
    form.elements.q.blur()
    $('#results').scrollIntoView({ block: 'nearest' })
  }
  form.oninput = () => {
    Object.assign(filters, Object.fromEntries(new FormData(form)))
    $('.date').classList.toggle('filled', !!filters.date)
    showResults()
  }
  profiles = []
  return refreshDirectory(true)
}
function filtersDialog() {
  const field = (key, label) => input(key, label, 'number', filters[key], 'min="0"')
  dialog(
    'Filters',
    `<form id="filters">
 ${input('city', 'City', 'text', filters.city, 'placeholder="Any city"')}
 <div class="city">${input('origin', 'Distance from', 'text', origin?.city || me?.city, 'placeholder="Choose a city" autocomplete="off"')}<div id="localities"></div></div>
 ${field('distance', 'Maximum distance (mi)')}
 <fieldset><legend>${kind === 'venue' ? 'Venue capacity' : 'Typical draw'}</legend><div class="two">${field('small', 'Minimum')}${field('large', 'Maximum')}</div></fieldset>
 <fieldset><legend>${kind === 'venue' ? 'Budget' : 'Fee'} range ($)</legend><div class="two">${field('min', 'Minimum')}${field('max', 'Maximum')}</div></fieldset>
 ${submit('Apply filters')}${btn('clear', 'Reset all', 'quiet')}</form>`,
  )
  const city = $('[name="origin"]')
  let chosen = origin || me
  city.oninput = () => {
    chosen = null
    citySearch(city.value, $('#localities'), ([name, lat, lon]) => {
      chosen = { city: name, lat, lon }
      city.value = name
    }).catch((err) => toast(err.message))
  }
  $('#filters').applyFilters = (data) => {
    if (data.distance && (!chosen || chosen.city !== data.origin))
      throw Error('Choose a city from the distance list.')
    if ((data.large && +data.large < +data.small) || (data.max && +data.max < +data.min))
      throw Error('Check the minimum and maximum values.')
    origin = chosen
    delete data.origin
    Object.assign(filters, data)
    close()
    showResults()
  }
}
async function account() {
  const blocked = await api.blocked()
  const google = user.app_metadata?.provider === 'google'
  return `<section class="narrow">${title(me.name || 'My account', me.kind)}<p>${e(user.email)}</p>
 <div class="row">${link('edit', me.published ? 'Edit profile' : 'Complete profile', 'primary', 'Pencil')}${me.published ? link('profile/' + me.id, 'View profile', 'secondary') : ''}
 ${btn('logout', 'Log out', 'secondary', 'LogOut')}</div>
 <div class="row">${me.kind === 'band' ? link('kit', 'My press kit', 'secondary', 'Music2') + link('calls/mine', 'My applications', 'secondary', 'Inbox') : link('post', 'Post an open call', 'secondary', 'Plus') + link('calls/mine', 'My calls', 'secondary', 'Inbox')}</div>
 <p class="agreement-receipt">${link('terms', 'Terms of Service')} · Version ${TERMS_VERSION}<br>Accepted on ${e(new Date(agreementTime).toLocaleString())}</p>
 ${
   google
     ? '<p>You sign in with Google. Use your Google account to manage sign-in and recovery.</p>'
     : `
 <details class="panel"><summary>Change password</summary><form id="password">${input('password', 'New password', 'password', '', 'required minlength="10" autocomplete="new-password"')}${submit('Update password')}</form></details>
 <details class="panel"><summary>Recovery code</summary><p>Create a new code if you lost yours. This replaces your previous code immediately.</p>${btn('rotate', 'Generate new code', 'secondary')}</details>`
 }
 ${blocked.length ? `<article class="panel"><h3>Blocked profiles</h3>${blocked.map((b, i) => btn('unblock', 'Unblock ' + (b.profile_name || 'profile ' + b.target_id.slice(0, 6)), 'secondary', 'Ban', b.target_id)).join('')}</article>` : ''}
 ${link('contact', 'Account help', 'quiet', 'Mail')}</section>`
}
async function render(quiet = false) {
  if (accountError) return connectionProblem(accountError)
  let [page, id, ref] = route()
  page = page || 'home'
  if (
    !user &&
    ![
      'home',
      'venues',
      'bands',
      'calls',
      'call',
      'post',
      'press',
      'kit',
      'how',
      'signup',
      'login',
      'recover',
      'terms',
      'privacy',
      'safety',
      'contact',
      'faq',
    ].includes(page)
  )
    return go('login')
  if (
    user &&
    (!me || !agreementTime) &&
    !['terms', 'privacy', 'contact', 'safety', 'faq', 'agreement'].includes(page)
  )
    return go('agreement')
  if (user && agreementTime && me && page === 'agreement') return go(me.published ? 'home' : 'edit')
  if (page !== 'backup') recoveryCode = null
  if (page === 'backup' && user && !recoveryCode && !needsCode) return go('account')
  if (user && ['login', 'signup', 'recover'].includes(page)) return go(me.published ? 'home' : 'edit')
  ++inboxUpdate
  const token = ++seq
  if (currentPage !== page && ['compare', 'saved'].includes(page)) $('#notice').hidden = true
  currentPage = page
  chatID = null
  if (!quiet) {
    close()
    scrollTo(0, 0)
  }
  if (!quiet) main.innerHTML = '<div class="narrow">Loading…</div>'
  $('header').innerHTML = header(agreementTime ? me : null, page)
  if (me) updateReplies(items)
  document.title =
    name.replaceAll('&amp;', '&') + (page === 'home' ? '' : ' | ' + page[0].toUpperCase() + page.slice(1))
  try {
    if (['venues', 'bands', 'home'].includes(page)) {
      const next = page === 'home' ? (me?.kind === 'venue' ? 'band' : 'venue') : page.slice(0, -1)
      if (next !== kind) {
        sortBy = ''
        filters = {}
        origin = null
      }
      kind = next
      return await browse(page === 'home' && !user)
    }
    let view = '',
      ready = () => {}
    if (['how', 'terms', 'privacy', 'safety', 'contact', 'faq'].includes(page)) view = info(page, user)
    else if (page === 'calls') {
      const rows = await api.calls()
      const mine = !!me && id === 'mine'
      view = board(me, mine)
      ready = () => bindBoard(rows, me, mine, callFilters[Number(mine)])
    } else if (page === 'post') {
      view = posting(me)
      ready = bindPosting
    } else if (page === 'call') {
      const c = validKey(id) ? await api.callById(id) : null
      const rows = c && me && c.venue_id === me.id ? await api.applications(id) : []
      view = detail(c, me, rows)
      ready = () => {
        shownCall = c
        applicants = rows
        if (c) document.title = c.name + ' · ' + dateLabel(c.gig_date) + ' | ' + name
      }
    } else if (page === 'kit' || page === 'press') {
      const manage = page === 'kit'
      const p = manage ? me : validKey(id) ? await api.pressKit(id) : null
      const token = manage ? (me?.published && me.kind === 'band' ? (await api.kitLink())?.token : null) : id
      view = kitPage(p, me, token, manage)
      ready = () => {
        const printable = $('.print-link a')
        if (printable) printable.textContent = printable.href
        if (p?.name) document.title = p.name + ' · Press kit | ' + name
      }
    } else if (page === 'agreement') view = reviewTerms()
    else if (['signup', 'login'].includes(page)) {
      view = auth(page === 'signup', id)
      loginNotice = ''
      ready = enableGoogle
    } else if (page === 'recover') view = recoveryForm()
    else if (page === 'backup') view = backupPage()
    else if (page === 'edit') {
      view = editor(me)
      ready = () => {
        saveProfile = bindEditor(me)
        if (id === 'dates') $('#availability').scrollIntoView({ block: 'start' })
      }
    } else if (page === 'account') view = await account()
    else if (user) {
      const [result, stars] = await Promise.all([
        api.inbox(me.id),
        ['saved', 'compare', 'profile'].includes(page) ? api.savedProfiles() : saved,
      ])
      if (seq !== token) return
      items = result
      saved = stars
      updateReplies(items)
      if (page === 'saved' || page === 'compare') {
        view = page === 'saved' ? savedView(me, saved) : compareView(me, saved)
        ready = () =>
          document
            .querySelectorAll('[data-photo]')
            .forEach((el) =>
              loadPictures(el, saved.find((s) => s.target_id === el.dataset.photo)?.target, true).catch(() =>
                el.remove(),
              ),
            )
      }
      if (['matches', 'chats', 'gigs'].includes(page)) view = dashboard(page, me, items)
      if (['profile', 'offer'].includes(page)) {
        const p = id === me.id ? me : await api.profile(id)
        if (p && page === 'profile') {
          const fromSaved = ref === 'saved'
          chosenDate = selectedDay(
            p,
            fromSaved ? saved.find((s) => s.target_id === id)?.gig_date : filters.date,
          )
          view = profileView(
            p,
            me,
            findMatch(p.id),
            chosenDate,
            isSaved(id),
            fromSaved,
            ref === 'call' && validKey(route()[3]) ? route()[3] : null,
          )
          ready = () => loadPictures($('#pictures'), p).catch(() => {})
        } else if (p?.kind === 'band' && me?.kind === 'venue') {
          view = offer(p, me, undefined, selectedDay(p, ref || filters.date))
          ready = () => bindPay()
        }
      }
      if (page === 'chat') {
        const m = items.find((o) => o.id === id)
        if (m?.status === 'matched' && m.person) {
          view = chat(m, me)
          ready = () => {
            chatID = id
            threadText = null
            loadThread()
          }
        }
      }
      if (page === 'request' || page === 'counter') {
        const m = findOffer(id),
          r = getOffer(m, id)
        if (r && page === 'request') view = requestView(m, r, me)
        else if (r?.status === 'pending' && r.proposer !== me.id && m.person) {
          view = offer(m.person, me, r)
          ready = () => bindPay(r)
        }
      }
      if (page === 'gig') {
        const m = findGig(id)
        if (m)
          view = gigView(
            m,
            m.gigs.find((g) => g.id === id),
          )
      }
    }
    if (seq !== token) return
    main.innerHTML =
      view ||
      empty(
        'CircleAlert',
        'Page unavailable',
        'This page may be private or no longer available.',
        link('home', 'Go home', 'primary'),
      )
    ready()
  } catch (err) {
    if (seq === token)
      main.innerHTML = empty(
        'CircleAlert',
        'Could not load this page',
        friendlyError(err),
        btn('reload', 'Try again', 'primary'),
      )
  }
}
async function loadThread() {
  const id = chatID,
    token = ++loadingChat
  if (!id) return
  try {
    const rows = await api.messages(id)
    if (chatID !== id || token !== loadingChat) return
    const box = $('#thread'),
      html = bubbles(rows, me)
    if (threadText !== html) {
      box.innerHTML = html
      box.scrollTop = box.scrollHeight
      threadText = html
    }
  } catch (err) {
    toast(err.message)
  }
}
let connected = false
function subscribe() {
  stop?.()
  if (!user) return
  stop = api.listen(
    (table, row) => {
      if (!me) return
      if (table === 'profiles') {
        if ($('#results') && row.id !== me.id) refreshDirectory().catch(() => {})
        return
      }
      if (table === 'messages') {
        if (row.match_id === chatID) loadThread()
        else if (row.sender_id !== me.id) toast('New message in your matches.')
        return
      }
      clearTimeout(refreshTimer)
      refreshTimer = setTimeout(async () => {
        if (!user || modal.open) return
        if (['matches', 'gigs', 'chats', 'request', 'gig', 'call'].includes(currentPage)) render(true)
        else if (chatID && table === 'matches' && row.id === chatID && row.status !== 'matched') render()
        else checkReplies()
      }, 450)
    },
    (s) => {
      connected = s === 'SUBSCRIBED'
      if (connected && chatID) loadThread()
      else if (connected && $('#results')) checkReplies()
    },
  )
}
setInterval(() => {
  if (chatID && !document.hidden) loadThread()
  else if (
    user &&
    !connected &&
    ['matches', 'chats', 'gigs'].includes(currentPage) &&
    !modal.open &&
    !document.hidden
  )
    render(true)
}, 6000)
async function doAction(a, value) {
  switch (a) {
    case 'copy-url': {
      const url = new URL(location.pathname + '#' + value, location.origin).href
      try {
        await navigator.clipboard.writeText(url)
        toast('Link copied.')
      } catch {
        dialog('Copy link', input('share', 'Select and copy this link', 'text', url, 'readonly'))
        modal.querySelector('input').select()
      }
      break
    }
    case 'print-kit':
      window.print()
      break
    case 'publish-kit':
    case 'revoke-kit': {
      const on = a === 'publish-kit'
      dialog(
        on ? 'Share this press kit?' : 'Turn off this link?',
        `<form id="${a}"><p>${on ? 'Anyone with the link can see and forward your music, video, fees, city, stage needs and upcoming dates. Check the preview for personal details first.' : 'Anyone using this link will lose access. Copies already saved will still exist. Turning sharing on again creates a different link.'}</p>${submit(on ? 'Create public link' : 'Turn off link')}${btn('close', 'Go back', 'quiet')}</form>`,
      )
      break
    }
    case 'review-apply':
    case 'review-withdraw':
    case 'review-offer':
    case 'review-pass':
    case 'review-close': {
      const band = value ? applicants.find((r) => r.band?.id === value)?.band : null
      dialog(...confirmation(a.slice(7), shownCall, band))
      break
    }
    case 'google': {
      const form = $('#auth')
      const role = form.elements.kind
      if (role && !role.value) {
        form.querySelector('input[name=kind]').reportValidity()
        return
      }
      return api.googleLogin(role?.value)
    }
    case 'reveal': {
      const field = document.querySelector('.password-field input')
      const show = field.type === 'password'
      field.type = show ? 'text' : 'password'
      const toggle = $('[data-do="reveal"]')
      toggle.textContent = show ? 'Hide' : 'Show'
      toggle.setAttribute('aria-label', toggle.textContent + ' password')
      break
    }
    case 'copy':
      try {
        await navigator.clipboard.writeText(recoveryCode)
        toast('Code copied.')
      } catch {
        const range = document.createRange()
        range.selectNodeContents($('#one-time'))
        getSelection().removeAllRanges()
        getSelection().addRange(range)
        toast('Copy the selected code.')
      }
      break
    case 'calendar': {
      const m = findGig(value)
      const g = m.gigs.find((g) => g.id === value)
      downloadCalendar(g, getOffer(m, g.request_id))
      break
    }
    case 'save-listing': {
      const old = isSaved(value)
      const date = currentPage === 'profile' ? chosenDate : filters.date
      const page = currentPage
      const owner = me.id
      if (old) await api.unsaveListing(value)
      else await api.saveListing(value, date)
      if (me?.id !== owner) return
      saved = await api.savedProfiles()
      if (page !== currentPage) return
      if (page === 'saved') await render(true)
      else
        for (const b of document.querySelectorAll('[data-do="save-listing"]')) {
          if (b.dataset.value === value) b.outerHTML = saveButton(value, isSaved(value))
        }
      toast(old ? 'Removed from saved profiles.' : 'Saved to your private list.')
      break
    }
    case 'rotate':
      return newCode()
    case 'ondate': {
      const input = $('#search [name="date"]')
      input.value = input.value === value ? '' : value
      input.dispatchEvent(new Event('input', { bubbles: true }))
      break
    }
    case 'menu':
      $('#menu').hidden = !$('#menu').hidden
      $('.mobile').setAttribute('aria-expanded', String(!$('#menu').hidden))
      break
    case 'close':
      close()
      break
    case 'reload':
      if ($('#results')) return refreshDirectory(true)
      return render()
    case 'reconnect':
      return location.reload()
    case 'filters':
      return filtersDialog()
    case 'clear':
      close()
      filters = {}
      origin = null
      ++seq
      return browse(currentPage === 'home' && !user)
    case 'kind':
      if (kind !== value) {
        kind = value
        sortBy = ''
        filters = {}
        origin = null
        if (currentPage === 'home') {
          ++seq
          await browse(!user)
        } else go(kind + 's')
      }
      break
    case 'logout':
      // A local sign-out can notify the session listener before the request resolves.
      // Return to the public directory and clear all in-memory account state together.
      changingSession = true
      try {
        sessionStorage.removeItem('listing-return')
        await api.logout()
        history.replaceState(null, '', location.pathname + '#home')
        return location.reload()
      } catch (error) {
        changingSession = false
        throw error
      }
    case 'pitch':
    case 'match':
    case 'pass':
    case 'unblock':
      await api.action(a, value)
      toast(
        {
          pitch: 'Pitch sent.',
          pass: 'Pitch declined.',
          match: 'You matched. Chat is open.',
          unblock: 'Profile unblocked.',
        }[a],
      )
      go(a === 'unblock' ? 'account' : 'matches')
      break
    case 'decline':
    case 'accept': {
      const id = await api.action(a, findOffer(value).other, { id: value })
      go(a === 'accept' ? 'gig/' + id : 'matches')
      break
    }
    case 'block':
    case 'report':
    case 'cancel': {
      const report = a === 'report',
        block = a === 'block'
      const heading = report ? 'Report profile' : block ? 'Block profile' : 'Cancel gig'
      dialog(
        heading,
        `<form id="${a}" data-id="${value}">${block ? '<p>Both profiles and chat will be hidden. Pending offers will close. Confirmed gigs stay active until cancelled separately.</p>' : area('reason', report ? 'What happened?' : 'Reason shared with both sides', report ? 1500 : 1000)}${submit(report ? 'Send report' : heading)}${btn('close', 'Go back', 'quiet')}</form>`,
      )
      break
    }
  }
}
document.addEventListener('click', async (ev) => {
  const a = ev.target.closest('a')
  if (a && a.hash && !a.target && (a.closest('.join-here') || (!user && a.closest('header')))) {
    const path = listingRoute(location.hash.slice(1))
    if (path && /^#(login|signup|edit)(\/|$)/.test(a.hash)) sessionStorage.setItem('listing-return', path)
  }
  if (a && a.hash && a.hash === location.hash && !a.target) {
    ev.preventDefault()
    render()
    return
  }
  if (ev.target.closest('.date') && !ev.target.closest('input')) {
    const picker = $('.date input')
    if (picker?.showPicker) {
      ev.preventDefault()
      picker.showPicker()
      return
    }
  }
  const button = ev.target.closest('[data-do]')
  if (!button) return
  button.disabled = true
  try {
    await doAction(button.dataset.do, button.dataset.value)
  } catch (err) {
    toast(friendlyError(err))
  } finally {
    button.disabled = false
  }
})
document.addEventListener('submit', async (ev) => {
  ev.preventDefault()
  const f = ev.target,
    fd = new FormData(f),
    data = Object.fromEntries(fd),
    id = f.dataset.id
  const button = f.querySelector('button[type=submit]'),
    error = f.querySelector('.error:not(.field-help)')
  if (!button || button.disabled || (changingSession && ['auth', 'recover'].includes(f.id))) return
  button.disabled = true
  const original = button.innerHTML
  if (f.id === 'edit') button.textContent = 'Saving…'
  if (f.id === 'auth') button.textContent = data.kind ? 'Creating account…' : 'Logging in…'
  error.textContent = ''
  try {
    switch (f.id) {
      case 'agree-terms': {
        if (!data.agree) throw Error('Read and accept the Terms to continue.')
        agreementTime = await api.acceptTerms(me?.kind || data.kind)
        me = await api.profile(user.id)
        if (!me || !agreementTime) throw Error('Could not complete your account. Try again.')
        googleRole = null
        subscribe()
        await finishSetup()
        break
      }
      case 'auth':
      case 'recover': {
        changingSession = true
        try {
          const resetting = f.id === 'recover'
          const email = data.email.trim()
          if (resetting) await api.recover(email, data.code, data.password)
          else if (data.kind) await api.register(email, data.password, data.kind, data.agree === 'on')
          try {
            user = await api.authenticate(email, data.password)
          } catch (err) {
            if (!resetting && !data.kind) throw err
            loginNotice = resetting
              ? 'Your password was changed. Log in with the new password.'
              : 'Your account was created. Log in to finish setup.'
            go('login')
            break
          }
          try {
            await loadAccount()
          } catch (err) {
            accountError = err
            connectionProblem(err)
            break
          }
          if (!me || !agreementTime) {
            googleRole = data.kind
            go('agreement')
            break
          }
          subscribe()
          filters = {}
          origin = null
          if (resetting) toast('Password updated.')
          await finishSetup()
        } finally {
          changingSession = false
        }
        break
      }
      case 'edit':
        {
          const result = await saveProfile(fd)
          if (!result) break
          me = result
          if (!me.published) break
        }
        filters = {}
        origin = null
        toast('Published in ' + (me.kind === 'venue' ? 'Venues' : 'Bands') + '.')
        go(accountDestination())
        break
      case 'post-call': {
        data.genres = fd.getAll('genres')
        if (!data.genres.length) throw Error('Pick at least one genre for your set.')
        const { id } = await api.postCall(data)
        go('call/' + id)
        toast('Call published. You can now share the link.')
        break
      }
      case 'call-confirm': {
        const op = f.dataset.op
        const result =
          op === 'close' ? await api.closeCall(id) : await api.callAction(op, id, f.dataset.band || null)
        close()
        if (op === 'offer') go('request/' + result)
        else {
          toast(
            {
              apply: 'Application sent.',
              pass: 'Application declined.',
              withdraw: 'Application withdrawn.',
              close: 'Call closed.',
            }[op],
          )
          await render(true)
        }
        break
      }
      case 'publish-kit':
      case 'revoke-kit': {
        const on = f.id === 'publish-kit'
        if (on) await api.publishKit(me.id)
        else await api.revokeKit(me.id)
        close()
        await render(true)
        toast(on ? 'Your link is ready to copy.' : 'Link disabled.')
        break
      }
      case 'contact':
        if (data.body.trim().length < 5) throw Error('Please write a longer message.')
        await api.contact(data)
        f.innerHTML =
          '<h3>Message received</h3><p>Your note is saved for the operator.</p>' +
          link('home', 'Go home', 'secondary')
        break
      case 'filters':
        f.applyFilters(data)
        break
      case 'password':
        await api.password(data.password)
        f.reset()
        toast('Password updated.')
        break
      case 'offer': {
        const request = f.dataset.request
        data.equipment = fd.getAll('equipment')
        if (request) data.id = request
        const rid = await api.action(request ? 'counter' : 'request', f.dataset.person, data)
        go('request/' + rid)
        break
      }
      case 'send':
        if (!data.body.trim()) throw Error('Write a message first.')
        await api.send(chatID, data.body.trim())
        if (f.elements.body.value === data.body) f.reset()
        f.elements.body.focus()
        await loadThread()
        break
      case 'report':
        if (data.reason.trim().length < 3) throw Error('Please describe what happened.')
        await api.report(id, data.reason.trim())
        close()
        toast('Report sent to the operator.')
        break
      case 'block':
        await api.action('block', id)
        close()
        toast('Profile blocked.')
        go('matches')
        break
      case 'cancel':
        await api.action('cancel', findGig(id).other, { id, reason: data.reason })
        close()
        toast('Gig cancelled.')
        render()
        break
    }
  } catch (err) {
    error.textContent = friendlyError(err)
    error.scrollIntoView({ block: 'nearest' })
  } finally {
    if (f.id === 'auth' || (f.id === 'edit' && button.textContent === 'Saving…')) button.innerHTML = original
    button.disabled = false
  }
})
async function start() {
  $('footer').innerHTML = footer()
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
  try {
    const returned = await api.googleReturn()
    user = await api.session()
    if (user) {
      await loadAccount()
      if (me && agreementTime) {
        subscribe()
        if (needsCode && ['signup', 'login', 'recover', 'edit', 'backup', 'home', ''].includes(route()[0]))
          await finishSetup()
      }
      if (returned) {
        googleRole = returned.role
        const dest = me && agreementTime ? accountDestination() : 'agreement'
        history.replaceState(null, '', location.pathname + '#' + dest)
      }
    } else if (returned) {
      loginNotice = returned.error || 'Please sign in again.'
      history.replaceState(null, '', location.pathname + '#login')
    }
    window.addEventListener('hashchange', () => render())
    api.watchSession((account) => {
      if (!changingSession && account?.id !== user?.id) location.reload()
    })
    await render()
  } catch (err) {
    connectionProblem(err)
  }
}
start()
