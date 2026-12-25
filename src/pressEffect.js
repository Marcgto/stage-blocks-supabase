import { press } from './designTokens'

// Tap feedback for the whole site (Normal and Modern): every button gets a small "press in"
// and a ripple that spreads from the tap point. It never delays anything: it plays while the
// tap is already doing its job. Skipped when the phone's "reduce motion" setting is on.
//
// To turn off the ripple only: set press.ripple to false in designTokens.js.
// To turn everything off: remove the installPressEffect() line in main.jsx.
// To skip one button (or a whole area): put data-no-press on it.

const TARGETS = 'button, [role="button"]'

export const installPressEffect = () => {
  if (typeof document === 'undefined' || document.getElementById('sb-press-effect')) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

  const style = document.createElement('style')
  style.id = 'sb-press-effect'
  style.textContent = `
    @keyframes sbPageIn { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: no-preference) {
      ${TARGETS.split(', ').map((t) => `${t}:not(:disabled):not([data-no-press])`).join(', ')} { transition: transform ${press.releaseMs}ms ease-out; }
      ${TARGETS.split(', ').map((t) => `${t}:not(:disabled):not([data-no-press]):active`).join(', ')} { transform: scale(${press.scale}); }
    }
  `
  document.head.appendChild(style)

  if (!press.ripple) return
  document.addEventListener('pointerdown', (e) => {
    if (reduce.matches || e.button > 0) return
    const el = e.target.closest?.(TARGETS)
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('[data-no-press]')) return
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height > press.rippleMaxHeight) return // very large areas look odd

    // The ripple lives in its own clipped layer on top of the button, so the button itself is never touched
    const layer = document.createElement('span')
    Object.assign(layer.style, {
      position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
      overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius, pointerEvents: 'none', zIndex: String(press.rippleZIndex),
    })
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y))
    const dot = document.createElement('span')
    Object.assign(dot.style, {
      position: 'absolute', left: `${x - radius}px`, top: `${y - radius}px`, width: `${radius * 2}px`, height: `${radius * 2}px`,
      borderRadius: '50%', background: getComputedStyle(el).color, opacity: String(press.rippleOpacity),
    })
    layer.appendChild(dot)
    document.body.appendChild(layer)
    const animation = dot.animate(
      [{ transform: 'scale(0)', opacity: press.rippleOpacity }, { transform: 'scale(1)', opacity: 0 }],
      { duration: press.rippleMs, easing: 'ease-out' },
    )
    animation.onfinish = () => layer.remove()
  }, true)
}
