import { useState, useEffect } from 'react'
import { can } from '../permissions'
import { useAppContext } from '../components/common/PageWrapper'

// Event fired when the role changes, so every component using this hook updates at once
const ROLE_CHANGE_EVENT = 'impersonatedRoleChange'

export const useImpersonation = () => {
  const { myRole } = useAppContext() // the role this login really has (until a role is picked in the header)
  const [pickedRole, setRoleState] = useState(() => {
    // Load from localStorage on mount (null = nobody picked a role in the header shield)
    if (typeof window !== 'undefined') return localStorage.getItem('impersonatedRole')
    return null
  })
  const impersonatedRole = pickedRole || myRole || 'cast'

  // Save to localStorage and tell every other component using this hook
  const setImpersonatedRole = (role) => {
    localStorage.setItem('impersonatedRole', role)
    setRoleState(role)
    window.dispatchEvent(new CustomEvent(ROLE_CHANGE_EVENT, { detail: role }))
  }

  // Listen for role changes made elsewhere (e.g. the header selector)
  useEffect(() => {
    const handleRoleChange = (e) => setRoleState(e.detail)
    window.addEventListener(ROLE_CHANGE_EVENT, handleRoleChange)
    return () => window.removeEventListener(ROLE_CHANGE_EVENT, handleRoleChange)
  }, [])

  // Every answer comes from the table in src/permissions.js
  const allowed = (area, level) => can(impersonatedRole, area, level)
  const canAddDirectorNotes = allowed('rehearsals', 'manage')
  const canEditProjectSettings = allowed('projects', 'manage')
  const canInviteMembers = allowed('cast_crew', 'manage')
  const canDeleteOthersNotes = allowed('rehearsals', 'manage')
  const canEditCalendar = allowed('calendars', 'manage')
  const canManageCommunications = allowed('communications', 'manage')
  const canManageResources = allowed('resources', 'manage')
  const canManageEquipment = allowed('equipment', 'manage')

  return {
    impersonatedRole,
    allowed, // allowed('equipment', 'add') -> true / false
    canManageEquipment,
    canManageResources,
    canManageCommunications,
    setImpersonatedRole,
    canAddDirectorNotes,
    canEditProjectSettings,
    canInviteMembers,
    canDeleteOthersNotes,
    canEditCalendar,
  }
}