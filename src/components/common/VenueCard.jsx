import React, { useState, useEffect, useCallback } from 'react'
import { FileText, Pencil } from 'lucide-react'
import { colors, spacing, typography, inputs, borders, venue } from '../../designTokens'
import Card from './Card'
import Modal from './Modal'
import CreateVenueForm from './CreateVenueForm'
import { supabase } from '../../lib/supabase'

// The venue of the show, always the first card on the Resources page: name, address and the plan
// (a small picture you can tap to enlarge, or a PDF that opens in a new tab). Empty until a manager fills it in.
const VenueCard = ({ currentProject, canEdit, onSaved }) => {
  const [row, setRow] = useState(null)
  const [planUrl, setPlanUrl] = useState('')
  const [enlarged, setEnlarged] = useState(false)
  const [editing, setEditing] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('project_venue').select('*').eq('project_id', currentProject.id)
    const found = data?.[0] || null
    setRow(found)
    setPlanUrl('')
    if (found?.venue_plan?.path) {
      const { data: link } = await supabase.storage.from(venue.bucket).createSignedUrl(found.venue_plan.path, venue.linkSeconds)
      setPlanUrl(link?.signedUrl || '')
    }
  }, [currentProject.id])
  useEffect(() => { load() }, [load])

  const plan = row?.venue_plan
  const isImage = plan?.type?.startsWith('image/')
  const isEmpty = !row || !(row.venue_name || row.venue_address || plan)
  const thumb = {
    display: 'block', width: venue.thumbSize, height: venue.thumbSize, objectFit: 'cover', cursor: 'pointer', flexShrink: 0,
    borderRadius: inputs.borderRadius, border: borders.subtle, background: colors.background,
  }

  return (
    <>
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
          <div style={{ flex: 1, color: colors.darkBurgundy, ...typography.body, fontWeight: 700 }}>Venue</div>
          {canEdit && (
            <button type="button" aria-label="Edit the venue" onClick={() => setEditing(true)}
              style={{ display: 'flex', padding: spacing.xs, border: 'none', background: 'none', cursor: 'pointer', color: colors.button }}>
              <Pencil size={18} />
            </button>
          )}
        </div>

        {isEmpty ? (
          <p style={{ color: colors.textMuted, margin: `${spacing.xs} 0 0`, ...typography.small }}>
            {canEdit ? 'No venue yet. Tap the pencil to add its name, address and plan.' : 'No venue added yet.'}
          </p>
        ) : (
          <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'flex-start', marginTop: spacing.xs }}>
            {plan && planUrl && (isImage ? (
              <img src={planUrl} alt="Venue plan (tap to enlarge)" onClick={() => setEnlarged(true)} style={thumb} />
            ) : (
              <a href={planUrl} target="_blank" rel="noopener noreferrer" aria-label="Open the venue plan"
                style={{ ...thumb, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.button }}>
                <FileText size={32} />
              </a>
            ))}
            <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {row.venue_name && <div style={{ color: colors.textPrimary, ...typography.body, fontWeight: 600 }}>{row.venue_name}</div>}
              {row.venue_address && <div style={{ color: colors.textMuted, ...typography.small }}>{row.venue_address}</div>}
              {plan && <div style={{ color: colors.textMuted, ...typography.tiny, marginTop: spacing.xs }}>{isImage ? 'Tap the plan to enlarge' : `${plan.name} (tap to open)`}</div>}
            </div>
          </div>
        )}
      </Card>

      <Modal isOpen={enlarged} onClose={() => setEnlarged(false)} title={row?.venue_name || 'Venue plan'}>
        {planUrl && <img src={planUrl} alt="Venue plan" style={{ width: '100%', borderRadius: inputs.borderRadius }} />}
      </Modal>

      <Modal isOpen={editing} onClose={() => setEditing(false)} title="Venue">
        {editing && (
          <CreateVenueForm currentProject={currentProject} venueRow={row}
            onSuccess={async (message) => { setEditing(false); await load(); onSaved?.(message) }} onCancel={() => setEditing(false)} />
        )}
      </Modal>
    </>
  )
}

export default VenueCard
