// ============================================
// Project time zone
// Every date and time in a project (calendar, dashboard, messages) is entered and shown in
// the project's own time zone, whatever time zone the phone or computer is set to.
//
// Dates are stored in the database as exact moments. The calendar library and the forms only
// know the device's clock, so we convert at the edges:
//   toZoned(moment)    -> a Date whose clock fields (hour, day...) read as the project's wall clock
//   fromZoned(wall)    -> the real moment for a wall-clock time entered in the project's zone
// ============================================
import { format } from 'date-fns'
import { TZDate } from '@date-fns/tz'

export const DEFAULT_TIME_ZONE = 'America/Toronto'

// Shown in the project form. The first one is the default.
export const TIME_ZONES = [
  { value: 'America/Toronto', label: 'Montreal / Toronto (Eastern)' },
  { value: 'America/Halifax', label: 'Halifax (Atlantic)' },
  { value: 'America/St_Johns', label: "St. John's (Newfoundland)" },
  { value: 'America/Winnipeg', label: 'Winnipeg (Central)' },
  { value: 'America/Regina', label: 'Saskatchewan (Central, no daylight saving)' },
  { value: 'America/Edmonton', label: 'Edmonton / Calgary (Mountain)' },
  { value: 'America/Vancouver', label: 'Vancouver (Pacific)' },
  { value: 'America/New_York', label: 'New York (Eastern, US)' },
  { value: 'America/Chicago', label: 'Chicago (Central, US)' },
  { value: 'America/Denver', label: 'Denver (Mountain, US)' },
  { value: 'America/Phoenix', label: 'Arizona (Mountain, no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (Pacific, US)' },
  { value: 'Europe/London', label: 'London' },
  { value: 'Europe/Paris', label: 'Paris / Berlin (Central Europe)' },
  { value: 'Australia/Sydney', label: 'Sydney' },
  { value: 'UTC', label: 'UTC' },
]

// The active project's zone. Set by AppProvider whenever the project changes.
let zone = DEFAULT_TIME_ZONE
export const setProjectTimeZone = (value) => { zone = value || DEFAULT_TIME_ZONE }
export const getProjectTimeZone = () => zone
export const zoneLabel = () => TIME_ZONES.find((z) => z.value === zone)?.label || zone

export const toZoned = (date) => {
  const z = new TZDate(new Date(date), zone)
  return new Date(z.getFullYear(), z.getMonth(), z.getDate(), z.getHours(), z.getMinutes(), z.getSeconds())
}

export const fromZoned = (wall) =>
  new Date(new TZDate(
    wall.getFullYear(), wall.getMonth(), wall.getDate(),
    wall.getHours(), wall.getMinutes(), wall.getSeconds(), 0, zone
  ).getTime())

// Format a real moment as the project's wall clock
export const formatInZone = (date, pattern) => format(toZoned(date), pattern)

// "Now" on the project's wall clock (for "today", "tomorrow" and the calendar's today marker)
export const nowInZone = () => toZoned(new Date())

// ---------- Helpers for the date and time inputs in forms ----------
export const dateInputValue = (date) => formatInZone(date, 'yyyy-MM-dd')
export const timeInputValue = (date) => formatInZone(date, 'HH:mm')
export const combineInZone = (dateStr, timeStr = '00:00', seconds = 0) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const [h, min] = timeStr.split(':').map(Number)
  return fromZoned(new Date(y, m - 1, d, h, min, seconds))
}
// The next full hour (default start of a new event or message)
export const nextFullHour = () => {
  const wall = nowInZone()
  wall.setHours(wall.getHours() + 1, 0, 0, 0)
  return fromZoned(wall)
}
