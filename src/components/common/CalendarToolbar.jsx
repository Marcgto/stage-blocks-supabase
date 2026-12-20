import React from 'react'
import { ChevronLeft, ChevronRight, SlidersHorizontal, CalendarCheck } from 'lucide-react'
import { format, addDays, addWeeks, addMonths } from 'date-fns'
import { colors, spacing, cards, inputs, calendar } from '../../designTokens'
import { nowInZone } from '../../utils/timeZone'

const VIEWS = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
  { value: 'agenda', label: 'Agenda' },
]

const AGENDA_DAYS = 30 // react-big-calendar's agenda length

// The date one screen before (-1) or after (+1) the current one
export const stepDate = (date, view, direction) => {
  if (view === 'month') return addMonths(date, direction)
  if (view === 'week') return addWeeks(date, direction)
  return addDays(date, direction * (view === 'agenda' ? AGENDA_DAYS : 1))
}

const titleFor = (date, view) => {
  // Short titles so everything fits on one phone line (like Google Calendar)
  if (view === 'day') return format(date, 'EEE, MMM d')
  return format(date, 'MMM yyyy')
}

const iconButton = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
  width: calendar.iconButtonSize, height: calendar.iconButtonSize, padding: 0,
  background: 'none', border: 'none', borderRadius: '50%', cursor: 'pointer', color: colors.textPrimary,
}

// One line above the calendar: ‹ title ›, today, view picker, view options
const CalendarToolbar = ({ date, view, onDateChange, onViewChange, onOpenOptions, hasFilters }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginBottom: cards.content.elementGap }}>
    <div style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
      <button type="button" style={iconButton} title="Previous" onClick={() => onDateChange(stepDate(date, view, -1))}><ChevronLeft size={20} /></button>
      <span style={{ fontWeight: 600, color: colors.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titleFor(date, view)}</span>
      <button type="button" style={iconButton} title="Next" onClick={() => onDateChange(stepDate(date, view, 1))}><ChevronRight size={20} /></button>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, flexShrink: 0 }}>
      <button type="button" style={iconButton} title="Today" onClick={() => onDateChange(nowInZone())}><CalendarCheck size={20} /></button>
      <select value={view} onChange={(e) => onViewChange(e.target.value)} aria-label="Calendar view"
        style={{ height: calendar.iconButtonSize, borderRadius: inputs.borderRadius, border: `1px solid ${inputs.border}`, backgroundColor: inputs.bg, color: inputs.text, fontSize: '14px', fontFamily: 'inherit' }}>
        {VIEWS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
      </select>
      <button type="button" style={iconButton} title="Show / hide events" onClick={onOpenOptions}>
        <SlidersHorizontal size={20} />
        {/* Dot = something is being hidden */}
        {hasFilters && <span style={{ position: 'absolute', top: '6px', right: '6px', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: colors.button }} />}
      </button>
    </div>
  </div>
)

export default CalendarToolbar
