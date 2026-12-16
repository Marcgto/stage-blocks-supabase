import React, { useState, useEffect, useMemo } from 'react'
import { Calendar, dateFnsLocalizer } from 'react-big-calendar'
import { format, parse, startOfWeek, getDay, addMonths, subMonths } from 'date-fns'
import { enUS } from 'date-fns/locale'
import 'react-big-calendar/lib/css/react-big-calendar.css'
import '../styles/calendar.css'
import { colors, cards, spacing, calendar, toggleChip, fonts, buttons } from '../designTokens'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import PageTemplate from '../components/layout/PageTemplate'
import CreateEventForm from '../components/common/CreateEventForm'
import EventDetails from '../components/common/EventDetails'
import { useAppContext } from '../components/common/PageWrapper'
import { useImpersonation } from '../hooks/useImpersonation'
import { expandEvents } from '../utils/recurrence'
import { supabase } from '../lib/supabase'

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date) => startOfWeek(date, { weekStartsOn: 0 }),
  getDay,
  locales: { 'en-US': enUS },
})

const ALL_TYPES = Object.keys(calendar.eventTypes)

/**
 * The one shared calendar.
 * Reached from Calendars (all types) and Rehearsals > Rehearsal Calendar (initialTypes = ['rehearsal']).
 */
const CalendarPage = ({ currentProject, initialTypes = ALL_TYPES }) => {
  const { user } = useAppContext()
  const { canEditCalendar } = useImpersonation()

  const [rows, setRows] = useState([])
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [activeTypes, setActiveTypes] = useState(initialTypes)
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024)
  const isMobile = windowWidth < 1024
  const [date, setDate] = useState(new Date())
  const [view, setView] = useState(isMobile ? 'agenda' : 'month')

  const [selectedEvent, setSelectedEvent] = useState(null) // details popup
  const [form, setForm] = useState(null)                    // { event } or { defaultStart }

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (currentProject) fetchAll()
    else setLoading(false)
  }, [currentProject])

  const fetchEvents = async () => {
    const { data, error: fetchError } = await supabase
      .from('calendar_events')
      .select('*')
      .eq('project_id', currentProject.id)
    if (fetchError) {
      console.error('Error fetching events:', fetchError)
      const missingTable = fetchError.code === '42P01' || fetchError.code === 'PGRST205'
      setError(missingTable
        ? 'The calendar is not set up in the database yet. Run supabase/calendar_events.sql in the Supabase SQL Editor.'
        : 'Failed to load events')
      return
    }
    setRows(data || [])
    setError('')
  }

  const fetchAll = async () => {
    setLoading(true)
    const { data: memberData } = await supabase
      .from('project_members')
      .select('id, name, email, tags, cast_color')
      .eq('project_id', currentProject.id)
      .order('name')
    setMembers(memberData || [])
    await fetchEvents()
    setLoading(false)
  }

  // Which events this person may see (based on the impersonated role for now)
  const myMember = members.find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
  const canSee = (row) => {
    if (canEditCalendar) return true
    if (row.visibility === 'everyone') return true
    if (row.visibility === 'participants') return !!myMember && row.participant_ids?.includes(myMember.id)
    return false
  }

  const events = useMemo(() => {
    const visibleRows = rows.filter((row) => activeTypes.includes(row.event_type) && canSee(row))
    return expandEvents(visibleRows, subMonths(date, 2), addMonths(date, 2))
  }, [rows, activeTypes, date, canEditCalendar, myMember?.id])

  const toggleType = (type) =>
    setActiveTypes((types) => (types.includes(type) ? types.filter((t) => t !== type) : [...types, type]))

  const handleSaved = async (message) => {
    setForm(null)
    setSelectedEvent(null)
    await fetchEvents()
    setSuccess(message)
    setTimeout(() => setSuccess(''), 3000)
  }

  // Clicking an empty day/time (PMs only)
  const handleSelectSlot = ({ start }) => {
    const slotStart = new Date(start)
    if (view === 'month') slotStart.setHours(19, 0, 0, 0) // default evening rehearsal time
    setForm({ defaultStart: slotStart })
  }

  const eventStyle = (event) => {
    const color = (calendar.eventTypes[event.row.event_type] || calendar.eventTypes.rehearsal).color
    return { style: { backgroundColor: color, borderColor: color } }
  }

  if (!currentProject) {
    return <PageTemplate errorMessage="No project loaded. Go to Projects to load one." />
  }

  return (
    <PageTemplate errorMessage={error} successMessage={success} isLoading={loading}>
      <Card>
        {/* Filters + Add button */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: cards.content.elementGap, marginBottom: cards.content.elementGap }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            {ALL_TYPES.map((type) => {
              const { label, color } = calendar.eventTypes[type]
              const selected = activeTypes.includes(type)
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleType(type)}
                  style={{
                    padding: toggleChip.padding,
                    borderRadius: toggleChip.borderRadius,
                    fontSize: toggleChip.fontSize,
                    fontWeight: toggleChip.fontWeight,
                    border: `1px solid ${color}`,
                    backgroundColor: selected ? color : toggleChip.bg,
                    color: selected ? toggleChip.selectedText : color,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  {label}
                </button>
              )
            })}
          </div>
          {canEditCalendar && (
            <Button onClick={() => setForm({ defaultStart: null })}>Add Event</Button>
          )}
        </div>

        {/* The calendar (styled from design tokens via CSS variables, see styles/calendar.css) */}
        <div
          className="sb-calendar"
          style={{
            height: calendar.height,
            minHeight: calendar.minHeight,
            '--sb-font': fonts.primary,
            '--sb-text': colors.textPrimary,
            '--sb-muted': colors.textMuted,
            '--sb-header': calendar.headerText,
            '--sb-border': calendar.gridBorder,
            '--sb-today': calendar.todayBg,
            '--sb-offrange': calendar.offRangeBg,
            '--sb-accent': colors.button,
            '--sb-accent-text': colors.white,
            '--sb-radius': buttons.borderRadius,
          }}
        >
          <Calendar
            localizer={localizer}
            events={events}
            date={date}
            view={view}
            onNavigate={setDate}
            onView={setView}
            views={['month', 'week', 'day', 'agenda']}
            selectable={canEditCalendar}
            onSelectSlot={handleSelectSlot}
            onSelectEvent={setSelectedEvent}
            eventPropGetter={eventStyle}
            popup
            scrollToTime={new Date(1970, 0, 1, 9)}
          />
        </div>
      </Card>

      {/* Event details (everyone) */}
      <Modal isOpen={!!selectedEvent && !form} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title}>
        <EventDetails
          event={selectedEvent}
          members={members}
          canEdit={canEditCalendar}
          onEdit={() => setForm({ event: selectedEvent })}
          onClose={() => setSelectedEvent(null)}
        />
      </Modal>

      {/* Add / edit (PMs) */}
      <Modal isOpen={!!form} onClose={() => setForm(null)} title={form?.event ? 'Edit Event' : 'Add Event'}>
        {form && (
          <CreateEventForm
            currentProject={currentProject}
            members={members}
            event={form.event || null}
            defaultStart={form.defaultStart}
            defaultType={activeTypes.length === 1 ? activeTypes[0] : 'rehearsal'}
            onSuccess={(message) => handleSaved(message || (form.event ? 'Event updated' : 'Event added'))}
            onCancel={() => setForm(null)}
          />
        )}
      </Modal>
    </PageTemplate>
  )
}

export default CalendarPage
