import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { colors, spacing, typography } from '../designTokens'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import { ToggleChip } from '../components/common/CreateEventForm'
import { getDisplayMode, setDisplayMode, isPhoneScreen, getBlockColors, setBlockColors } from '../displayMode'
import { supabase } from '../lib/supabase'

const ProfileSettingsPage = () => {
  const navigate = useNavigate()
  const [displayMode, setMode] = useState(getDisplayMode())
  const [blockColors, setColors] = useState(getBlockColors())
  const chooseColors = (mode) => { setBlockColors(mode); setColors(mode) }
  const chooseDisplay = (mode) => {
    setDisplayMode(mode)
    setMode(mode)
    // Switch right away: Modern goes to the block home screen (phones only), Normal to the Dashboard
    if (mode === 'modern' && isPhoneScreen()) navigate('/modern')
    if (mode === 'normal') navigate('/dashboard')
  }
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadUser()
  }, [])

  const loadUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)
    } catch (err) {
      console.error('Error loading user:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: colors.textMuted }}>
        Loading...
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '2rem 1rem' }}>
        <h1 style={{ ...typography.h1, color: colors.textPrimary, marginBottom: spacing.lg }}>
          Profile Settings
        </h1>

        <Card style={{ marginBottom: spacing.md }}>
          <h2 style={{ ...typography.h2, color: colors.textPrimary, marginBottom: spacing.xs }}>
            Display
          </h2>
          <p style={{ ...typography.small, color: colors.textMuted, marginBottom: spacing.sm }}>
            Modern shows your sections as blocks on the home screen of your phone. Normal keeps the sidebar.
            Modern only shows on phone-sized screens. This choice is saved on this device only.
          </p>
          <div style={{ display: 'flex', gap: spacing.xs }}>
            <ToggleChip label="Normal" selected={displayMode === 'normal'} onClick={() => chooseDisplay('normal')} />
            <ToggleChip label="Modern" selected={displayMode === 'modern'} onClick={() => chooseDisplay('modern')} />
          </div>
          <p style={{ ...typography.small, color: colors.textMuted, margin: `${spacing.md} 0 ${spacing.sm}` }}>
            Block colors (Modern only): one color for every block, or a different color for each section.
          </p>
          <div style={{ display: 'flex', gap: spacing.xs }}>
            <ToggleChip label="One color" selected={blockColors === 'one'} onClick={() => chooseColors('one')} />
            <ToggleChip label="Per section" selected={blockColors === 'sections'} onClick={() => chooseColors('sections')} />
          </div>
        </Card>

        <Card>
          <h2 style={{ ...typography.h2, color: colors.textPrimary, marginBottom: spacing.md }}>
            Account Information
          </h2>
          <div style={{ marginBottom: spacing.lg }}>
            <p style={{ ...typography.small, color: colors.textMuted }}>Email:</p>
            <p style={{ ...typography.body, color: colors.textPrimary }}>{user?.email || 'N/A'}</p>
          </div>
          <Button
            variant="danger"
            onClick={handleLogout}
          >
            Logout
          </Button>
        </Card>
      </div>
    )
  }

export default ProfileSettingsPage