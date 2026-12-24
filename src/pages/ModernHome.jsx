import React, { useState, useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as LucideIcons from 'lucide-react'
import { ArrowLeft } from 'lucide-react'
import { colors, spacing, typography, fonts, modern, borders } from '../designTokens'
import { menuConfig } from '../menuConfig'
import { menuFor } from '../permissions'
import { sidebarConfig } from '../sidebarConfig'
import { useImpersonation } from '../hooks/useImpersonation'
import { withProject, useAppContext } from '../components/common/PageWrapper'
import { useModernInfo } from '../components/common/ModernInfo'
import { getBlockColors, getSectionColors } from '../displayMode'
import { formatInZone } from '../utils/timeZone'
import Card from '../components/common/Card'
import ImpersonationSelector from '../components/common/ImpersonationSelector'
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

const zoom = { duration: modern.zoomSeconds, ease: modern.zoomEase }
const outline = (color) => `inset 0 0 0 ${modern.tileBorderWidth} ${color}` // framer keeps this crisp while the block scales

const ModernHome = () => {
  const { impersonatedRole } = useImpersonation()
  const { currentProject } = useAppContext()
  const info = useModernInfo(currentProject)
  // The block screen IS the dashboard, so there is no Dashboard block; Settings goes last
  const items = useMemo(() => {
    const all = menuFor(menuConfig, impersonatedRole).filter((i) => i.label !== 'Dashboard')
    return [...all.filter((i) => i.label !== 'Settings'), ...all.filter((i) => i.label === 'Settings')]
  }, [impersonatedRole])
  const [open, setOpen] = useState(null)       // the block that is open (a menu item)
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, margin: `${spacing.xs} 0 ${spacing.sm}` }}>
          <div style={{ ...typography.h2, color: colors.darkBurgundy, overflowWrap: 'anywhere', minWidth: 0 }}>
            {currentProject?.name}
          </div>
          {/* Same role switcher as the normal header (for testing what each role sees) */}
          <ImpersonationSelector />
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
          {items.map((item) => {
            const slim = item.label === 'Settings' // Settings is one slim block across the bottom
            const color = accentFor(item.label)
            const count = info.badges[item.label]
            return (
              <motion.button key={item.label} layoutId={`block-${item.label}`} type="button" onClick={() => openBlock(item)}
                style={{
                  ...tile, boxShadow: outline(color),
                  ...(slim ? { gridColumn: '1 / -1', height: modern.settingsTileHeight, flexDirection: 'row', justifyContent: 'flex-start' } : {}),
                }}
                whileTap={{ scale: 0.97 }} transition={zoom}>
                <motion.span layout="position" style={{ display: 'flex', flexDirection: slim ? 'row' : 'column', alignItems: 'center', gap: spacing.xs }}>
                  {iconFor(item.label, modern.iconSize, color)}
                  <span style={{ fontSize: typography.body.fontSize, fontWeight: 700 }}>{item.label}</span>
                </motion.span>
                {count > 0 && <span style={badge(color)} aria-label={`${count} new`}>{count}</span>}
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
