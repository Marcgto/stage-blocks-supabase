import React from 'react'
import { colors, spacing, toggleSwitch } from '../../designTokens'

// A labelled on/off switch. The whole row is clickable. `color` tints the "on" state.
const ToggleSwitch = ({ label, checked, onChange, color = colors.button }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm,
      width: '100%', padding: `${spacing.xs} 0`, background: 'none', border: 'none', cursor: 'pointer',
      color: colors.textPrimary, fontSize: toggleSwitch.labelFontSize, fontFamily: 'inherit', textAlign: 'left',
    }}
  >
    <span>{label}</span>
    <span style={{
      position: 'relative', flexShrink: 0, width: toggleSwitch.width, height: toggleSwitch.height,
      borderRadius: toggleSwitch.height, backgroundColor: checked ? color : toggleSwitch.offBg, transition: 'background-color 0.2s',
    }}>
      <span style={{
        position: 'absolute', top: toggleSwitch.gap, left: checked ? `calc(100% - ${toggleSwitch.knob} - ${toggleSwitch.gap})` : toggleSwitch.gap,
        width: toggleSwitch.knob, height: toggleSwitch.knob, borderRadius: '50%', backgroundColor: colors.white, transition: 'left 0.2s',
      }} />
    </span>
  </button>
)

export default ToggleSwitch
