// "Display" choice: Normal (sidebar) or Modern (blocks on the home screen).
// Saved per device in localStorage. Modern only applies on phone-sized screens.

import { modern } from './designTokens'

const KEY = 'displayMode'
const EVENT = 'displayModeChange'
const PHONE_QUERY = '(max-width: 1023px)'

export const getDisplayMode = () => {
  try { return localStorage.getItem(KEY) === 'modern' ? 'modern' : 'normal' } catch { return 'normal' }
}

export const setDisplayMode = (mode) => {
  try { localStorage.setItem(KEY, mode === 'modern' ? 'modern' : 'normal') } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT))
}

// Block colors on the Modern home screen: 'one' (all the sidebar color) or 'sections' (a color each)
const COLORS_KEY = 'blockColors'

export const getBlockColors = () => {
  try { return localStorage.getItem(COLORS_KEY) === 'sections' ? 'sections' : 'one' } catch { return 'one' }
}

export const setBlockColors = (mode) => {
  try { localStorage.setItem(COLORS_KEY, mode === 'sections' ? 'sections' : 'one') } catch { /* private mode */ }
}

// The color of each block when "Per section" is chosen: the starting colors from the design tokens,
// plus whatever this person picked in Settings (saved per device as { Projects: '#1F3A5F', ... })
const SECTION_KEY = 'sectionColors'

export const getSectionColors = () => {
  let picked = {}
  try { picked = JSON.parse(localStorage.getItem(SECTION_KEY)) || {} } catch { picked = {} }
  return { ...modern.sectionColors, ...picked }
}

export const setSectionColor = (label, color) => {
  let picked = {}
  try { picked = JSON.parse(localStorage.getItem(SECTION_KEY)) || {} } catch { picked = {} }
  try { localStorage.setItem(SECTION_KEY, JSON.stringify({ ...picked, [label]: color })) } catch { /* private mode */ }
}

export const resetSectionColors = () => {
  try { localStorage.removeItem(SECTION_KEY) } catch { /* private mode */ }
}

export const isPhoneScreen = () => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches
