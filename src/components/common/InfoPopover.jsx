import React, { useState, useEffect, useRef } from 'react'
import { Info } from 'lucide-react'
import { colors, spacing, typography, cards, borders, shadows, buttons, popover } from '../../designTokens'

/**
 * ⓘ button that opens a small bubble. Closes on a tap anywhere else, or Escape.
 * Put it inside a parent with position: 'relative' — the bubble lines up with that
 * parent's left edge (so it stays on screen on phones) and the arrow with the button.
 */
const InfoPopover = ({ label, children }) => {
  const [open, setOpen] = useState(false)
  const [arrowLeft, setArrowLeft] = useState(0)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKeyDown = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const toggle = () => {
    if (ref.current) setArrowLeft(ref.current.offsetLeft + ref.current.offsetWidth / 2)
    setOpen((value) => !value)
  }

  return (
    <span ref={ref} style={{ display: 'flex' }}>
      <button type="button" onClick={toggle} aria-label={label} aria-expanded={open}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: buttons.height, height: buttons.height, flexShrink: 0,
          padding: 0, border: 'none', background: 'none', cursor: 'pointer', color: colors.button,
        }}>
        <Info size={22} />
      </button>
      {open && (
        <>
          <span style={{
            position: 'absolute', top: '100%', zIndex: popover.zIndex + 1,
            left: `calc(${arrowLeft}px - ${popover.arrowSize} / 2)`,
            width: popover.arrowSize, height: popover.arrowSize,
            marginTop: `calc(${spacing.xs} - ${popover.arrowSize} / 2)`,
            background: colors.white, borderTop: borders.subtle, borderLeft: borders.subtle,
            transform: 'rotate(45deg)',
          }} />
          <span role="tooltip" style={{
            position: 'absolute', top: '100%', left: 0, marginTop: spacing.xs, zIndex: popover.zIndex,
            width: popover.width, boxSizing: 'border-box', padding: cards.padding,
            background: colors.white, border: borders.subtle, borderRadius: borders.radius.card,
            boxShadow: shadows.hover, color: colors.textPrimary, ...typography.small,
          }}>
            {children}
          </span>
        </>
      )}
    </span>
  )
}

export default InfoPopover
