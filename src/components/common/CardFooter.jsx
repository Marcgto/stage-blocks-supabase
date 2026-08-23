import React from 'react'
import { cards } from '../../designTokens'

const CardFooter = ({ children }) => {
  return (
    <div style={{ display: 'flex', gap: '6px', marginTop: cards.content.elementGap }}>
      {children}
    </div>
  )
}

export default CardFooter