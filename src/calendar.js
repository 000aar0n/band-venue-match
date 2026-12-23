import { BUSINESS_NAME } from '../config.js'

// RFC 5545 text fields and 75-octet content lines, including UTF-8 names.
const escapeText = (s) =>
  String(s)
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[;,]/g, '\\$&')
const stamp = (instant) =>
  new Date(instant)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
const encoder = new TextEncoder()
function fold(line) {
  let out = '',
    width = 0
  for (const character of line) {
    const bytes = encoder.encode(character).length
    if (width + bytes > 75) {
      out += '\r\n '
      width = 1
    }
    out += character
    width += bytes
  }
  return out
}
export function calendarEvent(gig, request) {
  if (gig.cancelled_at) throw Error('This gig was cancelled.')
  const start = Date.parse(request.starts_at)
  const end = start + request.minutes * 60000
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//' + escapeText(BUSINESS_NAME) + '//Gig//EN',
    'BEGIN:VEVENT',
    'UID:' + gig.id,
    'DTSTAMP:' + stamp(gig.confirmed_at),
    'DTSTART:' + stamp(start),
    'DTEND:' + stamp(end),
    'SUMMARY:' + escapeText(gig.band_name + ' at ' + gig.venue_name),
    'LOCATION:' + escapeText([gig.venue_name, gig.venue_area, gig.venue_city].filter(Boolean).join(', ')),
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
export function downloadCalendar(gig, r) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([calendarEvent(gig, r)], { type: 'text/calendar;charset=utf-8' }))
  a.download = 'gig-' + r.gig_date + '.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
