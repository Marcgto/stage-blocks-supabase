import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { menuConfig } from '../../menuConfig'
import { colors, fonts, spacing } from '../../designTokens'

export default function SubHeader() {
  const location = useLocation()
  const navigate = useNavigate()
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024)

  React.useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const isMobile = windowWidth < 1024

  // Find active menu based on URL, not context state
  const currentPath = location.pathname
  const activeMenu = menuConfig.find(menu => {
    // Check if it's a direct match (e.g., /dashboard or /profile)
    if (menu.path === currentPath) {
      return true
    }
    
    // Check if any submenu matches this path
    if (menu.submenu) {
      return menu.submenu.some(sub => 
        sub.path === currentPath || currentPath.startsWith(sub.path)
      )
    }
    
    return false
  })

  // Sections with nothing to switch between can turn it off (hideSubHeader in menuConfig)
  if (activeMenu?.hideSubHeader) return null

  return (
    <div
      style={{
        backgroundColor: colors.background,
        display: 'flex',
        alignItems: 'center',
        paddingLeft: isMobile ? spacing.sm : spacing.lg,
        paddingRight: spacing.lg,
        paddingTop: '0.25rem',
        paddingBottom: '0.25rem',
      }}
    >
      {/* Render tabs based on URL-detected menu */}
      {activeMenu ? (
        <div style={{ display: 'flex', gap: isMobile ? spacing.md : spacing.lg, alignItems: 'center' }}>
          {activeMenu.submenu && activeMenu.submenu.length > 0 ? (
            // Show submenus if they exist
            activeMenu.submenu.map((submenu) => {
              const isActive = currentPath === submenu.path || currentPath.startsWith(submenu.path)

              return (
                <button
                  key={submenu.label}
                  onClick={() => navigate(submenu.path)}
                  style={{
                    backgroundColor: 'transparent',
                    border: 'none',
                    padding: `${spacing.sm} 0`,
                    fontSize: '15px',
                    fontFamily: fonts.primary,
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? colors.subheaderTextActive : colors.subheaderTextInactive,
                    cursor: 'pointer',
                    borderBottom: isActive ? `2px solid ${colors.subheaderBorder}` : '2px solid transparent',
                    transition: 'all 0.2s ease',
                    marginBottom: '-1px',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.target.style.color = colors.subheaderTextActive
                      e.target.style.borderBottom = `2px solid ${colors.subheaderBorder}`
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.target.style.color = colors.subheaderTextInactive
                      e.target.style.borderBottom = '2px solid transparent'
                    }
                  }}
                >
                  {submenu.label}
                </button>
              )
            })
          ) : (
            // Show just the menu name if no submenus
            <span
              style={{
                padding: `${spacing.sm} 0`,
                fontSize: '15px',
                fontFamily: fonts.primary,
                fontWeight: 400,
                color: colors.subheaderTextActive,
                borderBottom: `2px solid ${colors.subheaderBorder}`,
              }}
            >
              {activeMenu.label}
            </span>
          )}
        </div>
      ) : null}
    </div>
  )
}