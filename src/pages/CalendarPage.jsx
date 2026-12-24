import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Plus, X } from 'lucide-react'
import ToggleSwitch from '../components/common/ToggleSwitch'
import CalendarToolbar, { stepDate } from '../components/common/CalendarToolbar'
import { Calendar, dateFnsLocalizer } from 'react-big-calendar'
import { format, parse, startOfWeek, startOfMonth, getDay, addDays, addMonths, subMonths } from 'date-fns'
import { enUS } from 'date-fns/locale'
import 'react-big-calendar/lib/css/react-big-calendar.css'
import '../styles/calendar.css'
import { colors, cards, spacing, calendar, fonts, buttons, typography } from '../designTokens'
import Card from '../components/common/Card'
import Modal from '../components/common/Modal'
import PageTemplate from '../components/layout/PageTemplate'
import CreateEventForm from '../components/common/CreateEventForm'
import EventDetails from '../components/common/EventDetails'
import { useAppContext } from '../components/common/PageWrapper'
import { useImpersonation } from '../hooks/useImpersonation'
import { expandEvents } from '../utils/recurrence'
import { supabase } from '../lib/supabase'
import { toZoned, fromZoned, nowInZone } from '../utils/timeZone'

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
  const [date, setDate] = useState(nowInZone())
  // Opens on Month, then remembers the last view picked on this device
  const [view, setView] = useState(() => localStorage.getItem('calendarView') || 'month')
  useEffect(() => { localStorage.setItem('calendarView', view) }, [view])

  const [showHint, setShowHint] = useState(() => localStorage.getItem('calendarAddHintDone') !== 'yes')
  const dismissHint = () => {
    localStorage.setItem('calendarAddHintDone', 'yes')
    setShowHint(false)
  }

  const [selectedEvent, setSelectedEvent] = useState(null) // details popup
  const [form, setForm] = useState(null)                    // { event } or { defaultStart }
  const [showOptions, setShowOptions] = useState(false)     // "Show" panel (filters)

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

  // "My schedule" = only events I'm called for. Until clicked, PMs start on the full project.
  const [chosenScope, setChosenScope] = useState(null) // null | 'mine' | 'all'
  const scope = chosenScope || (canEditCalendar ? 'all' : 'mine')
  const isCalled = (row) => !!myMember && !!row.participant_ids?.includes(myMember.id)

  const events = useMemo(() => {
    const visibleRows = rows.filter((row) =>
      activeTypes.includes(row.event_type) && canSee(row) && (scope === 'all' || isCalled(row)))
    return expandEvents(visibleRows, subMonths(date, 2), addMonths(date, 2))
  }, [rows, activeTypes, date, canEditCalendar, myMember?.id, scope])

  // The calendar grid only knows the device's clock, so it gets each event shifted to the
  // project's clock. `source` is the real event, used when one is opened or edited.
  const calendarEvents = useMemo(
    () => events.map((e) => ({ ...e, start: toZoned(e.start), end: toZoned(e.end), source: e })),
    [events]
  )

  const toggleType = (type) =>
    setActiveTypes((types) => (types.includes(type) ? types.filter((t) => t !== type) : [...types, type]))

  const handleSaved = async (message) => {
    dismissHint()
    setForm(null)
    setSelectedEvent(null)
    await fetchEvents()
    setSuccess(message)
    setTimeout(() => setSuccess(''), 3000)
  }

  // Clicking an empty day/time (PMs only)
  const handleSelectSlot = ({ start }) => {
    // The calendar grid shows the project's clock, so a clicked slot is a clock time in the project's zone
    const slotStart = new Date(start)
    if (view === 'month') slotStart.setHours(19, 0, 0, 0) // default evening rehearsal time
    setForm({ defaultStart: fromZoned(slotStart) })
  }

  // Phone, month view: which day's empty space is under the finger (null if none)
  const emptyDayAt = (target, x, y) => {
    if (view !== 'month' || target.closest('.rbc-event, .rbc-button-link, .rbc-show-more, .rbc-overlay')) return null
    const cells = [...target.closest('.sb-calendar').querySelectorAll('.rbc-month-view .rbc-day-bg')]
    const index = cells.findIndex((cell) => {
      const box = cell.getBoundingClientRect()
      return x >= box.left && x < box.right && y >= box.top && y < box.bottom
    })
    if (index === -1) return null
    return addDays(startOfWeek(startOfMonth(date), { weekStartsOn: 0 }), index)
  }

  // Mouse: a click anywhere in a day box (not on an event or the date number) adds an event.
  // Done here instead of the calendar library's own slot detection, which kept being unreliable with a mouse.
  const handleDayClick = (e) => {
    if (!canEditCalendar || view !== 'month' || e.defaultPrevented) return
    if (e.currentTarget.querySelector('.rbc-overlay')) return // this click only closes the "+ more" popup
    const day = emptyDayAt(e.target, e.clientX, e.clientY)
    if (day) handleSelectSlot({ start: day })
  }

  // Phone: swipe left/right to move to the next/previous screen, quick tap on a day to add an event
  const touchStart = useRef(null)
  const handleTouchStart = (e) => {
    touchStart.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
      // A tap that only closes the "+ more" popup must not also add an event
      popupOpen: !!e.currentTarget.querySelector('.rbc-overlay'),
    }
  }
  const handleTouchEnd = (e) => {
    if (!touchStart.current) return
    const { x, y, time, popupOpen } = touchStart.current
    const dx = e.changedTouches[0].clientX - x
    const dy = e.changedTouches[0].clientY - y
    touchStart.current = null
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      setDate((d) => stepDate(d, view, dx < 0 ? 1 : -1))
      return
    }
    // Longer presses are left to the calendar library, which already handles them
    const isQuickTap = Math.abs(dx) < 10 && Math.abs(dy) < 10 && Date.now() - time < 250
    if (!isQuickTap || popupOpen || !canEditCalendar) return
    const day = emptyDayAt(e.target, x, y)
    if (!day) return
    e.preventDefault() // stops the phone's follow-up "click" from landing on the new window
    handleSelectSlot({ start: day })
  }

  const eventStyle = (event) => {
    // Agenda is a plain list: keep normal text colors, no colored background
    if (view === 'agenda') return { style: { backgroundColor: 'transparent', color: colors.textPrimary } }
    const color = (calendar.eventTypes[event.row.event_type] || calendar.eventTypes.rehearsal).color
    return { style: { backgroundColor: color, borderColor: color } }
  }

  if (!currentProject) {
    return <PageTemplate errorMessage="No project loaded. Go to Projects to load one." />
  }

  return (
    <PageTemplate errorMessage={error} successMessage={success} isLoading={loading}>
      <Card style={{
        paddingLeft: isMobile ? calendar.cardPaddingXMobile : calendar.cardPaddingXDesktop,
        paddingRight: isMobile ? calendar.cardPaddingXMobile : calendar.cardPaddingXDesktop,
      }}>
        <CalendarToolbar
          date={date}
          view={view}
          onDateChange={setDate}
          onViewChange={setView}
          onOpenOptions={() => setShowOptions(true)}
          hasFilters={scope === 'mine' || activeTypes.length < ALL_TYPES.length}
        />

        {/* One-time tip for project managers; gone for good once closed or after the first save */}
        {canEditCalendar && showHint && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, color: colors.textMuted, marginBottom: cards.content.elementGap, ...typography.small }}>
            <span>{isMobile ? 'Tap' : 'Click'} a day to add an event</span>
            <button type="button" aria-label="Close tip" onClick={dismissHint}
              style={{ display: 'flex', padding: spacing.xs, border: 'none', background: 'none', cursor: 'pointer', color: colors.textMuted }}>
              <X size={16} />
            </button>
          </div>
        )}

        {scope === 'mine' && !loading && !myMember && (
          <div style={{ color: colors.textMuted, marginBottom: cards.content.elementGap }}>
            Your login email isn't in this project's Cast & Crew, so My schedule is empty.
          </div>
        )}

        {/* The calendar (styled from design tokens via CSS variables, see styles/calendar.css) */}
        <div
          className={`sb-calendar${canEditCalendar ? ' sb-addable' : ''}`}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={handleDayClick}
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
            '--sb-add-hover': calendar.addHoverBg,
            '--sb-accent': colors.button,
            '--sb-accent-text': colors.white,
            '--sb-radius': buttons.borderRadius,
          }}
        >
          <Calendar
            toolbar={false}
            localizer={localizer}
            events={calendarEvents}
            getNow={nowInZone}
            date={date}
            view={view}
            onNavigate={setDate}
            onView={setView}
            views={['month', 'week', 'day', 'agenda']}
            selectable={canEditCalendar && view !== 'month'}
            onSelectSlot={handleSelectSlot}
            onSelectEvent={(event) => setSelectedEvent(event.source)}
            eventPropGetter={eventStyle}
            popup
            scrollToTime={new Date(1970, 0, 1, 9)}
          />
        </div>
      </Card>

      {/* Floating "add event" button (PMs) */}
      {canEditCalendar && (
        <button
          type="button"
          title="Add event"
          aria-label="Add event"
          onClick={() => setForm({ defaultStart: null })}
          style={{
            position: 'fixed', right: calendar.fabOffset, bottom: calendar.fabOffset, zIndex: calendar.fabZIndex,
            width: calendar.fabSize, height: calendar.fabSize, borderRadius: '50%', border: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            backgroundColor: colors.button, color: colors.white, boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
          }}
        >
          <Plus size={28} />
        </button>
      )}

      {/* What to show: my schedule + event types */}
      <Modal isOpen={showOptions} onClose={() => setShowOptions(false)} title="Show">
        <ToggleSwitch label="Only my schedule" checked={scope === 'mine'} onChange={(on) => setChosenScope(on ? 'mine' : 'all')} />
        <div style={{ borderTop: `1px solid ${calendar.gridBorder}`, margin: `${spacing.xs} 0` }} />
        {ALL_TYPES.map((type) => (
          <ToggleSwitch
            key={type}
            label={calendar.eventTypes[type].label}
            color={calendar.eventTypes[type].color}
            checked={activeTypes.includes(type)}
            onChange={() => toggleType(type)}
          />
        ))}
      </Modal>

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
