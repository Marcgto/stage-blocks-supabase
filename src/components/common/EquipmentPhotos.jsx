import React, { useState } from 'react'
import imageCompression from 'browser-image-compression'
import { X } from 'lucide-react'
import { colors, spacing, modals, inputs, equipment } from '../../designTokens'
import { Label } from './CreateEventForm'
import { supabase } from '../../lib/supabase'

export const PHOTO_BUCKET = 'equipment-photos'
const safeName = (name) => name.replace(/[^\w.\-]+/g, '_')

export const uploadPhoto = async (projectId, file) => {
  let toUpload = file
  if (file.type !== 'image/gif' && file.type !== 'image/heic') {
    try {
      toUpload = await imageCompression(file, { maxSizeMB: equipment.imageMaxMB, maxWidthOrHeight: equipment.imageMaxPixels, useWebWorker: true })
    } catch (compressError) {
      console.error('Could not shrink picture, uploading the original:', compressError)
    }
  }
  const path = `${projectId}/${crypto.randomUUID()}/${safeName(file.name)}`
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, toUpload, { contentType: toUpload.type || file.type })
  if (error) throw error
  return { path, name: file.name }
}

export const removePhotos = async (photos = []) => {
  if (photos.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(photos.map((p) => p.path))
}

// Already saved photos (kept) plus newly chosen ones, not uploaded until the form is saved
export const PhotoPicker = ({ kept, added, links, onKept, onAdded, disabled }) => {
  const [error, setError] = useState('')
  const count = kept.length + added.length

  const choose = (event) => {
    const chosen = [...event.target.files]
    event.target.value = ''
    const fits = chosen.filter((f) => f.size <= equipment.maxFileBytes).slice(0, equipment.maxPhotos - count)
    setError(fits.length < chosen.length ? `Up to ${equipment.maxPhotos} photos, ${Math.round(equipment.maxFileBytes / 1024 / 1024)} MB each.` : '')
    onAdded([...added, ...fits.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
  }

  const thumb = (key, src, remove) => (
    <div key={key} style={{ position: 'relative' }}>
      <img src={src} alt="" style={{ width: equipment.photoSize, height: equipment.photoSize, objectFit: 'cover', borderRadius: inputs.borderRadius, display: 'block' }} />
      <button type="button" title="Remove photo" onClick={remove} disabled={disabled}
        style={{ position: 'absolute', top: 0, right: 0, display: 'flex', padding: '2px', border: 'none', borderRadius: inputs.borderRadius, background: colors.white, cursor: 'pointer' }}>
        <X size={16} color={colors.textPrimary} />
      </button>
    </div>
  )

  return (
    <div>
      <Label>Photos ({count}/{equipment.maxPhotos})</Label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
        {kept.map((p) => thumb(p.path, links[p.path], () => onKept(kept.filter((k) => k.path !== p.path))))}
        {added.map((p) => thumb(p.preview, p.preview, () => onAdded(added.filter((n) => n.preview !== p.preview))))}
      </div>
      {count < equipment.maxPhotos && (
        <label style={{ display: 'inline-block', marginTop: spacing.xs, cursor: 'pointer', color: colors.button, fontSize: modals.labelFontSize }}>
          + Add photos
          <input type="file" multiple accept="image/*" onChange={choose} disabled={disabled} style={{ display: 'none' }} />
        </label>
      )}
      {error && <div style={{ color: colors.error, fontSize: modals.labelFontSize }}>{error}</div>}
    </div>
  )
}
