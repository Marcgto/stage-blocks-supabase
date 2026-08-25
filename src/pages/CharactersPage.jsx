import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { colors, cards, spacing, typography } from '../designTokens'
import Card from '../components/common/Card'
import CardHeader from '../components/common/CardHeader'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import CreateCharacterForm from '../components/common/CreateCharacterForm'
import ItemRow from '../components/common/ItemRow'
import PageTemplate from '../components/layout/PageTemplate'
import { supabase } from '../lib/supabase'

const CharactersPage = ({ currentProject }) => {
  const navigate = useNavigate()
  const [characters, setCharacters] = useState([])
  const [castMembers, setCastMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingCharacter, setEditingCharacter] = useState(null)

  useEffect(() => {
    if (currentProject) {
      fetchCharactersAndActors()
    } else {
      setLoading(false)
    }
  }, [currentProject])

  const fetchCharactersAndActors = async () => {
    try {
      setLoading(true)
      setError('')

      // Fetch all characters for this project
      const { data: charactersData, error: charactersError } = await supabase
        .from('characters')
        .select('*')
        .eq('project_id', currentProject.id)
        .order('created_at', { ascending: false })

      if (charactersError) throw charactersError

      // Fetch all project members for this project
      const { data: membersData, error: membersError } = await supabase
        .from('project_members')
        .select('*')
        .eq('project_id', currentProject.id)

      if (membersError) throw membersError

      // Filter cast members (tags is JSON array, look for "cast" element)
      const castMembersFiltered = (membersData || []).filter(member => {
        if (!member.tags) return false
        // tags is stored as JSON array string like ["cast"] or ["cast","crew:director"]
        try {
          const tagsArray = Array.isArray(member.tags) ? member.tags : JSON.parse(member.tags)
          return tagsArray.includes('cast')
        } catch (e) {
          // If parse fails, fall back to string search
          const tagsStr = typeof member.tags === 'string' ? member.tags : ''
          return tagsStr.includes('"cast"')
        }
      })
      
      console.log(`🎭 Found ${castMembersFiltered.length} cast members out of ${membersData?.length || 0} total members`)

      setCharacters(charactersData || [])
      setCastMembers(castMembersFiltered)
    } catch (err) {
      console.error('Error fetching characters:', err)
      // Only show error if it's a real error, not just empty state
      if (err.message && err.message !== 'No rows found') {
        setError('Failed to load characters')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSuccess = async (newCharacter) => {
    setIsCreateModalOpen(false)
    await fetchCharactersAndActors()
    setSuccess('Character added successfully!')
    setTimeout(() => setSuccess(''), 3000)
  }

  const handleEditClick = (character) => {
    setEditingCharacter(character)
    setIsEditModalOpen(true)
  }

  const handleEditSuccess = async (updatedCharacter, action) => {
    setIsEditModalOpen(false)
    setEditingCharacter(null)
    await fetchCharactersAndActors()
    if (action === 'deleted') {
      setSuccess('Character removed successfully!')
    } else {
      setSuccess('Character updated successfully!')
    }
    setTimeout(() => setSuccess(''), 3000)
  }

  if (!currentProject) {
    return (
      <PageTemplate errorMessage="No project loaded. Go to Projects to load one." />
    )
  }

  return (
    <PageTemplate 
      errorMessage={error && characters.length > 0 ? error : ''}
      successMessage={success}
      isLoading={loading}
    >
      {/* Add Character Button */}
      <div style={{ marginBottom: cards.gapBetween }}>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          Add Character
        </Button>
      </div>

      {/* Create Character Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Add Character"
      >
        <CreateCharacterForm
          currentProject={currentProject}
          castMembers={castMembers}
          onSuccess={handleCreateSuccess}
          onCancel={() => setIsCreateModalOpen(false)}
        />
      </Modal>

      {/* Edit Character Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setEditingCharacter(null)
        }}
        title="Edit Character"
      >
        <CreateCharacterForm
          currentProject={currentProject}
          editingCharacter={editingCharacter}
          castMembers={castMembers}
          onSuccess={handleEditSuccess}
          onCancel={() => {
            setIsEditModalOpen(false)
            setEditingCharacter(null)
          }}
        />
      </Modal>

      {/* Characters Card */}
      <Card>
        <CardHeader title="Characters" />

        {/* Character List */}
        {characters.length === 0 ? (
          <p style={{ color: colors.textMuted, margin: 0 }}>No characters yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            {characters.map(character => {
              const assignedActors = character.assigned_actors || []

              return (
                <ItemRow
                  key={character.id}
                  onClick={() => handleEditClick(character)}
                >
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {/* Character Name + Assigned Actors (same line on desktop, wrap on mobile) */}
                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'flex-start',
                      gap: spacing.sm,
                      width: '100%',
                    }}>
                      {/* Character Name */}
                      <div style={{
                        fontWeight: 600,
                        fontSize: '16px',
                        color: colors.textPrimary,
                        whiteSpace: 'nowrap',
                      }}>
                        {character.name}
                      </div>

                      {/* Assigned Actors as Chips (next to name) */}
                      {assignedActors.length > 0 && (
                        <div style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: spacing.xs,
                        }}>
                          {assignedActors.map((actor) => (
                            <div
                              key={actor.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: `${spacing.xs} ${spacing.sm}`,
                                backgroundColor: actor.cast_color,
                                color: colors.white,
                                borderRadius: '16px',
                                fontWeight: 600,
                                fontSize: '14px', // Increased from 12px by 2px
                              }}
                            >
                              {actor.name}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* No Actors Assigned Message */}
                      {assignedActors.length === 0 && (
                        <div style={{
                          fontSize: '12px',
                          color: colors.textMuted,
                          fontStyle: 'italic',
                        }}>
                          No actors assigned
                        </div>
                      )}
                    </div>

                    {/* Character Description (displayed last) */}
                    {character.description && (
                      <div style={{
                        fontSize: '14px',
                        color: colors.textMuted,
                        lineHeight: '1.4',
                      }}>
                        {character.description}
                      </div>
                    )}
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

export default CharactersPage