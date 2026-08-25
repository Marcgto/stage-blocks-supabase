import React, { useState, useEffect } from 'react'
import { colors, cards, spacing, modals, typography } from '../../designTokens'
import Input from '../common/Input'
import Button from '../common/Button'
import { supabase } from '../../lib/supabase'
import { CircleX } from 'lucide-react'

const CreateCharacterForm = ({ currentProject, editingCharacter = null, castMembers = [], onSuccess, onCancel }) => {
  const [characterName, setCharacterName] = useState(editingCharacter?.name || '')
  const [characterDescription, setCharacterDescription] = useState(editingCharacter?.description || '')
  const [assignedActors, setAssignedActors] = useState(editingCharacter?.assigned_actors || [])
  const [showActorDropdown, setShowActorDropdown] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(null)

  const isEditing = !!editingCharacter

  // Debug: Log cast members on mount and when they change
  React.useEffect(() => {
    if (castMembers.length === 0) {
      console.warn('⚠️ CreateCharacterForm - No cast members received! Check if cast members exist in project.')
    } else {
      console.log(`✅ CreateCharacterForm - Received ${castMembers.length} cast members:`, castMembers.map(a => ({ id: a.id, name: a.name, color: a.cast_color })))
    }
  }, [castMembers])

  // Get unassigned actors (not yet selected for this character)
  const unassignedActors = castMembers.filter(
    actor => !assignedActors.find(a => a.id === actor.id)
  )

  // Debug: Log unassigned actors
  React.useEffect(() => {
    console.log(`📋 Unassigned actors: ${unassignedActors.length}/${castMembers.length}`)
  }, [unassignedActors, castMembers])

  // Add actor to assigned list
  const addActor = (actor) => {
    if (!assignedActors.find(a => a.id === actor.id)) {
      setAssignedActors([...assignedActors, actor])
    }
    setShowActorDropdown(false)
  }

  // Remove actor from assigned list
  const removeActor = (actorId) => {
    setAssignedActors(assignedActors.filter(a => a.id !== actorId))
  }

  // Handle submit
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!characterName.trim()) {
      setError('Character name is required')
      return
    }

    try {
      setLoading(true)
      setError('')

      const characterData = {
        project_id: currentProject.id,
        name: characterName,
        description: characterDescription || null,
        assigned_actors: assignedActors.map(actor => ({
          id: actor.id,
          name: actor.name,
          cast_color: actor.cast_color,
        })),
      }

      console.log('💾 Saving character:', characterData)

      if (isEditing) {
        // Update existing character
        const { data, error: updateError } = await supabase
          .from('characters')
          .update(characterData)
          .eq('id', editingCharacter.id)
          .select()

        console.log('✅ Update response:', { data, error: updateError })
        if (updateError) throw updateError
        onSuccess && onSuccess(data[0])
      } else {
        // Create new character
        const { data, error: createError } = await supabase
          .from('characters')
          .insert([characterData])
          .select()

        console.log('✅ Create response:', { data, error: createError })
        if (createError) throw createError
        if (!data || data.length === 0) {
          throw new Error('No data returned from insert - check Supabase RLS policies')
        }
        onSuccess && onSuccess(data[0])
      }
    } catch (err) {
      setError(err.message || `Failed to ${isEditing ? 'update' : 'create'} character`)
      console.error('❌ Error:', err)
    } finally {
      setLoading(false)
    }
  }

  // Handle delete
  const handleDeleteConfirm = async () => {
    try {
      setLoading(true)
      const { error: deleteError } = await supabase
        .from('characters')
        .delete()
        .eq('id', editingCharacter.id)

      if (deleteError) throw deleteError

      setDeleteConfirmStep(null)
      onSuccess && onSuccess(null, 'deleted')
    } catch (err) {
      setError('Failed to remove character')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
        {error && (
          <div style={{
            padding: spacing.md,
            backgroundColor: colors.errorBg,
            borderRadius: '4px',
            border: `1px solid ${colors.error}`,
            color: colors.error,
          }}>
            {error}
          </div>
        )}

        {/* Character Name Input */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Character Name *
          </label>
          <Input
            size="small"
            placeholder="Enter character name"
            value={characterName}
            onChange={(e) => setCharacterName(e.target.value)}
            disabled={loading}
          />
        </div>

        {/* Character Description Input */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Description (Optional)
          </label>
          <Input
            size="medium"
            placeholder="Enter character description"
            value={characterDescription}
            onChange={(e) => setCharacterDescription(e.target.value)}
            disabled={loading}
          />
        </div>

        {/* Actor Selector Dropdown */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Assign Actors (Optional)
          </label>
          
          <div style={{ position: 'relative' }}>
            {/* Dropdown Button */}
            <button
              type="button"
              onClick={() => setShowActorDropdown(!showActorDropdown)}
              disabled={loading || unassignedActors.length === 0}
              style={{
                width: '100%',
                padding: `${spacing.xs} ${spacing.sm}`,
                backgroundColor: colors.white,
                border: `1px solid ${colors.textMuted}`,
                borderRadius: '4px',
                cursor: unassignedActors.length === 0 ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s',
                color: unassignedActors.length === 0 ? colors.textMuted : colors.textPrimary,
                fontSize: '14px',
                textAlign: 'left',
                opacity: loading || unassignedActors.length === 0 ? 0.6 : 1,
              }}
              onMouseEnter={(e) => {
                if (unassignedActors.length > 0) {
                  e.currentTarget.style.borderColor = colors.textPrimary
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = colors.textMuted
              }}
            >
              {unassignedActors.length === 0 
                ? 'All actors assigned' 
                : 'Select an actor to assign...'}
            </button>

            {/* Dropdown Menu */}
            {showActorDropdown && unassignedActors.length > 0 && (
              <>
                <div
                  onClick={() => setShowActorDropdown(false)}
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
                    right: 0,
                    marginTop: spacing.xs,
                    backgroundColor: colors.white,
                    border: `1px solid ${colors.textMuted}`,
                    borderRadius: '4px',
                    zIndex: 100,
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                    maxHeight: '200px',
                    overflowY: 'auto',
                  }}
                >
                  {unassignedActors.map((actor) => (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => addActor(actor)}
                      style={{
                        width: '100%',
                        padding: `${spacing.xs} ${spacing.sm}`,
                        backgroundColor: colors.white,
                        border: 'none',
                        borderBottom: `1px solid #E8E8E8`,
                        cursor: 'pointer',
                        transition: 'background 0.2s',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: spacing.sm,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F9F9F9'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = colors.white}
                    >
                      {/* Actor color dot */}
                      <div
                        style={{
                          width: '16px',
                          height: '16px',
                          backgroundColor: actor.cast_color,
                          borderRadius: '50%',
                          flexShrink: 0,
                        }}
                      />
                      {/* Actor name */}
                      <span style={{ color: colors.textPrimary, fontSize: '14px' }}>
                        {actor.name}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Assigned Actors - Display as Chips */}
        {assignedActors.length > 0 && (
          <div>
            <label style={{
              display: 'block',
              color: modals.labelColor,
              marginBottom: spacing.xs,
              fontSize: modals.labelFontSize,
              fontWeight: modals.labelFontWeight,
            }}>
              Assigned Actors
            </label>
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: spacing.sm,
            }}>
              {assignedActors.map((actor) => (
                <div
                  key={actor.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: spacing.xs,
                    padding: `${spacing.xs} ${spacing.sm}`,
                    backgroundColor: actor.cast_color,
                    color: colors.white,
                    borderRadius: '16px',
                    fontWeight: 600,
                    fontSize: '14px',
                  }}
                >
                  <span>{actor.name}</span>
                  <button
                    type="button"
                    onClick={() => removeActor(actor.id)}
                    disabled={loading}
                    style={{
                      background: 'rgba(255, 255, 255, 0.2)',
                      border: 'none',
                      borderRadius: '50%',
                      padding: '2px 6px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'
                    }}
                    title="Remove actor"
                  >
                    <CircleX size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.md }}>
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Save Character'}
          </Button>
        </div>
      </form>

      {/* Delete Confirmation Modal (only in edit mode) */}
      {isEditing && (
        <>
          {deleteConfirmStep === 'confirm' && (
            <div style={{
              marginTop: spacing.lg,
              paddingTop: spacing.lg,
              borderTop: `1px solid ${colors.textMuted}`,
            }}>
              <p style={{ color: colors.textPrimary, margin: 0, fontWeight: 600, marginBottom: spacing.sm }}>
                Are you sure you want to remove "{characterName}"?
              </p>
              <p style={{ color: colors.error, margin: 0, marginBottom: spacing.md }}>
                This action cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: cards.content.elementGap }}>
                <Button
                  variant="secondary"
                  onClick={() => setDeleteConfirmStep(null)}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleDeleteConfirm}
                  disabled={loading}
                >
                  {loading ? 'Removing...' : 'Remove Character'}
                </Button>
              </div>
            </div>
          )}

          {/* Remove Button (only in edit mode) */}
          {deleteConfirmStep !== 'confirm' && (
            <div style={{ marginTop: spacing.lg, paddingTop: spacing.lg, borderTop: `1px solid ${colors.textMuted}` }}>
              <Button
                onClick={() => setDeleteConfirmStep('confirm')}
                disabled={loading}
              >
                Remove Character
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}

export default CreateCharacterForm