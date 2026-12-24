import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { addMonths, addDays, isSameDay } from 'date-fns'
import { toZoned, nowInZone, formatInZone } from '../../utils/timeZone'
import { colors, spacing, typography, calendar, dashboard } from '../../designTokens'
import Card from './Card'
import CardHeader from './CardHeader'
import CardFooter from './CardFooter'
import ItemRow from './ItemRow'
import Button from './Button'
import Modal from './Modal'
import EventDetails from './EventDetails'
import { useAppContext } from './PageWrapper'
import { cardBox } from './DashboardCards'
import { useImpersonation } from '../../hooks/useImpersonation'
import { expandEvents } from '../../utils/recurrence'
import { supabase } from '../../lib/supabase'

// "Today", "Tomorrow" or "Tue, Dec 22" (on the project's clock)
const dayLabel = (date) => {
  const today = nowInZone()
  if (isSameDay(toZoned(date), today)) return 'Today'
  if (isSameDay(toZoned(date), addDays(today, 1))) return 'Tomorrow'
  return formatInZone(date, 'EEE, MMM d')
}

/**
 * Dashboard card: the next few calendar events (any type) for the current project.
 * Same visibility rules as the calendar: project managers see everything,
 * everyone else sees the events they are called for.
 */
const UpcomingEventsCard = ({ currentProject }) => {
  const { user } = useAppContext()
  const { canEditCalendar } = useImpersonation()
  const navigate = useNavigate()

  const [rows, setRows] = useState([])
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedEvent, setSelectedEvent] = useState(null)

  useEffect(() => {
    if (!currentProject) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const [eventResult, memberResult] = await Promise.all([
        supabase.from('calendar_events').select('*').eq('project_id', currentProject.id),
        supabase.from('project_members').select('id, name, email, tags, cast_color').eq('project_id', currentProject.id).order('name'),
      ])
      if (cancelled) return
      if (eventResult.error) {
        console.error('Error fetching events:', eventResult.error)
        setError('Failed to load events')
      } else {
        setRows(eventResult.data || [])
        setError('')
      }
      setMembers(memberResult.data || [])
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [currentProject?.id])

  const myMember = members.find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())

  const upcoming = useMemo(() => {
    const now = new Date()
    const visibleRows = rows.filter((row) => {
      if (canEditCalendar) return true
      return !!myMember && !!row.participant_ids?.includes(myMember.id) &&
        (row.visibility === 'everyone' || row.visibility === 'participants')
    })
    return expandEvents(visibleRows, now, addMonths(now, dashboard.lookAheadMonths))
      .filter((event) => event.end >= now)
      .sort((a, b) => a.start - b.start)
      .slice(0, dashboard.upcomingCount)
  }, [rows, canEditCalendar, myMember?.id])

  return (
    <Card style={cardBox}>
      <CardHeader title="Upcoming" />

      {loading && <p style={{ color: colors.textMuted, margin: 0 }}>Loading...</p>}
      {!loading && error && <p style={{ color: colors.error, margin: 0 }}>{error}</p>}
      {!loading && !error && upcoming.length === 0 && (
        <p style={{ color: colors.textMuted, margin: 0 }}>No upcoming events.</p>
      )}

      {!loading && !error && upcoming.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
          {upcoming.map((event) => {
            const type = calendar.eventTypes[event.row.event_type] || calendar.eventTypes.rehearsal
            return (
              <ItemRow
                key={event.id}
                onClick={() => setSelectedEvent(event)}
                style={{
                  padding: spacing.xs,
                  borderLeft: `${dashboard.eventAccentWidth} solid ${type.color}`,
                }}
              >
                <div style={{ color: colors.textPrimary, ...typography.small, fontWeight: 600 }}>
                  {event.row.title}
                </div>
                <div style={{ color: colors.textMuted, ...typography.small }}>
                  {dayLabel(event.start)} · {event.row.all_day ? 'All day' : `${formatInZone(event.start, 'h:mm a')} – ${formatInZone(event.end, 'h:mm a')}`}
                </div>
              </ItemRow>
            )
          })}
        </div>
      )}

      <CardFooter>
        <Button variant="secondary" onClick={() => navigate('/calendars')}>See calendar</Button>
      </CardFooter>

      <Modal isOpen={!!selectedEvent} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title}>
        <EventDetails
          event={selectedEvent}
          members={members}
          canEdit={false}
          onClose={() => setSelectedEvent(null)}
        />
      </Modal>
    </Card>
  )
}

export default UpcomingEventsCard
