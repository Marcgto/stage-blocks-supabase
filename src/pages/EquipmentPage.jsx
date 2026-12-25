import React, { useState, useEffect, useCallback } from 'react'
import { ChevronDown, ChevronRight, Pencil, Plus } from 'lucide-react'
import { colors, spacing, typography, cards, borders, inputs, equipment, responsive, calendar, shadows } from '../designTokens'
import InfoPopover from '../components/common/InfoPopover'
import MemberTags from '../components/common/MemberTags'
import PageTemplate from '../components/layout/PageTemplate'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import Modal from '../components/common/Modal'
import { ToggleChip } from '../components/common/CreateEventForm'
import CreateEquipmentForm from '../components/common/CreateEquipmentForm'
import EquipmentRequests from '../components/common/EquipmentRequests'
import CostumeMeasurements from '../components/common/CostumeMeasurements'
import { PHOTO_BUCKET } from '../components/common/EquipmentPhotos'
import CreateEquipmentSectionForm from '../components/common/CreateEquipmentSectionForm'
import { useImpersonation } from '../hooks/useImpersonation'
import { useAppContext } from '../components/common/PageWrapper'
import { supabase } from '../lib/supabase'

const DEFAULT_SECTIONS = [
  { name: 'Costumes', is_worn: true },
  { name: 'Props', is_worn: false },
  { name: 'Equipment', is_worn: false },
]
// Keeps Costumes, Props, Equipment first; added sections follow in the order they were made
const rank = (s) => {
  const index = DEFAULT_SECTIONS.findIndex((d) => d.name === s.name)
  return index === -1 ? DEFAULT_SECTIONS.length : index
}

const EquipmentPage = ({ currentProject }) => {
  const { canManageEquipment } = useImpersonation()
  const { user } = useAppContext()
  const [sections, setSections] = useState([])
  const [items, setItems] = useState([])
  const [members, setMembers] = useState([])
  const [photoLinks, setPhotoLinks] = useState({})
  const [requests, setRequests] = useState([])
  const [offers, setOffers] = useState([])
  const [interests, setInterests] = useState([])
  const [tab, setTab] = useState('items')
  const [filter, setFilter] = useState('all')
  const [onlyMine, setOnlyMine] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [itemForm, setItemForm] = useState(null)       // { item } or { sectionId }
  const [sectionForm, setSectionForm] = useState(null) // { section }
  const [viewing, setViewing] = useState(null)         // details of the tapped line
  const [closed, setClosed] = useState([])             // sections folded away
  const [personId, setPersonId] = useState('')         // '' = everyone
  const [isWide, setIsWide] = useState(() => window.matchMedia(`(min-width: ${responsive.desktop})`).matches)

  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${responsive.desktop})`)
    const onChange = (e) => setIsWide(e.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const load = useCallback(async () => {
    if (!currentProject?.id) return setLoading(false)
    const projectId = currentProject.id
    const fetchSections = () => supabase.from('equipment_sections').select('*').eq('project_id', projectId).order('created_at')

    let sectionResult = await fetchSections()
    // A new project starts with the three usual sections
    if (!sectionResult.error && sectionResult.data.length === 0 && canManageEquipment) {
      await supabase.from('equipment_sections').upsert(
        DEFAULT_SECTIONS.map((s) => ({ ...s, project_id: projectId })),
        { onConflict: 'project_id,name', ignoreDuplicates: true },
      )
      sectionResult = await fetchSections()
    }
    const [itemResult, memberResult, requestResult, offerResult] = await Promise.all([
      supabase.from('equipment_items').select('*').eq('project_id', projectId).order('name'),
      supabase.from('project_members').select('id, name, email, tags, cast_color').eq('project_id', projectId).order('name'),
      supabase.from('equipment_requests').select('*').eq('project_id', projectId).order('created_at', { ascending: false }),
      supabase.from('equipment_offers').select('*').eq('project_id', projectId).order('created_at'),
    ])
    if (sectionResult.error || itemResult.error || requestResult.error || offerResult.error) setError('Failed to load the equipment')
    else setError('')
    setSections([...(sectionResult.data || [])].sort((a, b) => rank(a) - rank(b)))
    setItems(itemResult.data || [])
    setMembers(memberResult.data || [])
    setRequests(requestResult.data || [])
    setOffers(offerResult.data || [])
    const interestResult = await supabase.from('equipment_interests').select('*').eq('project_id', projectId).order('created_at')
    setInterests(interestResult.data || [])

    // Temporary links for the photos (the storage folder is private)
    const paths = [...(itemResult.data || []), ...(requestResult.data || []), ...(offerResult.data || [])]
      .flatMap((row) => (row.photos || []).map((p) => p.path))
    if (paths.length > 0) {
      const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600)
      setPhotoLinks(Object.fromEntries((data || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])))
    }
    setLoading(false)
  }, [currentProject?.id, canManageEquipment])

  useEffect(() => { load().finally(() => setLoading(false)) }, [load])

  const handleSaved = async (message) => {
    setItemForm(null)
    setSectionForm(null)
    await load()
    setSuccess(message)
    setTimeout(() => setSuccess(''), 3000)
  }

  const myMember = members.find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())
  const myId = myMember?.id
  const me = { memberId: myId || null, name: myMember?.name || user?.user_metadata?.full_name || user?.email || 'Someone' }
  const inChargeOf = (item) => item.in_charge_ids || sections.find((s) => s.id === item.section_id)?.in_charge_ids || []
  // Project managers manage everything; anyone "in charge" of a section manages the items in that section only
  const canEditIn = (sectionId) => canManageEquipment || (!!myId && !!sections.find((s) => s.id === sectionId)?.in_charge_ids?.includes(myId))
  const editableSections = sections.filter((s) => canEditIn(s.id))
  // Body measurements are private: project managers and whoever is in charge of a worn section (Costumes)
  const canSeeMeasurements = canManageEquipment || editableSections.some((s) => s.is_worn)
  const namesOf = (ids) => members.filter((m) => ids.includes(m.id)).map((m) => m.name).join(', ')

  const ownerOf = (item) => namesOf(item.owner_ids || []) || item.owner_name
  const term = search.trim().toLowerCase()
  const visible = items.filter((i) =>
    (!term || `${i.name} ${i.note || ''} ${namesOf(i.user_ids)}`.toLowerCase().includes(term))
    && (!personId || i.user_ids.includes(personId))
    && (!onlyMine ||(!!myId && (i.user_ids.includes(myId) || i.owner_ids?.includes(myId) || inChargeOf(i).includes(myId)))))
  const shownSections = sections.filter((s) =>
    (filter === 'all' || filter === s.id)
    && ((!term && !onlyMine && !personId) || visible.some((i) => i.section_id === s.id)))

  const muted = { color: colors.textMuted, ...typography.small }
  const chipRow = { display: 'flex', flexWrap: 'wrap', gap: spacing.xs }
  const thumbStyle = {
    display: 'block', width: equipment.rowThumb, height: equipment.rowThumb, objectFit: 'cover',
    borderRadius: inputs.borderRadius, background: colors.background,
  }
  // One grid for the header and every row, so the columns line up
  const gridRow = {
    display: 'grid', alignItems: 'center', gap: spacing.xs, padding: 0,
    gridTemplateColumns: isWide ? equipment.columnsWide : equipment.columns,
  }
  const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
  const iconButton = { display: 'flex', padding: spacing.xs, border: 'none', background: 'none', cursor: 'pointer', color: colors.button }
  const addTo = (sectionId) => {
    setClosed((list) => list.filter((id) => id !== sectionId)) // so the new lines are visible
    setItemForm({ sectionId })
  }
  // Searching or "Only mine" opens every section so no match stays hidden
  const isOpen = (id) => !!term || onlyMine || !!personId || !closed.includes(id)
  const toggleSection = (id) => setClosed((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  return (
    <PageTemplate isLoading={loading} errorMessage={error} successMessage={success}>
      {!currentProject ? (
        <p style={{ color: colors.textMuted }}>No project loaded. Go to Projects to load one.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.gapBetween }}>
          <div style={chipRow}>
            <ToggleChip label="Inventory" selected={tab === 'items'} onClick={() => setTab('items')} />
            <ToggleChip label="Exchange" selected={tab === 'requests'} onClick={() => setTab('requests')} />
            {canSeeMeasurements && <ToggleChip label="Measurements" selected={tab === 'measures'} onClick={() => setTab('measures')} />}
          </div>

          {tab === 'measures' && canSeeMeasurements ? (
            <CostumeMeasurements currentProject={currentProject} members={members} onSaved={(m) => { setSuccess(m); setTimeout(() => setSuccess(''), 3000) }} />
          ) : tab === 'requests' ? (
            <EquipmentRequests currentProject={currentProject} requests={requests} offers={offers} interests={interests} sections={editableSections} members={members}
              me={me} userId={user?.id} photoLinks={photoLinks} canManage={canManageEquipment} canApprove={editableSections.length > 0} onSaved={handleSaved} />
          ) : (
          <>
          {canManageEquipment && (
            <div style={chipRow}>
              <Button variant="secondary" onClick={() => setSectionForm({ section: null })}>+ Section</Button>
            </div>
          )}

          <Input placeholder="Search by item or person" value={search} onChange={(e) => setSearch(e.target.value)} />

          {/* Everything one person wears or uses, across all sections */}
          <select aria-label="Show one person's items" value={personId} onChange={(e) => setPersonId(e.target.value)}
            style={{
              width: '100%', height: inputs.small.height, padding: `0 ${inputs.small.paddingHorizontal}`,
              borderRadius: inputs.borderRadius, border: `1px solid ${inputs.border}`, background: inputs.bg,
              color: inputs.text, fontSize: '16px', fontFamily: 'inherit', boxSizing: 'border-box',
            }}>
            <option value="">By person: everyone</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({items.filter((i) => i.user_ids.includes(m.id)).length})</option>
            ))}
          </select>

          <div style={chipRow}>
            <ToggleChip label="All" selected={filter === 'all'} onClick={() => setFilter('all')} />
            {sections.map((s) => (
              <ToggleChip key={s.id} label={s.name} selected={filter === s.id} onClick={() => setFilter(s.id)} />
            ))}
            <ToggleChip label="Only mine" selected={onlyMine} onClick={() => setOnlyMine(!onlyMine)} />
          </div>

          {shownSections.length === 0 ? (
            <Card><p style={{ color: colors.textMuted, margin: 0 }}>{term || onlyMine || personId ? 'Nothing matches.' : 'No equipment yet.'}</p></Card>
          ) : shownSections.map((section) => {
            const rows = visible.filter((i) => i.section_id === section.id)
            return (
              <Card key={section.id}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  {/* Tap the title to fold a long section away */}
                  <button type="button" aria-expanded={isOpen(section.id)} onClick={() => toggleSection(section.id)}
                    style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: spacing.xs, padding: 0, border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
                    {isOpen(section.id) ? <ChevronDown size={20} color={colors.textMuted} /> : <ChevronRight size={20} color={colors.textMuted} />}
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere', color: colors.darkBurgundy, ...typography.body, fontWeight: 700 }}>{section.name} ({rows.length})</span>
                  </button>
                  <InfoPopover label={`Who is in charge of ${section.name}?`}>
                    In charge of {section.name}: <MemberTags members={members} ids={section.in_charge_ids} empty="nobody yet" />
                  </InfoPopover>
                  <span style={{ flex: 1 }} />
                  {canManageEquipment && (
                    <button type="button" aria-label={`Edit ${section.name}`} onClick={() => setSectionForm({ section })} style={iconButton}>
                      <Pencil size={18} />
                    </button>
                  )}
                  {canEditIn(section.id) && (
                    <button type="button" aria-label={`Add to ${section.name}`} onClick={() => addTo(section.id)} style={iconButton}>
                      <Plus size={22} />
                    </button>
                  )}
                </div>

                {isOpen(section.id) && (rows.length === 0 ? (
                  <div style={{ ...muted, marginTop: cards.content.elementGap }}>No items yet.</div>
                ) : (
                  <div style={{ marginTop: cards.content.elementGap }}>
                    <div style={{ ...gridRow, color: colors.textMuted, ...typography.tiny }}>
                      <span />
                      <span>Item</span>
                      <span>{section.is_worn ? 'Worn by' : 'Used by'}</span>
                      {isWide && <span>Owner</span>}
                      <span title="Confirmed">✓</span>
                    </div>
                    {rows.map((item) => {
                      const cover = item.photos?.[0] && photoLinks[item.photos[0].path]
                      return (
                        <button key={item.id} type="button" onClick={() => setViewing(item)}
                          style={{ ...gridRow, width: '100%', minHeight: equipment.rowHeight, border: 'none', borderTop: borders.subtle, background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', color: colors.textPrimary, ...typography.small }}>
                          {cover ? <img src={cover} alt="" style={thumbStyle} /> : <span style={thumbStyle} />}
                          <span style={{ ...oneLine, fontWeight: 600 }}>{item.name}</span>
                          <span style={oneLine}><MemberTags members={members} ids={item.user_ids} wrap={false} /></span>
                          {isWide && <span style={oneLine}><MemberTags members={members} ids={item.owner_ids || []} wrap={false} empty={item.owner_name || '—'} /></span>}
                          <span style={{ color: colors.success }}>{item.confirmed ? '✓' : ''}</span>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </Card>
            )
          })}
          </>
          )}
        </div>
      )}

      {/* With one section picked, a floating + stays within reach however far you scroll */}
      {tab === 'items' && sections.some((s) => s.id === filter) && canEditIn(filter) && (
        <button type="button" aria-label={`Add to ${sections.find((s) => s.id === filter).name}`} onClick={() => addTo(filter)}
          style={{
            position: 'fixed', right: calendar.fabOffset, bottom: calendar.fabOffset, zIndex: calendar.fabZIndex,
            width: calendar.fabSize, height: calendar.fabSize, borderRadius: '50%', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: colors.button, color: colors.white, boxShadow: shadows.hover,
          }}>
          <Plus size={26} />
        </button>
      )}

      <Modal isOpen={!!itemForm} onClose={() => setItemForm(null)}
        title={itemForm?.item ? 'Edit Item' : `Add to ${sections.find((s) => s.id === itemForm?.sectionId)?.name || ''}`}>
        {itemForm && (
          <CreateEquipmentForm currentProject={currentProject} sections={editableSections} members={members} photoLinks={photoLinks}
            item={itemForm.item} sectionId={itemForm.sectionId} lockSection={!itemForm.item} onSuccess={handleSaved} onCancel={() => setItemForm(null)} />
        )}
      </Modal>

      <Modal isOpen={!!sectionForm} onClose={() => setSectionForm(null)} title={sectionForm?.section ? 'Edit Section' : 'Add Section'}>
        {sectionForm && (
          <CreateEquipmentSectionForm currentProject={currentProject} members={members} section={sectionForm.section}
            items={items.filter((i) => i.section_id === sectionForm.section?.id)} onSuccess={handleSaved} onCancel={() => setSectionForm(null)} />
        )}
      </Modal>

      <Modal isOpen={!!viewing} onClose={() => setViewing(null)} title={viewing?.name}>
        {viewing && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap, color: colors.textPrimary }}>
            {(viewing.photos || []).map((p) => <img key={p.path} src={photoLinks[p.path]} alt={viewing.name} style={{ width: '100%', borderRadius: inputs.borderRadius }} />)}
            <div>{sections.find((s) => s.id === viewing.section_id)?.is_worn ? 'Worn by' : 'Used by'}: <MemberTags members={members} ids={viewing.user_ids} /></div>
            {ownerOf(viewing) && <div>Owner: <MemberTags members={members} ids={viewing.owner_ids || []} empty={viewing.owner_name} /></div>}
            {viewing.confirmed && <div style={{ color: colors.success }}>✓ Confirmed for the show</div>}
            <div>In charge: <MemberTags members={members} ids={inChargeOf(viewing)} /></div>
            {(viewing.brought || viewing.returned) && <div>{viewing.returned ? 'Returned' : 'Brought'}</div>}
            {viewing.note && <div style={muted}>{viewing.note}</div>}
            {canEditIn(viewing.section_id) && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button onClick={() => { setItemForm({ item: viewing }); setViewing(null) }}>Edit</Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </PageTemplate>
  )
}

export default EquipmentPage
