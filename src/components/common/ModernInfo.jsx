import { useState, useEffect, useMemo, useCallback } from 'react'
import { addMonths, addDays } from 'date-fns'
import { dashboard } from '../../designTokens'
import { expandEvents } from '../../utils/recurrence'
import { useAppContext } from './PageWrapper'
import { useImpersonation } from '../../hooks/useImpersonation'
import { supabase } from '../../lib/supabase'

// The few facts the Modern home screen shows: small notification badges on some blocks
// and the "Up next" card. Same data and same visibility rules as the Dashboard cards.
//   badges: what is NEW since you last opened that block (never your own posts):
//     Calendars: events added, Communications: messages sent, Equipment: Exchange requests posted.
//     Someone who never opened the block yet sees what arrived in the last few days.
//   markSeen(label): call when a block is opened; clears its badge and remembers the time
//   nextEvent / latestMessage: for the "Up next" card (null when none, or when the role can't see that area)
export const useModernInfo = (currentProject) => {
  const { user } = useAppContext()
  const { allowed, canEditCalendar, canManageCommunications } = useImpersonation()
  const [raw, setRaw] = useState({ events: [], messages: [], requests: [] })
  const [seen, setSeen] = useState({})          // { Calendars: ISO time, ... }
  const [nextEvent, setNextEvent] = useState(null)
  const [latestMessage, setLatestMessage] = useState(null)

  useEffect(() => {
    if (!currentProject?.id) return undefined
    let cancelled = false
    const run = async () => {
      const pid = currentProject.id
      const [events, messages, requests, members, seenRows] = await Promise.all([
        supabase.from('calendar_events').select('*').eq('project_id', pid),
        supabase.from('communications').select('id, body, publish_at, to_everyone, recipient_ids, created_by')
          .eq('project_id', pid).is('archived_at', null).lte('publish_at', new Date().toISOString())
          .order('publish_at', { ascending: false }).limit(50),
        supabase.from('equipment_requests').select('id, created_at, created_by').eq('project_id', pid),
        supabase.from('project_members').select('id, email').eq('project_id', pid),
        supabase.from('section_seen').select('section, seen_at').eq('project_id', pid),
      ])
      const mine = (members.data || []).find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())

      const now = new Date()
      const visibleEvents = (events.data || []).filter((row) =>
        canEditCalendar || row.visibility === 'everyone' || (row.visibility === 'participants' && !!mine && row.participant_ids?.includes(mine.id)))
      const coming = expandEvents(visibleEvents, now, addMonths(now, dashboard.lookAheadMonths))
        .filter((e) => e.end >= now).sort((a, b) => a.start - b.start)
      const visibleMessages = (messages.data || []).filter((m) => canManageCommunications || m.to_everyone || (!!mine && m.recipient_ids?.includes(mine.id)))

      if (cancelled) return
      setRaw({ coming, messages: visibleMessages, requests: requests.data || [] })
      setSeen(Object.fromEntries((seenRows.data || []).map((r) => [r.section, r.seen_at])))
      setNextEvent(allowed('calendars', 'see') ? coming[0] || null : null)
      setLatestMessage(allowed('communications', 'see') ? visibleMessages[0] || null : null)
    }
    run().catch(() => {}) // a failure just leaves the badges off; the full pages show real errors
    return () => { cancelled = true }
  }, [currentProject?.id, user?.email, canEditCalendar, canManageCommunications]) // eslint-disable-line react-hooks/exhaustive-deps

  const badges = useMemo(() => {
    const fallback = Date.now() - dashboard.recentDays * 24 * 60 * 60 * 1000
    const since = (section) => (seen[section] ? new Date(seen[section]).getTime() : fallback)
    const notMine = (row) => !user?.id || row.created_by !== user.id
    const newEvents = new Set((raw.coming || [])
      .filter((e) => notMine(e.row) && new Date(e.row.created_at).getTime() > since('Calendars'))
      .map((e) => e.row.id))
    return {
      Calendars: newEvents.size,
      Communications: (raw.messages || []).filter((m) => notMine(m) && new Date(m.publish_at).getTime() > since('Communications')).length,
      Equipment: (raw.requests || []).filter((r) => notMine(r) && new Date(r.created_at).getTime() > since('Equipment')).length,
    }
  }, [raw, seen, user?.id])

  const markSeen = useCallback(async (section) => {
    if (!currentProject?.id || !user?.id || !(section in badges)) return
    const at = new Date().toISOString()
    setSeen((s) => ({ ...s, [section]: at }))
    await supabase.from('section_seen').upsert([{ project_id: currentProject.id, user_id: user.id, section, seen_at: at }],
      { onConflict: 'project_id,user_id,section' })
  }, [currentProject?.id, user?.id, badges])

  return { badges, nextEvent, latestMessage, markSeen }
}
