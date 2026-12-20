import React, { useState } from 'react'
import { dateInputValue, timeInputValue, combineInZone, nextFullHour, zoneLabel } from '../../utils/timeZone'
import imageCompression from 'browser-image-compression'
import { Paperclip, X } from 'lucide-react'
import { colors, spacing, cards, modals, communications } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import MemberSelect, { PARTICIPANT_GROUPS } from './MemberSelect'
import { ToggleChip, Label } from './CreateEventForm'
import { supabase } from '../../lib/supabase'

const BUCKET = 'communication-files'
const GROUPS = PARTICIPANT_GROUPS

// Dates and times are entered in the project's time zone (see utils/timeZone.js)
const toDateInput = dateInputValue
const toTimeInput = timeInputValue
const combine = combineInZone
const nextHour = nextFullHour
const safeName = (name) => name.replace(/[^\w.\-]+/g, '_')
const formatSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

/**
 * Create or edit a communication from the project managers.
 * - communication: the database row being edited (null when creating).
 */
const CreateCommunicationForm = ({ currentProject, members = [], communication = null, onSuccess, onCancel }) => {
  const isEditing = !!communication
  const alreadyLive = isEditing && new Date(communication.publish_at) <= new Date()
  const initialWhen = isEditing ? new Date(communication.publish_at) : nextHour()

  const [title, setTitle] = useState(communication?.title || '')
  const [body, setBody] = useState(communication?.body || '')
  const [toEveryone, setToEveryone] = useState(communication ? communication.to_everyone : true)
  const [recipientIds, setRecipientIds] = useState(communication?.recipient_ids || [])
  const [sendLater, setSendLater] = useState(isEditing && !alreadyLive)
  const [sendDate, setSendDate] = useState(toDateInput(initialWhen))
  const [sendTime, setSendTime] = useState(toTimeInput(initialWhen))
  const [keptFiles, setKeptFiles] = useState(communication?.attachments || [])   // already uploaded
  const [newFiles, setNewFiles] = useState([])                                   // chosen, not uploaded yet

  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // ---------- Recipients ----------
  const groupMembers = (group) => members.filter(group.match)
  const isGroupSelected = (group) => {
    const ids = groupMembers(group).map((m) => m.id)
    return ids.length > 0 && ids.every((id) => recipientIds.includes(id))
  }
  const toggleGroup = (group) => {
    const ids = groupMembers(group).map((m) => m.id)
    if (isGroupSelected(group)) setRecipientIds((cur) => cur.filter((id) => !ids.includes(id)))
    else setRecipientIds((cur) => [...new Set([...cur, ...ids])])
  }

  // ---------- Attachments ----------
  const addFiles = (event) => {
    const chosen = [...event.target.files]
    event.target.value = '' // lets the same file be chosen again later
    const room = communications.maxFiles - keptFiles.length - newFiles.length
    if (chosen.length > room) {
      setError(`You can attach up to ${communications.maxFiles} files per message.`)
    }
    const tooBig = chosen.filter((f) => f.size > communications.maxFileBytes)
    if (tooBig.length > 0) {
      setError(`${tooBig[0].name} is larger than ${Math.round(communications.maxFileBytes / 1024 / 1024)} MB.`)
    }
    const accepted = chosen.filter((f) => f.size <= communications.maxFileBytes).slice(0, Math.max(room, 0))
    if (accepted.length > 0 && chosen.length === accepted.length) setError('')
    setNewFiles((cur) => [...cur, ...accepted])
  }

  const uploadOne = async (file, folder) => {
    let toUpload = file
    if (file.type.startsWith('image/') && file.type !== 'image/gif' && file.type !== 'image/heic') {
      try {
        toUpload = await imageCompression(file, {
          maxSizeMB: communications.imageMaxMB,
          maxWidthOrHeight: communications.imageMaxPixels,
          useWebWorker: true,
        })
      } catch (compressError) {
        console.error('Could not shrink picture, uploading the original:', compressError)
      }
    }
    const path = `${currentProject.id}/${folder}/${safeName(file.name)}`
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, toUpload, {
      contentType: toUpload.type || file.type,
    })
    if (uploadError) throw uploadError
    return { path, name: file.name, size: toUpload.size, type: toUpload.type || file.type }
  }

  // ---------- Save ----------
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!title.trim()) { setError('Title is required'); return }
    if (!toEveryone && recipientIds.length === 0) { setError('Choose who this message is for'); return }

    let publishAt
    if (sendLater) {
      publishAt = combine(sendDate, sendTime)
      if (publishAt <= new Date()) { setError('Pick a date and time in the future, or choose "Send now"'); return }
    } else {
      // A message that is already live keeps its date so it does not jump to the top
      publishAt = alreadyLive ? new Date(communication.publish_at) : new Date()
    }

    setLoading(true)
    const uploaded = []
    try {
      // Each file gets its own random folder, so two files with the same name never collide
      for (const file of newFiles) uploaded.push(await uploadOne(file, crypto.randomUUID()))

      const payload = {
        title: title.trim(),
        body: body.trim() || null,
        attachments: [...keptFiles, ...uploaded],
        to_everyone: toEveryone,
        recipient_ids: toEveryone ? [] : recipientIds,
        publish_at: publishAt.toISOString(),
        updated_at: new Date().toISOString(),
      }

      if (isEditing) {
        const { error: updateError } = await supabase.from('communications').update(payload).eq('id', communication.id)
        if (updateError) throw updateError
        // Files the manager removed are deleted from storage only after the message is saved
        const removed = (communication.attachments || []).filter((a) => !keptFiles.some((k) => k.path === a.path))
        if (removed.length > 0) await supabase.storage.from(BUCKET).remove(removed.map((a) => a.path))
      } else {
        const { error: insertError } = await supabase.from('communications').insert([{ ...payload, project_id: currentProject.id }])
        if (insertError) throw insertError
      }
      onSuccess(isEditing ? 'Message updated' : (sendLater ? 'Message scheduled' : 'Message sent'))
    } catch (err) {
      console.error('Error saving communication:', err)
      // Do not leave orphan files behind if the message itself failed to save
      if (uploaded.length > 0) await supabase.storage.from(BUCKET).remove(uploaded.map((a) => a.path))
      setError('Failed to save the message. Please try again.')
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    setLoading(true)
    setError('')
    try {
      const { error: deleteError } = await supabase.from('communications').delete().eq('id', communication.id)
      if (deleteError) throw deleteError
      const paths = (communication.attachments || []).map((a) => a.path)
      if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths)
      onSuccess('Message deleted')
    } catch (err) {
      console.error('Error deleting communication:', err)
      setError('Failed to delete the message')
      setLoading(false)
    }
  }

  const errorBox = error && (
    <div style={{ padding: spacing.sm, backgroundColor: colors.errorBg, borderRadius: '4px', border: `1px solid ${colors.error}`, color: colors.error }}>
      {error}
    </div>
  )
  const chipRow = { display: 'flex', flexWrap: 'wrap', gap: spacing.xs }
  const fileRow = { display: 'flex', alignItems: 'center', gap: spacing.xs, color: colors.textPrimary, fontSize: modals.labelFontSize }

  // ---------- Delete confirmation (in the form, never a browser popup) ----------
  if (confirmingDelete) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
        {errorBox}
        <div style={{ color: colors.textPrimary }}>Delete "{communication.title}" for good? This cannot be undone. To keep it, archive it instead.</div>
        <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
          <Button variant="secondary" onClick={() => setConfirmingDelete(false)} disabled={loading}>Back</Button>
          <Button onClick={handleDelete} disabled={loading}>{loading ? 'Deleting...' : 'Delete'}</Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      {errorBox}

      <div>
        <Label>Title</Label>
        <Input placeholder="e.g. Rehearsal moved to Thursday" value={title} onChange={(e) => setTitle(e.target.value)} disabled={loading} autoFocus />
      </div>

      <div>
        <Label>Message</Label>
        <Input size="medium" placeholder="Write your message..." value={body} onChange={(e) => setBody(e.target.value)} disabled={loading} />
      </div>

      {/* Attachments */}
      <div>
        <Label>Attachments ({keptFiles.length + newFiles.length}/{communications.maxFiles})</Label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
          {keptFiles.map((file) => (
            <div key={file.path} style={fileRow}>
              <Paperclip size={14} color={colors.textMuted} />
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{file.name}</span>
              <span style={{ color: colors.textMuted }}>{formatSize(file.size)}</span>
              <button type="button" title="Remove" disabled={loading}
                onClick={() => setKeptFiles((cur) => cur.filter((f) => f.path !== file.path))}
                style={{ display: 'flex', background: 'none', border: 'none', padding: 0, cursor: 'pointer', marginLeft: 'auto' }}>
                <X size={16} color={colors.textMuted} />
              </button>
            </div>
          ))}
          {newFiles.map((file, index) => (
            <div key={`${file.name}-${index}`} style={fileRow}>
              <Paperclip size={14} color={colors.textMuted} />
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{file.name}</span>
              <span style={{ color: colors.textMuted }}>{formatSize(file.size)}</span>
              <button type="button" title="Remove" disabled={loading}
                onClick={() => setNewFiles((cur) => cur.filter((_, i) => i !== index))}
                style={{ display: 'flex', background: 'none', border: 'none', padding: 0, cursor: 'pointer', marginLeft: 'auto' }}>
                <X size={16} color={colors.textMuted} />
              </button>
            </div>
          ))}
        </div>
        {keptFiles.length + newFiles.length < communications.maxFiles && (
          <label style={{ display: 'inline-block', marginTop: spacing.xs, cursor: loading ? 'not-allowed' : 'pointer', color: colors.button, fontSize: modals.labelFontSize }}>
            + Add pictures or files
            <input type="file" multiple accept={communications.acceptedFiles} onChange={addFiles} disabled={loading} style={{ display: 'none' }} />
          </label>
        )}
      </div>

      {/* Recipients */}
      <div>
        <Label>Who is this for?</Label>
        <div style={{ ...chipRow, marginBottom: spacing.xs }}>
          <ToggleChip label="Everyone" selected={toEveryone} onClick={() => setToEveryone(!toEveryone)} disabled={loading} />
          {!toEveryone && GROUPS.map((group) => (
            <ToggleChip key={group.key} label={group.label} selected={isGroupSelected(group)}
              onClick={() => toggleGroup(group)} disabled={loading || groupMembers(group).length === 0} />
          ))}
        </div>
        {toEveryone ? (
          <div style={{ color: colors.textMuted, fontSize: modals.labelFontSize }}>Everyone in the project, including people who join later.</div>
        ) : (
          <MemberSelect members={members} selectedIds={recipientIds} onChange={setRecipientIds} disabled={loading} />
        )}
      </div>

      {/* When */}
      <div>
        <Label>When</Label>
        <div style={chipRow}>
          <ToggleChip label={alreadyLive ? 'Keep as sent' : 'Send now'} selected={!sendLater} onClick={() => setSendLater(false)} disabled={loading} />
          <ToggleChip label="Schedule for later" selected={sendLater} onClick={() => setSendLater(true)} disabled={loading} />
        </div>
        {sendLater && (
          <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.xs }}>
            <div style={{ flex: '1 1 150px', minWidth: 0 }}>
              <Input type="date" value={sendDate} onChange={(e) => setSendDate(e.target.value)} disabled={loading} />
            </div>
            <div style={{ flex: '1 1 110px', minWidth: 0 }}>
              <Input type="time" value={sendTime} onChange={(e) => setSendTime(e.target.value)} disabled={loading} />
            </div>
          </div>
        )}
        {sendLater && (
          <div style={{ color: colors.textMuted, fontSize: modals.labelFontSize, marginTop: spacing.xs }}>
            It stays on standby and appears for the recipients at this time ({zoneLabel()}).
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : (isEditing ? 'Update Message' : (sendLater ? 'Schedule' : 'Send'))}
        </Button>
      </div>

      {isEditing && (
        <div style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button onClick={() => setConfirmingDelete(true)} disabled={loading}>Delete Message</Button>
        </div>
      )}
    </form>
  )
}

export default CreateCommunicationForm
