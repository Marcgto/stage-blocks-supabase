import React, { useState } from 'react'
import { colors, spacing, typography, cards, borders, inputs, equipment } from '../../designTokens'
import Card from './Card'
import Button from './Button'
import Modal from './Modal'
import MemberTags from './MemberTags'
import CreateEquipmentPostForm from './CreateEquipmentPostForm'
import ConfirmEquipmentOfferForm from './ConfirmEquipmentOfferForm'
import { supabase } from '../../lib/supabase'

// "2026-12-24" shown as "Dec 24" (built from parts so the time zone can't shift the day)
const dayLabel = (value) => {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
}

// The "Exchange" tab of the Equipment page: one line per post; tap a line for the details
const EquipmentRequests = ({ currentProject, requests, offers, interests, sections, members, me, userId, photoLinks, canManage, canApprove, onSaved }) => {
  const [openId, setOpenId] = useState(null)     // the line whose details are showing
  const [form, setForm] = useState(null)         // { kind, post, request }
  const [confirming, setConfirming] = useState(null) // offer
  const [error, setError] = useState('')

  const saved = (message) => {
    setForm(null)
    setConfirming(null)
    onSaved(message)
  }
  // Only one window at a time: leave the details before opening a form
  const openForm = (value) => { setOpenId(null); setForm(value) }
  const openApprove = (offer) => { setOpenId(null); setConfirming(offer) }

  const toggleClaim = async (offer) => {
    setError('')
    const mine = interests.find((i) => i.offer_id === offer.id && i.created_by === userId)
    const { error: saveError } = mine
      ? await supabase.from('equipment_interests').delete().eq('id', mine.id).eq('project_id', currentProject.id)
      : await supabase.from('equipment_interests').insert([{ project_id: currentProject.id, offer_id: offer.id, member_id: me.memberId, person_name: me.name }])
    if (saveError) setError('Could not save your claim. Please try again.')
    else onSaved(mine ? 'Claim removed' : 'Claimed')
  }

  const muted = { color: colors.textMuted, ...typography.small }
  const row = { display: 'flex', flexWrap: 'wrap', gap: spacing.xs }
  const divider = { paddingTop: cards.content.elementGap, borderTop: borders.subtle }
  const canEdit = (post) => canManage || post.created_by === userId
  // A person's colored tag, or their plain name if they aren't in Cast & Crew
  const person = (post, wrap = true) => <MemberTags members={members} ids={[post.member_id]} wrap={wrap} empty={post.person_name} />
  // Small label that says which kind of post a line is
  const badge = (isOffer) => {
    const color = isOffer ? colors.success : colors.warning
    return (
      <span style={{ justifySelf: 'start', whiteSpace: 'nowrap', padding: `0 ${spacing.xs}`, borderRadius: borders.radius.pill, border: `1px solid ${color}`, color, ...typography.tiny, fontWeight: 600 }}>
        {isOffer ? 'I have' : 'I want'}
      </span>
    )
  }

  const answersTo = (requestId) => offers.filter((o) => o.request_id === requestId)
  const claimsOn = (offerId) => interests.filter((i) => i.offer_id === offerId)

  // Offers made in answer to a request live inside that request; everything else is one list, newest first
  const posts = [
    ...requests.map((r) => ({ ...r, isOffer: false, count: answersTo(r.id).length })),
    ...offers.filter((o) => !o.request_id).map((o) => ({ ...o, isOffer: true, count: claimsOn(o.id).length })),
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const open = posts.find((p) => p.id === openId) // gone once approved or deleted, which closes the window

  const photos = (list) => (list || []).map((p) => (
    <img key={p.path} src={photoLinks[p.path]} alt="" style={{ width: '100%', borderRadius: inputs.borderRadius }} />
  ))
  const approveAndEdit = (offer) => (
    <>
      {canApprove && <Button onClick={() => openApprove(offer)}>Approve</Button>}
      {canEdit(offer) && <Button variant="secondary" onClick={() => openForm({ kind: 'offer', post: offer })}>Edit</Button>}
    </>
  )

  const details = (post) => {
    const column = { display: 'flex', flexDirection: 'column', gap: cards.content.elementGap, color: colors.textPrimary, overflowWrap: 'anywhere' }
    const claims = post.isOffer ? claimsOn(post.id) : []
    const mine = claims.some((i) => i.created_by === userId)
    return (
      <div style={column}>
        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>{badge(post.isOffer)}{person(post)}</div>
        {post.needed_by && <div style={muted}>Needed by {dayLabel(post.needed_by)}</div>}
        {post.bring_by && <div style={muted}>Can bring it {dayLabel(post.bring_by)}</div>}
        {post.note && <div>{post.note}</div>}
        {photos(post.photos)}
        {error && <div style={{ color: colors.error, ...typography.small }}>{error}</div>}

        {post.isOffer ? (
          <>
            {claims.length > 0 && (
              <div style={{ ...row, alignItems: 'center', ...typography.small }}>
                Claimed by: {claims.map((i) => <span key={i.id}>{person(i)}</span>)}
              </div>
            )}
            <div style={row}>
              <Button variant={mine ? 'secondary' : undefined} onClick={() => toggleClaim(post)}>
                {mine ? 'Cancel my claim' : 'Claim it'}
              </Button>
              {approveAndEdit(post)}
            </div>
          </>
        ) : (
          <>
            <div style={row}>
              <Button onClick={() => openForm({ kind: 'offer', request: post })}>I have one</Button>
              {canEdit(post) && <Button variant="secondary" onClick={() => openForm({ kind: 'request', post })}>Edit</Button>}
            </div>
            {answersTo(post.id).map((offer) => (
              <div key={offer.id} style={{ ...divider, ...column }}>
                <div style={typography.small}>{person(offer)} has: <strong>{offer.title}</strong></div>
                {offer.bring_by && <div style={muted}>Can bring it {dayLabel(offer.bring_by)}</div>}
                {offer.note && <div style={muted}>{offer.note}</div>}
                {photos(offer.photos)}
                <div style={row}>{approveAndEdit(offer)}</div>
              </div>
            ))}
          </>
        )}
      </div>
    )
  }

  const gridRow = { display: 'grid', gridTemplateColumns: equipment.exchangeColumns, alignItems: 'center', gap: spacing.xs, padding: 0 }
  const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
  const thumbStyle = {
    display: 'block', width: equipment.rowThumb, height: equipment.rowThumb, objectFit: 'cover',
    borderRadius: inputs.borderRadius, background: colors.background,
  }

  return (
    <>
      <div>
        <Button onClick={() => setForm({})}>+ Add</Button>
      </div>

      {/* Two cards, one per kind of post */}
      {[
        { title: 'I want', list: posts.filter((p) => !p.isOffer), empty: 'Nothing wanted yet.' },
        { title: 'I have', list: posts.filter((p) => p.isOffer), empty: 'Nothing offered yet.' },
      ].map(({ title, list, empty }) => (
        <Card key={title}>
          <div style={{ color: colors.darkBurgundy, ...typography.body, fontWeight: 700 }}>{title} ({list.length})</div>
          {list.length === 0 ? <p style={{ color: colors.textMuted, margin: `${cards.content.elementGap} 0 0` }}>{empty}</p> : (
            <div style={{ marginTop: cards.content.elementGap }}>
              <div style={{ ...gridRow, color: colors.textMuted, ...typography.tiny }}>
                <span />
                <span>Item</span>
                <span>Who</span>
              </div>
              {list.map((post) => {
                const cover = post.photos?.[0] && photoLinks[post.photos[0].path]
                return (
                  <button key={post.id} type="button" onClick={() => { setError(''); setOpenId(post.id) }}
                    style={{ ...gridRow, width: '100%', minHeight: equipment.rowHeight, border: 'none', borderTop: borders.subtle, background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', color: colors.textPrimary, ...typography.small }}>
                    {cover ? <img src={cover} alt="" style={thumbStyle} /> : <span style={thumbStyle} />}
                    <span style={{ ...oneLine, fontWeight: 600 }}>
                      {post.title}
                      {post.count > 0 && <span style={{ color: colors.textMuted, fontWeight: 400 }}> ({post.count})</span>}
                    </span>
                    <span style={oneLine}>{person(post, false)}</span>
                  </button>
                )
              })}
            </div>
          )}
        </Card>
      ))}

      <Modal isOpen={!!open} onClose={() => setOpenId(null)} title={open?.title}>
        {open && details(open)}
      </Modal>

      <Modal isOpen={!!form} onClose={() => setForm(null)}
        title={form?.post ? 'Edit' : form?.request ? 'I Have One' : 'Add to Exchange'}>
        {form && (
          <CreateEquipmentPostForm currentProject={currentProject} kind={form.kind} post={form.post} request={form.request}
            me={me} photoLinks={photoLinks} onSuccess={saved} onCancel={() => setForm(null)} />
        )}
      </Modal>

      <Modal isOpen={!!confirming} onClose={() => setConfirming(null)} title="Approve">
        {confirming && (
          <ConfirmEquipmentOfferForm currentProject={currentProject} sections={sections} members={members} offer={confirming}
            request={requests.find((r) => r.id === confirming.request_id)}
            interested={claimsOn(confirming.id)}
            otherOffers={confirming.request_id ? answersTo(confirming.request_id).filter((o) => o.id !== confirming.id) : []}
            onSuccess={saved} onCancel={() => setConfirming(null)} />
        )}
      </Modal>
    </>
  )
}

export default EquipmentRequests
