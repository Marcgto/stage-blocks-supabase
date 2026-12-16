import React, { useState } from 'react'
import { X, Search } from 'lucide-react'
import { colors, spacing, inputs, toggleChip } from '../../designTokens'

// Quick participant groups, based on project_members.tags
export const PARTICIPANT_GROUPS = [
  { key: 'cast', label: 'Cast', match: (m) => m.tags?.includes('cast') },
  { key: 'crew', label: 'Crew', match: (m) => m.tags?.some((t) => t.startsWith('crew:')) },
  { key: 'pm', label: 'PMs', match: (m) => m.tags?.includes('project_manager') },
]

const MAX_INDIVIDUALS_SHOWN = 5

// Turn a list of selected people into: whole groups ("All Cast (24)") + the remaining individuals
const summarize = (members, selectedIds) => {
  const selected = members.filter((m) => selectedIds.includes(m.id))
  if (members.length > 0 && selected.length === members.length) {
    return { groups: [{ key: 'all', label: `Everyone (${members.length})`, ids: members.map((m) => m.id) }], individuals: [] }
  }
  const groups = []
  const covered = new Set()
  PARTICIPANT_GROUPS.forEach((group) => {
    const groupMembers = members.filter(group.match)
    if (groupMembers.length > 0 && groupMembers.every((m) => selectedIds.includes(m.id))) {
      groups.push({ key: group.key, label: `All ${group.label} (${groupMembers.length})`, ids: groupMembers.map((m) => m.id) })
      groupMembers.forEach((m) => covered.add(m.id))
    }
  })
  return { groups, individuals: selected.filter((m) => !covered.has(m.id)) }
}

const chipStyle = (backgroundColor) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  padding: toggleChip.padding,
  borderRadius: toggleChip.borderRadius,
  fontSize: toggleChip.fontSize,
  fontWeight: toggleChip.fontWeight,
  backgroundColor,
  color: toggleChip.selectedText,
  whiteSpace: 'nowrap',
})

const RemoveButton = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={`Remove ${label}`}
    style={{ display: 'flex', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: toggleChip.selectedText }}
  >
    <X size={14} />
  </button>
)

/**
 * Compact display of selected participants (used in the form and in event details).
 * Whole groups collapse to one chip; individuals show the first few + "+N more".
 * Pass onRemove(ids) to show × buttons.
 */
export const ParticipantSummary = ({ members = [], selectedIds = [], onRemove }) => {
  const [expanded, setExpanded] = useState(false)
  const { groups, individuals } = summarize(members, selectedIds)
  const shown = expanded ? individuals : individuals.slice(0, MAX_INDIVIDUALS_SHOWN)
  const hiddenCount = individuals.length - shown.length

  if (groups.length === 0 && individuals.length === 0) return null

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
      {groups.map((group) => (
        <span key={group.key} style={chipStyle(colors.button)}>
          {group.label}
          {onRemove && <RemoveButton label={group.label} onClick={() => onRemove(group.ids)} />}
        </span>
      ))}
      {shown.map((m) => (
        <span key={m.id} style={chipStyle(m.cast_color || colors.burgundy)}>
          {m.name}
          {onRemove && <RemoveButton label={m.name} onClick={() => onRemove([m.id])} />}
        </span>
      ))}
      {(hiddenCount > 0 || expanded) && individuals.length > MAX_INDIVIDUALS_SHOWN && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          style={{
            padding: toggleChip.padding,
            borderRadius: toggleChip.borderRadius,
            fontSize: toggleChip.fontSize,
            fontWeight: toggleChip.fontWeight,
            border: toggleChip.border,
            backgroundColor: toggleChip.bg,
            color: toggleChip.text,
            cursor: 'pointer',
          }}
        >
          {expanded ? 'Show less' : `+${hiddenCount} more`}
        </button>
      )}
    </div>
  )
}

// Searchable dropdown to pick project members (works for 20-30+ people).
const MemberSelect = ({ members = [], selectedIds = [], onChange, disabled = false, placeholder = 'Search cast & crew to add...' }) => {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  const options = members.filter((m) =>
    !selectedIds.includes(m.id) && m.name?.toLowerCase().includes(query.trim().toLowerCase())
  )

  const add = (id) => {
    onChange([...selectedIds, id])
    setQuery('')
  }
  const removeIds = (ids) => onChange(selectedIds.filter((x) => !ids.includes(x)))

  const roleLabel = (m) => {
    const roles = []
    if (m.tags?.includes('cast')) roles.push('Cast')
    m.tags?.filter((t) => t.startsWith('crew:')).forEach((t) => roles.push(t.replace('crew:', '')))
    if (m.tags?.includes('project_manager')) roles.push('PM')
    return roles.join(' · ')
  }

  return (
    <div>
      {selectedIds.length > 0 && (
        <div style={{ marginBottom: spacing.xs }}>
          <ParticipantSummary members={members} selectedIds={selectedIds} onRemove={disabled ? undefined : removeIds} />
        </div>
      )}

      {/* Search box + dropdown */}
      <div style={{ position: 'relative' }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} color={colors.textMuted} style={{ position: 'absolute', left: inputs.small.paddingHorizontal, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
          <input
            type="text"
            value={query}
            placeholder={placeholder}
            disabled={disabled}
            onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); if (options[0]) add(options[0].id) }
              if (e.key === 'Escape') setOpen(false)
            }}
            style={{
              display: 'block',
              width: '100%',
              height: inputs.small.height,
              padding: `${inputs.small.paddingVertical} ${inputs.small.paddingHorizontal}`,
              paddingLeft: '36px',
              borderRadius: inputs.borderRadius,
              border: `1px solid ${inputs.border}`,
              backgroundColor: inputs.bg,
              color: inputs.text,
              fontSize: '16px',
              fontFamily: 'inherit',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {open && !disabled && (
          <>
            {/* Click outside to close (same pattern as other dropdowns) */}
            <div onClick={() => setOpen(false)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99 }} />
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: spacing.xs,
                backgroundColor: colors.white,
                border: `1px solid ${colors.textMuted}`,
                borderRadius: '4px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                zIndex: 100,
                maxHeight: '200px',
                overflowY: 'auto',
              }}
            >
              {options.length === 0 ? (
                <div style={{ padding: `${spacing.xs} ${spacing.sm}`, color: colors.textMuted, fontSize: '14px' }}>
                  {members.length === selectedIds.length ? 'Everyone is already added' : 'No match'}
                </div>
              ) : (
                options.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => add(m.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: spacing.xs,
                      width: '100%',
                      padding: `${spacing.xs} ${spacing.sm}`,
                      background: 'none',
                      border: 'none',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '14px',
                      color: colors.textPrimary,
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.headerButtonBgDesktop)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0, backgroundColor: m.cast_color || colors.burgundy }} />
                    <span>{m.name}</span>
                    <span style={{ marginLeft: 'auto', color: colors.textMuted, fontSize: '12px' }}>{roleLabel(m)}</span>
                  </button>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default MemberSelect
