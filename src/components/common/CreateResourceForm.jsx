import React, { useState } from 'react'
import { colors, spacing, cards, modals } from '../../designTokens'
import Input from './Input'
import Button from './Button'
import { ToggleChip, Label } from './CreateEventForm'
import { supabase } from '../../lib/supabase'

export const AUDIENCES = [
  { key: 'cast', label: 'Cast' },
  { key: 'crew', label: 'Crew' },
  { key: 'project_manager', label: 'Project managers' },
]
const ALL = AUDIENCES.map((a) => a.key)

// "drive.google.com/…" becomes "https://drive.google.com/…"; returns null if it isn't a web address
const toWebAddress = (value) => {
  const text = value.trim()
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`
  try {
    return new URL(withScheme).hostname.includes('.') && !/\s/.test(text) ? withScheme : null
  } catch {
    return null
  }
}

// Create or edit a link. `resource` is the link being edited (null when creating).
const CreateResourceForm = ({ currentProject, resource = null, onSuccess, onCancel }) => {
  const isEditing = !!resource
  const [name, setName] = useState(resource?.name || '')
  const [url, setUrl] = useState(resource?.url || '')
  const [note, setNote] = useState(resource?.note || '')
  const [visibleTo, setVisibleTo] = useState(resource?.visible_to || []) // new links start with nobody: the manager chooses
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const toggle = (key) =>
    setVisibleTo((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]))

  const handleSubmit = async (e) => {
    e.preventDefault()
    const address = toWebAddress(url)
    if (!name.trim()) return setError('Give the link a name')
    if (!address) return setError('Paste a web address, such as https://drive.google.com/…')
    if (visibleTo.length === 0) return setError('Choose who can see this link')

    setBusy(true)
    setError('')
    const values = { name: name.trim(), url: address, note: note.trim() || null, visible_to: visibleTo }
    const { error: saveError } = isEditing
      ? await supabase.from('resources').update(values).eq('id', resource.id).eq('project_id', currentProject.id)
      : await supabase.from('resources').insert([{ ...values, project_id: currentProject.id }])
    setBusy(false)
    if (saveError) setError(saveError.message)
    else onSuccess(isEditing ? 'Resource updated' : 'Resource added')
  }

  const rowStyle = { display: 'flex', flexWrap: 'wrap', gap: cards.content.elementGap, justifyContent: 'flex-end' }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
      {error && <p style={{ color: colors.error, margin: 0, fontSize: modals.labelFontSize }}>{error}</p>}

      <div>
        <Label>Name</Label>
        <Input size="small" placeholder="Drive folder" value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
      </div>
      <div>
        <Label>Link</Label>
        <Input size="small" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} />
      </div>
      <div>
        <Label>Note (optional)</Label>
        <Input size="small" placeholder="What people will find there" value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />
      </div>
      <div>
        <Label>Choose who can see this link</Label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
          <ToggleChip label="Everyone" selected={visibleTo.length === ALL.length} onClick={() => setVisibleTo((list) => (list.length === ALL.length ? [] : ALL))} disabled={busy} />
          {AUDIENCES.map((a) => (
            <ToggleChip key={a.key} label={a.label} selected={visibleTo.includes(a.key)} onClick={() => toggle(a.key)} disabled={busy} />
          ))}
        </div>
      </div>

      <div style={{ ...rowStyle, marginTop: spacing.md }}>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : (isEditing ? 'Save' : 'Add resource')}</Button>
      </div>
    </form>
  )
}

export default CreateResourceForm
