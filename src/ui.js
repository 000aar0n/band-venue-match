import {
  Guitar,
  Building2,
  AudioLines,
  Search,
  SlidersHorizontal,
  MapPin,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
  CircleUserRound,
  Check,
  Flag,
  Ban,
  Send,
  MessageCircle,
  Handshake,
  Ticket,
  Plus,
  Compass,
  MicVocal,
  Speaker,
  Music2,
  CalendarCheck,
  Radio,
  LogOut,
  Settings2,
  Pencil,
  Clock3,
  CircleAlert,
  Sparkles,
  Inbox,
  ShieldCheck,
  Music,
  BadgeDollarSign,
  Banknote,
  Headphones,
  ScanLine,
  ListFilter,
  Zap,
  Calendar,
  Warehouse,
  Mail,
  Heart,
  Bookmark,
  ArrowRight,
} from 'lucide'
import { BUSINESS_NAME } from '../config.js'
const icons = {
  Guitar,
  Building2,
  AudioLines,
  Search,
  SlidersHorizontal,
  MapPin,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
  CircleUserRound,
  Check,
  Flag,
  Ban,
  Send,
  MessageCircle,
  Handshake,
  Ticket,
  Plus,
  Compass,
  MicVocal,
  Speaker,
  Music2,
  CalendarCheck,
  Radio,
  LogOut,
  Settings2,
  Pencil,
  Clock3,
  CircleAlert,
  Sparkles,
  Inbox,
  ShieldCheck,
  Music,
  BadgeDollarSign,
  Banknote,
  Headphones,
  ScanLine,
  ListFilter,
  Zap,
  Calendar,
  Warehouse,
  Mail,
  Heart,
  Bookmark,
  ArrowRight,
}
export const e = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s],
  )
export const name = e(BUSINESS_NAME)
export const icon = (key, size = 19) =>
  key
    ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">${icons[
        key
      ]
        .map(
          ([tag, attrs]) =>
            `<${tag} ${Object.entries(attrs)
              .map(([k, v]) => k + '="' + v + '"')
              .join(' ')}/>`,
        )
        .join('')}</svg>`
    : ''
export const link = (route, title, style = '', i = '') =>
  `<a href="#${route}" class="${style}">${icon(i)}${e(title)}</a>`
export const btn = (a, title, style = '', i = '', value = '') =>
  `<button type="button" class="${style}" data-do="${a}" data-value="${e(value)}">${icon(i)}${e(title)}</button>`
export const input = (key, label, type = 'text', value = '', atts = 'required') =>
  `<label>${label}<input type="${type}" name="${key}" value="${e(value)}" ${atts}></label>`
export const choices = (key, label, values, value, placeholder = 'Select one', required = true) =>
  `<label>${label}<select name="${key}" ${required ? 'required' : ''}>${placeholder ? `<option value="">${placeholder}</option>` : ''}${values.map((v) => `<option ${v === value ? 'selected' : ''}>${e(v)}</option>`).join('')}</select></label>`
export const checks = (key, label, values, selected = []) =>
  `<fieldset><legend>${label}</legend><div class="chips">${values.map((v) => `<label><input type="checkbox" name="${key}" value="${e(v)}" ${selected.includes(v) ? 'checked' : ''}><span>${e(v)}</span></label>`).join('')}</div></fieldset>`
export const area = (key, label, n = 1000) =>
  `<label>${label}<textarea rows="4" name="${key}" maxlength="${n}" required></textarea></label>`
export const submit = (title, i = '') =>
  `<p class="error" role="alert"></p><button class="primary" type="submit">${icon(i)}${e(title)}</button>`
export const empty = (i, title, text, link = '') => {
  const illustration = i === 'Building2' ? 'case' : i === 'Guitar' ? 'amp' : null
  return `<div class="empty">${illustration ? `<img src="${illustration}.svg" alt="" width="110" height="79">` : icon(i, 32)}<h3>${e(title)}</h3>${text ? `<p>${e(text)}</p>` : ''}${link}</div>`
}
export const title = (heading, kicker = '') =>
  `<div class="heading">${kicker ? `<small>${e(kicker)}</small>` : ''}<h1>${e(heading)}</h1></div>`
export const tags = (arr) => `<div class="tags">${arr.map((g) => `<span>${e(g)}</span>`).join('')}</div>`
export const facts = (obj) =>
  `<dl>${Object.entries(obj)
    .map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`)
    .join('')}</dl>`
export const controls = (id) =>
  `<div class="controls">${btn('report', 'Report', 'quiet', 'Flag', id)}${btn('block', 'Block', 'quiet', 'Ban', id)}</div>`
const logo = `<a class="brand" href="#home"><img alt="" src="mark.svg" width="38" height="38">${name}</a>`
export function header(me, page) {
  const items = me
    ? [
        ['home', 'Directory'],
        ['matches', 'Matches'],
        ['chats', 'Messages'],
        ['gigs', 'Gigs'],
      ]
    : [
        ['home', 'Directory'],
        ['how', 'How it works'],
        ['safety', 'Safety'],
      ]
  const current =
    {
      venues: 'home',
      bands: 'home',
      profile: 'home',
      compare: 'saved',
      chat: 'chats',
      gig: 'gigs',
      offer: 'matches',
      request: 'matches',
      counter: 'matches',
      edit: 'account',
      backup: 'account',
    }[page] || page
  const desktop = me ? [items[0], ['saved', 'Saved'], ...items.slice(1)] : items
  const list = desktop.map(([route, text]) => link(route, text, route === current ? 'active' : '')).join('')
  const phone = me && !['edit', 'backup'].includes(page)
  const tabs = [...items, ['account', 'Account']]
  const bar = phone
    ? `<nav class="bottom-nav" aria-label="Main sections">${tabs.map(([path, label], i) => `<a href="#${path}" ${path === current ? 'aria-current="page"' : ''}>${icon(['Search', 'Handshake', 'MessageCircle', 'Ticket', 'CircleUserRound'][i], 22)}${i === 0 ? 'Find' : label}</a>`).join('')}</nav>`
    : ''
  const actions = me
    ? link('account', 'My account', 'profile-link', 'CircleUserRound')
    : link('login', 'Log in', 'login') + link('signup', 'Sign up', 'primary')
  return `<div class="wrap nav ${phone ? 'signed' : me ? 'setting-up' : 'visitor'}">${logo}<nav aria-label="Main">${list}</nav><div class="actions">${actions}</div>${phone ? link('saved', 'Saved', 'quick-help', 'Heart') : ''}<button type="button" class="mobile" aria-label="Menu" aria-expanded="false" aria-controls="menu" data-do="menu">${icon('Menu', 24)}</button></div>
 <nav id="menu" aria-label="Mobile" hidden>${list}${me ? link('account', 'My account') : link('login', 'Log in') + link('signup', 'Sign up', 'join-link')}</nav>${bar}`
}
export const termsLink = '<a href="terms.html" target="_blank" rel="noopener">Terms of Service</a>'
export function footer() {
  return `<div class="wrap foot">${logo}<nav aria-label="Info">${termsLink}${['Privacy', 'Safety', 'FAQ', 'Contact'].map((t) => link(t.toLowerCase(), t)).join('')}</nav></div>`
}
export function directoryInvite(kind) {
  const venue = kind === 'venue'
  const heading = venue ? 'Got a night to fill?' : 'Looking for your next gig?'
  const detail = venue
    ? 'No venues listed yet. Share your open dates so bands can pitch you.'
    : 'No bands listed yet. Share your music and dates so venues can book you.'
  return `<div class="empty open-call">
  <img src="${venue ? 'case' : 'amp'}.svg" width="144" height="104" alt="">
  <div><h3>${heading}</h3><p>${detail}</p></div>
  <a href="#signup/${venue ? 'venue' : 'band'}" class="listing-link">${venue ? 'List your venue' : 'Add your band'}${icon('ArrowRight')}</a>
 </div>`
}
export function hero() {
  return `<section class="hero"><div class="wrap stage">
 <div class="intro">
 <h1>Less chasing.<br><em>More gigs.<svg aria-hidden="true" viewBox="0 0 360 19" preserveAspectRatio="none">
   <path d="M2 13Q61 3 137 3C202 1 273 2 324 7L357 12Q327 10 313 11C211 6 107 7 19 16L7 17L13 15L1 16Z"/>
   <path d="M34 18C80 11 167 9 218 10C150 11 104 13 34 18Z"/>
 </svg></em></h1>
 <p>Find a band or venue that fits your sound, budget and dates. Book the gig directly.</p>
 <div class="start-actions">${link('signup/band', 'I’m in a band', 'primary', 'Guitar')}${link('signup/venue', 'I run a venue', 'secondary', 'Building2')}</div>
 </div>
 <div class="mic" aria-hidden="true">
 <svg class="sound-marks" viewBox="0 0 90 80" fill="currentColor" focusable="false">
   <path d="M66 35C61 27 53 8 54 5Q59 1 64 3C63 9 68 23 70 34Z"/>
   <path d="M47 48C36 41 17 26 14 19L22 13C29 23 41 35 51 44Z"/>
   <path d="M38 68C25 68 8 67 2 63L5 55C14 60 30 61 40 64Z"/>
 </svg>
 <img src="mic.webp" width="1729" height="910" alt="" fetchpriority="high">
 <svg class="jack" viewBox="0 0 208 54" focusable="false">
   <defs>
     <filter id="poster-ink" color-interpolation-filters="sRGB">
       <feColorMatrix type="matrix" values="
         .32 1.27 -.57 0 -.035
         .68  .11  .13 0  .039
         .38  .61 -.10 0  .006
         0    0    0   1  0"/>
     </filter>
   </defs>
   <g fill="currentColor">
     <path d="M0 19h28V13h9v-4h10V6h62v5h9v32h-9v5H47v-3H37v-4h-9v-6H0z"/>
     <path d="M112 20h65l8 4 11-5 10 6v4l-10 6-11-5-8 4h-65z" fill="var(--paper)" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
     <path d="M168 19h7v16h-7z"/>
     <path d="M38 13v28m10-30v32m49-32v32m9-30v28M54 14h36m-36 6h36" fill="none" stroke="var(--sage)" stroke-width="3"/>
   </g>
 </svg>
 </div>
 </div></section>`
}
