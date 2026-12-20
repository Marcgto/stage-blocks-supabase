import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { formatInZone } from '../utils/timeZone'
import { Paperclip, Clock } from 'lucide-react'
import { colors, spacing, typography, cards, communications } from '../designTokens'
import PageTemplate from '../components/layout/PageTemplate'
import Card from '../components/common/Card'
import CardFooter from '../components/common/CardFooter'
import Chip from '../components/common/Chip'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import Modal from '../components/common/Modal'
import { ToggleChip } from '../components/common/CreateEventForm'
import CreateCommunicationForm from '../components/common/CreateCommunicationForm'
import { ParticipantSummary } from '../components/common/MemberSelect'
import { useAppContext } from '../components/common/PageWrapper'
import { useImpersonation } from '../hooks/useImpersonation'
import { supabase } from '../lib/supabase'

const BUCKET = 'communication-files'
const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'standby', label: 'Standby' },
  { key: 'archived', label: 'Archived' },
]

const whenLabel = (date) => formatInZone(date, 'MMM d, yyyy · h:mm a') // the project's clock

const CommunicationsPMPage = ({ currentProject }) => {
  const { user } = useAppContext()
  const { canManageCommunications } = useImpersonation()

  const [rows, setRows] = useState([])
  const [members, setMembers] = useState([])
  const [fileLinks, setFileLinks] = useState({}) // storage path -> temporary link
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [now, setNow] = useState(new Date())
  const [tab, setTab] = useState('active')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null) // { communication } when open; communication null = new

  const fetchAll = useCallback(async () => {
    if (!currentProject) return
    const { data, error: fetchError } = await supabase
      .from('communications')
      .select('*')
      .eq('project_id', currentProject.id)
      .order('publish_at', { ascending: false })
    if (fetchError) {
      console.error('Error fetching communications:', fetchError)
      setError('Failed to load communications')
      return
    }
    setError('')
    setRows(data || [])
    setNow(new Date())

    // Temporary links so pictures and files can be opened (the storage folder is private)
    const paths = (data || []).flatMap((row) => (row.attachments || []).map((a) => a.path))
    if (paths.length > 0) {
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600)
      setFileLinks(Object.fromEntries((signed || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])))
    }
  }, [currentProject?.id])

  useEffect(() => {
    if (!currentProject) { setLoading(false); return }
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const { data: memberData } = await supabase
        .from('project_members')
        .select('id, name, email, tags, cast_color')
        .eq('project_id', currentProject.id)
        .order('name')
      if (cancelled) return
      setMembers(memberData || [])
      await fetchAll()
      if (!cancelled) setLoading(false)
    }
    load()
    // Standby messages appear on their own when their time comes
    const timer = setInterval(fetchAll, communications.refreshSeconds * 1000)
    return () => { cancelled = true; clearInterval(timer) }
  }, [currentProject?.id, fetchAll])

  const myMember = members.find((m) => m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase())

  const isLive = (row) => !row.archived_at && new Date(row.publish_at) <= now
  const isStandby = (row) => !row.archived_at && new Date(row.publish_at) > now
  const forMe = (row) => row.to_everyone || (!!myMember && row.recipient_ids?.includes(myMember.id))

  const groups = useMemo(() => ({
    active: rows.filter(isLive),
    standby: rows.filter(isStandby).sort((a, b) => new Date(a.publish_at) - new Date(b.publish_at)), // soonest first
    archived: rows.filter((r) => !!r.archived_at),
  }), [rows, now])

  // While searching, each list is narrowed to the matches, so the tab counts show where the results are
  const searched = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return groups
    const matches = (row) => `${row.title} ${row.body || ''}`.toLowerCase().includes(term)
    return {
      active: groups.active.filter(matches),
      standby: groups.standby.filter(matches),
      archived: groups.archived.filter(matches),
    }
  }, [groups, search])

  // Managers pick a tab; everyone else only ever sees active messages meant for them
  const shown = canManageCommunications ? searched[tab] : searched.active.filter(forMe)

  const showSuccess = (message) => {
    setSuccess(message)
    setTimeout(() => setSuccess(''), 3000)
  }

  const handleSaved = async (message) => {
    setForm(null)
    await fetchAll()
    showSuccess(message)
  }

  const setArchived = async (row, archived) => {
    const { error: updateError } = await supabase
      .from('communications')
      .update({ archived_at: archived ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
      .eq('id', row.id)
    if (updateError) {
      console.error('Error archiving communication:', updateError)
      setError('Could not update the message')
      return
    }
    await fetchAll()
    showSuccess(archived ? 'Message archived' : 'Message restored')
  }

  const emptyText = () => {
    if (search.trim()) {
      const elsewhere = TABS.filter((t) => t.key !== tab && searched[t.key].length > 0).map((t) => t.label)
      return elsewhere.length > 0
        ? `No matches here. There are matches in: ${elsewhere.join(', ')}.`
        : 'No messages match your search.'
    }
    if (!canManageCommunications) return 'No messages for you right now.'
    return { active: 'No active messages.', standby: 'No messages on standby.', archived: 'No archived messages.' }[tab]
  }

  const renderAttachments = (row) => {
    const files = row.attachments || []
    if (files.length === 0) return null
    const pictures = files.filter((f) => f.type?.startsWith('image/'))
    const others = files.filter((f) => !f.type?.startsWith('image/'))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs, marginTop: spacing.xs }}>
        {pictures.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            {pictures.map((file) => (
              <a key={file.path} href={fileLinks[file.path]} target="_blank" rel="noopener noreferrer" title={file.name}>
                {fileLinks[file.path] && (
                  <img src={fileLinks[file.path]} alt={file.name}
                    style={{ width: communications.thumbSize, height: communications.thumbSize, objectFit: 'cover', borderRadius: '4px', border: `1px solid ${colors.textMuted}`, display: 'block' }} />
                )}
              </a>
            ))}
          </div>
        )}
        {others.map((file) => (
          <a key={file.path} href={fileLinks[file.path]} target="_blank" rel="noopener noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, color: colors.button, ...typography.small, overflowWrap: 'anywhere' }}>
            <Paperclip size={14} style={{ flexShrink: 0 }} /> {file.name}
          </a>
        ))}
      </div>
    )
  }

  const renderMessage = (row) => {
    const standby = isStandby(row)
    return (
      <Card key={row.id}>
        <div style={{ display: 'flex', gap: spacing.xs, alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, color: colors.textPrimary, overflowWrap: 'anywhere' }}>{row.title}</h3>
          {canManageCommunications && standby && <Chip label="Standby" backgroundColor={colors.textMuted} />}
          {canManageCommunications && row.archived_at && <Chip label="Archived" backgroundColor={colors.textMuted} />}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, color: colors.textMuted, ...typography.small, margin: `${spacing.xs} 0` }}>
          {standby ? <Clock size={14} /> : null}
          {standby ? `Sends ${whenLabel(new Date(row.publish_at))}` : whenLabel(new Date(row.publish_at))}
        </div>

        {canManageCommunications && (
          <div style={{ marginBottom: spacing.xs }}>
            {row.to_everyone
              ? <Chip label="Everyone" backgroundColor={colors.button} />
              : <ParticipantSummary members={members} selectedIds={row.recipient_ids || []} />}
          </div>
        )}

        {row.body && (
          <p style={{ margin: 0, color: colors.textPrimary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.body}</p>
        )}
        {renderAttachments(row)}

        {canManageCommunications && (
          <CardFooter>
            <Button variant="secondary" onClick={() => setForm({ communication: row })}>Edit</Button>
            {row.archived_at
              ? <Button variant="secondary" onClick={() => setArchived(row, false)}>Restore</Button>
              : <Button variant="secondary" onClick={() => setArchived(row, true)}>Archive</Button>}
          </CardFooter>
        )}
      </Card>
    )
  }

  return (
    <PageTemplate isLoading={loading} errorMessage={error} successMessage={success}>
      {!currentProject ? (
        <p style={{ color: colors.textMuted }}>No project loaded. Go to Projects to load one.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.gapBetween }}>
          {/* Search, tabs and the new-message button */}
          <Card>
            <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
              <Input placeholder="Search messages" value={search} onChange={(e) => setSearch(e.target.value)} />

              {canManageCommunications && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' }}>
                  {TABS.map((t) => (
                    <ToggleChip key={t.key} label={`${t.label} (${searched[t.key].length})`} selected={tab === t.key} onClick={() => setTab(t.key)} />
                  ))}
                </div>
              )}

              {canManageCommunications && (
                <div>
                  <Button onClick={() => setForm({ communication: null })}>+ New message</Button>
                </div>
              )}
            </div>
          </Card>

          {/* Messages, newest first */}
          {shown.length === 0 ? (
            <Card><p style={{ color: colors.textMuted, margin: 0 }}>{emptyText()}</p></Card>
          ) : shown.map(renderMessage)}
        </div>
      )}

      <Modal isOpen={!!form} onClose={() => setForm(null)} title={form?.communication ? 'Edit Message' : 'New Message'}>
        {form && (
          <CreateCommunicationForm
            currentProject={currentProject}
            members={members}
            communication={form.communication}
            onSuccess={handleSaved}
            onCancel={() => setForm(null)}
          />
        )}
      </Modal>
    </PageTemplate>
  )
}

export default CommunicationsPMPage
