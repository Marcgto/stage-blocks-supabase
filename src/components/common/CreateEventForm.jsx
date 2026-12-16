import React, { useState } from 'react'
import { format } from 'date-fns'
import { colors, spacing, modals, cards, calendar, toggleChip, inputs } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import MemberSelect, { PARTICIPANT_GROUPS } from './MemberSelect'
import { supabase } from '../../lib/supabase'
import {
  weekdayOf, emptyRecurrence, buildRule, ruleToForm, endSeriesBefore, isFirstOccurrence, countBefore, moveDate,
} from '../../utils/recurrence'

const VISIBILITY_OPTIONS = [
  { value: 'everyone', label: 'Everyone in project' },
  { value: 'pms', label: 'PMs only' },
  { value: 'participants', label: 'Selected participants only' },
]

const FREQUENCY_OPTIONS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

const INTERVAL_UNITS = { daily: 'day(s)', weekly: 'week(s)', monthly: 'month(s)', yearly: 'year(s)' }

const SCOPE_OPTIONS = [
  { value: 'this', label: 'This event' },
  { value: 'following', label: 'This and following events' },
  { value: 'all', label: 'All events' },
]

// Quick participant groups (All + the shared Cast / Crew / PMs groups)
const GROUPS = [{ key: 'all', label: 'All', match: () => true }, ...PARTICIPANT_GROUPS]

const toDateInput = (d) => format(d, 'yyyy-MM-dd')
const toTimeInput = (d) => format(d, 'HH:mm')
const combine = (dateStr, timeStr = '00:00', seconds = 0) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const [h, min] = timeStr.split(':').map(Number)
  return new Date(y, m - 1, d, h, min, seconds)
}

// Pill button used for every single/multi choice in this form
const ToggleChip = ({ label, selected, onClick, color, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    style={{
      padding: toggleChip.padding,
      borderRadius: toggleChip.borderRadius,
      fontSize: toggleChip.fontSize,
      fontWeight: toggleChip.fontWeight,
      border: selected ? `1px solid ${color || toggleChip.selectedBg}` : toggleChip.border,
      backgroundColor: selected ? (color || toggleChip.selectedBg) : toggleChip.bg,
      color: selected ? toggleChip.selectedText : toggleChip.text,
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'all 0.2s',
    }}
  >
    {label}
  </button>
)

const Label = ({ children }) => (
  <label style={{
    display: 'block',
    color: modals.labelColor,
    marginBottom: spacing.xs,
    fontSize: modals.labelFontSize,
    fontWeight: modals.labelFontWeight,
  }}>
    {children}
  </label>
)

const chipRow = { display: 'flex', flexWrap: 'wrap', gap: spacing.xs }
const twoColumns = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: cards.content.elementGap }

/**
 * Create or edit a calendar event.
 * - event: the calendar entry being edited (null when creating). Its .row is the database row,
 *   its .start/.end the date that was clicked (one date of a series for repeating events).
 * - defaultStart: start date/time when creating from a clicked day.
 */
const CreateEventForm = ({ currentProject, members = [], event = null, defaultStart = null, defaultType = 'rehearsal', onSuccess, onCancel }) => {
  const isEditing = !!event
  const row = event?.row
  // "Add Event" button: next full hour (like Google Calendar)
  const nextHour = () => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return d }
  const initialStart = event?.start || defaultStart || nextHour()
  const initialEnd = event?.end || new Date(initialStart.getTime() + 2 * 60 * 60 * 1000)

  const [title, setTitle] = useState(row?.title || '')
  const [eventType, setEventType] = useState(row?.event_type || defaultType)
  const [allDay, setAllDay] = useState(row?.all_day || false)
  const [startDate, setStartDate] = useState(toDateInput(initialStart))
  const [startTime, setStartTime] = useState(toTimeInput(initialStart))
  const [endDate, setEndDate] = useState(toDateInput(initialEnd))
  const [endTime, setEndTime] = useState(toTimeInput(initialEnd))
  // Timed events show one date; the end date appears only when the event spans days, or on request
  const [showEndDate, setShowEndDate] = useState(toDateInput(initialStart) !== toDateInput(initialEnd))
  const [recurrence, setRecurrence] = useState(
    row?.recurrence_rule ? ruleToForm(row.recurrence_rule, initialStart) : emptyRecurrence(initialStart)
  )
  const [description, setDescription] = useState(row?.description || '')
  const [location, setLocation] = useState(row?.location || '')
  const [url, setUrl] = useState(row?.url || '')
  const [participantIds, setParticipantIds] = useState(row?.participant_ids || [])
  const [visibility, setVisibility] = useState(row?.visibility || 'everyone')

  const [scopeAction, setScopeAction] = useState(null) // 'save' | 'delete' when asking "which events?"
  const [scope, setScope] = useState('this')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const isRecurringRow = !!row?.recurrence_rule
  const updateRecurrence = (changes) => setRecurrence((r) => ({ ...r, ...changes }))

  // ---------- Participants (quick groups; individuals are picked in MemberSelect) ----------
  const groupMembers = (group) => members.filter(group.match)
  const isGroupSelected = (group) => {
    const ids = groupMembers(group).map((m) => m.id)
    return ids.length > 0 && ids.every((id) => participantIds.includes(id))
  }
  const toggleGroup = (group) => {
    const ids = groupMembers(group).map((m) => m.id)
    if (isGroupSelected(group)) setParticipantIds((cur) => cur.filter((id) => !ids.includes(id)))
    else setParticipantIds((cur) => [...new Set([...cur, ...ids])])
  }

  // A repeating event has no separate end date: "Ends" under Repeat says when the series stops
  const repeats = recurrence.freq !== 'none'
  const usesEndDate = showEndDate && !repeats
  // Did the user change the repeat settings? (the weekday just follows the date, so it's ignored)
  const settings = (r) => buildRule({ ...r, weekdays: [] })
  const ruleChanged = isRecurringRow && settings(recurrence) !== settings(ruleToForm(row.recurrence_rule, initialStart))
  // A weekly event repeats on the weekday of its date (no separate day picker)
  const ruleFromForm = () => buildRule({ ...recurrence, weekdays: [weekdayOf(getTimes().start)] })

  // ---------- Building what gets saved ----------
  const getTimes = () => {
    if (allDay) return { start: combine(startDate, '00:00'), end: combine(endDate, '23:59', 59) }
    const start = combine(startDate, startTime)
    if (usesEndDate) return { start, end: combine(endDate, endTime) }
    // One date only: an end time earlier than the start means it ends the next day
    const end = combine(startDate, endTime)
    if (end <= start) end.setDate(end.getDate() + 1)
    return { start, end }
  }

  // Moving the start time keeps the event's length (like Google Calendar)
  const changeStartTime = (value) => {
    if (value && startTime && endTime) {
      const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
      const length = (toMin(endTime) - toMin(startTime) + 1440) % 1440
      const newEnd = (toMin(value) + length) % 1440
      setEndTime(`${String(Math.floor(newEnd / 60)).padStart(2, '0')}:${String(newEnd % 60).padStart(2, '0')}`)
    }
    setStartTime(value)
  }

  const validate = () => {
    if (!title.trim()) return 'Name is required'
    if (!startDate || ((allDay || usesEndDate) && !endDate) || (!allDay && (!startTime || !endTime))) return 'Date and time are required'
    const { start, end } = getTimes()
    if (end < start) return 'The event must end after it starts'
    if (repeats && end - start > 24 * 60 * 60 * 1000) return 'A repeating event can\'t last more than a day. Use "Ends" under Repeat to set when it stops.'
    if (recurrence.freq !== 'none' && recurrence.endType === 'on' && !recurrence.untilDate) return 'Pick the date the repeat ends'
    return ''
  }

  const buildFields = () => {
    const { start, end } = getTimes()
    return {
      project_id: currentProject.id,
      event_type: eventType,
      title: title.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      url: url.trim() || null,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      all_day: allDay,
      participant_ids: participantIds,
      visibility,
      updated_at: new Date().toISOString(),
    }
  }

  // message: what the page shows afterwards (e.g. 'Event deleted'); empty = page default
  const run = async (action, message) => {
    try {
      setLoading(true)
      setError('')
      await action()
      onSuccess && onSuccess(message)
    } catch (err) {
      console.error('❌ Error saving event:', err)
      setError(err.message || 'Failed to save event')
      setLoading(false)
    }
  }

  const check = ({ error: dbError }) => { if (dbError) throw dbError }

  // ---------- Save ----------
  const handleSubmit = (e) => {
    e.preventDefault()
    const problem = validate()
    if (problem) { setError(problem); return }
    if (isEditing && isRecurringRow) { setScope(ruleChanged ? 'following' : 'this'); setScopeAction('save'); return }
    // (the scope step explains that repeat changes don't apply to "This event")
    saveSimple()
  }

  // New event, or editing an event that doesn't repeat
  const saveSimple = () => run(async () => {
    const fields = { ...buildFields(), recurrence_rule: ruleFromForm() }
    if (isEditing) check(await supabase.from('calendar_events').update(fields).eq('id', row.id))
    else check(await supabase.from('calendar_events').insert([fields]))
  })

  // Editing one date of a repeating event
  const saveWithScope = (chosen) => run(async () => {
    const fields = buildFields()
    const occurrence = event.occurrenceStart
    const effective = chosen === 'following' && isFirstOccurrence(row, occurrence) ? 'all' : chosen

    if (effective === 'this') {
      // Remove this date from the series, and save it as its own event
      check(await supabase.from('calendar_events')
        .update({ recurrence_exceptions: [...(row.recurrence_exceptions || []), occurrence.toISOString()] })
        .eq('id', row.id))
      check(await supabase.from('calendar_events').insert([{
        ...fields, recurrence_rule: null, series_id: row.id, original_start_at: occurrence.toISOString(),
      }]))
    } else if (effective === 'following') {
      // Stop the old series before this date, start a new series from here.
      // Dates already edited on their own stay as they are, and move to the new series.
      const newStart = new Date(fields.start_at)
      const later = (d) => new Date(d).getTime() >= occurrence.getTime()
      const move = (d) => moveDate(d, occurrence, newStart).toISOString()

      // "After N times" unchanged: the new series only gets the dates that are left
      const original = ruleToForm(row.recurrence_rule, initialStart)
      const keepsCount = original.endType === 'after' && recurrence.endType === 'after' && Number(recurrence.count) === Number(original.count)
      const count = keepsCount ? Math.max(1, original.count - countBefore(row, occurrence)) : recurrence.count

      const { data: created, error: insertError } = await supabase.from('calendar_events').insert([{
        ...fields,
        recurrence_rule: buildRule({ ...recurrence, count, weekdays: [weekdayOf(newStart)] }),
        recurrence_exceptions: (row.recurrence_exceptions || []).filter(later).map(move),
      }]).select()
      if (insertError) throw insertError

      await moveOverrides(occurrence, created[0].id, move)
      check(await supabase.from('calendar_events')
        .update({ recurrence_rule: endSeriesBefore(row, occurrence) })
        .eq('id', row.id))
    } else {
      // Whole series: move it the same way this date was moved
      const newStart = new Date(fields.start_at)
      const move = (d) => moveDate(d, occurrence, newStart).toISOString()
      const duration = new Date(fields.end_at).getTime() - newStart.getTime()
      const seriesStart = moveDate(row.start_at, occurrence, newStart)
      check(await supabase.from('calendar_events').update({
        ...fields,
        start_at: seriesStart.toISOString(),
        end_at: new Date(seriesStart.getTime() + duration).toISOString(),
        recurrence_rule: ruleFromForm(),
        recurrence_exceptions: (row.recurrence_exceptions || []).map(move),
      }).eq('id', row.id))
      await moveOverrides(new Date(0), row.id, move)
    }
  })

  // Re-link the individually edited dates (from `since` on) so the series doesn't recreate them
  const moveOverrides = async (since, seriesId, move) => {
    const { data, error: readError } = await supabase.from('calendar_events')
      .select('id, original_start_at').eq('series_id', row.id).eq('project_id', currentProject.id)
    if (readError) throw readError
    for (const override of data) {
      if (new Date(override.original_start_at) < since) continue
      check(await supabase.from('calendar_events')
        .update({ series_id: seriesId, original_start_at: move(override.original_start_at) })
        .eq('id', override.id))
    }
  }

  // ---------- Delete ----------
  const handleDelete = () => {
    if (isRecurringRow) { setScope('this'); setScopeAction('delete'); return }
    setScopeAction('confirmDelete')
  }

  // Confirmed inside the form: browser pop-ups can be blocked or auto-cancelled
  const deleteSingle = () =>
    run(async () => check(await supabase.from('calendar_events').delete().eq('id', row.id)), 'Event deleted')

  const deleteWithScope = (chosen) => run(async () => {
    const occurrence = event.occurrenceStart
    const effective = chosen === 'following' && isFirstOccurrence(row, occurrence) ? 'all' : chosen
    if (effective === 'this') {
      check(await supabase.from('calendar_events')
        .update({ recurrence_exceptions: [...(row.recurrence_exceptions || []), occurrence.toISOString()] })
        .eq('id', row.id))
    } else if (effective === 'following') {
      // Also removes later dates that were edited on their own
      check(await supabase.from('calendar_events').delete()
        .eq('series_id', row.id).eq('project_id', currentProject.id)
        .gte('original_start_at', occurrence.toISOString()))
      check(await supabase.from('calendar_events')
        .update({ recurrence_rule: endSeriesBefore(row, occurrence) })
        .eq('id', row.id))
    } else {
      // Also removes dates of this series that were edited on their own
      check(await supabase.from('calendar_events').delete().eq('id', row.id))
    }
  }, 'Event deleted')

  const errorBox = error && (
    <div style={{
      padding: spacing.sm,
      backgroundColor: colors.errorBg,
      borderRadius: '4px',
      border: `1px solid ${colors.error}`,
      color: colors.error,
    }}>
      {error}
    </div>
  )

  // ---------- Delete confirmation (one-time events) ----------
  if (scopeAction === 'confirmDelete') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
        {errorBox}
        <div style={{ color: colors.textPrimary }}>Delete "{row.title}"? This cannot be undone.</div>
        <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
          <Button variant="secondary" onClick={() => setScopeAction(null)} disabled={loading}>Back</Button>
          <Button onClick={deleteSingle} disabled={loading}>{loading ? 'Deleting...' : 'Delete'}</Button>
        </div>
      </div>
    )
  }

  // ---------- "Which events?" step (repeating events) ----------
  if (scopeAction) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
        {errorBox}
        <Label>{scopeAction === 'delete' ? 'Delete recurring event' : 'Edit recurring event'}</Label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs, alignItems: 'flex-start' }}>
          {SCOPE_OPTIONS.map((option) => (
            <ToggleChip
              key={option.value}
              label={option.label}
              selected={scope === option.value}
              onClick={() => setScope(option.value)}
              disabled={loading}
            />
          ))}
        </div>
        {scopeAction === 'save' && ruleChanged && scope === 'this' && (
          <div style={{ color: colors.textMuted, fontSize: modals.labelFontSize }}>
            Only this date will change. Your new repeat setting is not applied.
          </div>
        )}
        <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
          <Button variant="secondary" onClick={() => setScopeAction(null)} disabled={loading}>Back</Button>
          <Button
            onClick={() => (scopeAction === 'delete' ? deleteWithScope(scope) : saveWithScope(scope))}
            disabled={loading}
          >
            {loading ? 'Saving...' : (scopeAction === 'delete' ? 'Delete' : 'Save')}
          </Button>
        </div>
      </div>
    )
  }

  // ---------- Main form ----------
  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      {errorBox}

      <div>
        <Label>Name</Label>
        <Input placeholder="e.g. Act 1 rehearsal" value={title} onChange={(e) => setTitle(e.target.value)} disabled={loading} autoFocus />
      </div>

      <div>
        <Label>Type</Label>
        <div style={chipRow}>
          {Object.entries(calendar.eventTypes).map(([value, type]) => (
            <ToggleChip key={value} label={type.label} color={type.color} selected={eventType === value}
              onClick={() => setEventType(value)} disabled={loading} />
          ))}
        </div>
      </div>

      {/* Date & time */}
      <div>
        <Label>Date & Time</Label>
        <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, fontSize: modals.labelFontSize, color: colors.textPrimary, marginBottom: spacing.xs, cursor: 'pointer' }}>
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} disabled={loading} />
          All day
        </label>
        {/* One line, like Google Calendar: date, start – end (all day: date – end date) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 150px', minWidth: 0 }}>
            <Input type="date" value={startDate} disabled={loading}
              onChange={(e) => {
                setStartDate(e.target.value)
                if (e.target.value && (e.target.value > endDate || (!allDay && !showEndDate))) setEndDate(e.target.value)
              }} />
          </div>
          {allDay ? (
            <>
              <span style={{ color: colors.textMuted }}>–</span>
              <div style={{ flex: '2 1 150px' }}>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} disabled={loading} />
              </div>
            </>
          ) : (
            <>
              {/* Start – end stay together; on narrow screens they move under the date as a pair */}
              <div style={{ flex: '2 1 240px', display: 'flex', alignItems: 'center', gap: spacing.xs, minWidth: 0 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Input type="time" value={startTime} onChange={(e) => changeStartTime(e.target.value)} disabled={loading} />
                </div>
                <span style={{ color: colors.textMuted }}>–</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} disabled={loading} />
                </div>
              </div>
              {usesEndDate && (
                <div style={{ flex: '1 1 150px', minWidth: 0 }}>
                  <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} disabled={loading} />
                </div>
              )}
            </>
          )}
        </div>
        {!allDay && !repeats && (
          <button type="button" disabled={loading}
            onClick={() => {
              if (!showEndDate) setEndDate(startDate)
              setShowEndDate(!showEndDate)
            }}
            style={{ background: 'none', border: 'none', padding: 0, marginTop: spacing.xs, cursor: 'pointer', color: colors.button, fontSize: modals.labelFontSize, fontFamily: 'inherit' }}>
            {showEndDate ? 'Remove end date' : '+ Add end date'}
          </button>
        )}
      </div>

      {/* Repeat (not offered for a single date that was split off a series) */}
      <div style={{ display: row?.series_id && !isRecurringRow ? 'none' : 'block' }}>
        <Label>Repeat</Label>
        <select value={recurrence.freq} disabled={loading}
          onChange={(e) => updateRecurrence({ freq: e.target.value })}
          style={{
            width: '100%',
            height: inputs.small.height,
            padding: `0 ${inputs.small.paddingHorizontal}`,
            borderRadius: inputs.borderRadius,
            border: `1px solid ${inputs.border}`,
            backgroundColor: inputs.bg,
            color: inputs.text,
            fontSize: '16px',
            fontFamily: 'inherit',
          }}>
          {FREQUENCY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>

        {recurrence.freq !== 'none' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs, marginTop: spacing.xs }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, fontSize: modals.labelFontSize, color: colors.textPrimary }}>
              Every
              <div style={{ width: '70px' }}>
                <Input type="number" min="1" value={recurrence.interval}
                  onChange={(e) => updateRecurrence({ interval: e.target.value })} disabled={loading} />
              </div>
              {INTERVAL_UNITS[recurrence.freq]}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, fontSize: modals.labelFontSize, color: colors.textPrimary }}>
              Ends
              <ToggleChip label="Never" selected={recurrence.endType === 'never'} onClick={() => updateRecurrence({ endType: 'never' })} disabled={loading} />
              <ToggleChip label="On date" selected={recurrence.endType === 'on'} onClick={() => updateRecurrence({ endType: 'on' })} disabled={loading} />
              <ToggleChip label="After" selected={recurrence.endType === 'after'} onClick={() => updateRecurrence({ endType: 'after' })} disabled={loading} />
            </div>
            {recurrence.endType === 'on' && (
              <Input type="date" value={recurrence.untilDate} onChange={(e) => updateRecurrence({ untilDate: e.target.value })} disabled={loading} />
            )}
            {recurrence.endType === 'after' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, fontSize: modals.labelFontSize, color: colors.textPrimary }}>
                <div style={{ width: '70px' }}>
                  <Input type="number" min="1" value={recurrence.count}
                    onChange={(e) => updateRecurrence({ count: e.target.value })} disabled={loading} />
                </div>
                times
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <Label>Description</Label>
        <Input size="medium" placeholder="What is this event about?" value={description} onChange={(e) => setDescription(e.target.value)} disabled={loading} />
      </div>

      <div style={twoColumns}>
        <div>
          <Label>Location</Label>
          <Input placeholder="e.g. Main stage" value={location} onChange={(e) => setLocation(e.target.value)} disabled={loading} />
        </div>
        <div>
          <Label>Link (remote event)</Label>
          <Input type="url" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} disabled={loading} />
        </div>
      </div>

      {/* Participants */}
      <div>
        <Label>Participants ({participantIds.length} selected)</Label>
        {members.length === 0 ? (
          <p style={{ color: colors.textMuted, margin: 0, fontSize: modals.labelFontSize }}>No cast or crew in this project yet.</p>
        ) : (
          <>
            <div style={{ ...chipRow, marginBottom: spacing.xs }}>
              {GROUPS.map((group) => (
                <ToggleChip key={group.key} label={group.label} selected={isGroupSelected(group)}
                  onClick={() => toggleGroup(group)} disabled={loading || groupMembers(group).length === 0} />
              ))}
            </div>
            <MemberSelect members={members} selectedIds={participantIds} onChange={setParticipantIds} disabled={loading} />
          </>
        )}
      </div>

      <div>
        <Label>Who can see this event</Label>
        <div style={chipRow}>
          {VISIBILITY_OPTIONS.map((option) => (
            <ToggleChip key={option.value} label={option.label} selected={visibility === option.value}
              onClick={() => setVisibility(option.value)} disabled={loading} />
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : (isEditing ? 'Update Event' : 'Add Event')}
        </Button>
      </div>

      {/* Delete (edit mode only) - at bottom with divider, same as other forms */}
      {isEditing && (
        <div style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button onClick={handleDelete} disabled={loading}>Delete Event</Button>
        </div>
      )}
    </form>
  )
}

export default CreateEventForm
