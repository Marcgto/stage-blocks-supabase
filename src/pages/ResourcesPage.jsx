import React, { useState, useEffect, useCallback } from 'react'
import { ExternalLink } from 'lucide-react'
import { colors, spacing, typography, cards } from '../designTokens'
import PageTemplate from '../components/layout/PageTemplate'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import InfoPopover from '../components/common/InfoPopover'
import CreateResourceForm, { AUDIENCES } from '../components/common/CreateResourceForm'
import { useImpersonation } from '../hooks/useImpersonation'
import { supabase } from '../lib/supabase'

const visibilityLabel = (list) =>
  list.length === AUDIENCES.length
    ? 'Everyone'
    : AUDIENCES.filter((a) => list.includes(a.key)).map((a) => a.label).join(', ')

const ResourcesPage = ({ currentProject }) => {
  const { impersonatedRole, canManageResources } = useImpersonation()
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState(null) // null or { resource }
  const [deletingId, setDeletingId] = useState(null)

  const load = useCallback(async () => {
    if (!currentProject?.id) {
      setResources([])
      setLoading(false)
      return
    }
    const { data, error: loadError } = await supabase
      .from('resources')
      .select('*')
      .eq('project_id', currentProject.id)
      .order('name')
    if (loadError) setError('Failed to load resources')
    else setResources(data || [])
    setLoading(false)
  }, [currentProject?.id])

  useEffect(() => { load() }, [load])

  const showSuccess = (message) => {
    setSuccess(message)
    setTimeout(() => setSuccess(''), 3000)
  }

  const handleSaved = async (message) => {
    setForm(null)
    await load()
    showSuccess(message)
  }

  const handleDelete = async (id) => {
    const { error: deleteError } = await supabase
      .from('resources').delete().eq('id', id).eq('project_id', currentProject.id)
    setDeletingId(null)
    if (deleteError) return setError('Failed to delete the resource')
    await load()
    showSuccess('Resource deleted')
  }

  // A starred link also appears on the Dashboard
  const toggleStar = async (resource) => {
    const { error: starError } = await supabase
      .from('resources').update({ starred: !resource.starred }).eq('id', resource.id).eq('project_id', currentProject.id)
    if (starError) return setError('Could not update the star')
    await load()
    showSuccess(resource.starred ? 'Removed from the Dashboard' : 'Now shown on the Dashboard')
  }

  // Managers see every link; cast and crew only the ones meant for them
  const shown = canManageResources
    ? resources
    : resources.filter((r) => r.visible_to.includes(impersonatedRole))

  const buttonRow = { display: 'flex', flexWrap: 'wrap', gap: spacing.xs, marginTop: cards.content.elementGap }

  return (
    <PageTemplate isLoading={loading} errorMessage={error} successMessage={success}>
      {!currentProject ? (
        <p style={{ color: colors.textMuted }}>No project loaded. Go to Projects to load one.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.gapBetween }}>
          {canManageResources && (
            <div style={{ position: 'relative', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: spacing.xs }}>
              <Button onClick={() => setForm({ resource: null })}>+ Add resource</Button>
              <InfoPopover label="What are resources?">
                Use Resources to share links: a Drive folder, a group chat, a Discord server, and more. Tap "Show on Dashboard" on a link to put it on everyone's Dashboard.
              </InfoPopover>
            </div>
          )}

          {shown.length === 0 ? (
            <Card><p style={{ color: colors.textMuted, margin: 0 }}>No resources yet.</p></Card>
          ) : shown.map((r) => (
            <Card key={r.id}>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, color: colors.textPrimary, textDecoration: 'none' }}
              >
                <ExternalLink size={20} style={{ flexShrink: 0 }} />
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <span style={{ display: 'block', fontWeight: 600 }}>{r.name}</span>
                  {r.note && <span style={{ display: 'block', color: colors.textMuted, ...typography.small }}>{r.note}</span>}
                  <span style={{ display: 'block', color: colors.button, textDecoration: 'underline', ...typography.small }}>{r.url}</span>
                </span>
              </a>

              {canManageResources && (deletingId === r.id ? (
                <div style={buttonRow}>
                  <span style={{ color: colors.error, width: '100%', ...typography.small }}>Delete this link for good?</span>
                  <Button variant="secondary" onClick={() => setDeletingId(null)}>Keep it</Button>
                  <Button onClick={() => handleDelete(r.id)}>Yes, delete</Button>
                </div>
              ) : (
                <>
                  <div style={{ color: colors.textMuted, marginTop: cards.content.elementGap, ...typography.small }}>
                    Visible to: {visibilityLabel(r.visible_to)}
                  </div>
                  <div style={buttonRow}>
                    <Button variant="secondary" onClick={() => toggleStar(r)}>{r.starred ? '★ On the Dashboard' : '☆ Show on Dashboard'}</Button>
                    <Button variant="secondary" onClick={() => setForm({ resource: r })}>Edit</Button>
                    <Button variant="secondary" onClick={() => setDeletingId(r.id)}>Delete</Button>
                  </div>
                </>
              ))}
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={!!form} onClose={() => setForm(null)} title={form?.resource ? 'Edit Resource' : 'Add Resource'}>
        {form && (
          <CreateResourceForm
            currentProject={currentProject}
            resource={form.resource}
            onSuccess={handleSaved}
            onCancel={() => setForm(null)}
          />
        )}
      </Modal>
    </PageTemplate>
  )
}

export default ResourcesPage
