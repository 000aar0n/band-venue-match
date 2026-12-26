export const genres = [
  'Rock',
  'Indie',
  'Alternative',
  'Pop',
  'Punk',
  'Metal',
  'Folk',
  'Jazz',
  'Blues',
  'Country',
  'Hip-hop',
  'Electronic',
  'R&B',
  'Soul',
  'Funk',
  'Reggae',
  'Latin',
  'Classical',
  'Acoustic',
  'Experimental',
  'Other',
]
export const nights = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const models = ['Flat fee', 'Door split', 'Guarantee versus door']
export const gear = ['Stage', 'PA', 'Backline', 'Sound engineer']
export const services = {
  'Apple Music': 'music.apple.com',
  Spotify: 'open.spotify.com',
  YouTube: 'youtube.com',
  SoundCloud: 'soundcloud.com',
  Bandcamp: 'bandcamp.com',
}
export const today = (date = new Date()) =>
  new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export function dateInZone(zone, date = new Date()) {
  try {
    return zone
      ? new Intl.DateTimeFormat('sv-SE', {
          timeZone: zone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(date)
      : today(date)
  } catch {
    return today(date)
  }
}
export const dateLabel = (d) =>
  new Date(d + 'T12:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
export const day = (d) => nights[new Date(d + 'T12:00').getDay()]
export function musicURL(service, value) {
  try {
    const u = new URL(value),
      host = services[service]
    if (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      host &&
      (u.hostname === host ||
        u.hostname.endsWith('.' + host) ||
        (service === 'YouTube' && u.hostname === 'youtu.be'))
    )
      return u.href
  } catch {}
  return ''
}
export function embed(value) {
  try {
    const u = new URL(musicURL('YouTube', value))
    const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop()
    if (/^[\w-]{11}$/.test(id)) return 'https://www.youtube-nocookie.com/embed/' + id
  } catch {}
  return ''
}
export function distance(a, b) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2
  return Math.round(7918 * Math.asin(Math.sqrt(Math.min(h, 1))))
}
export const scoringRules = [
  ['Genres', 30, 'At least one genre in common.'],
  ['Distance', 20, 'The venue is within the band’s travel radius, measured between city centers.'],
  ['Room size', 15, 'The band typically brings between 25% and 100% of the room’s capacity.'],
  ['Budget', 20, 'The venue’s budget and the band’s fee range overlap.'],
  ['Dates', 15, 'Both calendars list the same upcoming date. With a date filter, both must list that day.'],
]
export function upcoming(p, start = dateInZone(p.time_zone)) {
  return [...new Set(p.dates || [])].filter((d) => d >= start).sort()
}
export function sharedDates(band, venue, date) {
  const start = dateInZone(venue.time_zone)
  const open = new Set(venue.dates || [])
  return upcoming(band, start).filter((d) => open.has(d) && (!date || d === date))
}
export function fit(me, p, date) {
  if (!me?.published || me.kind === p.kind) return null
  const [band, venue] = me.kind === 'band' ? [me, p] : [p, me]
  const miles = distance(band, venue),
    reasons = [],
    missing = []
  const shared = band.genres.filter((g) => venue.genres.includes(g))
  const fits = band.draw <= venue.capacity && band.draw >= venue.capacity * 0.25
  const dates = sharedDates(band, venue, date)
  const budget = band.low <= venue.high && venue.low <= band.high
  const matches = [
    [shared.length > 0, shared.join(' / ') + ' match', 'Different genres'],
    [
      miles <= band.radius,
      miles ? miles + ' mi away' : band.city === venue.city ? 'Same city' : 'Under 1 mi',
      'Outside travel radius',
    ],
    [
      fits,
      me.kind === 'band' ? venue.capacity + ' capacity' : 'Brings ' + band.draw,
      'Draw outside room range',
    ],
    [budget, me.kind === 'band' ? 'Budget fits' : 'Within budget', 'Fee ranges differ'],
    [dates.length > 0, dates.length ? dateLabel(dates[0]) + ' works for both' : '', 'No shared date'],
  ]
  let score = 0
  const breakdown = scoringRules.map(([label, max, rule], i) => {
    const [ok, yes, no] = matches[i]
    const earned = ok ? max : 0
    score += earned
    const reason = ok ? yes : no
    ;(ok ? reasons : missing).push(reason)
    return { label, max, rule, earned, reason }
  })
  return { score, reasons, missing, miles, breakdown, dates }
}
export const normalize = (s) => s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export function filterProfiles(list, f, origin) {
  return list.filter((p) => {
    const size = p.kind === 'venue' ? p.capacity : p.draw
    return (
      (!f.q || normalize([p.name, p.city, ...p.genres].join(' ')).includes(normalize(f.q))) &&
      (!f.city || normalize(p.city).includes(normalize(f.city))) &&
      (!f.genre || p.genres.includes(f.genre)) &&
      (!f.distance || (origin && distance(origin, p) <= +f.distance)) &&
      (!f.min || p.high >= +f.min) &&
      (!f.max || p.low <= +f.max) &&
      (!f.small || size >= +f.small) &&
      (!f.large || size <= +f.large) &&
      (!f.date || (p.dates.includes(f.date) && f.date >= dateInZone(p.time_zone)))
    )
  })
}
export function pay(r) {
  const dollars =
    '$' +
    Number(r.amount).toLocaleString('en-US', {
      minimumFractionDigits: Number(r.amount) % 1 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  return r.model === models[0]
    ? dollars
    : r.model === models[1]
      ? r.percentage + '% of the door'
      : dollars + ' or ' + r.percentage + '% of the door, whichever is higher'
}
