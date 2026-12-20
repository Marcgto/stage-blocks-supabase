import { useState, useEffect } from 'react'

// Event fired when the role changes, so every component using this hook updates at once
const ROLE_CHANGE_EVENT = 'impersonatedRoleChange'

export const useImpersonation = () => {
  const [impersonatedRole, setRoleState] = useState(() => {
    // Load from localStorage on mount
    if (typeof window !== 'undefined') {
      return localStorage.getItem('impersonatedRole') || 'cast'
    }
    return 'cast'
  })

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

  // Permission booleans based on role
  const canAddDirectorNotes = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'
  const canEditProjectSettings = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'
  const canInviteMembers = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'
  const canDeleteOthersNotes = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'
  const canEditCalendar = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'

  const canManageCommunications = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'

  const canManageResources = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'

  const canManageEquipment = impersonatedRole === 'project_manager' || impersonatedRole === 'project_creator'

  return {
    impersonatedRole,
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