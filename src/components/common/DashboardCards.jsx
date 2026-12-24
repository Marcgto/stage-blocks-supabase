import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { addMonths } from 'date-fns'
import { ExternalLink, Image } from 'lucide-react'
import { colors, spacing, typography, dashboard, borders, calendar } from '../../designTokens'
import { formatInZone } from '../../utils/timeZone'
import { expandEvents } from '../../utils/recurrence'
import Card from './Card'
import CardHeader from './CardHeader'
import CardFooter from './CardFooter'
import ItemRow from './ItemRow'
import Button from './Button'
import { useAppContext } from './PageWrapper'
import { useImpersonation } from '../../hooks/useImpersonation'
import { supabase } from '../../lib/supabase'

// Small dashboard cards, one per area. Each only shows when the role may see that area
// (the table in src/permissions.js), and each ends with a button to the full page.

// "2026-12-24" shown as "Dec 24" (built from parts so the time zone can't shift the day)
const dayLabel = (value) => {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
}

// Every dashboard card is the same height; longer content scrolls inside the card
export const cardBox = { height: dashboard.cardHeight, overflowY: 'auto', boxSizing: 'border-box' }

const muted = { color: colors.textMuted, margin: 0 }
const list = { display: 'flex', flexDirection: 'column', gap: spacing.xs }
const rowStyle = { padding: spacing.xs }
const rowTitle = { color: colors.textPrimary, ...typography.small, fontWeight: 600, overflowWrap: 'anywhere' }
const rowNote = { color: colors.textMuted, ...typography.small, overflowWrap: 'anywhere' }

// Loads rows once per project; a failure just shows the empty text (the full page shows real errors)
export const useRows = (load, deps) => {
  const [state, setState] = useState({ rows: [], loading: true })
  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true }))
    load().then((rows) => { if (!cancelled) setState({ rows: rows || [], loading: false }) })
    return () => { cancelled = true }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return state
}

// ---------- Project: title, picture, description and the coming show dates ----------
// Show dates are the calendar events of type "Production" (the shows in front of an audience).
export const ProjectCard = ({ currentProject }) => {
  const navigate = useNavigate()
  const { user } = useAppContext()
  const { canEditCalendar } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const [events, members] = await Promise.all([
      supabase.from('calendar_events').select('*').eq('project_id', currentProject.id).eq('event_type', 'production'),
      supabase.from('project_members').select('id, email').eq('project_id', currentProject.id),
    ])
    const mine = (members.data || []).find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
    const visible = (events.data || []).filter((row) =>
      canEditCalendar || row.visibility === 'everyone' || (row.visibility === 'participants' && !!mine && row.participant_ids?.includes(mine.id)))
    const now = new Date()
    return expandEvents(visible, now, addMonths(now, dashboard.lookAheadMonths))
      .filter((event) => event.end >= now)
      .sort((a, b) => a.start - b.start)
      .slice(0, dashboard.upcomingCount)
  }, [currentProject.id, canEditCalendar])

  const pictureStyle = {
    width: dashboard.pictureSize, height: dashboard.pictureSize, borderRadius: borders.radius.card,
    objectFit: 'cover', border: `2px solid ${colors.textMuted}`, flexShrink: 0,
  }
  return (
    <Card style={cardBox}>
      <CardHeader title={currentProject.name} />
      <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'flex-start' }}>
        {currentProject.picture_url ? (
          <img src={currentProject.picture_url} alt={currentProject.name} style={pictureStyle} />
        ) : (
          <div style={{ ...pictureStyle, backgroundColor: colors.textMuted, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Image size={32} color={colors.white} />
          </div>
        )}
        <p style={{ ...muted, overflowWrap: 'anywhere', minWidth: 0 }}>
          {currentProject.description || 'No description added yet.'}
        </p>
      </div>

      <div style={{ marginTop: spacing.sm }}>
        <div style={{ color: colors.darkBurgundy, ...typography.body, fontWeight: 700, marginBottom: spacing.xs }}>Show dates</div>
        {loading ? <p style={muted}>Loading...</p> : rows.length === 0 ? (
          <p style={muted}>
            No show dates yet.{canEditCalendar && ' Add a Production event in Calendars.'}
          </p>
        ) : (
          <div style={list}>
            {rows.map((event) => (
              <ItemRow key={event.id} onClick={() => navigate('/calendars')} style={{ ...rowStyle, borderLeft: `${dashboard.eventAccentWidth} solid ${calendar.eventTypes.production.color}` }}>
                <div style={rowTitle}>{formatInZone(event.start, 'EEE, MMM d')}</div>
                <div style={rowNote}>{event.row.all_day ? 'All day' : formatInZone(event.start, 'h:mm a')}{event.row.location && ` · ${event.row.location}`}</div>
              </ItemRow>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

// ---------- Communications: how many new messages lately, and the newest one ----------
export const RecentCommunicationsCard = ({ currentProject }) => {
  const navigate = useNavigate()
  const { user } = useAppContext()
  const { allowed, canManageCommunications } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const [messages, members] = await Promise.all([
      supabase.from('communications').select('id, title, body, publish_at, to_everyone, recipient_ids')
        .eq('project_id', currentProject.id).is('archived_at', null).lte('publish_at', new Date().toISOString())
        .order('publish_at', { ascending: false }).limit(50),
      supabase.from('project_members').select('id, email').eq('project_id', currentProject.id),
    ])
    const mine = (members.data || []).find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
    // Same rule as the Communications page: managers see all, others only what is meant for them
    return (messages.data || []).filter((m) => canManageCommunications || m.to_everyone || (!!mine && m.recipient_ids?.includes(mine.id)))
  }, [currentProject.id, canManageCommunications])

  if (!allowed('communications', 'see')) return null
  const since = Date.now() - dashboard.recentDays * 24 * 60 * 60 * 1000
  const recent = rows.filter((m) => new Date(m.publish_at).getTime() >= since).length
  const newest = rows[0]

  return (
    <Card style={cardBox}>
      <CardHeader title="Communications" />
      {loading ? <p style={muted}>Loading...</p> : !newest ? <p style={muted}>No messages yet.</p> : (
        <div style={list}>
          <div style={{ color: colors.textPrimary, ...typography.small }}>
            {recent === 0 ? `No new messages in the last ${dashboard.recentDays} days` : `${recent} new in the last ${dashboard.recentDays} days`}
          </div>
          <ItemRow onClick={() => navigate('/communications')} style={rowStyle}>
            <div style={rowTitle}>{newest.title}</div>
            <div style={rowNote}>{formatInZone(newest.publish_at, 'MMM d · h:mm a')}</div>
            {newest.body && (
              <div style={{ ...rowNote, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{newest.body}</div>
            )}
          </ItemRow>
        </div>
      )}
      <CardFooter><Button variant="secondary" onClick={() => navigate('/communications')}>See communications</Button></CardFooter>
    </Card>
  )
}

// ---------- Resources: the links a project manager starred ----------
export const StarredResourcesCard = ({ currentProject }) => {
  const navigate = useNavigate()
  const { impersonatedRole, allowed, canManageResources } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const { data } = await supabase.from('resources').select('id, name, url, note, visible_to')
      .eq('project_id', currentProject.id).eq('starred', true).order('name')
    return (data || []).filter((r) => canManageResources || r.visible_to.includes(impersonatedRole))
  }, [currentProject.id, impersonatedRole, canManageResources])

  if (!allowed('resources', 'see')) return null
  return (
    <Card style={cardBox}>
      <CardHeader title="Resources" />
      {loading ? <p style={muted}>Loading...</p> : rows.length === 0 ? (
        <p style={muted}>{canManageResources ? 'Star a link on the Resources page to show it here.' : 'No starred links yet.'}</p>
      ) : (
        <div style={list}>
          {rows.map((r) => (
            <a key={r.id} href={r.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
              <ItemRow style={{ ...rowStyle, display: 'flex', alignItems: 'center', gap: spacing.xs }}>
                <ExternalLink size={16} color={colors.button} style={{ flexShrink: 0 }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ ...rowTitle, display: 'block' }}>{r.name}</span>
                  {r.note && <span style={{ ...rowNote, display: 'block' }}>{r.note}</span>}
                </span>
              </ItemRow>
            </a>
          ))}
        </div>
      )}
      <CardFooter><Button variant="secondary" onClick={() => navigate('/resources')}>See resources</Button></CardFooter>
    </Card>
  )
}

// ---------- Equipment: the latest "I want" requests ----------
export const EquipmentRequestsCard = ({ currentProject }) => {
  const navigate = useNavigate()
  const { allowed } = useImpersonation()
  const { rows, loading } = useRows(async () => {
    const { data } = await supabase.from('equipment_requests').select('id, title, person_name, needed_by')
      .eq('project_id', currentProject.id).order('created_at', { ascending: false }).limit(dashboard.requestCount)
    return data
  }, [currentProject.id])

  if (!allowed('equipment', 'see')) return null
  return (
    <Card style={cardBox}>
      <CardHeader title="Equipment requests" />
      {loading ? <p style={muted}>Loading...</p> : rows.length === 0 ? <p style={muted}>Nobody is looking for anything right now.</p> : (
        <div style={list}>
          {rows.map((r) => (
            <ItemRow key={r.id} onClick={() => navigate('/equipment')} style={rowStyle}>
              <div style={rowTitle}>{r.title}</div>
              <div style={rowNote}>{r.person_name || 'Someone'} wants it{r.needed_by && ` by ${dayLabel(r.needed_by)}`}</div>
            </ItemRow>
          ))}
        </div>
      )}
      <CardFooter><Button variant="secondary" onClick={() => navigate('/equipment')}>See equipment</Button></CardFooter>
    </Card>
  )
}
