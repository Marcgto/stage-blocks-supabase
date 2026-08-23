import React from 'react'
import { colors } from '../../designTokens'

const ItemRow = ({
  children,
  onClick,
  disabled = false,
  className = '',
  style = {},
  ...props
}) => {
  return (
    <div
      onClick={!disabled ? onClick : undefined}
      style={{
        padding: '4px',
        backgroundColor: colors.white,
        border: `1px solid ${colors.textMuted}`,
        borderRadius: '4px',
        cursor: disabled ? 'default' : 'pointer',
        transition: 'all 0.2s',
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          e.currentTarget.style.backgroundColor = '#FAFAFA'
          e.currentTarget.style.borderColor = colors.button
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          e.currentTarget.style.backgroundColor = colors.white
          e.currentTarget.style.borderColor = colors.textMuted
        }
      }}
      className={className}
      {...props}
    >
      {children}
    </div>
  )
}

export default ItemRow