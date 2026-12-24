import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppContext } from '../components/common/PageWrapper'
import { colors, cards, spacing, typography } from '../designTokens'
import { useImpersonation } from '../hooks/useImpersonation'
import { isArchived, isArchiving, archiveCountdownLabel } from '../utils/archive'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import PageTemplate from '../components/layout/PageTemplate'
import Modal from '../components/common/Modal'
import CreateProjectForm from '../components/common/CreateProjectForm'
import { supabase } from '../lib/supabase'
import { Image } from 'lucide-react'

const ProjectSelectorPage = ({ currentProject }) => {
  const navigate = useNavigate()
  const { handleProjectSelect, refreshCurrentProject } = useAppContext()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(null) // null, 'name-input', 'final-confirm'
  const [deleteProjectId, setDeleteProjectId] = useState(null)
  const [deleteNameInput, setDeleteNameInput] = useState('')
  const [switchProjectConfirmOpen, setSwitchProjectConfirmOpen] = useState(false)
  const [projectToSwitch, setProjectToSwitch] = useState(null)
  const { canEditProjectSettings } = useImpersonation()

  useEffect(() => {
    fetchProjects()
  }, [])

  const fetchProjects = async () => {
    try {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) navigate('/login')

      // The database only returns projects this person created or is a member of
      const { data, error: fetchError } = await supabase
        .from('projects')
        .select('*')

      if (fetchError) throw fetchError
      setProjects(data || [])
    } catch (err) {
      setError('Failed to load projects')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSuccess = async (newProject) => {
    setIsCreateModalOpen(false)
    await fetchProjects()
  }

  const handleEditClick = (project) => {
    setEditingProject(project)
    setIsEditModalOpen(true)
  }

  const handleEditSuccess = async (updatedProject) => {
    setIsEditModalOpen(false)
    setEditingProject(null)
    await fetchProjects()
    await refreshCurrentProject() // keeps the dashboard and header in step with the edit
  }

  const handleRestore = async (projectId) => {
    const { error: restoreError } = await supabase
      .from('projects')
      .update({ archive_at: null })
      .eq('id', projectId)
    if (restoreError) setError('Failed to restore project')
    else await fetchProjects()
  }

  const handleSelectProject = (project) => {
    setProjectToSwitch(project)
    setSwitchProjectConfirmOpen(true)
  }

  const handleConfirmSwitchProject = (project) => {
    handleProjectSelect({ id: project.id, name: project.name, description: project.description, picture_url: project.picture_url, timezone: project.timezone, archive_at: project.archive_at })
    setSwitchProjectConfirmOpen(false)
    setProjectToSwitch(null)
  }

  const handleDeleteClick = (projectId) => {
    setDeleteProjectId(projectId)
    setDeleteConfirmStep('name-input')
    setDeleteNameInput('')
  }

  const handleDeleteNameConfirm = (projectName) => {
    if (deleteNameInput === projectName) {
      setDeleteConfirmStep('final-confirm')
    } else {
      setError('Project name does not match. Please try again.')
      setDeleteNameInput('')
    }
  }

  const handleDeleteProject = async () => {
    try {
      setLoading(true)
      const { error: deleteError } = await supabase
        .from('projects')
        .delete()
        .eq('id', deleteProjectId)

      if (deleteError) throw deleteError
      
      setDeleteConfirmStep(null)
      setDeleteProjectId(null)
      setDeleteNameInput('')
      await fetchProjects()
    } catch (err) {
      setError('Failed to delete project')
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <PageTemplate isLoading={true} />

  return (
    <PageTemplate 
      errorMessage={error}
    >
      {/* Create Project Button - Above all cards */}
      <div style={{ marginBottom: cards.gapBetween }}>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          Create Project
        </Button>
      </div>

      {/* Modal for creating project */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Project"
      >
        <CreateProjectForm
          onSuccess={handleCreateSuccess}
          onCancel={() => setIsCreateModalOpen(false)}
        />
      </Modal>

      {/* Project List Cards */}

      <div>
        {projects
          .filter((p) => !isArchived(p))
          .sort((a, b) => {
            // Active project always first
            if (currentProject?.id === a.id) return -1
            if (currentProject?.id === b.id) return 1
            // Then sort alphabetically by name
            return a.name.localeCompare(b.name)
          })
          .map(p => (
          <Card key={p.id} style={{ padding: cards.padding, marginBottom: cards.gapBetween }}>
            {/* Picture + Title Chip */}
            <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'flex-start', marginBottom: cards.content.elementGap }}>
              {/* Picture */}
              <div style={{ display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>
                {p.picture_url ? (
                  <img
                    src={p.picture_url}
                    alt={p.name}
                    style={{
                      width: '90px',
                      height: '90px',
                      borderRadius: '4px',
                      objectFit: 'cover',
                      border: `2px solid ${colors.textMuted}`,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '90px',
                      height: '90px',
                      borderRadius: '4px',
                      backgroundColor: colors.textMuted,
                      border: `2px solid ${colors.textMuted}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: colors.white,
                    }}
                  >
                    <Image size={44} />
                  </div>
                )}
              </div>

              {/* Title Chip */}
              <div
                style={{
                  backgroundColor: p.color || colors.textMuted,
                  color: colors.white,
                  padding: `${spacing.xs} ${spacing.sm}`,
                  borderRadius: '16px',
                  display: 'inline-block',
                  fontSize: '16px',
                  fontWeight: 600,
                  minWidth: '90px',
                  textAlign: 'center',
                }}
              >
                {p.name}
              </div>
            </div>
            
            {isArchiving(p) && (
              <p style={{ color: colors.error, margin: 0, marginBottom: cards.content.elementGap, fontWeight: 600, ...typography.small }}>
                {archiveCountdownLabel(p)}
              </p>
            )}

            {/* Card Body: Description */}
            <p style={{ color: colors.textMuted, margin: 0, marginBottom: cards.content.elementGap }}>{p.description || 'No description'}</p>
            
            {/* Card Footer: Buttons */}
            <div style={{ display: 'flex', gap: '6px' }}>
              {currentProject?.id === p.id ? (
                <Button variant="secondary" disabled style={{ borderColor: colors.success, color: colors.success, backgroundColor: colors.white, border: `2px solid ${colors.success}`, paddingLeft: '6px', paddingRight: '6px' }}>
                  Active
                </Button>
              ) : (
                <Button onClick={() => handleSelectProject(p)}>Load</Button>
              )}
              <Button variant="secondary" onClick={() => handleEditClick(p)}>Modify</Button>
              <Button variant="secondary" onClick={() => handleDeleteClick(p.id)}>Delete</Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Archived projects: out of the way, restorable */}
      {projects.some(isArchived) && (
        <div>
          <h2 style={{ color: colors.textMuted, margin: 0, marginBottom: cards.gapBetween, ...typography.small, fontWeight: 600 }}>
            Archived
          </h2>
          {projects
            .filter(isArchived)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((p) => (
              <Card key={p.id} style={{ padding: cards.padding, marginBottom: cards.gapBetween }}>
                <div style={{ color: colors.textPrimary, fontWeight: 600, marginBottom: cards.content.elementGap }}>{p.name}</div>
                <div style={{ display: 'flex', gap: cards.content.elementGap }}>
                  {canEditProjectSettings && (
                    <Button onClick={() => handleRestore(p.id)}>Restore</Button>
                  )}
                  <Button variant="secondary" onClick={() => handleDeleteClick(p.id)}>Delete</Button>
                </div>
              </Card>
            ))}
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setEditingProject(null)
        }}
        title="Modify Project"
      >
        <CreateProjectForm
          editingProject={editingProject}
          onSuccess={handleEditSuccess}
          onCancel={() => {
            setIsEditModalOpen(false)
            setEditingProject(null)
          }}
        />
      </Modal>

      {/* Delete Confirmation Modal - Step 1: Enter Project Name */}
      <Modal
        isOpen={deleteConfirmStep === 'name-input'}
        onClose={() => {
          setDeleteConfirmStep(null)
          setDeleteProjectId(null)
          setDeleteNameInput('')
        }}
        title="Confirm Project Deletion"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
          <p style={{ color: colors.textMuted, margin: 0 }}>
            Type the project name exactly to confirm deletion:
          </p>
          <p style={{ color: colors.textPrimary, margin: 0, fontWeight: 600 }}>
            {projects.find(p => p.id === deleteProjectId)?.name}
          </p>
          <Input
            size="small"
            placeholder="Enter project name"
            value={deleteNameInput}
            onChange={(e) => setDeleteNameInput(e.target.value)}
            disabled={loading}
          />
          <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteConfirmStep(null)
                setDeleteProjectId(null)
                setDeleteNameInput('')
              }}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={() => handleDeleteNameConfirm(projects.find(p => p.id === deleteProjectId)?.name)}
              disabled={loading || !deleteNameInput}
            >
              Confirm
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal - Step 2: Final Confirmation */}
      <Modal
        isOpen={deleteConfirmStep === 'final-confirm'}
        onClose={() => {
          setDeleteConfirmStep(null)
          setDeleteProjectId(null)
          setDeleteNameInput('')
        }}
        title="Final Confirmation"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
          <p style={{ color: colors.textPrimary, margin: 0, fontWeight: 600 }}>
            Are you sure you want to permanently delete this project?
          </p>
          <p style={{ color: colors.error, margin: 0 }}>
            This action cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteConfirmStep(null)
                setDeleteProjectId(null)
                setDeleteNameInput('')
              }}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteProject}
              disabled={loading}
            >
              {loading ? 'Deleting...' : 'Delete Project'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Switch Project Confirmation Modal */}
      <Modal
        isOpen={switchProjectConfirmOpen}
        onClose={() => {
          setSwitchProjectConfirmOpen(false)
          setProjectToSwitch(null)
        }}
        title="Switch Project"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
          <p style={{ color: colors.textPrimary, margin: 0 }}>
            Are you sure you want to make <strong>{projectToSwitch?.name}</strong> the active project?
          </p>
          <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setSwitchProjectConfirmOpen(false)
                setProjectToSwitch(null)
              }}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={() => handleConfirmSwitchProject(projectToSwitch)}
              disabled={loading}
            >
              {loading ? 'Switching...' : 'Switch Project'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageTemplate>
  )
}

export default ProjectSelectorPage