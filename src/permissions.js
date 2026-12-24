// WHO CAN DO WHAT - the one place to read and change it.
//
// Each row is an area of the site (the same names as the menu). Each column is a role.
// The level says how far that role can go in that area:
//   none    = the area is hidden from the menu
//   see     = can open it and look
//   add     = can look and add things of their own (e.g. ask for an item)
//   manage  = can do everything (add, edit, delete for everyone)
//
// Extra rule, not in this table: people chosen as "in charge" of an Equipment
// section can manage the items in that section (see EquipmentPage.jsx).

export const ROLES = ['cast', 'crew', 'project_manager', 'project_creator']
const LEVELS = ['none', 'see', 'add', 'manage'] // from least to most

//                      cast      crew      project_manager  project_creator
export const permissions = {
  dashboard:      { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  projects:       { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' }, // Project Selector, settings, archive
  cast_crew:      { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  characters:     { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  script:         { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  rehearsals:     { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' }, // Stage Directions, director notes
  calendars:      { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  communications: { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  resources:      { cast: 'see', crew: 'see', project_manager: 'manage', project_creator: 'manage' },
  equipment:      { cast: 'add', crew: 'add', project_manager: 'manage', project_creator: 'manage' },
  settings:       { cast: 'add', crew: 'add', project_manager: 'add', project_creator: 'add' },      // your own profile
}

// can('crew', 'equipment', 'add') -> true
export const can = (role, area, level) => {
  const have = permissions[area]?.[role] || 'none'
  return LEVELS.indexOf(have) >= LEVELS.indexOf(level)
}

// The menu without the areas this role cannot see (a main item with every sub-item hidden goes too)
export const menuFor = (menu, role) =>
  menu
    .map((item) => (item.submenu ? { ...item, submenu: item.submenu.filter((sub) => can(role, sub.area || item.area, 'see')) } : item))
    .filter((item) => (item.submenu ? item.submenu.length > 0 : can(role, item.area, 'see')))
