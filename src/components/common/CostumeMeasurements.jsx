import React, { useState, useEffect, useMemo } from 'react'
import { colors, spacing, typography, cards, borders, inputs, measurements } from '../../designTokens'
import Card from './Card'
import Button from './Button'
import Input from './Input'
import { ToggleChip } from './CreateEventForm'
import { supabase } from '../../lib/supabase'

// Every measurement, in the order of the paper sheet. Shoe size is text (e.g. "7-7.5").
const GROUPS = [
  { title: 'General', fields: [
    { key: 'height', label: 'Height' },
  ] },
  { title: 'Head and neck', fields: [
    { key: 'head', label: 'Head' },
    { key: 'neck', label: 'Neck' },
  ] },
  { title: 'Arms and shoulders', fields: [
    { key: 'shoulder_width', label: 'Shoulder width' },
    { key: 'arm_length', label: 'Arm length' },
    { key: 'wrist', label: 'Wrist' },
  ] },
  { title: 'Upper body', fields: [
    { key: 'bust', label: 'Bust / chest' },
    { key: 'waist', label: 'Waist' },
    { key: 'hips', label: 'Hips' },
    { key: 'seat', label: 'Seat' },
    { key: 'shoulders_to_waist', label: 'Shoulders to waist' },
    { key: 'shoulders_to_hips', label: 'Shoulders to hips' },
  ] },
  { title: 'Legs', fields: [
    { key: 'inseam', label: 'Inseam' },
    { key: 'crotch_to_waist', label: 'Crotch to waist' },
    { key: 'crotch_to_hips', label: 'Crotch to hips' },
    { key: 'waist_to_knee', label: 'Waist to knee' },
    { key: 'waist_to_ankle', label: 'Waist to ankle' },
    { key: 'hip_to_knee', label: 'Hip to knee' },
    { key: 'hip_to_ankle', label: 'Hip to ankle' },
  ] },
  { title: 'Feet', fields: [
    { key: 'ankle', label: 'Ankle' },
    { key: 'shoe', label: 'Shoe size', text: true },
  ] },
]

const UNIT_KEY = 'measureUnit' // saved on this device: 'cm' or 'in'
const round1 = (n) => Math.round(n * 10) / 10
const round2 = (n) => Math.round(n * 100) / 100 // inches keep 2 decimals so cm -> in -> cm comes back exact
const toDisplay = (cm, unit) => (cm === '' || cm == null ? '' : String(unit === 'in' ? round2(cm * measurements.inchesPerCm) : cm))
const toCm = (text, unit) => {
  const n = parseFloat(String(text).replace(',', '.'))
  if (Number.isNaN(n)) return null
  return unit === 'in' ? round1(n / measurements.inchesPerCm) : round1(n)
}

// The "Measurements" tab of the Equipment page: pick a cast member, fill in their body measurements.
// Values are always saved in cm; the cm / in switch only changes what you see and type.
const CostumeMeasurements = ({ currentProject, members, onSaved }) => {
  const cast = useMemo(() => members.filter((m) => (m.tags || []).includes('cast')), [members])
  const [rows, setRows] = useState([])        // saved rows for the whole project
  const [memberId, setMemberId] = useState('')
  const [unit, setUnit] = useState(() => localStorage.getItem(UNIT_KEY) || 'cm')
  const [draft, setDraft] = useState({})      // text boxes, in the unit being shown
  const [notes, setNotes] = useState('')
  const [measuredOn, setMeasuredOn] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    const { data, error: loadError } = await supabase.from('costume_measurements').select('*').eq('project_id', currentProject.id)
    if (loadError) setError('Could not load the measurements.')
    setRows(data || [])
    return data || []
  }
  useEffect(() => { load() }, [currentProject.id])

  const fill = (id, list, showUnit) => {
    const row = list.find((r) => r.member_id === id)
    const next = {}
    GROUPS.forEach((g) => g.fields.forEach((f) => {
      const v = row?.measures?.[f.key]
      next[f.key] = v == null ? '' : f.text ? String(v) : toDisplay(v, showUnit)
    }))
    setDraft(next)
    setNotes(row?.notes || '')
    setMeasuredOn(row?.measured_on || '')
    setDirty(false)
  }

  const save = async () => {
    if (!memberId) return true
    setSaving(true)
    setError('')
    const measures = {}
    GROUPS.forEach((g) => g.fields.forEach((f) => {
      const text = (draft[f.key] || '').trim()
      if (!text) return
      const value = f.text ? text : toCm(text, unit)
      if (value !== null) measures[f.key] = value
    }))
    const { error: saveError } = await supabase.from('costume_measurements').upsert([{
      project_id: currentProject.id, member_id: memberId, measures, notes,
      measured_on: measuredOn || null, updated_at: new Date().toISOString(),
    }], { onConflict: 'project_id,member_id' })
    setSaving(false)
    if (saveError) { setError('Could not save. Please try again.'); return false }
    const list = await load()
    fill(memberId, list, unit)
    onSaved?.('Measurements saved')
    return true
  }

  const pickMember = async (id) => {
    if (dirty && !(await save())) return // never lose typed numbers: save first
    const list = dirty ? await load() : rows
    setMemberId(id)
    fill(id, list, unit)
  }

  const changeUnit = (next) => {
    if (next === unit) return
    // Convert what is typed so the numbers stay the same length in real life
    const converted = { ...draft }
    GROUPS.forEach((g) => g.fields.forEach((f) => {
      if (f.text) return
      const cm = toCm(draft[f.key] || '', unit)
      converted[f.key] = cm === null ? '' : toDisplay(cm, next)
    }))
    setDraft(converted)
    setUnit(next)
    localStorage.setItem(UNIT_KEY, next)
  }

  const edit = (key, value) => { setDraft((d) => ({ ...d, [key]: value })); setDirty(true) }
  const doneCount = (id) => Object.keys(rows.find((r) => r.member_id === id)?.measures || {}).length
  const total = GROUPS.reduce((n, g) => n + g.fields.length, 0)

  const selectStyle = {
    width: '100%', height: inputs.small.height, padding: `0 ${inputs.small.paddingHorizontal}`,
    borderRadius: inputs.borderRadius, border: `1px solid ${inputs.border}`, background: inputs.bg,
    color: inputs.text, fontSize: '16px', fontFamily: 'inherit', boxSizing: 'border-box',
  }
  const line = { display: 'flex', alignItems: 'center', gap: spacing.xs, minHeight: measurements.inputHeight, borderTop: borders.subtle, padding: `${spacing.xs} 0` }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: cards.gapBetween }}>
      <select aria-label="Choose a cast member" value={memberId} onChange={(e) => pickMember(e.target.value)} style={selectStyle}>
        <option value="">Choose a cast member</option>
        {cast.map((m) => <option key={m.id} value={m.id}>{m.name} ({doneCount(m.id)}/{total})</option>)}
      </select>

      <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
        <span style={{ color: colors.textMuted, ...typography.small }}>Units</span>
        <ToggleChip label="cm" selected={unit === 'cm'} onClick={() => changeUnit('cm')} />
        <ToggleChip label="inches" selected={unit === 'in'} onClick={() => changeUnit('in')} />
      </div>

      {error && <div style={{ color: colors.error, ...typography.small }}>{error}</div>}

      {!memberId ? (
        <Card><p style={{ color: colors.textMuted, margin: 0 }}>{cast.length === 0 ? 'No cast members yet.' : 'Choose a cast member to see or enter their measurements.'}</p></Card>
      ) : (
        <>
          {GROUPS.map((group) => (
            <Card key={group.title}>
              <div style={{ color: colors.darkBurgundy, ...typography.body, fontWeight: 700, marginBottom: spacing.xs }}>{group.title}</div>
              {group.fields.map((f) => (
                <label key={f.key} style={line}>
                  <span style={{ flex: 1, minWidth: 0, color: colors.textPrimary, ...typography.small }}>
                    {f.label}
                  </span>
                  <div style={{ width: measurements.inputWidth }}>
                    <Input value={draft[f.key] || ''} onChange={(e) => edit(f.key, e.target.value)}
                      type="text" inputMode={f.text ? 'text' : 'decimal'} aria-label={f.label} align="right" />
                  </div>
                  <span style={{ width: measurements.unitWidth, color: colors.textMuted, ...typography.tiny }}>{f.text ? '' : unit}</span>
                </label>
              ))}
            </Card>
          ))}

          <Card>
            <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
              <div style={{ color: colors.darkBurgundy, ...typography.body, fontWeight: 700 }}>Notes</div>
              <Input size="medium" placeholder="Allergies, movement limits, prosthetics, anything the costume team should know"
                value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true) }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, color: colors.textPrimary, ...typography.small }}>
                <span style={{ flex: 1 }}>Last measured</span>
                <div style={{ width: measurements.dateWidth }}>
                  <Input type="date" value={measuredOn} onChange={(e) => { setMeasuredOn(e.target.value); setDirty(true) }} />
                </div>
              </label>
              <Button onClick={save} disabled={saving || !dirty}>{saving ? 'Saving…' : dirty ? 'Save measurements' : 'Saved'}</Button>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

export default CostumeMeasurements
