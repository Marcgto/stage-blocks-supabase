import React from 'react'
import { colors, spacing, typography, toggleChip } from '../../designTokens'

// Small name tags in each person's Cast & Crew color. `wrap={false}` keeps them on one line (table rows).
const MemberTags = ({ members = [], ids = [], wrap = true, empty = '—' }) => {
  const people = members.filter((m) => ids.includes(m.id))
  if (people.length === 0) return <span>{empty}</span>

  return (
    <span style={{ display: 'inline-flex', flexWrap: wrap ? 'wrap' : 'nowrap', gap: spacing.xs, minWidth: 0, maxWidth: '100%', overflow: 'hidden', verticalAlign: 'middle' }}>
      {people.map((m) => (
        <span key={m.id}
          style={{
            minWidth: 0, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            padding: `0 ${spacing.xs}`, borderRadius: toggleChip.borderRadius,
            backgroundColor: m.cast_color || colors.burgundy, color: colors.white, ...typography.tiny,
          }}>
          {m.name}
        </span>
      ))}
    </span>
  )
}

export default MemberTags
