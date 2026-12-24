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
export function hero() {
  return `<section class="hero"><div class="wrap stage">
 <div class="intro">
 <h1>Find a venue.<br>Book a band.</h1>
 <p>Tell us about your band or your room. See who fits and when they’re free.</p>
 <div class="start-actions">${link('signup/band', 'I’m in a band', 'primary', 'Guitar')}${link('signup/venue', 'I run a venue', 'secondary', 'Building2')}</div>
 </div>
 <img class="mic" src="mic.webp" width="1728" height="910" alt="" fetchpriority="high">
 </div></section>`
}
