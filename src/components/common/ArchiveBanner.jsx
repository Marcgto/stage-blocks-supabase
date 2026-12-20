import React from 'react'
import { Archive } from 'lucide-react'
import { colors, spacing, typography, cards, borders } from '../../designTokens'
import { isArchiving, archiveCountdownLabel } from '../../utils/archive'

// Shown on every page while the active project's archive countdown is running
const ArchiveBanner = ({ project }) => {
  if (!isArchiving(project)) return null
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: spacing.sm,
        padding: `${spacing.sm} ${spacing.md}`,
        marginBottom: cards.gapBetween,
        backgroundColor: colors.errorBg,
        border: `1px solid ${colors.error}`,
        borderRadius: borders.radius.button,
        color: colors.error,
        ...typography.small,
        fontWeight: 600,
      }}
    >
      <Archive size={18} />
      {archiveCountdownLabel(project)}
    </div>
  )
}

export default ArchiveBanner
