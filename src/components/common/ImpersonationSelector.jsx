import React from 'react'
import { useImpersonation } from '../../hooks/useImpersonation'
import { ShieldUser } from 'lucide-react'
import { colors, spacing, headerButton } from '../../designTokens'

const ImpersonationSelector = ({ isMobile = false }) => {
  const { impersonatedRole, setImpersonatedRole } = useImpersonation()
  const [isOpen, setIsOpen] = React.useState(false)

  const roles = [
    { value: 'cast', label: 'Cast Member' },
    { value: 'crew', label: 'Crew Member' },
    { value: 'project_manager', label: 'Project Manager' },
    { value: 'project_creator', label: 'Project Creator' },
  ]

  const currentRoleLabel = roles.find(r => r.value === impersonatedRole)?.label || 'Cast Member'
  
  // Color logic: white on mobile, burgundy on desktop
  const buttonColor = isMobile ? colors.white : colors.sidebarBg

  const handleSelectRole = (role) => {
    setImpersonatedRole(role)
    setIsOpen(false)
  }

  return (
    <div style={{ position: 'relative' }}>
      {/* Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: buttonColor,
          padding: isMobile ? headerButton.paddingMobile : headerButton.paddingDesktop,
          transition: 'opacity 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
        onMouseEnter={(e) => e.currentTarget.style.opacity = '0.6'}
        onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
        title={`Impersonating: ${currentRoleLabel}`}
      >
        <ShieldUser size={headerButton.iconSize} color={buttonColor} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            right: '0',
            marginTop: '8px',
            backgroundColor: colors.white,
            border: `1px solid ${colors.sidebarBg}`,
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            zIndex: 1000,
            minWidth: '180px',
          }}
        >
          {roles.map((role) => (
            <button
              key={role.value}
              onClick={() => handleSelectRole(role.value)}
              style={{
                display: 'block',
                width: '100%',
                padding: `${spacing.sm} ${spacing.md}`,
                backgroundColor: impersonatedRole === role.value ? '#F0F0F0' : 'transparent',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
                fontSize: '14px',
                color: impersonatedRole === role.value ? colors.sidebarBg : colors.textPrimary,
                fontWeight: impersonatedRole === role.value ? 600 : 400,
                transition: 'background-color 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#F5F5F5'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = impersonatedRole === role.value ? '#F0F0F0' : 'transparent'
              }}
            >
              {role.label}
              {impersonatedRole === role.value && ' ✓'}
            </button>
          ))}
        </div>
      )}

      {/* Overlay to close dropdown when clicking outside */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 999,
          }}
        />
      )}
    </div>
  )
}

export default ImpersonationSelector