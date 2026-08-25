import React, { useState } from 'react'
import { colors, cards, spacing, modals, typography } from '../../designTokens'
import Input from '../common/Input'
import Button from '../common/Button'
import { supabase } from '../../lib/supabase'

const CreateSceneForm = ({ currentProject, editingScene = null, onSuccess, onCancel }) => {
  const [sceneTitle, setSceneTitle] = useState(editingScene?.title || '')
  const [sceneScript, setSceneScript] = useState(editingScene?.script_text || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(null)

  const isEditing = !!editingScene

  // Handle submit
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!sceneTitle.trim()) {
      setError('Scene title is required')
      return
    }

    if (!sceneScript.trim()) {
      setError('Scene script is required')
      return
    }

    try {
      setLoading(true)
      setError('')

      const sceneData = {
        project_id: currentProject.id,
        title: sceneTitle,
        script_text: sceneScript,
      }

      console.log('💾 Saving scene:', sceneData)

      if (isEditing) {
        // Update existing scene
        const { data, error: updateError } = await supabase
          .from('scenes')
          .update(sceneData)
          .eq('id', editingScene.id)
          .select()

        console.log('✅ Update response:', { data, error: updateError })
        if (updateError) throw updateError
        onSuccess && onSuccess(data[0])
      } else {
        // Create new scene - get max sequence first
        const { data: existingScenes, error: fetchError } = await supabase
          .from('scenes')
          .select('sequence')
          .eq('project_id', currentProject.id)
          .order('sequence', { ascending: false })
          .limit(1)

        if (fetchError) throw fetchError

        const nextSequence = (existingScenes && existingScenes.length > 0) 
          ? existingScenes[0].sequence + 1 
          : 1

        const newSceneData = {
          ...sceneData,
          sequence: nextSequence,
        }

        const { data, error: createError } = await supabase
          .from('scenes')
          .insert([newSceneData])
          .select()

        console.log('✅ Create response:', { data, error: createError })
        if (createError) throw createError
        if (!data || data.length === 0) {
          throw new Error('No data returned from insert - check Supabase RLS policies')
        }
        onSuccess && onSuccess(data[0])
      }
    } catch (err) {
      setError(err.message || `Failed to ${isEditing ? 'update' : 'create'} scene`)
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
        .from('scenes')
        .delete()
        .eq('id', editingScene.id)

      if (deleteError) throw deleteError

      setDeleteConfirmStep(null)
      onSuccess && onSuccess(null, 'deleted')
    } catch (err) {
      setError('Failed to remove scene')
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

        {/* Scene Title Input */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Scene Title *
          </label>
          <Input
            size="small"
            placeholder="e.g., Act 1, Scene 1 - The Garden"
            value={sceneTitle}
            onChange={(e) => setSceneTitle(e.target.value)}
            disabled={loading}
          />
        </div>

        {/* Scene Script Input */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Scene Script *
          </label>
          <Input
            size="large"
            placeholder="Paste or type the full text of this scene here..."
            value={sceneScript}
            onChange={(e) => setSceneScript(e.target.value)}
            disabled={loading}
          />
          <div style={{
            fontSize: '12px',
            color: colors.textMuted,
            marginTop: spacing.xs,
          }}>
            {sceneScript.length} characters
          </div>
        </div>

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
            {loading ? 'Saving...' : 'Save Scene'}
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
                Are you sure you want to remove "{sceneTitle}"?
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
                  {loading ? 'Removing...' : 'Remove Scene'}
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
                Remove Scene
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}

export default CreateSceneForm