import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { colors, cards, spacing } from '../designTokens'
import Card from '../components/common/Card'
import CardHeader from '../components/common/CardHeader'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import CreateSceneForm from '../components/common/CreateSceneForm'
import ItemRow from '../components/common/ItemRow'
import PageTemplate from '../components/layout/PageTemplate'
import { ChevronUp, ChevronDown } from 'lucide-react'
import { supabase } from '../lib/supabase'

const ScriptPage = ({ currentProject }) => {
  const navigate = useNavigate()
  const [scenes, setScenes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingScene, setEditingScene] = useState(null)
  const [isReorderMode, setIsReorderMode] = useState(false)
  const [reorderedScenes, setReorderedScenes] = useState([])

  useEffect(() => {
    if (currentProject) {
      fetchScenes()
    } else {
      setLoading(false)
    }
  }, [currentProject])

  const fetchScenes = async () => {
    try {
      setLoading(true)
      setError('')

      const { data, error: fetchError } = await supabase
        .from('scenes')
        .select('*')
        .eq('project_id', currentProject.id)
        .order('sequence', { ascending: true })

      if (fetchError) throw fetchError

      setScenes(data || [])
      setReorderedScenes(data || [])
    } catch (err) {
      console.error('Error fetching scenes:', err)
      setError('Failed to load scenes')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSuccess = async (newScene) => {
    setIsCreateModalOpen(false)
    await fetchScenes()
  }

  const handleEditClick = (scene) => {
    setEditingScene(scene)
    setIsEditModalOpen(true)
  }

  const handleEditSuccess = async (updatedScene, action) => {
    setIsEditModalOpen(false)
    setEditingScene(null)
    await fetchScenes()
  }

  // Handle moving scene up
  const handleMoveUp = (sceneId) => {
    const currentIndex = reorderedScenes.findIndex(s => s.id === sceneId)
    if (currentIndex > 0) {
      const newScenes = [...reorderedScenes]
      ;[newScenes[currentIndex], newScenes[currentIndex - 1]] = [newScenes[currentIndex - 1], newScenes[currentIndex]]
      setReorderedScenes(newScenes)
    }
  }

  // Handle moving scene down
  const handleMoveDown = (sceneId) => {
    const currentIndex = reorderedScenes.findIndex(s => s.id === sceneId)
    if (currentIndex < reorderedScenes.length - 1) {
      const newScenes = [...reorderedScenes]
      ;[newScenes[currentIndex], newScenes[currentIndex + 1]] = [newScenes[currentIndex + 1], newScenes[currentIndex]]
      setReorderedScenes(newScenes)
    }
  }

  // Save reorder
  const handleSaveOrder = async () => {
    try {
      setLoading(true)
      setError('')

      // Update sequence for each scene
      const updatePromises = reorderedScenes.map((scene, index) =>
        supabase
          .from('scenes')
          .update({ sequence: index + 1 })
          .eq('id', scene.id)
      )

      const results = await Promise.all(updatePromises)
      const hasErrors = results.some(r => r.error)

      if (hasErrors) {
        throw new Error('Failed to save scene order')
      }

      setIsReorderMode(false)
      await fetchScenes()
    } catch (err) {
      console.error('Error saving order:', err)
      setError('Failed to save scene order')
    } finally {
      setLoading(false)
    }
  }

  // Cancel reorder
  const handleCancelReorder = () => {
    setReorderedScenes(scenes)
    setIsReorderMode(false)
  }

  if (!currentProject) {
    return (
      <PageTemplate errorMessage="No project loaded. Go to Projects to load one." />
    )
  }

  const displayScenes = isReorderMode ? reorderedScenes : scenes

  return (
    <PageTemplate 
      errorMessage={error}
      successMessage={success}
      isLoading={loading}
    >
      {/* Top Button Bar */}
      <div style={{ 
        display: 'flex', 
        gap: cards.gapBetween, 
        marginBottom: cards.gapBetween,
        flexWrap: 'wrap',
        alignItems: 'center',
      }}>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          Add Scene
        </Button>

        {scenes.length > 0 && (
          isReorderMode ? (
            <>
              <Button onClick={handleSaveOrder} disabled={loading}>
                Save Order
              </Button>
              <Button 
                variant="secondary" 
                onClick={handleCancelReorder} 
                disabled={loading}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button 
              variant="secondary" 
              onClick={() => {
                setIsReorderMode(true)
                setReorderedScenes([...scenes])
              }}
            >
              Reorder Scenes
            </Button>
          )
        )}
      </div>

      {/* Create Scene Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Add Scene"
      >
        <CreateSceneForm
          currentProject={currentProject}
          onSuccess={handleCreateSuccess}
          onCancel={() => setIsCreateModalOpen(false)}
        />
      </Modal>

      {/* Edit Scene Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setEditingScene(null)
        }}
        title="Edit Scene"
      >
        <CreateSceneForm
          currentProject={currentProject}
          editingScene={editingScene}
          onSuccess={handleEditSuccess}
          onCancel={() => {
            setIsEditModalOpen(false)
            setEditingScene(null)
          }}
        />
      </Modal>

      {/* Scenes List */}
      <Card>
        <CardHeader title="Scenes" />

        {displayScenes.length === 0 ? (
          <p style={{ color: colors.textMuted, margin: 0 }}>
            No scenes yet. Click "Add Scene" to get started!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            {displayScenes.map((scene, index) => {
              const scriptPreview = scene.script_text.length > 150 
                ? scene.script_text.substring(0, 150) + '...' 
                : scene.script_text

              return (
                <ItemRow
                  key={scene.id}
                  onClick={() => !isReorderMode && handleEditClick(scene)}
                >
                  {/* Reorder Controls (only show in reorder mode) */}
                  {isReorderMode && (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      marginRight: '5px',
                      marginBottom: '5px',
                    }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleMoveUp(scene.id)
                        }}
                        disabled={index === 0}
                        style={{
                          background: '#666666',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '0px',
                          width: '20px',
                          height: '20px',
                          cursor: index > 0 ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: index > 0 ? 1 : 0.5,
                          transition: 'background 0.2s',
                        }}
                        onMouseEnter={(e) => {
                          if (index > 0) e.currentTarget.style.background = '#656565'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = '#666666'
                        }}
                        title="Move up"
                      >
                        <ChevronUp size={24} color={colors.white} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleMoveDown(scene.id)
                        }}
                        disabled={index === displayScenes.length - 1}
                        style={{
                          background: '#666666',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '0px',
                          width: '20px',
                          height: '20px',
                          cursor: index < displayScenes.length - 1 ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: index < displayScenes.length - 1 ? 1 : 0.5,
                          transition: 'background 0.2s',
                        }}
                        onMouseEnter={(e) => {
                          if (index < displayScenes.length - 1) e.currentTarget.style.background = '#656565'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = '#666666'
                        }}
                        title="Move down"
                      >
                        <ChevronDown size={24} color={colors.white} />
                      </button>
                    </div>
                  )}

                  {/* Scene Content */}
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
                    {/* Scene Number + Title */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: spacing.xs,
                    }}>
                      <div
                        style={{
                          backgroundColor: colors.button,
                          color: colors.white,
                          borderRadius: '50%',
                          width: '32px',
                          height: '32px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 600,
                          fontSize: '14px',
                          flexShrink: 0,
                        }}
                      >
                        {scene.sequence}
                      </div>
                      <h3 style={{
                        margin: 0,
                        fontSize: '16px',
                        fontWeight: 600,
                        color: colors.textMuted,
                      }}>
                        {scene.title}
                      </h3>
                    </div>

                    {/* Script Preview */}
                    <p style={{
                      margin: 0,
                      fontSize: '14px',
                      color: colors.textMuted,
                      lineHeight: '1.4',
                      fontStyle: 'italic',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {scriptPreview}
                    </p>
                  </div>
                </ItemRow>
              )
            })}
          </div>
        )}
      </Card>
    </PageTemplate>
  )
}

export default ScriptPage