import React, { useState, useEffect } from 'react'
import { colors, spacing, modals, castColors, cards } from '../../designTokens'
import Input from '../common/Input'
import Button from '../common/Button'
import { ToggleChip, Label } from './CreateEventForm'
import { supabase } from '../../lib/supabase'

// Two kinds of notes:
//   Personal      - only the person who wrote it sees it (everyone can write these)
//   For characters - written by a project manager; seen by the actors of those characters and by managers
// `characters` is the project's character list; `canWriteCharacterNotes` is true for project managers;
// `readOnly` is for a note this person may see but not change (e.g. a cast member opening a character note).
const CreateAnnotationForm = ({ currentProject, scene, lineNumber, annotation, onSuccess, onCancel, characters = [], canWriteCharacterNotes = false, readOnly = false }) => {
  const [kind, setKind] = useState('personal')
  const [characterIds, setCharacterIds] = useState([])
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
      setKind(annotation.visibility || 'personal')
      setCharacterIds(annotation.character_ids || [])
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
    if (kind === 'characters' && characterIds.length === 0) {
      setError('Choose at least one character')
      return
    }
    const visibility = {
      visibility: kind,
      character_ids: kind === 'characters' ? characterIds : [],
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
            ...visibility,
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
            ...visibility,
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

  // A note this person may read but not change
  if (readOnly) {
    const names = characters.filter((c) => characterIds.includes(c.id)).map((c) => c.name).join(', ')
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
        {names && <div style={{ color: colors.textMuted }}>For: {names}</div>}
        <div style={{ color: colors.textPrimary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{annotation.content}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: spacing.sm }}>
          <Button variant="secondary" onClick={onCancel}>Close</Button>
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

      {/* Who sees this note. Only project managers can write notes for characters. */}
      {canWriteCharacterNotes && (
        <div>
          <Label>Who sees it</Label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            <ToggleChip label="Only me" selected={kind === 'personal'} onClick={() => setKind('personal')} disabled={loading} />
            <ToggleChip label="For characters" selected={kind === 'characters'} onClick={() => setKind('characters')} disabled={loading} />
          </div>
          {kind === 'characters' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
              {characters.length === 0 && <span style={{ color: colors.textMuted }}>No characters yet. Add some in Characters.</span>}
              {characters.map((c) => (
                <ToggleChip key={c.id} label={c.name} selected={characterIds.includes(c.id)} disabled={loading}
                  onClick={() => setCharacterIds((ids) => (ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id]))} />
              ))}
            </div>
          )}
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