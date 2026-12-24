import { useState, useEffect } from 'react'
import { addMonths, addDays } from 'date-fns'
import { dashboard } from '../../designTokens'
import { expandEvents } from '../../utils/recurrence'
import { useAppContext } from './PageWrapper'
import { useImpersonation } from '../../hooks/useImpersonation'
import { supabase } from '../../lib/supabase'

// The few facts the Modern home screen shows: small notification badges on some blocks
// and the "Up next" card. Same data and same visibility rules as the Dashboard cards.
//   badges: { Communications: new messages this week, Calendars: events in the next 7 days, Equipment: open requests }
//   nextEvent / latestMessage: for the "Up next" card (null when none, or when the role can't see that area)
export const useModernInfo = (currentProject) => {
  const { user } = useAppContext()
  const { allowed, canEditCalendar, canManageCommunications } = useImpersonation()
  const [info, setInfo] = useState({ badges: {}, nextEvent: null, latestMessage: null })

  useEffect(() => {
    if (!currentProject?.id) return undefined
    let cancelled = false
    const run = async () => {
      const pid = currentProject.id
      const [events, messages, requests, members] = await Promise.all([
        supabase.from('calendar_events').select('*').eq('project_id', pid),
        supabase.from('communications').select('id, body, publish_at, to_everyone, recipient_ids')
          .eq('project_id', pid).is('archived_at', null).lte('publish_at', new Date().toISOString())
          .order('publish_at', { ascending: false }).limit(50),
        supabase.from('equipment_requests').select('id', { count: 'exact', head: true }).eq('project_id', pid),
        supabase.from('project_members').select('id, email').eq('project_id', pid),
      ])
      const mine = (members.data || []).find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())

      const now = new Date()
      const visibleEvents = (events.data || []).filter((row) =>
        canEditCalendar || row.visibility === 'everyone' || (row.visibility === 'participants' && !!mine && row.participant_ids?.includes(mine.id)))
      const coming = expandEvents(visibleEvents, now, addMonths(now, dashboard.lookAheadMonths))
        .filter((e) => e.end >= now).sort((a, b) => a.start - b.start)
      const weekEnd = addDays(now, 7)

      const visibleMessages = (messages.data || []).filter((m) => canManageCommunications || m.to_everyone || (!!mine && m.recipient_ids?.includes(mine.id)))
      const since = Date.now() - dashboard.recentDays * 24 * 60 * 60 * 1000

      if (cancelled) return
      setInfo({
        badges: {
          Calendars: coming.filter((e) => e.start <= weekEnd).length,
          Communications: visibleMessages.filter((m) => new Date(m.publish_at).getTime() >= since).length,
          Equipment: requests.count || 0,
        },
        nextEvent: allowed('calendars', 'see') ? coming[0] || null : null,
        latestMessage: allowed('communications', 'see') ? visibleMessages[0] || null : null,
      })
    }
    run().catch(() => {}) // a failure just leaves the badges off; the full pages show real errors
    return () => { cancelled = true }
  }, [currentProject?.id, user?.email, canEditCalendar, canManageCommunications]) // eslint-disable-line react-hooks/exhaustive-deps

  return info
}
