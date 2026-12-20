// Menu configuration - single source of truth for all navigation
// Structure: { label, path, submenu: [] }

export const menuConfig = [
  { label: 'Dashboard', path: '/dashboard' },
  {
    label: 'Projects',
    path: '/projects',
    submenu: [
      { label: 'Project Selector', path: '/projects' },
      { label: 'Cast & Crew', path: '/cast-crew' },
      { label: 'Characters', path: '/characters' },
      { label: 'Script', path: '/script' },
    ],
  },
  // One page: Stage Directions (rehearsal dates are in Calendars)
  { label: 'Rehearsals', path: '/stage-directions', hideSubHeader: true },
  // One shared calendar page (the "Show" panel filters Rehearsal / Production / Community).
  // hideSubHeader: nothing to switch between, so the sub-header bar is not shown.
  { label: 'Calendars', path: '/calendars', hideSubHeader: true },
  // One page: messages from the project managers (no subsections)
  { label: 'Communications', path: '/communications', hideSubHeader: true },
  // Links to shared drives, group chats, etc.
  { label: 'Resources', path: '/resources', hideSubHeader: true },
  {
    label: 'Show Cues',
    path: '/show-cues',
    submenu: [
      { label: 'Sound', path: '/show-cues/sound' },
      { label: 'Music', path: '/show-cues/music' },
      { label: 'Microphones', path: '/show-cues/microphones' },
      { label: 'Lighting', path: '/show-cues/lighting' },
      { label: 'Cue Setup', path: '/show-cues/setup' },
    ],
  },
  // One page: costumes, props and gear
  { label: 'Equipment', path: '/equipment', hideSubHeader: true },
  { label: 'Settings', path: '/profile' },
]

// Helper function to find which menu section a path belongs to
export const getMenuSectionForPath = (pathname) => {
  for (const item of menuConfig) {
    if (item.submenu) {
      const submenuItem = item.submenu.find(sub => pathname.includes(sub.path.split('/')[1]))
      if (submenuItem || pathname.includes(item.path.split('/')[1])) {
        return item.label
      }
    } else if (pathname.includes(item.path.split('/')[1])) {
      return item.label
    }
  }
  return null
}