import React, { useState } from 'react'
import imageCompression from 'browser-image-compression'
import { colors, cards, spacing, modals, venue } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import { supabase } from '../../lib/supabase'

const Label = ({ children }) => (
  <label style={{ display: 'block', color: modals.labelColor, marginBottom: spacing.xs, fontSize: modals.labelFontSize, fontWeight: modals.labelFontWeight }}>
    {children}
  </label>
)

// Edits the venue of a project: name, address and one plan file (picture or PDF).
// `venueRow` is the saved row (or null when nothing was entered yet).
const CreateVenueForm = ({ currentProject, venueRow, onSuccess, onCancel }) => {
  const [name, setName] = useState(venueRow?.venue_name || '')
  const [address, setAddress] = useState(venueRow?.venue_address || '')
  const [planFile, setPlanFile] = useState(null)      // a new plan chosen in this form
  const [removePlan, setRemovePlan] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const oldPlan = venueRow?.venue_plan || null

  // One picture or PDF. Pictures are shrunk before upload; PDFs go up as they are.
  const handlePlanChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setError('')
    const isPdf = file.type === 'application/pdf'
    if (!isPdf && !file.type.startsWith('image/')) { setError('The venue plan must be a picture or a PDF.'); return }
    let chosen = file
    if (!isPdf) {
      try {
        const options = { maxSizeMB: venue.imageMaxMB, maxWidthOrHeight: venue.imageMaxPixels, useWebWorker: true }
        chosen = await (imageCompression.default || imageCompression)(file, options)
        if (!chosen.name) chosen = new File([chosen], file.name, { type: chosen.type })
      } catch (compressError) {
        console.error('Could not shrink the plan, uploading the original:', compressError)
      }
    }
    if (chosen.size > venue.maxFileBytes) { setError('That file is too large (10 MB maximum).'); return }
    setPlanFile(chosen)
    setRemovePlan(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    let uploaded = null
    try {
      let plan = removePlan ? null : oldPlan
      if (planFile) {
        const safeName = planFile.name.replace(/[^\w.\- ]+/g, '_')
        const path = `${currentProject.id}/${crypto.randomUUID()}/${safeName}`
        const { error: uploadError } = await supabase.storage.from(venue.bucket).upload(path, planFile, { contentType: planFile.type })
        if (uploadError) throw uploadError
        uploaded = { path, name: planFile.name, type: planFile.type }
        plan = uploaded
      }
      const { error: saveError } = await supabase.from('project_venue').upsert([{
        project_id: currentProject.id, venue_name: name.trim() || null, venue_address: address.trim() || null,
        venue_plan: plan, updated_at: new Date().toISOString(),
      }], { onConflict: 'project_id' })
      if (saveError) throw saveError
      // The old plan file is deleted only after the venue is saved
      if (oldPlan && plan?.path !== oldPlan.path) await supabase.storage.from(venue.bucket).remove([oldPlan.path])
      onSuccess('Venue saved')
    } catch (err) {
      if (uploaded) await supabase.storage.from(venue.bucket).remove([uploaded.path]) // don't leave an orphan file
      setError(err.message || 'Could not save the venue. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const showingPlan = planFile || (oldPlan && !removePlan)

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      {error && (
        <div style={{ padding: spacing.sm, border: `1px solid ${colors.error}`, borderRadius: '4px', backgroundColor: colors.errorBg, color: colors.error }}>
          {error}
        </div>
      )}

      <div>
        <Label>Venue name</Label>
        <Input placeholder="Theatre or hall" value={name} onChange={(e) => setName(e.target.value)} disabled={loading} />
      </div>
      <div>
        <Label>Address</Label>
        <Input placeholder="Street, city" value={address} onChange={(e) => setAddress(e.target.value)} disabled={loading} />
      </div>
      <div>
        <Label>Venue plan (picture or PDF, max 10 MB)</Label>
        {showingPlan && (
          <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs, color: colors.textPrimary, fontSize: '14px' }}>
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{planFile ? `✓ ${planFile.name}` : oldPlan.name}</span>
            <Button variant="secondary" onClick={() => { setPlanFile(null); setRemovePlan(true) }} disabled={loading}>Remove</Button>
          </div>
        )}
        <input type="file" accept={venue.acceptedFiles} onChange={handlePlanChange} disabled={loading} style={{ padding: spacing.xs, fontSize: '14px' }} />
        <p style={{ color: colors.textMuted, fontSize: '12px', margin: 0, marginTop: spacing.xs }}>
          Everyone in the project can open it. Choosing a new file replaces the old one.
        </p>
      </div>

      <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save venue'}</Button>
      </div>
    </form>
  )
}

export default CreateVenueForm
