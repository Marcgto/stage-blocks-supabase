import React, { useState, useEffect } from 'react'
import { colors, cards, spacing, modals, castColors, crewRoles, typography } from '../../designTokens'
import Input from '../common/Input'
import Button from '../common/Button'
import Modal from '../common/Modal'
import { supabase } from '../../lib/supabase'
import { CircleX } from 'lucide-react'

const CreateUserForm = ({ currentProject, editingMember = null, onSuccess, onCancel }) => {
  const [memberName, setMemberName] = useState(editingMember?.name || '')
  const [memberEmail, setMemberEmail] = useState(editingMember?.email || '')
  const [tags, setTags] = useState(editingMember?.tags || [])
  const [castColor, setCastColor] = useState(editingMember?.cast_color || castColors[0])
  const [crewRoles_selected, setCrewRoles_selected] = useState(
    editingMember?.tags?.filter(t => t.startsWith('crew:'))?.map(t => t.replace('crew:', '')) || []
  )
  const [showCrewModal, setShowCrewModal] = useState(false)
  const [crewRoleInput, setCrewRoleInput] = useState('')
  const [showColorDropdown, setShowColorDropdown] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(null)
  const [showStatusBadge, setShowStatusBadge] = useState(!!editingMember)

  const isEditing = !!editingMember
  const hasCastTag = tags.includes('cast')
  const hasCrewTags = tags.some(t => t.startsWith('crew:'))
  const hasProjectManagerTag = tags.includes('project_manager')

  // Status badge colors
  const getStatusColor = (status) => {
    switch (status) {
      case 'invite_pending':
        return '#4B8FDC' // Blue
      case 'accepted':
        return '#3FA896' // Green/Teal
      case 'declined':
        return '#DC4B4B' // Red
      default:
        return colors.textMuted
    }
  }

  // Get status label
  const getStatusLabel = (status) => {
    switch (status) {
      case 'invite_pending':
        return 'Invited'
      case 'accepted':
        return 'Joined'
      case 'declined':
        return 'Refused'
      default:
        return 'Not Invited'
    }
  }

  // Add Cast tag
  const addCastTag = () => {
    if (!hasCastTag) {
      setTags([...tags, 'cast'])
    }
  }

  // Remove Cast tag
  const removeCastTag = () => {
    setTags(tags.filter(t => t !== 'cast'))
    setCastColor(castColors[0])
  }

  // Add crew role tag
  const addCrewRole = (role) => {
    const crewTag = `crew:${role}`
    if (!tags.includes(crewTag)) {
      setTags([...tags, crewTag])
      setCrewRoles_selected([...crewRoles_selected, role])
    }
  }

  // Remove crew role tag
  const removeCrewRole = (role) => {
    const crewTag = `crew:${role}`
    setTags(tags.filter(t => t !== crewTag))
    setCrewRoles_selected(crewRoles_selected.filter(r => r !== role))
  }

  // Add Project Manager tag
  const addProjectManagerTag = () => {
    if (!hasProjectManagerTag) {
      setTags([...tags, 'project_manager'])
    }
  }

  // Remove Project Manager tag
  const removeProjectManagerTag = () => {
    setTags(tags.filter(t => t !== 'project_manager'))
  }

  // Handle color select
  const handleColorSelect = (color) => {
    setCastColor(color)
    setShowColorDropdown(false)
  }

  // Handle submit
  const handleSubmit = async (e, sendInvite = false) => {
    e.preventDefault()

    if (!memberName.trim() || !memberEmail.trim()) {
      setError('Name and email are required')
      return
    }

    if (tags.length === 0) {
      setError('Please select at least one role (Cast, Crew, or Project Manager)')
      return
    }

    try {
      setLoading(true)
      setError('')

      const memberData = {
        project_id: currentProject.id,
        name: memberName,
        email: memberEmail,
        tags,
        cast_color: hasCastTag ? castColor : null,
        status: isEditing 
          ? (sendInvite ? 'invite_pending' : editingMember.status) 
          : 'not_invited',
        invited_at: isEditing 
          ? (sendInvite ? new Date().toISOString() : editingMember.invited_at)
          : (sendInvite ? new Date().toISOString() : null),
        accepted_at: isEditing 
          ? editingMember.accepted_at
          : (sendInvite ? new Date().toISOString() : null),
      }

      if (isEditing) {
        // Update existing member
        const { data, error: updateError } = await supabase
          .from('project_members')
          .update(memberData)
          .eq('id', editingMember.id)
          .select()

        if (updateError) throw updateError
        onSuccess && onSuccess(data[0])
      } else {
        // Create new member
        const { data, error: createError } = await supabase
          .from('project_members')
          .insert([memberData])
          .select()

        if (createError) throw createError
        onSuccess && onSuccess(data[0])
      }
    } catch (err) {
      setError(err.message || `Failed to ${isEditing ? 'update' : 'create'} member`)
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Handle delete
  const handleDeleteConfirm = async () => {
    try {
      setLoading(true)
      const { error: deleteError } = await supabase
        .from('project_members')
        .delete()
        .eq('id', editingMember.id)

      if (deleteError) throw deleteError

      setDeleteConfirmStep(null)
      onSuccess && onSuccess(null, 'deleted')
    } catch (err) {
      setError('Failed to remove member')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <form onSubmit={(e) => handleSubmit(e, false)} style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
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

        {/* Name Input */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Name
          </label>
          <Input
            size="small"
            placeholder="Enter member name"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            disabled={loading}
          />
        </div>

        {/* Email Display (only in edit mode) */}
        {isEditing && (
          <div>
            <label style={{
              display: 'block',
              color: modals.labelColor,
              marginBottom: spacing.xs,
              fontSize: modals.labelFontSize,
              fontWeight: modals.labelFontWeight,
            }}>
              Email
            </label>
            <p style={{ color: colors.textPrimary, margin: 0, fontWeight: 500 }}>
              {memberEmail}
            </p>
          </div>
        )}

        {/* Email Input (only in create mode) */}
        {!isEditing && (
          <div>
            <label style={{
              display: 'block',
              color: modals.labelColor,
              marginBottom: spacing.xs,
              fontSize: modals.labelFontSize,
              fontWeight: modals.labelFontWeight,
            }}>
              Email
            </label>
            <Input
              size="small"
              placeholder="member@example.com"
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              disabled={loading}
            />
          </div>
        )}

        {/* Role Selector Buttons */}
        <div>
          <label style={{
            display: 'block',
            color: modals.labelColor,
            marginBottom: spacing.xs,
            fontSize: modals.labelFontSize,
            fontWeight: modals.labelFontWeight,
          }}>
            Add Roles (select at least one)
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm }}>
            {/* Cast Tag Button */}
            {!hasCastTag && (
              <button
                type="button"
                onClick={addCastTag}
                style={{
                  padding: `${spacing.xs} ${spacing.sm}`,
                  borderRadius: '16px',
                  border: `1px solid ${colors.textMuted}`,
                  backgroundColor: colors.white,
                  color: colors.textPrimary,
                  cursor: 'pointer',
                  fontWeight: 500,
                  fontSize: '14px',
                  transition: 'all 0.2s',
                }}
                disabled={loading}
              >
                + Cast
              </button>
            )}

            {/* Crew Tag Button */}
            {(
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setShowCrewModal(true)}
                  style={{
                    padding: `${spacing.xs} ${spacing.sm}`,
                    borderRadius: '16px',
                    border: `1px solid ${colors.textMuted}`,
                    backgroundColor: colors.white,
                    color: colors.textPrimary,
                    cursor: 'pointer',
                    fontWeight: 500,
                    fontSize: '14px',
                    transition: 'all 0.2s',
                  }}
                  disabled={loading}
                >
                  + Crew
                </button>
              </div>
            )}

            {/* Project Manager Tag Button */}
            {!hasProjectManagerTag && (
              <button
                type="button"
                onClick={addProjectManagerTag}
                style={{
                  padding: `${spacing.xs} ${spacing.sm}`,
                  borderRadius: '16px',
                  border: `1px solid ${colors.textMuted}`,
                  backgroundColor: colors.white,
                  color: colors.textPrimary,
                  cursor: 'pointer',
                  fontWeight: 500,
                  fontSize: '14px',
                  transition: 'all 0.2s',
                }}
                disabled={loading}
              >
                + Project Manager
              </button>
            )}
          </div>
        </div>

        {/* Added Tags Display */}
        {tags.length > 0 && (
          <div>
            <label style={{
              display: 'block',
              color: modals.labelColor,
              marginBottom: spacing.xs,
              fontSize: modals.labelFontSize,
              fontWeight: modals.labelFontWeight,
            }}>
              Selected Roles
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
              {/* Cast Tag Display */}
              {hasCastTag && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: `${spacing.xs} ${spacing.sm}`,
                  backgroundColor: castColor,
                  color: colors.white,
                  borderRadius: '16px',
                  fontWeight: 500,
                  fontSize: '14px',
                }}>
                  <span>Cast</span>
                  <button
                    type="button"
                    onClick={removeCastTag}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '0',
                      display: 'flex',
                      alignItems: 'center',
                      color: colors.white,
                    }}
                    disabled={loading}
                  >
                    <CircleX size={16} />
                  </button>
                </div>
              )}

              {/* Crew Tags Display */}
              {crewRoles_selected.map(role => (
                <div key={role} style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: `${spacing.xs} ${spacing.sm}`,
                  backgroundColor: '#656565',
                  color: colors.white,
                  borderRadius: '16px',
                  fontWeight: 500,
                  fontSize: '14px',
                }}>
                  <span>Crew: {role}</span>
                  <button
                    type="button"
                    onClick={() => removeCrewRole(role)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '0',
                      display: 'flex',
                      alignItems: 'center',
                      color: colors.white,
                    }}
                    disabled={loading}
                  >
                    <CircleX size={16} />
                  </button>
                </div>
              ))}

              {/* Project Manager Tag Display */}
              {hasProjectManagerTag && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: `${spacing.xs} ${spacing.sm}`,
                  backgroundColor: '#000000',
                  color: colors.white,
                  borderRadius: '16px',
                  fontWeight: 500,
                  fontSize: '14px',
                }}>
                  <span>Project Manager</span>
                  <button
                    type="button"
                    onClick={removeProjectManagerTag}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '0',
                      display: 'flex',
                      alignItems: 'center',
                      color: colors.white,
                    }}
                    disabled={loading}
                  >
                    <CircleX size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Color Selector (only if Cast tag selected) */}
        {hasCastTag && (
          <div>
            <label style={{
              display: 'block',
              color: modals.labelColor,
              marginBottom: spacing.xs,
              fontSize: modals.labelFontSize,
              fontWeight: modals.labelFontWeight,
            }}>
              Member Color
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
                disabled={loading}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    backgroundColor: castColor,
                    borderRadius: '50%',
                    border: `2px solid ${colors.textMuted}`,
                  }}
                />
                <span style={{ fontSize: '14px', color: colors.textPrimary }}>
                  {castColor}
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
                        onClick={() => handleColorSelect(color)}
                        style={{
                          width: '28px',
                          height: '28px',
                          backgroundColor: color,
                          border: castColor === color ? `2px solid ${colors.textPrimary}` : '1px solid #DDD',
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
        )}

        {/* Status Display (only in edit mode) - inline before buttons */}
        {isEditing && editingMember?.status && (
          <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md }}>
            <p style={{ color: colors.textMuted, fontSize: modals.labelFontSize, margin: 0, fontWeight: 500 }}>
              Status:
            </p>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: spacing.xs,
              padding: `2px 8px`,
              backgroundColor: getStatusColor(editingMember.status),
              color: colors.white,
              borderRadius: '16px',
              fontSize: '14px',
              fontWeight: 600,
            }}>
              {getStatusLabel(editingMember.status)}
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
            variant="secondary"
            onClick={(e) => handleSubmit(e, false)}
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Save'}
          </Button>
          <Button
            type="button"
            onClick={(e) => handleSubmit(e, true)}
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Save & Send Invite'}
          </Button>
        </div>
      </form>

      {/* Crew Role Selection Modal */}
      <Modal
        isOpen={showCrewModal}
        onClose={() => {
          setShowCrewModal(false)
          setCrewRoleInput('')
        }}
        title="Add Crew Role"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
          <div>
            <label style={{
              display: 'block',
              color: modals.labelColor,
              marginBottom: spacing.xs,
              fontSize: modals.labelFontSize,
              fontWeight: modals.labelFontWeight,
            }}>
              Crew Role
            </label>
            <Input
              size="small"
              placeholder="Enter crew role (e.g., Director, Sound Tech)"
              value={crewRoleInput}
              onChange={(e) => setCrewRoleInput(e.target.value)}
              disabled={loading}
            />
          </div>
          <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end', marginTop: spacing.md }}>
            <Button
              variant="secondary"
              onClick={() => {
                setShowCrewModal(false)
                setCrewRoleInput('')
              }}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (crewRoleInput.trim()) {
                  addCrewRole(crewRoleInput.trim())
                  setCrewRoleInput('')
                  setShowCrewModal(false)
                }
              }}
              disabled={loading || !crewRoleInput.trim()}
            >
              Add Role
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal (only in edit mode) */}
      {isEditing && (
        <Modal
          isOpen={deleteConfirmStep === 'confirm'}
          onClose={() => setDeleteConfirmStep(null)}
          title="Remove Member"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
            <p style={{ color: colors.textPrimary, margin: 0, fontWeight: 600 }}>
              Are you sure you want to remove {memberName} from the project?
            </p>
            <p style={{ color: colors.error, margin: 0 }}>
              This action cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end' }}>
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
                {loading ? 'Removing...' : 'Remove Member'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Remove Button (only in edit mode) */}
      {isEditing && (
        <div style={{ marginTop: spacing.lg, paddingTop: spacing.lg, borderTop: `1px solid ${colors.textMuted}` }}>
          <Button
            onClick={() => setDeleteConfirmStep('confirm')}
            disabled={loading}
          >
            Remove Member
          </Button>
        </div>
      )}
    </>
  )
}

export default CreateUserForm