import React, { useState } from 'react'
import { colors, spacing, cards, modals } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import { ToggleChip, Label } from './CreateEventForm'
import { PhotoPicker, uploadPhoto, removePhotos } from './EquipmentPhotos'
import { supabase } from '../../lib/supabase'

/**
 * A request ("looking for…") or an offer ("I have one" / "I can lend this").
 * - kind: 'request' or 'offer'; leave empty to let the person choose in the form
 * - post: the row being edited (null when creating)
 * - request: the request an offer answers (null for an offer made on its own)
 */
const CreateEquipmentPostForm = ({ currentProject, kind: fixedKind = null, post = null, request = null, me, photoLinks, onSuccess, onCancel }) => {
  const [kind, setKind] = useState(fixedKind) // nothing preselected: the person chooses
  const isOffer = kind === 'offer'
  const isEditing = !!post
  const table = isOffer ? 'equipment_offers' : 'equipment_requests'
  const dateColumn = isOffer ? 'bring_by' : 'needed_by'
  const [title, setTitle] = useState(post?.title || request?.title || '')
  const [note, setNote] = useState(post?.note || '')
  const [date, setDate] = useState(post?.[dateColumn] || '')
  const [kept, setKept] = useState(post?.photos || [])
  const [added, setAdded] = useState([])
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!kind) return setError('Choose "I have" or "I want"')
    if (!title.trim()) return setError('Say what it is')
    setBusy(true)
    setError('')
    const uploaded = []
    try {
      for (const photo of added) uploaded.push(await uploadPhoto(currentProject.id, photo.file))
      const values = { title: title.trim(), note: note.trim() || null, [dateColumn]: date || null, photos: [...kept, ...uploaded] }
      const { error: saveError } = isEditing
        ? await supabase.from(table).update(values).eq('id', post.id).eq('project_id', currentProject.id)
        : await supabase.from(table).insert([{
            ...values, project_id: currentProject.id, member_id: me.memberId, person_name: me.name,
            ...(isOffer && { request_id: request?.id || null }),
          }])
      if (saveError) throw saveError
      await removePhotos((post?.photos || []).filter((p) => !kept.some((k) => k.path === p.path)))
      onSuccess(isEditing ? 'Saved' : isOffer ? 'Offer sent' : 'Request posted')
    } catch (err) {
      console.error('Error saving:', err)
      await removePhotos(uploaded)
      setError('Failed to save. Please try again.')
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    setBusy(true)
    const { error: deleteError } = await supabase.from(table).delete().eq('id', post.id).eq('project_id', currentProject.id)
    if (deleteError) {
      setError('Failed to delete')
      setBusy(false)
      return
    }
    await removePhotos(post.photos)
    onSuccess('Deleted')
  }

  const column = { display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }
  const buttonRow = { display: 'flex', flexWrap: 'wrap', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }

  if (confirmingDelete) {
    return (
      <div style={column}>
        {error && <p style={{ color: colors.error, margin: 0 }}>{error}</p>}
        <div style={{ color: colors.textPrimary }}>Delete this {isOffer ? 'offer' : 'request and its offers'} for good?</div>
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
      {!fixedKind && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
          <ToggleChip label="I have" selected={kind === 'offer'} onClick={() => setKind('offer')} disabled={busy} />
          <ToggleChip label="I want" selected={kind === 'request'} onClick={() => setKind('request')} disabled={busy} />
        </div>
      )}
      <div>
        <Label>What is it?</Label>
        <Input placeholder="Black hat" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
      </div>
      <div>
        <Label>Details (optional)</Label>
        <Input placeholder="Size, colour, style…" value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />
      </div>
      <PhotoPicker kept={kept} added={added} links={photoLinks} onKept={setKept} onAdded={setAdded} disabled={busy} />
      <div>
        <Label>{isOffer ? 'I can bring it on (optional)' : 'Needed by (optional)'}</Label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} />
      </div>
      <div style={buttonRow}>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : isEditing ? 'Save' : 'Post'}</Button>
      </div>
      {isEditing && (
        <div style={{ paddingTop: spacing.sm, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button onClick={() => setConfirmingDelete(true)} disabled={busy}>Delete</Button>
        </div>
      )}
    </form>
  )
}

export default CreateEquipmentPostForm
