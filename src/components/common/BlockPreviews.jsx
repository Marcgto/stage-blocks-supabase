import React from 'react'
import { addMonths } from 'date-fns'
import { Image } from 'lucide-react'
import { colors, spacing, typography, dashboard, modern, calendar } from '../../designTokens'
import { formatInZone } from '../../utils/timeZone'
import { expandEvents } from '../../utils/recurrence'
import { useAppContext } from './PageWrapper'
import { useImpersonation } from '../../hooks/useImpersonation'
import { useRows } from './DashboardCards'
import { supabase } from '../../lib/supabase'

// Small live previews shown on the blocks of the Modern home screen (pages/ModernHome.jsx).
// Same data and same visibility rules as the Dashboard cards; text is white on the block color.

const box = { display: 'flex', flexDirection: 'column', gap: spacing.xs, width: '100%', minWidth: 0, textAlign: 'left' }
const line = { display: 'block', color: colors.sidebarText, ...typography.small, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
const strong = { ...line, fontWeight: 700 }
const clamp = (lines) => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'normal', overflowWrap: 'anywhere' })
const Empty = ({ children }) => <span style={{ ...line, whiteSpace: 'normal' }}>{children}</span>

export const ProjectPreview = ({ currentProject }) => {
  const size = modern.previewPicture
  const pic = { width: size, height: size, borderRadius: modern.previewPictureRadius, objectFit: 'cover', flexShrink: 0 }
  return (
    <span style={box}>
      <span style={{ display: 'flex', gap: spacing.xs, alignItems: 'center' }}>
        {currentProject.picture_url
          ? <img src={currentProject.picture_url} alt="" style={pic} />
          : <span style={{ ...pic, display: 'flex', alignItems: 'center', justifyContent: 'center', background: modern.previewPictureBg }}><Image size={20} color={colors.sidebarText} /></span>}
        <span style={{ ...strong, whiteSpace: 'normal', ...clamp(modern.previewLines) }}>{currentProject.name}</span>
      </span>
      <span style={{ ...line, ...clamp(modern.previewLines) }}>{currentProject.description || 'No description yet.'}</span>
    </span>
  )
}

// For now the first scenes of the script; to become the latest director notes once those exist
export const RehearsalsPreview = ({ currentProject }) => {
  const { rows, loading } = useRows(async () => {
    const { data } = await supabase.from('scenes').select('id, title').eq('project_id', currentProject.id)
      .order('sequence', { ascending: true }).limit(dashboard.upcomingCount)
    return data
  }, [currentProject.id])
  if (loading) return null
  if (rows.length === 0) return <Empty>No scenes yet.</Empty>
  return <span style={box}>{rows.map((s) => <span key={s.id} style={line}>{s.title}</span>)}</span>
}

// Next three events: one of each type when possible, then the soonest of what is left
export const CalendarsPreview = ({ currentProject }) => {
  const { user } = useAppContext()
  const { canEditCalendar } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const [events, members] = await Promise.all([
      supabase.from('calendar_events').select('*').eq('project_id', currentProject.id),
      supabase.from('project_members').select('id, email').eq('project_id', currentProject.id),
    ])
    const mine = (members.data || []).find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
    const visible = (events.data || []).filter((row) =>
      canEditCalendar || row.visibility === 'everyone' || (row.visibility === 'participants' && !!mine && row.participant_ids?.includes(mine.id)))
    const now = new Date()
    const coming = expandEvents(visible, now, addMonths(now, dashboard.lookAheadMonths))
      .filter((event) => event.end >= now)
      .sort((a, b) => a.start - b.start)
    const picked = []
    Object.keys(calendar.eventTypes).forEach((type) => {
      const first = coming.find((e) => e.row.event_type === type)
      if (first) picked.push(first)
    })
    coming.forEach((e) => { if (picked.length < dashboard.upcomingCount && !picked.includes(e)) picked.push(e) })
    return picked.sort((a, b) => a.start - b.start).slice(0, dashboard.upcomingCount)
  }, [currentProject.id, canEditCalendar])
  if (loading) return null
  if (rows.length === 0) return <Empty>No upcoming events.</Empty>
  return (
    <span style={box}>
      {rows.map((e, i) => (
        <span key={`${e.id}-${i}`} style={{ display: 'flex', gap: spacing.xs, alignItems: 'center', minWidth: 0 }}>
          <span style={{ width: modern.previewDot, height: modern.previewDot, borderRadius: '50%', flexShrink: 0, background: colors.sidebarText }} />
          <span style={{ minWidth: 0 }}>
            <span style={strong}>{e.row.title}</span>
            <span style={line}>{formatInZone(e.start, 'MMM d')}{!e.row.all_day && ` · ${formatInZone(e.start, 'h:mm a')}`}</span>
          </span>
        </span>
      ))}
    </span>
  )
}

export const CommunicationsPreview = ({ currentProject }) => {
  const { user } = useAppContext()
  const { canManageCommunications } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const [messages, members] = await Promise.all([
      supabase.from('communications').select('id, title, publish_at, to_everyone, recipient_ids')
        .eq('project_id', currentProject.id).is('archived_at', null).lte('publish_at', new Date().toISOString())
        .order('publish_at', { ascending: false }).limit(50),
      supabase.from('project_members').select('id, email').eq('project_id', currentProject.id),
    ])
    const mine = (members.data || []).find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
    return (messages.data || []).filter((m) => canManageCommunications || m.to_everyone || (!!mine && m.recipient_ids?.includes(mine.id)))
  }, [currentProject.id, canManageCommunications])
  if (loading) return null
  if (rows.length === 0) return <Empty>No messages yet.</Empty>
  const since = Date.now() - dashboard.recentDays * 24 * 60 * 60 * 1000
  const recent = rows.filter((m) => new Date(m.publish_at).getTime() >= since).length
  return (
    <span style={box}>
      <span style={line}>{recent === 0 ? 'Nothing new this week' : `${recent} new this week`}</span>
      <span style={{ ...strong, whiteSpace: 'normal', ...clamp(modern.previewLines) }}>{rows[0].title}</span>
      <span style={line}>{formatInZone(rows[0].publish_at, 'MMM d · h:mm a')}</span>
    </span>
  )
}

// Starred links first; if none are starred, the first links, so people see where things are kept
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }
export const ResourcesPreview = ({ currentProject }) => {
  const { impersonatedRole, canManageResources } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const { data } = await supabase.from('resources').select('id, name, url, visible_to, starred')
      .eq('project_id', currentProject.id).order('starred', { ascending: false }).order('name')
    return (data || []).filter((r) => canManageResources || r.visible_to.includes(impersonatedRole)).slice(0, dashboard.upcomingCount)
  }, [currentProject.id, impersonatedRole, canManageResources])
  if (loading) return null
  if (rows.length === 0) return <Empty>No links yet.</Empty>
  return (
    <span style={box}>
      {rows.map((r) => (
        <span key={r.id} style={{ minWidth: 0 }}>
          <span style={strong}>{r.name}</span>
          <span style={line}>{hostOf(r.url)}</span>
        </span>
      ))}
    </span>
  )
}

// Newest posts in the Exchange: things people want and things people have
export const EquipmentPreview = ({ currentProject }) => {
  const { rows, loading } = useRows(async () => {
    const [wants, haves] = await Promise.all([
      supabase.from('equipment_requests').select('id, title, person_name, created_at').eq('project_id', currentProject.id).order('created_at', { ascending: false }).limit(dashboard.requestCount),
      supabase.from('equipment_offers').select('id, title, person_name, created_at').eq('project_id', currentProject.id).order('created_at', { ascending: false }).limit(dashboard.requestCount),
    ])
    return [...(wants.data || []).map((r) => ({ ...r, kind: 'wants' })), ...(haves.data || []).map((r) => ({ ...r, kind: 'has' }))]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, dashboard.requestCount)
  }, [currentProject.id])
  if (loading) return null
  if (rows.length === 0) return <Empty>Nothing requested or offered.</Empty>
  return (
    <span style={box}>
      {rows.map((r) => (
        <span key={`${r.kind}-${r.id}`} style={{ minWidth: 0 }}>
          <span style={strong}>{r.title}</span>
          <span style={line}>{r.person_name || 'Someone'} {r.kind === 'wants' ? 'wants it' : 'has one'}</span>
        </span>
      ))}
    </span>
  )
}

// Which preview each block shows (keyed by the menu label)
export const blockPreviews = {
  Projects: ProjectPreview,
  Rehearsals: RehearsalsPreview,
  Calendars: CalendarsPreview,
  Communications: CommunicationsPreview,
  Resources: ResourcesPreview,
  Equipment: EquipmentPreview,
}
