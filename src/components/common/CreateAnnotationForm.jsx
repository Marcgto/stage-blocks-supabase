import React, { useState, useEffect } from 'react'
import { colors, spacing, modals, castColors, cards } from '../../designTokens'
import Input from '../common/Input'
import Button from '../common/Button'
import { supabase } from '../../lib/supabase'

const CreateAnnotationForm = ({ currentProject, scene, lineNumber, annotation, onSuccess, onCancel }) => {
  const [noteText, setNoteText] = useState('')
  const [selectedColor, setSelectedColor] = useState(castColors[0])
  const [showColorDropdown, setShowColorDropdown] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // Confirmed inside the form: browser pop-ups can be blocked or auto-cancelled
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const isEditing = !!annotation

  // Populate form if editing
  useEffect(() => {
    if (annotation) {
      setNoteText(annotation.content)
      setSelectedColor(annotation.color)
    } else if (castColors.length > 0) {
      setSelectedColor(castColors[0])
    }
  }, [annotation])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!noteText.trim()) {
      setError('Note text is required')
      return
    }

    try {
      setLoading(true)
      setError('')

      if (isEditing) {
        // Update existing annotation
        const { error: updateError } = await supabase
          .from('stage_directions_annotations')
          .update({
            content: noteText,
            color: selectedColor,
          })
          .eq('id', annotation.id)

        if (updateError) throw updateError
        console.log('✅ Annotation updated successfully')
      } else {
        // Create new annotation
        const { error: insertError } = await supabase
          .from('stage_directions_annotations')
          .insert([{
            project_id: currentProject.id,
            scene_id: scene.id,
            line_number: lineNumber,
            type: 'note',
            content: noteText,
            color: selectedColor,
          }])

        if (insertError) throw insertError
        console.log('✅ Annotation created successfully')
      }

      onSuccess && onSuccess()
    } catch (err) {
      console.error('❌ Error saving annotation:', err)
      setError(err.message || 'Failed to save annotation')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    try {
      setLoading(true)
      setError('')

      const { error: deleteError } = await supabase
        .from('stage_directions_annotations')
        .delete()
        .eq('id', annotation.id)

      if (deleteError) throw deleteError
      console.log('✅ Annotation deleted successfully')
      onSuccess && onSuccess()
    } catch (err) {
      console.error('❌ Error deleting annotation:', err)
      setError(err.message || 'Failed to delete annotation')
    } finally {
      setLoading(false)
    }
  }

  if (confirmingDelete) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
        {error && <div style={{ color: colors.error }}>{error}</div>}
        <div style={{ color: colors.textPrimary }}>Delete this note? This cannot be undone.</div>
        <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.sm }}>
          <Button variant="secondary" onClick={() => setConfirmingDelete(false)} disabled={loading}>Back</Button>
          <Button onClick={handleDelete} disabled={loading}>{loading ? 'Deleting...' : 'Delete'}</Button>
        </div>
      </div>
    )
  }

  return (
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

      <div>
        <label style={{
          display: 'block',
          color: modals.labelColor,
          marginBottom: spacing.xs,
          fontSize: modals.labelFontSize,
          fontWeight: modals.labelFontWeight,
        }}>
          Note Text
        </label>
        <Input
          size="medium"
          placeholder="Enter your annotation..."
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          disabled={loading}
          autoFocus
        />
      </div>

      <div>
        <label style={{
          display: 'block',
          color: modals.labelColor,
          marginBottom: spacing.xs,
          fontSize: modals.labelFontSize,
          fontWeight: modals.labelFontWeight,
        }}>
          Chip Color
        </label>
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowColorDropdown(!showColorDropdown)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: spacing.xs,
              padding: `${spacing.xs} ${spacing.sm}`,
              backgroundColor: colors.white,
              border: `1px solid ${colors.textMuted}`,
              borderRadius: '4px',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = colors.textPrimary}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = colors.textMuted}
          >
            <div
              style={{
                width: '24px',
                height: '24px',
                backgroundColor: selectedColor,
                borderRadius: '50%',
                border: `2px solid ${colors.textMuted}`,
              }}
            />
            <span style={{ fontSize: '14px', color: colors.textPrimary }}>
              {selectedColor}
            </span>
          </button>

          {showColorDropdown && (
            <>
              <div
                onClick={() => setShowColorDropdown(false)}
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
                  padding: spacing.sm,
                  zIndex: 100,
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: spacing.xs,
                  minWidth: '200px',
                }}
              >
                {castColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setSelectedColor(color)
                      setShowColorDropdown(false)
                    }}
                    style={{
                      width: '28px',
                      height: '28px',
                      backgroundColor: color,
                      border: selectedColor === color ? `2px solid ${colors.textPrimary}` : '1px solid #DDD',
                      borderRadius: '50%',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    title={color}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.md }}>
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={loading}
        >
          {loading ? (isEditing ? 'Updating...' : 'Adding...') : (isEditing ? 'Update' : 'Add Note')}
        </Button>
      </div>

      {/* Delete Button (only in edit mode) - at bottom with divider */}
      {isEditing && (
        <div style={{ marginTop: spacing.lg, paddingTop: spacing.lg, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button
            onClick={() => setConfirmingDelete(true)}
            disabled={loading}
          >
            Delete Note
          </Button>
        </div>
      )}
    </form>
  )
}

export default CreateAnnotationForm