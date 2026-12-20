import React, { useState } from 'react'
import { colors, spacing, cards, modals } from '../../designTokens'
import Button from './Button'
import MemberSelect from './MemberSelect'
import { ToggleChip, Label } from './CreateEventForm'
import { removePhotos } from './EquipmentPhotos'
import { supabase } from '../../lib/supabase'

// A project manager accepts an offer: it becomes a confirmed item, and the request is closed
const ConfirmEquipmentOfferForm = ({ currentProject, sections, members, offer, request, interested = [], otherOffers, onSuccess, onCancel }) => {
  const [section, setSection] = useState(sections[0]?.id || '')
  const interestedIds = interested.map((i) => i.member_id).filter(Boolean)
  // Preselected only when there is no choice to make
  const [userIds, setUserIds] = useState(request?.member_id ? [request.member_id] : interestedIds.length === 1 ? interestedIds : [])
  const togglePerson = (id) => setUserIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = sections.find((s) => s.id === section)

  const handleConfirm = async () => {
    setBusy(true)
    setError('')
    const { error: insertError } = await supabase.from('equipment_items').insert([{
      project_id: currentProject.id, section_id: section, name: offer.title, note: offer.note,
      photos: offer.photos, user_ids: userIds, confirmed: true,
      owner_ids: offer.member_id ? [offer.member_id] : [], owner_name: offer.person_name,
    }])
    if (insertError) {
      setError('Failed to confirm. Please try again.')
      setBusy(false)
      return
    }
    // The photos now belong to the item; other offers for the same request go away with it
    const closing = request
      ? supabase.from('equipment_requests').delete().eq('id', request.id)
      : supabase.from('equipment_offers').delete().eq('id', offer.id)
    const { error: closeError } = await closing.eq('project_id', currentProject.id)
    if (!closeError && request) await removePhotos([...request.photos, ...otherOffers.flatMap((o) => o.photos)])
    onSuccess('Confirmed and added to the Inventory')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      {error && <p style={{ color: colors.error, margin: 0, fontSize: modals.labelFontSize }}>{error}</p>}
      <div style={{ color: colors.textPrimary }}>
        {offer.person_name} lends "{offer.title}".
        {otherOffers.length > 0 && ` The ${otherOffers.length} other offer(s) will be removed.`}
      </div>
      <div>
        <Label>Section</Label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
          {sections.map((s) => <ToggleChip key={s.id} label={s.name} selected={s.id === section} onClick={() => setSection(s.id)} disabled={busy} />)}
        </div>
      </div>
      <div>
        <Label>{current?.is_worn ? 'Worn by' : 'Used by'}</Label>
        {interestedIds.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
            <span style={{ color: colors.textMuted, fontSize: modals.labelFontSize }}>Claimed by:</span>
            {members.filter((m) => interestedIds.includes(m.id)).map((m) => (
              <ToggleChip key={m.id} label={m.name} selected={userIds.includes(m.id)} onClick={() => togglePerson(m.id)} disabled={busy} />
            ))}
          </div>
        )}
        <MemberSelect members={members} selectedIds={userIds} onChange={setUserIds} disabled={busy} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button onClick={handleConfirm} disabled={busy || !section}>{busy ? 'Saving...' : 'Approve'}</Button>
      </div>
    </div>
  )
}

export default ConfirmEquipmentOfferForm
