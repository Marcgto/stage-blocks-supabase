import React, { useState } from 'react'
import { colors, spacing, cards, modals } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import MemberSelect from './MemberSelect'
import { Label } from './CreateEventForm'
import { removePhotos } from './EquipmentPhotos'
import { supabase } from '../../lib/supabase'

// Create or edit a section. `items` are the section's items (removed with it).
const CreateEquipmentSectionForm = ({ currentProject, members, section = null, items = [], onSuccess, onCancel }) => {
  const isEditing = !!section
  const [name, setName] = useState(section?.name || '')
  const [inChargeIds, setInChargeIds] = useState(section?.in_charge_ids || [])
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Give the section a name')
    setBusy(true)
    const values = { name: name.trim(), in_charge_ids: inChargeIds }
    const { error: saveError } = isEditing
      ? await supabase.from('equipment_sections').update(values).eq('id', section.id).eq('project_id', currentProject.id)
      : await supabase.from('equipment_sections').insert([{ ...values, project_id: currentProject.id }])
    if (saveError) {
      setError(saveError.code === '23505' ? 'There is already a section with that name' : 'Failed to save the section')
      setBusy(false)
      return
    }
    onSuccess(isEditing ? 'Section updated' : 'Section added')
  }

  const handleDelete = async () => {
    setBusy(true)
    const { error: deleteError } = await supabase.from('equipment_sections').delete().eq('id', section.id).eq('project_id', currentProject.id)
    if (deleteError) {
      setError('Failed to delete the section')
      setBusy(false)
      return
    }
    await removePhotos(items.flatMap((i) => i.photos || []))
    onSuccess('Section deleted')
  }

  const column = { display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }
  const buttonRow = { display: 'flex', flexWrap: 'wrap', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }

  if (confirmingDelete) {
    return (
      <div style={column}>
        {error && <p style={{ color: colors.error, margin: 0 }}>{error}</p>}
        <div style={{ color: colors.textPrimary }}>
          Delete "{section.name}"{items.length > 0 ? ` and the ${items.length} item(s) in it` : ''} for good?
        </div>
        <div style={buttonRow}>
          <Button variant="secondary" onClick={() => setConfirmingDelete(false)} disabled={busy}>Keep it</Button>
          <Button onClick={handleDelete} disabled={busy}>{busy ? 'Deleting...' : 'Yes, delete'}</Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={column}>
      {error && <p style={{ color: colors.error, margin: 0, fontSize: modals.labelFontSize }}>{error}</p>}
      <div>
        <Label>Section name</Label>
        <Input placeholder="Makeup" value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
      </div>
      <div>
        <Label>In charge of this section</Label>
        <MemberSelect members={members} selectedIds={inChargeIds} onChange={setInChargeIds} disabled={busy} />
      </div>
      <div style={buttonRow}>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : isEditing ? 'Save' : 'Add section'}</Button>
      </div>
      {isEditing && (
        <div style={{ paddingTop: spacing.sm, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button onClick={() => setConfirmingDelete(true)} disabled={busy}>Delete section</Button>
        </div>
      )}
    </form>
  )
}

export default CreateEquipmentSectionForm
