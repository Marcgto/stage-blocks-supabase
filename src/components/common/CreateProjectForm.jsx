import React, { useState } from 'react'
import imageCompression from 'browser-image-compression'
import { colors, cards, spacing, modals, castColors, removeButton, inputs } from '../../designTokens'
import { TIME_ZONES, DEFAULT_TIME_ZONE } from '../../utils/timeZone'
import Input from '../common/Input'
import Button from '../common/Button'
import ProjectArchiveSection from './ProjectArchiveSection'
import { supabase } from '../../lib/supabase'
import { CircleX } from 'lucide-react'

const CreateProjectForm = ({ onSuccess, onCancel, editingProject = null }) => {
  const [projectName, setProjectName] = useState(editingProject?.name || '')
  const [projectDescription, setProjectDescription] = useState(editingProject?.description || '')
  const [projectPicture, setProjectPicture] = useState(null)
  const [projectColor, setProjectColor] = useState(editingProject?.color || castColors[0])
  const [projectTimeZone, setProjectTimeZone] = useState(editingProject?.timezone || DEFAULT_TIME_ZONE)
  const [showColorDropdown, setShowColorDropdown] = useState(false)
  const [removePicture, setRemovePicture] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Industry standard: 500KB for project pictures, 1200x800px optimal size
  const MAX_PICTURE_SIZE = 500 * 1024 // 500KB
  const MAX_PICTURE_PIXELS = '1200x800'
  const isEditing = !!editingProject
  const hasPicture = projectPicture || (editingProject?.picture_url && !removePicture)

  const handlePictureChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    try {
      setError('')
      console.log(`📸 Original file size: ${(file.size / 1024).toFixed(2)}KB`)
      console.log(`📸 File type: ${file.type}`)

      // Compression options
      const options = {
        maxSizeMB: 0.5, // 500KB target
        maxWidthOrHeight: 1200, // Max dimensions
        useWebWorker: true,
      }

      // Compress the image
      console.log('🔄 Compressing image...')
      console.log('Available methods:', Object.keys(imageCompression))
      const compressedFile = await imageCompression.default ? 
        await imageCompression.default(file, options) : 
        await imageCompression(file, options)
      console.log(`✅ Compressed file size: ${(compressedFile.size / 1024).toFixed(2)}KB`)
      console.log(`✅ Compressed file type: ${compressedFile.type}`)

      if (compressedFile.size > MAX_PICTURE_SIZE) {
        setError(`Image is still too large after compression (${(compressedFile.size / 1024).toFixed(2)}KB). Please use a smaller image.`)
        return
      }

      setProjectPicture(compressedFile)
      setError('')
    } catch (err) {
      console.error('❌ Error compressing image:', err)
      console.error('❌ Error details:', err.message)
      setError(`Failed to process image: ${err.message}`)
    }
  }

  const handleColorSelect = (color) => {
    setProjectColor(color)
    setShowColorDropdown(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!projectName.trim()) {
      setError('Project name is required')
      return
    }

    try {
      setLoading(true)
      setError('')
      const { data: { user } } = await supabase.auth.getUser()
      
      let pictureUrl = editingProject?.picture_url || null
      let picturePath = editingProject?.picture_path || null

      // Upload picture to Supabase Storage if new picture provided
      if (projectPicture) {
        const fileExt = projectPicture.name.split('.').pop()
        // Use project ID as filename for consistency (for new projects, use 'new' temporarily)
        const fileName = `${editingProject?.id || 'new'}.${fileExt}`
        const filePath = `projects/${user.id}/${fileName}`

        console.log(`📸 Uploading picture to: ${filePath}`)

        // Upload with upsert: true to automatically replace old file with same name
        const { error: uploadError } = await supabase.storage
          .from('project-pictures')
          .upload(filePath, projectPicture, { upsert: true })

        if (uploadError) throw uploadError

        console.log(`✅ Picture uploaded successfully`)

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('project-pictures')
          .getPublicUrl(filePath)

        // Add cache-busting query parameter to force fresh load
        pictureUrl = `${publicUrl}?t=${Date.now()}`
        picturePath = filePath
      }

      if (isEditing) {
        // Update existing project
        const { data, error: updateError } = await supabase
          .from('projects')
          .update({
            name: projectName,
            description: projectDescription,
            picture_url: removePicture ? null : pictureUrl,
            picture_path: removePicture ? null : picturePath,
            color: projectColor,
            timezone: projectTimeZone,
          })
          .eq('id', editingProject.id)
          .select()

        if (updateError) throw updateError
        onSuccess && onSuccess(data[0])
      } else {
        // Create new project
        const { data, error: createError } = await supabase
          .from('projects')
          .insert([{
            name: projectName,
            description: projectDescription,
            picture_url: pictureUrl,
            picture_path: picturePath,
            color: projectColor,
            timezone: projectTimeZone,
            user_id: user.id,
            created_by: user.id,
          }])
          .select()

        if (createError) throw createError
        onSuccess && onSuccess(data[0])
      }
    } catch (err) {
      setError(err.message || `Failed to ${isEditing ? 'update' : 'create'} project`)
      console.error(err)
    } finally {
      setLoading(false)
    }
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
          Project Name
        </label>
        <Input
          size="small"
          placeholder="Enter project name"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          disabled={loading}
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
          Description (optional)
        </label>
        <Input
          size="medium"
          placeholder="Enter project description"
          value={projectDescription}
          onChange={(e) => setProjectDescription(e.target.value)}
          disabled={loading}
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
          Time zone
        </label>
        <select
          value={projectTimeZone}
          onChange={(e) => setProjectTimeZone(e.target.value)}
          disabled={loading}
          style={{
            width: '100%',
            height: inputs.small.height,
            padding: `0 ${inputs.small.paddingHorizontal}`,
            borderRadius: inputs.borderRadius,
            border: `1px solid ${inputs.border}`,
            backgroundColor: inputs.bg,
            color: inputs.text,
            fontSize: '16px',
            fontFamily: 'inherit',
          }}
        >
          {TIME_ZONES.map((zone) => (
            <option key={zone.value} value={zone.value}>{zone.label}</option>
          ))}
        </select>
        <p style={{ color: colors.textMuted, fontSize: '12px', margin: 0, marginTop: spacing.xs }}>
          The calendar, the dashboard and messages all use this time zone, whatever the device is set to.
        </p>
      </div>

      <div>
        <label style={{
          display: 'block',
          color: modals.labelColor,
          marginBottom: spacing.xs,
          fontSize: modals.labelFontSize,
          fontWeight: modals.labelFontWeight,
        }}>
          Picture (optional, max 500KB - {MAX_PICTURE_PIXELS})
        </label>
        
        {/* Picture Preview - Clickable with Remove Button */}
        {hasPicture && (
          <div style={{ marginBottom: spacing.sm, position: 'relative', display: 'inline-block' }}>
            <img
              src={projectPicture ? URL.createObjectURL(projectPicture) : editingProject?.picture_url}
              alt="Project preview"
              onClick={() => document.getElementById('picture-input').click()}
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '4px',
                objectFit: 'cover',
                border: `2px solid ${colors.textMuted}`,
                cursor: 'pointer',
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={(e) => e.target.style.opacity = '0.8'}
              onMouseLeave={(e) => e.target.style.opacity = '1'}
            />
            <button
              type="button"
              onClick={() => {
                setProjectPicture(null)
                setRemovePicture(true)
              }}
              disabled={loading}
              style={{
                position: 'absolute',
                top: removeButton.position.top,
                right: removeButton.position.right,
                width: 'auto',
                height: 'auto',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '0',
                transition: 'opacity 0.2s',
                opacity: loading ? 0.5 : 1,
              }}
              title="Remove picture"
            >
              <CircleX size={parseInt(removeButton.size)} color={removeButton.color} />
            </button>
            <p style={{ color: colors.textMuted, fontSize: '12px', marginTop: spacing.xs, margin: 0 }}>
              Click to change
            </p>
          </div>
        )}
        
        {/* File Input - Hidden, referenced by ID */}
        <input
          id="picture-input"
          type="file"
          accept="image/*"
          onChange={handlePictureChange}
          disabled={loading}
          style={{
            display: hasPicture ? 'none' : 'block',
            padding: spacing.xs,
            fontSize: '14px',
          }}
        />
        
        {/* File name confirmation */}
        {projectPicture && (
          <p style={{ color: colors.success, fontSize: '12px', marginTop: spacing.xs, margin: 0 }}>
            ✓ {projectPicture.name}
          </p>
        )}
      </div>

      <div>
        <label style={{
          display: 'block',
          color: modals.labelColor,
          marginBottom: spacing.xs,
          fontSize: modals.labelFontSize,
          fontWeight: modals.labelFontWeight,
        }}>
          Color (optional)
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
                backgroundColor: projectColor,
                borderRadius: '50%',
                border: `2px solid ${colors.textMuted}`,
              }}
            />
            <span style={{ fontSize: '14px', color: colors.textPrimary }}>
              {projectColor}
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
                      border: projectColor === color ? `2px solid ${colors.textPrimary}` : '1px solid #DDD',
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
          {loading ? (isEditing ? 'Updating...' : 'Creating...') : (isEditing ? 'Update Project' : 'Create Project')}
        </Button>
      </div>

      {isEditing && <ProjectArchiveSection project={editingProject} onSuccess={onSuccess} />}
    </form>
  )
}

export default CreateProjectForm