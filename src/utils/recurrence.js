// ============================================
// Repeating events (Google Calendar style)
// A repeating event is stored ONCE with a rule like "RRULE:FREQ=WEEKLY;BYDAY=TU".
// These helpers turn that rule into the individual dates shown on the calendar.
// ============================================
import { RRule } from 'rrule'
import { toZoned, fromZoned } from './timeZone'

// The rrule library works in UTC. To keep "every Tuesday at 7 pm" at 7 pm all year
// (even across daylight saving changes), we hand it the project's clock times dressed up as UTC,
// then turn its answers back into real moments. This is the approach rrule recommends.
// "Clock times" are the project's time zone (see timeZone.js), not the device's.
const toFakeUTC = (date) => {
  const wall = toZoned(date)
  return new Date(Date.UTC(
    wall.getFullYear(), wall.getMonth(), wall.getDate(),
    wall.getHours(), wall.getMinutes(), wall.getSeconds()
  ))
}

const fromFakeUTC = (date) => fromZoned(new Date(
  date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(),
  date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()
))

const pad = (n) => String(n).padStart(2, '0')

// Weekday order used by the form: 0 = Monday ... 6 = Sunday (same as rrule)
export const WEEKDAYS = [
  { value: 0, short: 'Mon' },
  { value: 1, short: 'Tue' },
  { value: 2, short: 'Wed' },
  { value: 3, short: 'Thu' },
  { value: 4, short: 'Fri' },
  { value: 5, short: 'Sat' },
  { value: 6, short: 'Sun' },
]
const RRULE_DAYS = [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA, RRule.SU]

// JavaScript counts Sunday as 0; the form counts Monday as 0
export const weekdayOf = (date) => (toZoned(date).getDay() + 6) % 7

const FREQUENCIES = {
  daily: RRule.DAILY,
  weekly: RRule.WEEKLY,
  monthly: RRule.MONTHLY,
  yearly: RRule.YEARLY,
}

export const emptyRecurrence = (startDate = new Date()) => ({
  freq: 'none',          // none | daily | weekly | monthly | yearly
  interval: 1,           // every N days/weeks/...
  weekdays: [weekdayOf(startDate)],
  endType: 'never',      // never | on | after
  untilDate: '',         // yyyy-mm-dd when endType = 'on'
  count: 10,             // number of times when endType = 'after'
})

// Form choices -> rule text saved in the database (null = does not repeat)
export const buildRule = (recurrence) => {
  if (!recurrence || recurrence.freq === 'none') return null
  const options = {
    freq: FREQUENCIES[recurrence.freq],
    interval: Math.max(1, Number(recurrence.interval) || 1),
  }
  if (recurrence.freq === 'weekly' && recurrence.weekdays?.length) {
    options.byweekday = [...recurrence.weekdays].sort().map((d) => RRULE_DAYS[d])
  }
  if (recurrence.endType === 'on' && recurrence.untilDate) {
    const [y, m, d] = recurrence.untilDate.split('-').map(Number)
    options.until = new Date(Date.UTC(y, m - 1, d, 23, 59, 59))
  }
  if (recurrence.endType === 'after' && recurrence.count) {
    options.count = Math.max(1, Number(recurrence.count))
  }
  return RRule.optionsToString(options)
}

// Rule text from the database -> form choices
export const ruleToForm = (rule, startDate) => {
  const form = emptyRecurrence(startDate)
  if (!rule) return form
  const options = RRule.parseString(rule)
  form.freq = Object.keys(FREQUENCIES).find((key) => FREQUENCIES[key] === options.freq) || 'none'
  form.interval = options.interval || 1
  if (options.byweekday) {
    form.weekdays = [].concat(options.byweekday).map((d) => (typeof d === 'number' ? d : d.weekday))
  }
  if (options.until) {
    const u = options.until
    form.endType = 'on'
    form.untilDate = `${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}`
  } else if (options.count) {
    form.endType = 'after'
    form.count = options.count
  }
  return form
}

// Plain-English description, e.g. "Every week on Tuesday"
export const describeRule = (rule) => {
  if (!rule) return ''
  const text = new RRule(RRule.parseString(rule)).toText()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const ruleForEvent = (row) => {
  const options = RRule.parseString(row.recurrence_rule)
  options.dtstart = toFakeUTC(new Date(row.start_at))
  return new RRule(options)
}

// For "this and following": the series' rule, cut so it stops just before the given date
export const endSeriesBefore = (row, occurrenceStart) => {
  const options = RRule.parseString(row.recurrence_rule)
  delete options.count
  options.until = new Date(toFakeUTC(occurrenceStart).getTime() - 1000)
  return RRule.optionsToString(options)
}

// How many dates a series has before the given one (used to split an "After N times" series)
export const countBefore = (row, occurrenceStart) =>
  ruleForEvent(row).between(toFakeUTC(new Date(row.start_at)), toFakeUTC(occurrenceStart), true)
    .filter((d) => d < toFakeUTC(occurrenceStart)).length

// When a series moves from `from` to `to`, move another of its dates the same way:
// same number of days, new clock time (safe across daylight saving changes)
export const moveDate = (date, from, to) => {
  const wallFrom = toZoned(from)
  const wallTo = toZoned(to)
  const dayOf = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const days = Math.round((dayOf(wallTo) - dayOf(wallFrom)) / 86400000)
  const d = toZoned(date)
  return fromZoned(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, wallTo.getHours(), wallTo.getMinutes(), wallTo.getSeconds()))
}

// Is this date the very first one of the series?
export const isFirstOccurrence = (row, occurrenceStart) =>
  new Date(row.start_at).getTime() === occurrenceStart.getTime()

// One calendar entry (what react-big-calendar displays)
const toCalendarEvent = (row, start, end) => ({
  id: `${row.id}_${start.getTime()}`,
  title: row.title,
  start,
  end,
  allDay: row.all_day,
  row,                              // the database row it came from
  occurrenceStart: start,           // which date of the series this is
  isRecurring: !!row.recurrence_rule,
})

// Database rows -> calendar entries between rangeStart and rangeEnd
export const expandEvents = (rows, rangeStart, rangeEnd) => {
  const events = []
  rows.forEach((row) => {
    const start = new Date(row.start_at)
    const end = new Date(row.end_at)
    const duration = end.getTime() - start.getTime()

    if (!row.recurrence_rule) {
      if (end >= rangeStart && start <= rangeEnd) events.push(toCalendarEvent(row, start, end))
      return
    }

    const removed = new Set((row.recurrence_exceptions || []).map((d) => new Date(d).getTime()))
    ruleForEvent(row)
      .between(toFakeUTC(new Date(rangeStart.getTime() - duration)), toFakeUTC(rangeEnd), true)
      .map(fromFakeUTC)
      .filter((occurrence) => !removed.has(occurrence.getTime()))
      .forEach((occurrence) => {
        events.push(toCalendarEvent(row, occurrence, new Date(occurrence.getTime() + duration)))
      })
  })
  return events
}
