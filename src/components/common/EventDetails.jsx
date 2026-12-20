import React from 'react'
import { formatInZone } from '../../utils/timeZone'
import { MapPin, Link as LinkIcon, Clock, Repeat, Users, Eye } from 'lucide-react'
import { colors, spacing, modals, cards, calendar, typography } from '../../designTokens'
import Button from './Button'
import Chip from './Chip'
import { ParticipantSummary } from './MemberSelect'
import { describeRule } from '../../utils/recurrence'

const VISIBILITY_LABELS = {
  everyone: 'Everyone in the project',
  pms: 'Project managers only',
  participants: 'Selected participants only',
}

// Read-only details of one calendar event (shown when an event is clicked)
const EventDetails = ({ event, members = [], canEdit = false, onEdit, onClose }) => {
  if (!event) return null
  const { row, start, end } = event
  const type = calendar.eventTypes[row.event_type] || calendar.eventTypes.rehearsal
  const participants = members.filter((m) => row.participant_ids?.includes(m.id))

  // Shown on the project's clock, whatever time zone this device is set to
  const format = formatInZone
  const sameDay = format(start, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd')
  const when = row.all_day
    ? (sameDay
        ? `${format(start, 'EEEE, MMMM d, yyyy')} · All day`
        : `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')} · All day`)
    : (sameDay
        ? `${format(start, 'EEEE, MMMM d, yyyy')} · ${format(start, 'h:mm a')} – ${format(end, 'h:mm a')}`
        : `${format(start, 'MMM d, h:mm a')} – ${format(end, 'MMM d, yyyy h:mm a')}`)

  const labelStyle = {
    color: modals.labelColor,
    fontSize: modals.labelFontSize,
    fontWeight: modals.labelFontWeight,
    margin: 0,
    marginBottom: spacing.xs,
  }
  const rowStyle = { display: 'flex', alignItems: 'flex-start', gap: spacing.xs, color: colors.textPrimary, ...typography.small }
  const iconProps = { size: 16, color: colors.textMuted, style: { flexShrink: 0, marginTop: '3px' } }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      <div>
        <Chip label={type.label} backgroundColor={type.color} />
      </div>

      <div style={rowStyle}>
        <Clock {...iconProps} />
        <span>{when}</span>
      </div>

      {row.recurrence_rule && (
        <div style={rowStyle}>
          <Repeat {...iconProps} />
          <span>{describeRule(row.recurrence_rule)}</span>
        </div>
      )}

      {row.location && (
        <div style={rowStyle}>
          <MapPin {...iconProps} />
          <span>{row.location}</span>
        </div>
      )}

      {row.url && (
        <div style={rowStyle}>
          <LinkIcon {...iconProps} />
          <a href={row.url} target="_blank" rel="noopener noreferrer" style={{ color: colors.button, wordBreak: 'break-all' }}>
            {row.url}
          </a>
        </div>
      )}

      <div style={rowStyle}>
        <Eye {...iconProps} />
        <span>{VISIBILITY_LABELS[row.visibility] || VISIBILITY_LABELS.everyone}</span>
      </div>

      {row.description && (
        <div>
          <p style={labelStyle}>Description</p>
          <p style={{ ...typography.small, color: colors.textPrimary, margin: 0, whiteSpace: 'pre-wrap' }}>
            {row.description}
          </p>
        </div>
      )}

      {participants.length > 0 && (
        <div>
          <p style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: spacing.xs }}>
            <Users size={14} /> Participants ({participants.length})
          </p>
          <ParticipantSummary members={members} selectedIds={row.participant_ids || []} />
        </div>
      )}

      <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
        <Button variant="secondary" onClick={onClose}>Close</Button>
        {canEdit && <Button onClick={onEdit}>Edit</Button>}
      </div>
    </div>
  )
}

export default EventDetails
