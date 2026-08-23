import React from 'react'
import { colors, cards, spacing } from '../../designTokens'

const CardHeader = ({ title, children }) => {
  return (
    <div style={{ marginBottom: cards.content.titleMarginBottom }}>
      {/* Title */}
      {title && (
        <h2 style={{
          color: '#656565',
          margin: 0,
          marginBottom: children ? spacing.sm : 0,
          fontSize: '24px',
          fontWeight: 600,
        }}>
          {title}
        </h2>
      )}
      {children}
    </div>
  )
}

export default CardHeader