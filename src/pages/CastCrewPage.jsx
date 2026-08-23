import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { colors, cards, spacing, typography } from '../designTokens'
import Card from '../components/common/Card'
import CardHeader from '../components/common/CardHeader'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import CreateUserForm from '../components/common/CreateUserForm'
import ItemRow from '../components/common/ItemRow'
import PageTemplate from '../components/layout/PageTemplate'
import { supabase } from '../lib/supabase'

const CastCrewPage = ({ currentProject }) => {
  const navigate = useNavigate()
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingMember, setEditingMember] = useState(null)
  const [sendAllConfirmOpen, setSendAllConfirmOpen] = useState(false)

  const isMobile = windowWidth < 1024

  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (currentProject) {
      fetchMembers()
    } else {
      setLoading(false)
    }
  }, [currentProject])

  const fetchMembers = async () => {
    try {
      setLoading(true)
      const { data, error: fetchError } = await supabase
        .from('project_members')
        .select('*')
        .eq('project_id', currentProject.id)
        .order('created_at', { ascending: false })

      if (fetchError) throw fetchError
      setMembers(data || [])
      setError('')
    } catch (err) {
      console.error('Error fetching members:', err)
      setError('Failed to load members')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSuccess = async (newMember) => {
    setIsCreateModalOpen(false)
    await fetchMembers()
    setSuccess('Member added successfully!')
    setTimeout(() => setSuccess(''), 3000)
  }

  const handleEditClick = (member) => {
    setEditingMember(member)
    setIsEditModalOpen(true)
  }

  const handleEditSuccess = async (updatedMember, action) => {
    setIsEditModalOpen(false)
    setEditingMember(null)
    await fetchMembers()
    if (action === 'deleted') {
      setSuccess('Member removed successfully!')
    } else {
      setSuccess('Member updated successfully!')
    }
    setTimeout(() => setSuccess(''), 3000)
  }

  const handleSendAllInvites = async () => {
    try {
      setLoading(true)

      // Get all members with status 'not_invited' or 'invite_pending'
      const membersToInvite = members.filter(m => 
        m.status === 'not_invited' || m.status === 'invite_pending'
      )

      if (membersToInvite.length === 0) {
        setError('All members who can be invited have already been invited or have joined')
        setTimeout(() => setError(''), 3000)
        setSendAllConfirmOpen(false)
        return
      }

      // Update each member: status = accepted, invited_at and accepted_at = now
      const now = new Date().toISOString()
      const updatePromises = membersToInvite.map(member =>
        supabase
          .from('project_members')
          .update({
            status: 'accepted',
            invited_at: now,
            accepted_at: now,
          })
          .eq('id', member.id)
      )

      await Promise.all(updatePromises)

      setSendAllConfirmOpen(false)
      await fetchMembers()
      setSuccess(`Invitations sent to ${membersToInvite.length} member${membersToInvite.length > 1 ? 's' : ''}!`)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error('Error sending invites:', err)
      setError('Failed to send invitations')
    } finally {
      setLoading(false)
    }
  }

  // Helper: Get role chips display
  const getRoleChips = (member) => {
    const chips = []

    if (member.tags?.includes('cast')) {
      chips.push({ label: 'Cast', key: 'cast' })
    }

    member.tags?.forEach(tag => {
      if (tag.startsWith('crew:')) {
        const role = tag.replace('crew:', '')
        chips.push({ label: `Crew: ${role}`, key: `crew-${role}` })
      }
    })

    if (member.tags?.includes('project_manager')) {
      chips.push({ label: 'Project Manager', key: 'pm' })
    }

    return chips
  }

  // Helper: Get name chip color
  const getNameChipColor = (member) => {
    if (member.tags?.includes('cast') && member.cast_color) {
      return member.cast_color
    }
    if (member.tags?.some(t => t.startsWith('crew:'))) {
      return '#5A2020' // Burgundy for crew
    }
    if (member.tags?.includes('project_manager')) {
      return '#000000' // Black for PM
    }
    return colors.textMuted
  }

  // Helper: Get status color
  const getStatusColor = (status) => {
    switch (status) {
      case 'invite_pending':
        return '#4B8FDC' // Blue
      case 'accepted':
        return '#3FA896' // Green/Teal
      case 'declined':
        return '#DC4B4B' // Red
      default:
        return colors.textMuted
    }
  }

  // Helper: Get status label
  const getStatusLabel = (status) => {
    switch (status) {
      case 'invite_pending':
        return 'Invited'
      case 'accepted':
        return 'Joined'
      case 'declined':
        return 'Refused'
      default:
        return 'Not Invited'
    }
  }

  // Filter members by cast/crew
  const castMembers = members.filter(m => m.tags?.includes('cast'))
  const crewMembers = members.filter(m => m.tags?.some(t => t.startsWith('crew:')))

  if (!currentProject) {
    return (
      <PageTemplate errorMessage="No project loaded. Go to Projects to load one." />
    )
  }

  return (
    <PageTemplate 
      errorMessage={error}
      successMessage={success}
      isLoading={loading}
    >
      {/* Add Member Button */}
      <div style={{ marginBottom: cards.gapBetween }}>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          Add Member
        </Button>
      </div>

      {/* Create Member Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Add Team Member"
      >
        <CreateUserForm
          currentProject={currentProject}
          onSuccess={handleCreateSuccess}
          onCancel={() => setIsCreateModalOpen(false)}
        />
      </Modal>

      {/* Edit Member Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setEditingMember(null)
        }}
        title="Edit Member"
      >
        <CreateUserForm
          currentProject={currentProject}
          editingMember={editingMember}
          onSuccess={handleEditSuccess}
          onCancel={() => {
            setIsEditModalOpen(false)
            setEditingMember(null)
          }}
        />
      </Modal>

      {/* Send All Invitations Confirmation Modal */}
      <Modal
        isOpen={sendAllConfirmOpen}
        onClose={() => setSendAllConfirmOpen(false)}
        title="Send Invitations to All"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: cards.content.elementGap }}>
          <p style={{ color: colors.textPrimary, margin: 0 }}>
            Send invitations to all members who have not yet joined?
          </p>
          <div style={{ display: 'flex', gap: cards.content.elementGap, justifyContent: 'flex-end' }}>
            <Button
              variant="secondary"
              onClick={() => setSendAllConfirmOpen(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendAllInvites}
              disabled={loading}
            >
              {loading ? 'Sending...' : 'Send Invitations'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cast Members Card */}
      <Card style={{ marginBottom: cards.gapBetween }}>
        {/* Card Header with Title and Send All Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: cards.content.elementGap }}>
          <CardHeader title="Cast Members" />
          <Button
            size="small"
            onClick={() => setSendAllConfirmOpen(true)}
            disabled={loading || members.length === 0}
          >
            Send Invitations to All
          </Button>
        </div>

        {/* Member List */}
        {castMembers.length === 0 ? (
          <p style={{ color: colors.textMuted, margin: 0 }}>No cast members yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            {castMembers.map(member => {
              const nameChipColor = getNameChipColor(member)

              return (
                <ItemRow
                  key={member.id}
                  onClick={() => handleEditClick(member)}
                >
                  {/* Name Chip */}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: `${spacing.xs} ${spacing.sm}`,
                      backgroundColor: nameChipColor,
                      color: colors.white,
                      borderRadius: '16px',
                      fontWeight: 600,
                      fontSize: '14px',
                    }}
                  >
                    {member.name}
                  </div>
                </ItemRow>
              )
            })}
          </div>
        )}
      </Card>

      {/* Crew Members Card */}
      <Card style={{ marginBottom: cards.gapBetween }}>
        {/* Card Header with Title and Send All Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: cards.content.elementGap }}>
          <CardHeader title="Crew Members" />
          <Button
            size="small"
            onClick={() => setSendAllConfirmOpen(true)}
            disabled={loading || members.length === 0}
          >
            Send Invitations to All
          </Button>
        </div>

        {/* Member List */}
        {crewMembers.length === 0 ? (
          <p style={{ color: colors.textMuted, margin: 0 }}>No crew members yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            {crewMembers.map(member => {
              const nameChipColor = getNameChipColor(member)
              // Get only crew roles (no Cast or PM chips)
              const crewRoles_display = member.tags
                ?.filter(tag => tag.startsWith('crew:'))
                .map(tag => tag.replace('crew:', '')) || []

              return (
                <ItemRow
                  key={member.id}
                  onClick={() => handleEditClick(member)}
                >
                  {/* Crew Members - Name + Crew Roles on same line */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
                    {/* Name Chip */}
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: `${spacing.xs} ${spacing.sm}`,
                        backgroundColor: nameChipColor,
                        color: colors.white,
                        borderRadius: '16px',
                        fontWeight: 600,
                        fontSize: '14px',
                      }}
                    >
                      {member.name}
                    </div>

                    {/* Crew Role Chips (no "Crew: " prefix) */}
                    {crewRoles_display.map(role => (
                      <div
                        key={role}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: `${spacing.xs} ${spacing.sm}`,
                          backgroundColor: '#656565',
                          color: colors.white,
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: 500,
                        }}
                      >
                        {role}
                      </div>
                    ))}
                  </div>
                </ItemRow>
              )
            })}
          </div>
        )}
      </Card>
    </PageTemplate>
  )
}

export default CastCrewPage