// Menu configuration - single source of truth for all navigation
// Structure: { label, path, area, submenu: [] }
// "area" is the row of the permissions table in src/permissions.js that decides who sees the item.

export const menuConfig = [
  { label: 'Dashboard', path: '/dashboard', area: 'dashboard' },
  {
    label: 'Projects',
    path: '/projects',
    submenu: [
      { label: 'Project Selector', path: '/projects', area: 'projects' },
      { label: 'Cast & Crew', path: '/cast-crew', area: 'cast_crew' },
      { label: 'Characters', path: '/characters', area: 'characters' },
      { label: 'Script', path: '/script', area: 'script' },
    ],
  },
  // One page: Stage Directions (rehearsal dates are in Calendars)
  { label: 'Rehearsals', path: '/stage-directions', area: 'rehearsals', hideSubHeader: true },
  // One shared calendar page (the "Show" panel filters Rehearsal / Production / Community).
  // hideSubHeader: nothing to switch between, so the sub-header bar is not shown.
  { label: 'Calendars', path: '/calendars', area: 'calendars', hideSubHeader: true },
  // One page: messages from the project managers (no subsections)
  { label: 'Communications', path: '/communications', area: 'communications', hideSubHeader: true },
  // Links to shared drives, group chats, etc.
  { label: 'Resources', path: '/resources', area: 'resources', hideSubHeader: true },
  // Show Cues is parked for now (pages and routes are kept; to bring it back, restore this entry):
  // { label: 'Show Cues', path: '/show-cues', submenu: [Sound, Music, Microphones, Lighting, Cue Setup] }
  // One page: costumes, props and gear
  { label: 'Equipment', path: '/equipment', area: 'equipment', hideSubHeader: true },
  { label: 'Settings', path: '/profile', area: 'settings' },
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
