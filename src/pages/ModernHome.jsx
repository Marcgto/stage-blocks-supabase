import React, { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as LucideIcons from 'lucide-react'
import { ArrowLeft } from 'lucide-react'
import { colors, spacing, typography, fonts, modern, borders } from '../designTokens'
import { menuConfig } from '../menuConfig'
import { menuFor } from '../permissions'
import { sidebarConfig } from '../sidebarConfig'
import { getBlockColors } from '../displayMode'
import { useImpersonation } from '../hooks/useImpersonation'
import { withProject, useAppContext } from '../components/common/PageWrapper'
import { blockPreviews } from '../components/common/BlockPreviews'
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

// PROTOTYPE of the "modern" phone layout: same data, same pages, same permissions;
// only the outer shell differs (a home screen of blocks, each zooming open to full screen).
// Reached at /modern. Pages that jump to another address (e.g. a Dashboard card's button)
// leave the prototype and land in the normal layout.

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

const iconFor = (label, size) => {
  const Icon = LucideIcons[sidebarConfig[label]]
  return Icon ? <Icon size={size} color={colors.sidebarText} /> : null
}

const ModernHome = () => {
  const { impersonatedRole } = useImpersonation()
  const { currentProject } = useAppContext()
  // The block screen IS the dashboard, so there is no Dashboard block; Settings goes last
  const items = useMemo(() => {
    const all = menuFor(menuConfig, impersonatedRole).filter((i) => i.label !== 'Dashboard')
    return [...all.filter((i) => i.label !== 'Settings'), ...all.filter((i) => i.label === 'Settings')]
  }, [impersonatedRole])
  const [open, setOpen] = useState(null)       // the block that is open (a menu item)
  const [subPage, setSubPage] = useState(null) // for blocks with a list of pages: the page picked

  // The phone's back gesture closes what is open instead of leaving the app
  useEffect(() => {
    const onBack = () => { setOpen(null); setSubPage(null) }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  const openBlock = (item) => {
    window.history.pushState({ modern: item.label }, '')
    setSubPage(null)
    setOpen(item)
  }
  const close = () => window.history.back()

  const shownPath = open ? (open.submenu ? subPage?.path : open.path) : null
  const Page = shownPath ? PAGES[shownPath] : null
  const title = open ? (open.submenu && subPage ? subPage.label : open.label) : ''

  const perSection = getBlockColors() === 'sections'
  const blockColor = (label) => (perSection && modern.sectionColors[label]) || colors.sidebarBg

  const tile = {
    display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', gap: spacing.xs, overflow: 'hidden',
    height: modern.tileHeight, padding: spacing.sm, border: 'none', cursor: 'pointer', textAlign: 'left',
    background: colors.sidebarBg, color: colors.sidebarText, fontFamily: fonts.primary, borderRadius: modern.tileRadius,
  }

  return (
    <div style={{ minHeight: '100vh', background: colors.background, fontFamily: fonts.primary }}>
      <div style={{ maxWidth: modern.maxWidth, margin: '0 auto', padding: spacing.sm }}>
        <div style={{ color: colors.textMuted, ...typography.small, margin: `${spacing.xs} 0 ${spacing.sm}` }}>
          {open === null && 'Tap a block to open it'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${modern.columns}, minmax(0, 1fr))`, gap: modern.gap }}>
          {items.map((item) => {
            const Preview = blockPreviews[item.label]
            const slim = item.label === 'Settings' // Settings is one slim block across the bottom
            return (
              <motion.button key={item.label} layoutId={`block-${item.label}`} type="button" onClick={() => openBlock(item)}
                style={{
                  ...tile, background: blockColor(item.label), minWidth: 0,
                  ...(slim ? { gridColumn: '1 / -1', height: modern.settingsTileHeight, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: spacing.sm } : {}),
                }}
                whileTap={{ scale: 0.97 }} transition={{ duration: modern.zoomSeconds }}>
                <motion.span layout="position" style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, width: '100%' }}>
                  <span style={{ display: 'flex', flexShrink: 0 }}>{iconFor(item.label, modern.iconSize)}</span>
                  <span style={{ fontSize: typography.small.fontSize, fontWeight: 700, minWidth: 0 }}>{item.label}</span>
                </motion.span>
                {Preview && currentProject && (
                  <motion.span layout="position" style={{ display: 'flex', width: '100%', minWidth: 0 }}>
                    <Preview currentProject={currentProject} />
                  </motion.span>
                )}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* The open block: the tapped square grows to fill the screen */}
      <AnimatePresence>
        {open && (
          <motion.div key={open.label} layoutId={`block-${open.label}`} transition={{ duration: modern.zoomSeconds }}
            style={{ position: 'fixed', inset: 0, zIndex: 60, background: colors.background, borderRadius: 0, overflowY: 'auto' }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.25, delay: modern.zoomSeconds * 0.6 }}>
              <div style={{
                position: 'sticky', top: 0, zIndex: 2, height: modern.topBarHeight, display: 'flex', alignItems: 'center', gap: spacing.sm,
                padding: `0 ${spacing.sm}`, background: colors.sidebarBg, color: colors.sidebarText,
              }}>
                <button type="button" aria-label="Back" onClick={close}
                  style={{ display: 'flex', border: 'none', background: 'none', cursor: 'pointer', color: colors.sidebarText, padding: spacing.xs }}>
                  <ArrowLeft size={24} />
                </button>
                <span style={{ fontWeight: 600, fontSize: typography.body.fontSize }}>{title}</span>
              </div>

              {open.submenu && !subPage && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs, padding: spacing.sm, maxWidth: modern.maxWidth, margin: '0 auto' }}>
                  {open.submenu.map((sub) => (
                    <button key={sub.label} type="button" onClick={() => setSubPage(sub)}
                      style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, border: borders.card, borderRadius: modern.tileRadius, background: colors.cardBg, cursor: 'pointer', fontFamily: fonts.primary, fontSize: typography.body.fontSize, color: colors.textPrimary }}>
                      {(() => { const Icon = LucideIcons[sidebarConfig[sub.label]]; return Icon ? <Icon size={24} color={colors.button} /> : null })()}
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}
              {Page && <Page />}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default ModernHome
