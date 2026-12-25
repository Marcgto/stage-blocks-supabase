import React, { useState, useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import * as LucideIcons from 'lucide-react'
import { ArrowLeft, Bell, Settings as Cog } from 'lucide-react'
import ImpersonationSelector from '../components/common/ImpersonationSelector'
import { colors, spacing, typography, fonts, modern, borders, shadows, headerButton } from '../designTokens'
import { menuConfig } from '../menuConfig'
import { menuFor } from '../permissions'
import { sidebarConfig } from '../sidebarConfig'
import { useImpersonation } from '../hooks/useImpersonation'
import { withProject, useAppContext } from '../components/common/PageWrapper'
import { useModernInfo } from '../components/common/ModernInfo'
import { getBlockColors, getSectionColors } from '../displayMode'
import { formatInZone } from '../utils/timeZone'
import Card from '../components/common/Card'
import Dashboard from './Dashboard'
import ProjectSelectorPage from './ProjectSelectorPage'
import CastCrewPage from './CastCrewPage'
import CharactersPage from './CharactersPage'
import ScriptPage from './ScriptPage'
import StageDirectionsPage from './StageDirectionsPage'
import CalendarPage from './CalendarPage'
import CommunicationsPMPage from './CommunicationsPMPage'
import ResourcesPage from './ResourcesPage'
import EquipmentPage from './EquipmentPage'
import ProfileSettingsPage from './ProfileSettingsPage'

// The "Modern" phone layout: same data, same pages, same permissions as the normal layout;
// only the outer shell differs. The home screen is the dashboard: white blocks with a colored
// outline (icon + name, small badges), and an "Up next" card. Tapping a block zooms it open
// to full screen; the opened page keeps that block's color (outline, top bar, cards).
// Pages that jump to another address (e.g. a Dashboard card's button) land in the normal layout.

// Which page each menu address shows
const PAGES = {
  '/dashboard': withProject(Dashboard),
  '/projects': withProject(ProjectSelectorPage),
  '/cast-crew': withProject(CastCrewPage),
  '/characters': withProject(CharactersPage),
  '/script': withProject(ScriptPage),
  '/stage-directions': withProject(StageDirectionsPage),
  '/calendars': withProject(CalendarPage),
  '/communications': withProject(CommunicationsPMPage),
  '/resources': withProject(ResourcesPage),
  '/equipment': withProject(EquipmentPage),
  '/profile': ProfileSettingsPage,
}

const iconFor = (label, size, color) => {
  const Icon = LucideIcons[sidebarConfig[label]]
  return Icon ? <Icon size={size} color={color} /> : null
}

// Each icon has its own small move. Played on hover (computer), on press (phone), and once when the screen opens.
const move = (keyframes) => ({
  rest: { x: 0, y: 0, rotate: 0, scale: 1 },
  play: { ...keyframes, transition: { duration: modern.iconMoveSeconds, ease: 'easeInOut' } },
  tap: { ...keyframes, transition: { duration: modern.iconMoveSeconds, ease: 'easeInOut' } },
})
const ICON_MOVES = {
  Projects: move({ rotate: [0, -8, 8, -4, 0] }),
  Rehearsals: move({ rotate: [0, -12, 6, 0], y: [0, -2, 0, 0] }),
  Calendars: move({ rotate: [0, -7, 7, 0], y: [0, -3, 0, 0] }),
  Communications: move({ y: [0, -5, 0], rotate: [0, -4, 0] }),
  Resources: move({ rotate: [0, 15, -15, 0] }),
  Equipment: move({ y: [0, -6, 0, -3, 0] }),
  Settings: move({ rotate: [0, 90] }),
  Bell: move({ rotate: [0, -18, 16, -12, 8, 0] }), // rings
}
const WAVE_HEADER = 2 // the bell and the cog go first in the wave, then the blocks
const iconMove = (label) => ICON_MOVES[label]
// The block itself only passes the "play / tap" signal down to its icon (and shrinks a little when pressed)
const TILE_VARIANTS = { rest: {}, play: {}, tap: { scale: 0.97 } }

const zoom = { duration: modern.zoomSeconds, ease: modern.zoomEase }
const outline = (color) => `inset 0 0 0 ${modern.tileBorderWidth} ${color}` // framer keeps this crisp while the block scales

const ModernHome = () => {
  const { impersonatedRole } = useImpersonation()
  const { currentProject } = useAppContext()
  const info = useModernInfo(currentProject)
  // The block screen IS the dashboard, so there is no Dashboard block.
  // Settings is the cog in the header card instead of a block of its own.
  const { items, settingsItem } = useMemo(() => {
    const all = menuFor(menuConfig, impersonatedRole).filter((i) => i.label !== 'Dashboard')
    return { items: all.filter((i) => i.label !== 'Settings'), settingsItem: all.find((i) => i.label === 'Settings') }
  }, [impersonatedRole])
  const [open, setOpen] = useState(null)       // the block that is open (a menu item)
  // Icons move once, one after another, when the screen opens (not at all with "reduce motion")
  const calm = useReducedMotion()
  const [wave, setWave] = useState(-1)
  // The wave runs top to bottom: bell, cog, then the blocks row by row. It runs again every time the
  // home screen comes back (after closing a block), once the block has finished shrinking away.
  const firstWave = useRef(true)
  useEffect(() => {
    if (calm || open) return undefined
    const count = items.length + WAVE_HEADER
    const start = modern.waveStartMs + (firstWave.current ? 0 : modern.zoomSeconds * 1000)
    firstWave.current = false
    const timers = Array.from({ length: count }, (_, i) => setTimeout(() => setWave(i), start + i * modern.waveGapMs))
    timers.push(setTimeout(() => setWave(-1), start + count * modern.waveGapMs + modern.iconMoveSeconds * 1000))
    return () => { timers.forEach(clearTimeout); setWave(-1) }
  }, [items.length, calm, open]) // eslint-disable-line react-hooks/exhaustive-deps
  // Safety net: a menu page that was added to the normal layout but not to PAGES above would open blank here
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const paths = [...items, settingsItem].filter(Boolean).flatMap((i) => (i.submenu ? i.submenu.map((s) => s.path) : [i.path]))
    paths.filter((p) => p && !PAGES[p]).forEach((p) => console.warn(`Modern layout: "${p}" is in the menu but missing from PAGES in ModernHome.jsx`))
  }, [items, settingsItem])
  const [subPage, setSubPage] = useState(null) // for blocks with a list of pages: the page picked
  const [ready, setReady] = useState(false)    // the zoom has landed: the page may show
  const [loaded, setLoaded] = useState(false)  // the page is mounted (only after the zoom, so the zoom never stutters)
  const isOpen = useRef(false)

  // The phone's back gesture closes what is open instead of leaving the app
  useEffect(() => {
    const onBack = () => { isOpen.current = false; setReady(false); setOpen(null); setSubPage(null) }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  const openBlock = (item) => {
    window.history.pushState({ modern: item.label }, '')
    isOpen.current = true
    setSubPage(null); setReady(false); setLoaded(false)
    setOpen(item)
    setExplain(null)
    info.markSeen(item.label) // opening a block clears its "new" badge
  }
  // Tapping a badge (hover on a computer) says what the number counts
  const [explain, setExplain] = useState(null)
  useEffect(() => {
    if (!explain) return undefined
    const away = (e) => { if (!e.target.closest?.('[data-badge]')) setExplain(null) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [explain])
  const BADGE_WORDS = {
    Calendars: ['new event', 'new events', 'added to the calendar'],
    Communications: ['new message', 'new messages', 'sent'],
    Equipment: ['new request', 'new requests', 'in Exchange'],
  }
  const explainText = (label, count) => {
    const [one, many, where] = BADGE_WORDS[label] || ['new item', 'new items', '']
    return `${count} ${count === 1 ? one : many} ${where} since you last opened ${label}.`
  }
  const close = () => window.history.back()
  const zoomLanded = () => { if (isOpen.current) { setLoaded(true); setReady(true) } }

  const perSection = getBlockColors() === 'sections'
  const sectionColors = getSectionColors()
  const accentFor = (label) => (perSection && sectionColors[label]) || colors.sidebarBg

  const shownPath = open ? (open.submenu ? subPage?.path : open.path) : null
  const Page = shownPath ? PAGES[shownPath] : null
  const title = open ? (open.submenu && subPage ? subPage.label : open.label) : ''
  const accent = open ? accentFor(open.label) : colors.sidebarBg

  // Inside an opened block, buttons, card outlines, input outlines and links take the block's color.
  // The design tokens read these variables (with the usual color as fallback), so Normal mode is untouched.
  useEffect(() => {
    if (!open) return
    const root = document.documentElement.style
    root.setProperty('--accent', accent)
    root.setProperty('--accent-border', accent)
    root.setProperty('--accent-hover', `color-mix(in srgb, ${accent} 80%, black)`)
  }, [open, accent])
  // Put the usual colors back when leaving the Modern screen (not before: the page is still fading out)
  useEffect(() => () => {
    const root = document.documentElement.style
    ;['--accent', '--accent-border', '--accent-hover'].forEach((name) => root.removeProperty(name))
  }, [])

  const tile = {
    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    height: modern.tileHeight, padding: spacing.sm, border: 'none', cursor: 'pointer', minWidth: 0,
    background: colors.cardBg, color: colors.textPrimary, fontFamily: fonts.primary, borderRadius: modern.tileRadius,
  }
  const badge = (accentColor) => ({
    position: 'absolute', top: spacing.xs, right: spacing.xs, minWidth: modern.badgeSize, height: modern.badgeSize,
    padding: `0 ${spacing.xs}`, boxSizing: 'border-box', borderRadius: modern.badgeSize, background: accentColor, color: colors.sidebarText,
    fontSize: modern.badgeFontSize, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
  })

  const next = info.nextEvent
  const message = info.latestMessage
  const upLine = { color: colors.textPrimary, ...typography.small, overflowWrap: 'anywhere' }

  return (
    <div style={{ minHeight: '100vh', background: colors.background, fontFamily: fonts.primary }}>
      <div style={{ maxWidth: modern.maxWidth, margin: '0 auto', padding: spacing.sm }}>
        {/* Header card: a fully colored block with white text: project name, role switcher, bell, and the Settings cog */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: spacing.xs, height: modern.headerHeight, marginBottom: modern.gap,
          padding: `0 ${spacing.sm}`, boxSizing: 'border-box', borderRadius: modern.tileRadius,
          background: colors.headerBgMobile, color: colors.headerTextMobile,
        }}>
          <span style={{ flex: 1, minWidth: 0, ...typography.h3, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentProject?.name}
          </span>
          <ImpersonationSelector isMobile />
          <motion.button type="button" aria-label="Notifications"
            variants={{ rest: {}, play: {}, tap: {} }} animate={wave === 0 ? 'play' : 'rest'} whileHover="play" whileTap="tap"
            style={{ display: 'flex', padding: headerButton.paddingMobile, border: 'none', background: 'none', cursor: 'pointer', color: colors.headerTextMobile }}>
            <motion.span variants={calm ? undefined : iconMove('Bell')} style={{ display: 'flex', transformOrigin: '50% 10%' }}>
              <Bell size={headerButton.iconSize} />
            </motion.span>
          </motion.button>
          {settingsItem && (
            <motion.button layoutId={`block-${settingsItem.label}`} type="button" aria-label="Settings" onClick={() => openBlock(settingsItem)} transition={zoom}
              variants={{ rest: {}, play: {}, tap: {} }} animate={wave === 1 ? 'play' : 'rest'} whileHover="play" whileTap="tap"
              style={{ display: 'flex', padding: headerButton.paddingMobile, border: 'none', background: 'none', cursor: 'pointer', color: colors.headerTextMobile }}>
              <motion.span variants={calm ? undefined : iconMove('Settings')} style={{ display: 'flex' }}>
                <Cog size={headerButton.iconSize} />
              </motion.span>
            </motion.button>
          )}
        </div>

        {(next || message) && (
          <Card style={{ marginBottom: modern.gap, minHeight: 0 }}>
            <div style={{ color: colors.darkBurgundy, ...typography.body, fontWeight: 700, marginBottom: spacing.xs }}>Up next</div>
            {/* Each line has the icon of the section it comes from: Calendars and Communications */}
            {next && (
              <div style={{ ...upLine, display: 'flex', gap: spacing.xs, alignItems: 'flex-start' }}>
                <span style={{ display: 'flex', paddingTop: modern.upNextIconNudge, flexShrink: 0 }}>{iconFor('Calendars', modern.upNextIconSize, accentFor('Calendars'))}</span>
                <span style={{ minWidth: 0 }}>
                  <b>{next.row.title}</b> · {formatInZone(next.start, next.row.all_day ? 'EEE, MMM d' : 'EEE, MMM d · h:mm a')}
                </span>
              </div>
            )}
            {message && (
              <div style={{ ...upLine, display: 'flex', gap: spacing.xs, alignItems: 'flex-start', marginTop: next ? spacing.sm : 0 }}>
                <span style={{ display: 'flex', paddingTop: modern.upNextIconNudge, flexShrink: 0 }}>{iconFor('Communications', modern.upNextIconSize, accentFor('Communications'))}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: '-webkit-box', WebkitLineClamp: modern.upNextMessageLines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {message.body || 'Sent with an attachment.'}
                  </span>
                  <span style={{ display: 'block', color: colors.textMuted }}>{formatInZone(message.publish_at, 'MMM d · h:mm a')}</span>
                </span>
              </div>
            )}
          </Card>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${modern.columns}, minmax(0, 1fr))`, gap: modern.gap }}>
          {items.map((item, index) => {
            const color = accentFor(item.label)
            const count = info.badges[item.label]
            return (
              <motion.button key={item.label} layoutId={`block-${item.label}`} type="button" onClick={() => openBlock(item)}
                style={{ ...tile, boxShadow: outline(color) }}
                variants={TILE_VARIANTS} animate={wave === index + WAVE_HEADER ? 'play' : 'rest'} whileHover="play" whileTap="tap" transition={zoom}>
                <motion.span layout="position" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: spacing.xs }}>
                  <motion.span variants={calm ? undefined : iconMove(item.label)} style={{ display: 'flex' }}>
                    {iconFor(item.label, modern.iconSize, color)}
                  </motion.span>
                  <span style={{ fontSize: typography.body.fontSize, fontWeight: 700 }}>{item.label}</span>
                </motion.span>
                {count > 0 && (
                  <span data-badge role="button" tabIndex={0} style={badge(color)} aria-label={explainText(item.label, count)} title={explainText(item.label, count)}
                    onClick={(e) => { e.stopPropagation(); setExplain(explain === item.label ? null : item.label) }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setExplain(explain === item.label ? null : item.label) } }}>
                    {count}
                  </span>
                )}
                {count > 0 && explain === item.label && (
                  <span data-badge role="tooltip" style={{
                    position: 'absolute', top: `calc(${spacing.xs} + ${modern.badgeSize} + ${spacing.xs})`, right: spacing.xs, zIndex: 5,
                    width: modern.bubbleWidth, boxSizing: 'border-box', padding: spacing.xs, textAlign: 'left',
                    background: colors.white, border: borders.subtle, borderRadius: borders.radius.button, boxShadow: shadows.hover,
                    color: colors.textPrimary, ...typography.tiny,
                  }}>
                    {explainText(item.label, count)}
                  </span>
                )}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* The open block: the tapped block grows to fill the screen, outline and all */}
      <AnimatePresence>
        {open && (
          <motion.div key={open.label} layoutId={`block-${open.label}`} transition={zoom} onLayoutAnimationComplete={zoomLanded}
            style={{ position: 'fixed', inset: 0, zIndex: 60, background: colors.cardBg, borderRadius: 0, boxShadow: outline(accent), overflowY: 'auto', willChange: 'transform' }}>
            <motion.div animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: modern.contentFadeSeconds }}
              style={{ minHeight: '100%', background: colors.background, pointerEvents: ready ? 'auto' : 'none' }}>
              <div style={{
                position: 'sticky', top: 0, zIndex: 2, height: modern.topBarHeight, display: 'flex', alignItems: 'center', gap: spacing.sm,
                padding: `0 ${spacing.sm}`, background: accent, color: colors.sidebarText,
              }}>
                <button type="button" aria-label="Back" onClick={close}
                  style={{ display: 'flex', border: 'none', background: 'none', cursor: 'pointer', color: colors.sidebarText, padding: spacing.xs }}>
                  <ArrowLeft size={24} />
                </button>
                <span style={{ fontWeight: 600, fontSize: typography.body.fontSize }}>{title}</span>
              </div>

              {loaded && (
                <div>
                  {open.submenu && !subPage && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs, padding: spacing.sm, maxWidth: modern.maxWidth, margin: '0 auto' }}>
                      {open.submenu.map((sub) => (
                        <button key={sub.label} type="button" onClick={() => setSubPage(sub)}
                          style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, border: borders.card, borderRadius: modern.tileRadius, background: colors.cardBg, cursor: 'pointer', fontFamily: fonts.primary, fontSize: typography.body.fontSize, color: colors.textPrimary }}>
                          {(() => { const Icon = LucideIcons[sidebarConfig[sub.label]]; return Icon ? <Icon size={24} color={accent} /> : null })()}
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {Page && <Page />}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default ModernHome
