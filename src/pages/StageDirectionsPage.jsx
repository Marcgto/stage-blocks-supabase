import React, { useState, useEffect, useRef } from 'react'
import { colors, spacing, typography, cards, modals } from '../designTokens'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import PageTemplate from '../components/layout/PageTemplate'
import CreateAnnotationForm from '../components/common/CreateAnnotationForm'
import { supabase } from '../lib/supabase'
import { useImpersonation } from '../hooks/useImpersonation'
import { ChevronDown } from 'lucide-react'

const StageDirectionsPage = ({ currentProject, user }) => {
  const { canAddDirectorNotes } = useImpersonation() // project managers write notes for characters
  const [characters, setCharacters] = useState([])
  const [scenes, setScenes] = useState([])
  const [selectedScene, setSelectedScene] = useState(null)
  const [scriptLines, setScriptLines] = useState([])
  const [annotations, setAnnotations] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showSceneDropdown, setShowSceneDropdown] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingAnnotation, setEditingAnnotation] = useState(null)
  const [draggedLineNumber, setDraggedLineNumber] = useState(null)
  const [hoverLineNumber, setHoverLineNumber] = useState(null)
  const scriptContainerRef = useRef(null)
  const pageRef = useRef(null)

  // Fetch scenes on project load
  useEffect(() => {
    if (currentProject) {
      fetchScenes()
      supabase.from('characters').select('id, name').eq('project_id', currentProject.id).order('sequence', { ascending: true })
        .then(({ data }) => setCharacters(data || []))
    }
  }, [currentProject])

  // Fetch last viewed scene for this project
  useEffect(() => {
    if (currentProject && scenes.length > 0) {
      fetchLastScene()
    }
  }, [currentProject, scenes])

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
    } catch (err) {
      console.error('Error fetching scenes:', err)
      setError('Failed to load scenes')
    } finally {
      setLoading(false)
    }
  }

  const fetchAnnotations = async (sceneId) => {
    try {
      const { data, error: fetchError } = await supabase
        .from('stage_directions_annotations')
        .select('*')
        .eq('scene_id', sceneId)
        .eq('type', 'note')
        .order('line_number', { ascending: true })

      if (fetchError) throw fetchError
      setAnnotations(data || [])
      console.log(`📝 Loaded ${data?.length || 0} annotations`)
    } catch (err) {
      console.error('Error fetching annotations:', err)
      setAnnotations([])
    }
  }

  const fetchLastScene = async () => {
    try {
      const { data, error: fetchError } = await supabase
        .from('projects')
        .select('last_stage_directions_scene_id')
        .eq('id', currentProject.id)
        .single()

      if (fetchError) throw fetchError

      const lastSceneId = data?.last_stage_directions_scene_id
      if (lastSceneId) {
        const scene = scenes.find(s => s.id === lastSceneId)
        if (scene) {
          loadScene(scene)
          return
        }
      }

      // If no last scene or scene not found, load first scene
      if (scenes.length > 0) {
        loadScene(scenes[0])
      }
    } catch (err) {
      console.error('Error fetching last scene:', err)
      if (scenes.length > 0) {
        loadScene(scenes[0])
      }
    }
  }

  const loadScene = async (scene) => {
    try {
      setLoading(true)
      setSelectedScene(scene)
      
      // Split script into lines
      const lines = scene.script_text.split('\n').filter(line => line.trim())
      setScriptLines(lines)

      // Fetch annotations for this scene
      await fetchAnnotations(scene.id)

      // Save as last viewed scene for this project
      await supabase
        .from('projects')
        .update({ last_stage_directions_scene_id: scene.id })
        .eq('id', currentProject.id)

      setShowSceneDropdown(false)
    } catch (err) {
      console.error('Error loading scene:', err)
      setError('Failed to load scene')
    } finally {
      setLoading(false)
    }
  }

  const getAnnotationsForLine = (lineNumber) => {
    return annotations.filter(a => a.line_number === lineNumber)
  }

  // Character notes show which characters they are for, under the text
  const chipContent = (annotation) => {
    if (annotation.visibility !== 'characters') return annotation.content
    const names = characters.filter((c) => (annotation.character_ids || []).includes(c.id)).map((c) => c.name).join(', ')
    return (
      <>
        {annotation.content}
        {names && <div style={{ fontSize: '12px', opacity: 0.85 }}>For: {names}</div>}
      </>
    )
  }

  // You can change your own notes; project managers can also change character notes
  const canChange = (annotation) =>
    annotation.created_by === user?.id || (annotation.visibility === 'characters' && canAddDirectorNotes)

  const handleChipClick = (annotation) => {
    setEditingAnnotation(annotation)
    setIsCreateModalOpen(true)
  }

  const handleDragOver = (e, lineNumber) => {
    e.preventDefault()
    setHoverLineNumber(lineNumber)
  }

  const handleDragLeave = () => {
    setHoverLineNumber(null)
  }

  const handleMouseDown = (lineNumber) => {
    setDraggedLineNumber(lineNumber)
  }

  const handleMouseUp = (lineNumber) => {
    if (draggedLineNumber === lineNumber) {
      setHoverLineNumber(null)
      setIsCreateModalOpen(true)
    }
  }

  const handleAnnotationSuccess = async () => {
    setIsCreateModalOpen(false)
    setEditingAnnotation(null)
    setDraggedLineNumber(null)
    setHoverLineNumber(null)
    // Refetch only annotations instead of reloading entire scene
    if (selectedScene) {
      await fetchAnnotations(selectedScene.id)
    }
  }

  if (!currentProject) {
    return (
      <div style={{ padding: spacing.lg }}>
        <p style={{ color: colors.textMuted }}>No project loaded</p>
      </div>
    )
  }

  return (
    <PageTemplate 
      errorMessage={error}
      isLoading={loading}
    >
      {/* Scene Selector Card */}
      <Card style={{ marginBottom: cards.gapBetween, position: 'relative' }}>
        <label style={{
          display: 'block',
          color: modals.labelColor,
          marginBottom: spacing.sm,
          fontSize: modals.labelFontSize,
          fontWeight: modals.labelFontWeight,
        }}>
          Select Scene and click in-between lines of text to add an annotation
        </label>
        
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowSceneDropdown(!showSceneDropdown)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: spacing.sm,
              padding: `${spacing.xs} ${spacing.sm}`,
              backgroundColor: colors.white,
              border: `1px solid ${colors.textMuted}`,
              borderRadius: '4px',
              cursor: 'pointer',
              width: '100%',
              maxWidth: '300px',
              fontSize: '14px',
              color: colors.textPrimary,
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = colors.textPrimary}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = colors.textMuted}
          >
            <span>{selectedScene?.title || 'Choose a scene...'}</span>
            <ChevronDown size={16} />
          </button>

          {showSceneDropdown && (
            <>
              <div
                onClick={() => setShowSceneDropdown(false)}
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 99,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  marginTop: spacing.xs,
                  backgroundColor: colors.white,
                  border: `1px solid ${colors.textMuted}`,
                  borderRadius: '4px',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                  zIndex: 100,
                  maxHeight: '200px',
                  overflowY: 'auto',
                }}
              >
                {scenes.map((scene) => (
                  <button
                    key={scene.id}
                    onClick={() => loadScene(scene)}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: `${spacing.xs} ${spacing.sm}`,
                      backgroundColor: colors.white,
                      border: 'none',
                      borderBottom: `1px solid #E8E8E8`,
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: colors.textPrimary,
                      fontSize: '14px',
                      transition: 'background 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      if (selectedScene?.id !== scene.id) {
                        e.currentTarget.style.backgroundColor = colors.background
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedScene?.id !== scene.id) {
                        e.currentTarget.style.backgroundColor = 'transparent'
                      }
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>Scene {scene.sequence}</div>
                    <div style={{ fontSize: '12px', color: colors.textMuted }}>{scene.title}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Script with Annotations */}
      {selectedScene && (
        <Card>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Line 0 - Above script gap (always clickable) */}
            <div
              onMouseDown={() => handleMouseDown(0)}
              onMouseUp={() => handleMouseUp(0)}
              onDragOver={(e) => handleDragOver(e, 0)}
              onDragLeave={handleDragLeave}
              style={{
                minHeight: '24px',
                marginTop: '-8px',
                marginBottom: getAnnotationsForLine(0).length > 0 ? '5px' : '0px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                borderTop: hoverLineNumber === 0 ? `2px solid ${colors.button}` : 'transparent',
                display: 'flex',
                flexDirection: 'column',
                gap: spacing.xs,
              }}
            >
              {/* Chips for line 0 - aligned right */}
              {getAnnotationsForLine(0).map((annotation) => (
                <div
                  key={annotation.id}
                  onClick={() => handleChipClick(annotation)}
                  style={{
                    backgroundColor: annotation.color,
                    color: colors.white,
                    padding: `${spacing.xs} ${spacing.sm}`,
                    borderRadius: '4px',
                    fontSize: '14px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    display: 'inline-block',
                    maxWidth: '300px',
                    marginLeft: 'auto',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  title="Click to edit"
                >
                  {chipContent(annotation)}
                </div>
              ))}
            </div>

            {/* Script lines with gaps */}
            {scriptLines.map((line, index) => {
              const lineAnnotations = getAnnotationsForLine(index + 1)
              return (
                <div key={index}>
                  {/* Script line */}
                  <div
                    style={{
                      color: colors.textMuted,
                      lineHeight: '1.6',
                      fontSize: '16px',
                      paddingRight: spacing.sm,
                    }}
                  >
                    {line}
                  </div>

                  {/* Gap after this line - only show if has chips */}
                  {lineAnnotations.length > 0 && (
                    <div
                      onMouseDown={() => handleMouseDown(index + 1)}
                      onMouseUp={() => handleMouseUp(index + 1)}
                      onDragOver={(e) => handleDragOver(e, index + 1)}
                      onDragLeave={handleDragLeave}
                      style={{
                        minHeight: '24px',
                        marginTop: '5px',
                        marginBottom: spacing.sm,
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        borderTop: hoverLineNumber === index + 1 ? `2px solid ${colors.button}` : 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: spacing.xs,
                      }}
                    >
                      {/* Chips for this gap - aligned right, stacked vertically */}
                      {lineAnnotations.map((annotation) => (
                        <div
                          key={annotation.id}
                          onClick={() => handleChipClick(annotation)}
                          style={{
                            backgroundColor: annotation.color,
                            color: colors.white,
                            padding: `${spacing.xs} ${spacing.sm}`,
                            borderRadius: '4px',
                            fontSize: '14px',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            display: 'inline-block',
                            maxWidth: '300px',
                            marginLeft: 'auto',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                          onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                          title="Click to edit"
                        >
                          {chipContent(annotation)}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Invisible clickable gap for adding chips (always there but hidden) */}
                  {lineAnnotations.length === 0 && (
                    <div
                      onMouseDown={() => handleMouseDown(index + 1)}
                      onMouseUp={() => handleMouseUp(index + 1)}
                      onDragOver={(e) => handleDragOver(e, index + 1)}
                      onDragLeave={handleDragLeave}
                      style={{
                        minHeight: '24px',
                        marginTop: '-8px',
                        marginBottom: '0px',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        borderTop: hoverLineNumber === index + 1 ? `2px solid ${colors.button}` : 'transparent',
                      }}
                    />
                  )}
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {/* Create/Edit Annotation Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false)
          setEditingAnnotation(null)
          setDraggedLineNumber(null)
          setHoverLineNumber(null)
        }}
        title={editingAnnotation ? (canChange(editingAnnotation) ? 'Edit Annotation' : 'Note') : 'Add Annotation'}
      >
        {selectedScene && (
          <CreateAnnotationForm
            currentProject={currentProject}
            scene={selectedScene}
            lineNumber={draggedLineNumber}
            annotation={editingAnnotation}
            characters={characters}
            canWriteCharacterNotes={canAddDirectorNotes}
            readOnly={!!editingAnnotation && !canChange(editingAnnotation)}
            onSuccess={handleAnnotationSuccess}
            onCancel={() => {
              setIsCreateModalOpen(false)
              setEditingAnnotation(null)
              setDraggedLineNumber(null)
              setHoverLineNumber(null)
            }}
          />
        )}
      </Modal>
    </PageTemplate>
  )
}

export default StageDirectionsPage