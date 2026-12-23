import { e, link, empty, title } from './ui.js'
import { fit, upcoming, dateLabel, distance } from './domain.js'
import { money, card } from './profile.js'

export function savedView(me, rows) {
  const kind = me.kind === 'venue' ? 'bands' : 'venues'
  const back = link(kind, 'Browse ' + kind, 'secondary', 'Search')
  const body = rows.length
    ? `<div class="grid">${rows.map(({ target: p, gig_date }) => card(p, me, selectedDay(p, gig_date), true, true)).join('')}</div>`
    : empty(
        'Heart',
        'No saved ' + kind + ' yet',
        'Tap Save on a profile to keep it here. Only you can see this list.',
        back,
      )
  return `<section class="wrap content saved-view"><div class="split-heading">${title('Saved ' + kind)}${rows.length ? `<div class="row">${back}${link('compare', 'Compare', 'primary', 'ListFilter')}</div>` : ''}</div>
 ${rows.length ? '<p>Private to you. Saving a profile doesn’t send a pitch or request.</p>' : ''}
 ${body}</section>`
}

export function selectedDay(p, date) {
  return date && upcoming(p).includes(date) ? date : ''
}
export function compareView(me, rows) {
  if (!rows.length) return savedView(me, rows)
  const venues = me.kind === 'band'
  const people = rows.map(({ target: p, gig_date }) => {
    const selected = selectedDay(p, gig_date)
    const match = fit(me, p, selected)
    return {
      p,
      data: {
        Location: p.city,
        ...(me.city ? { Distance: distance(me, p) + ' mi' } : {}),
        ...(match
          ? {
              Match: match.score + '%',
              'Shared dates': fit(me, p).dates.map(dateLabel).join(' · ') || 'None yet',
            }
          : {}),
        'Saved date': selected ? dateLabel(selected) : gig_date ? 'No longer open' : 'Any date',
        [venues ? 'Budget' : 'Fee']: money(p).trim(),
        [venues ? 'Capacity' : 'Typical draw']: (venues ? p.capacity : p.draw) + ' people',
        Genres: p.genres.join(', '),
        ...(venues
          ? {
              Equipment: p.equipment.join(', ') || 'None listed',
              'Pay model': p.models.join(', '),
              'Age policy': p.age,
            }
          : { 'Set length': p.minutes + ' min', Sound: p.pa, 'Gear needed': p.backline || 'None listed' }),
      },
    }
  })
  const stats = Object.keys(people[0].data)
  return `<section class="wrap content saved-view">
 <div class="split-heading">${title('Compare ' + (venues ? 'venues' : 'bands'))}${link('saved', 'Back to saved', 'secondary', 'Heart')}</div>
 <p>${rows.length === 1 ? 'Save another profile to compare it with this one.' : rows.length > 2 ? 'Scroll across to compare more. Select a name to see their profile.' : 'Select a name to see the full profile.'}</p>
 <div class="comparison ${people.length === 2 ? 'pair' : ''}" tabindex="0" role="region" aria-label="Saved profiles">
 <table><thead><tr><th scope="col">${venues ? 'Venue' : 'Band'}</th>${people.map(({ p }) => `<th scope="col">${link('profile/' + p.id + '/saved', p.name)}</th>`).join('')}</tr></thead>
 <tbody>${stats.map((key) => `<tr><th scope="row">${key}</th>${people.map(({ data }) => `<td>${e(data[key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="row">${link(venues ? 'venues' : 'bands', venues ? 'Find venues' : 'Find bands', 'primary', 'Search')}</div></section>`
}
