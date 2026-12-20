import React, { useState } from 'react'
import { colors, spacing, cards, modals } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import MemberSelect, { ParticipantSummary } from './MemberSelect'
import { ToggleChip, Label } from './CreateEventForm'
import { PhotoPicker, uploadPhoto, removePhotos } from './EquipmentPhotos'
import { supabase } from '../../lib/supabase'

/**
 * Add one or many items, or edit one.
 * - item: the row being edited (null when adding).
 * - When adding, one name per line. Photos, people and note are offered for a single item.
 */
const CreateEquipmentForm = ({ currentProject, sections, members, photoLinks, item = null, sectionId, lockSection = false, onSuccess, onCancel }) => {
  const isEditing = !!item
  const [section, setSection] = useState(item?.section_id || sectionId || sections[0]?.id || '')
  const [name, setName] = useState(item?.name || '')
  const [note, setNote] = useState(item?.note || '')
  const [userIds, setUserIds] = useState(item?.user_ids || [])
  const [ownInCharge, setOwnInCharge] = useState(!!item?.in_charge_ids)
  const [inChargeIds, setInChargeIds] = useState(item?.in_charge_ids || [])
  const [ownerIds, setOwnerIds] = useState(item?.owner_ids || [])
  const [confirmed, setConfirmed] = useState(item?.confirmed || false)
  const [brought, setBrought] = useState(item?.brought || false)
  const [returned, setReturned] = useState(item?.returned || false)
  const [keptPhotos, setKeptPhotos] = useState(item?.photos || [])
  const [newPhotos, setNewPhotos] = useState([]) // [{ file, preview }]
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const current = sections.find((s) => s.id === section)
  const names = isEditing ? [name.trim()].filter(Boolean) : name.split('\n').map((n) => n.trim()).filter(Boolean)
  const single = names.length <= 1

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (names.length === 0) return setError('Give the item a name')
    if (!section) return setError('Choose a section')
    setBusy(true)
    setError('')
    const uploaded = []
    try {
      if (single) for (const photo of newPhotos) uploaded.push(await uploadPhoto(currentProject.id, photo.file))
      const details = single
        ? { note: note.trim() || null, user_ids: userIds, in_charge_ids: ownInCharge ? inChargeIds : null, photos: [...keptPhotos, ...uploaded] }
        : {}
      const tracking = { owner_ids: ownerIds, confirmed, brought, returned }
      const { error: saveError } = isEditing
        ? await supabase.from('equipment_items').update({ ...details, ...tracking, name: names[0], section_id: section }).eq('id', item.id).eq('project_id', currentProject.id)
        : await supabase.from('equipment_items').insert(names.map((n) => ({ ...details, name: n, section_id: section, project_id: currentProject.id })))
      if (saveError) throw saveError
      await removePhotos((item?.photos || []).filter((p) => !keptPhotos.some((k) => k.path === p.path)))
      onSuccess(isEditing ? 'Item updated' : names.length > 1 ? `${names.length} items added` : 'Item added')
    } catch (err) {
      console.error('Error saving item:', err)
      await removePhotos(uploaded)
      setError('Failed to save. Please try again.')
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    setBusy(true)
    const { error: deleteError } = await supabase.from('equipment_items').delete().eq('id', item.id).eq('project_id', currentProject.id)
    if (deleteError) {
      setError('Failed to delete the item')
      setBusy(false)
      return
    }
    await removePhotos(item.photos)
    onSuccess('Item deleted')
  }

  const column = { display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }
  const buttonRow = { display: 'flex', flexWrap: 'wrap', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }
  const chipRow = { display: 'flex', flexWrap: 'wrap', gap: spacing.xs }
  const hint = { color: colors.textMuted, fontSize: modals.labelFontSize }

  if (confirmingDelete) {
    return (
      <div style={column}>
        <div style={{ color: colors.textPrimary }}>Delete "{item.name}" and its photos for good?</div>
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

      {!lockSection && (
        <div>
          <Label>Section</Label>
          <div style={chipRow}>
            {sections.map((s) => (
              <ToggleChip key={s.id} label={s.name} selected={s.id === section} onClick={() => setSection(s.id)} disabled={busy} />
            ))}
          </div>
        </div>
      )}

      <div>
        <Label>{isEditing ? 'Name' : 'Name (for several items, put one per line)'}</Label>
        {isEditing
          ? <Input value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
          : <Input size="medium" placeholder={'Black hat\nBattery pack'} value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />}
      </div>

      {!single ? (
        <div style={hint}>{names.length} items. Add photos and people to each one afterwards by tapping it.</div>
      ) : (
        <>
          <PhotoPicker kept={keptPhotos} added={newPhotos} links={photoLinks} onKept={setKeptPhotos} onAdded={setNewPhotos} disabled={busy} />

          <div>
            <Label>{current?.is_worn ? 'Worn by' : 'Used by'}</Label>
            <MemberSelect members={members} selectedIds={userIds} onChange={setUserIds} disabled={busy} />
          </div>

          <div>
            <Label>In charge</Label>
            <div style={{ ...chipRow, marginBottom: spacing.xs }}>
              <ToggleChip label="Same as section" selected={!ownInCharge} onClick={() => setOwnInCharge(false)} disabled={busy} />
              <ToggleChip label="Someone else" selected={ownInCharge} onClick={() => setOwnInCharge(true)} disabled={busy} />
            </div>
            {ownInCharge
              ? <MemberSelect members={members} selectedIds={inChargeIds} onChange={setInChargeIds} disabled={busy} />
              : current?.in_charge_ids?.length
                ? <ParticipantSummary members={members} selectedIds={current.in_charge_ids} />
                : <div style={hint}>Nobody is in charge of this section yet.</div>}
          </div>

          <div>
            <Label>Note (optional)</Label>
            <Input placeholder="Size, where it is stored…" value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />
          </div>
        </>
      )}

      {isEditing && (
        <>
          <div>
            <Label>Owner (who gets it back)</Label>
            <MemberSelect members={members} selectedIds={ownerIds} onChange={setOwnerIds} disabled={busy} />
            {ownerIds.length === 0 && item.owner_name && <div style={hint}>Lent by {item.owner_name}</div>}
          </div>
          <div style={chipRow}>
            <ToggleChip label="✓ Confirmed for the show" selected={confirmed} onClick={() => setConfirmed(!confirmed)} disabled={busy} />
            <ToggleChip label="Brought" selected={brought} onClick={() => setBrought(!brought)} disabled={busy} />
            <ToggleChip label="Returned" selected={returned} onClick={() => setReturned(!returned)} disabled={busy} />
          </div>
        </>
      )}

      <div style={buttonRow}>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : isEditing ? 'Save' : 'Add'}</Button>
      </div>

      {isEditing && (
        <div style={{ paddingTop: spacing.sm, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button onClick={() => setConfirmingDelete(true)} disabled={busy}>Delete item</Button>
        </div>
      )}
    </form>
  )
}

export default CreateEquipmentForm
