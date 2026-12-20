import React, { useState } from 'react'
import { colors, cards, spacing, typography } from '../../designTokens'
import Button from './Button'
import { supabase } from '../../lib/supabase'
import { useImpersonation } from '../../hooks/useImpersonation'
import { isArchiving, archiveCountdownLabel, countdownDate, ARCHIVE_DELAY_DAYS } from '../../utils/archive'

// Bottom of the Modify Project form. Acts right away (no need to press Update Project).
const ProjectArchiveSection = ({ project, onSuccess }) => {
  const { canEditProjectSettings } = useImpersonation()
  const [confirming, setConfirming] = useState(null) // null, 'start', 'now'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!canEditProjectSettings) return null

  const save = async (archiveAt) => {
    setBusy(true)
    setError('')
    const { data, error: saveError } = await supabase
      .from('projects')
      .update({ archive_at: archiveAt })
      .eq('id', project.id)
      .select()
    setBusy(false)
    if (saveError || !data?.length) {
      setError(saveError?.message || 'Could not update the project')
      return
    }
    onSuccess && onSuccess(data[0])
  }

  const archiving = isArchiving(project)
  const rowStyle = { display: 'flex', flexWrap: 'wrap', gap: cards.content.elementGap }

  return (
    <div style={{ borderTop: `1px solid ${colors.textMuted}`, marginTop: spacing.md, paddingTop: spacing.md, display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      {error && <p style={{ color: colors.error, margin: 0, ...typography.small }}>{error}</p>}

      {confirming ? (
        <>
          <p style={{ color: colors.textPrimary, margin: 0, ...typography.small }}>
            {confirming === 'start'
              ? `Archive this project in ${ARCHIVE_DELAY_DAYS} days? Everyone will see a countdown. Nothing is deleted.`
              : 'Archive this project now? Nothing is deleted, and you can restore it.'}
          </p>
          <div style={rowStyle}>
            <Button variant="secondary" onClick={() => setConfirming(null)} disabled={busy}>Keep it</Button>
            <Button onClick={() => save(confirming === 'start' ? countdownDate() : new Date().toISOString())} disabled={busy}>
              {busy ? 'Saving...' : 'Yes, archive'}
            </Button>
          </div>
        </>
      ) : archiving ? (
        <>
          <p style={{ color: colors.error, margin: 0, fontWeight: 600, ...typography.small }}>{archiveCountdownLabel(project)}</p>
          <div style={rowStyle}>
            <Button variant="secondary" onClick={() => save(null)} disabled={busy}>Cancel archiving</Button>
            <Button variant="secondary" onClick={() => setConfirming('now')} disabled={busy}>Archive now</Button>
          </div>
        </>
      ) : (
        <div style={rowStyle}>
          <Button variant="secondary" onClick={() => setConfirming('start')}>Archive project</Button>
        </div>
      )}
    </div>
  )
}

export default ProjectArchiveSection
