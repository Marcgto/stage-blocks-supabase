import React, { useContext, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { setProjectTimeZone } from '../../utils/timeZone'
import { isArchived } from '../../utils/archive'

export const AppContext = React.createContext(null)

// Hook - use anywhere in app
export const useAppContext = () => {
  const context = useContext(AppContext)
  if (!context) {
    return { 
      user: null, 
      currentProject: null, 
      loading: false,
      handleProjectSelect: () => {},
      refreshCurrentProject: () => {},
      handleLogout: () => {},
    }
  }
  return context
}

// Backward compat - old hook name
export const useProject = () => {
  const { currentProject } = useAppContext()
  return { currentProject }
}

// Provider - wrap Router with this
export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [currentProjectState, setCurrentProjectState] = useState(null)
  const currentProject = currentProjectState
  // Every change of project also sets the time zone all dates are shown in (see utils/timeZone.js).
  // It is set before the pages re-render, so they never show times in the old project's zone.
  const setCurrentProject = (project) => {
    setProjectTimeZone(project?.timezone)
    setCurrentProjectState(project)
  }
  const [loading, setLoading] = useState(true)

  // The role this login really has in the open project (used until someone picks a role in the
  // header shield): project owner -> project_creator, else from the Cast & Crew tags, else cast.
  const [myRole, setMyRole] = useState(null)
  useEffect(() => {
    if (!user?.id || !currentProject?.id) { setMyRole(null); return undefined }
    let cancelled = false
    const find = async () => {
      const [{ data: project }, { data: members }] = await Promise.all([
        supabase.from('projects').select('user_id').eq('id', currentProject.id),
        supabase.from('project_members').select('user_id, email, tags').eq('project_id', currentProject.id),
      ])
      let role = 'cast'
      if (project?.[0]?.user_id === user.id) role = 'project_creator'
      else {
        const mine = (members || []).find((m) => m.user_id === user.id || (m.email && user.email && m.email.toLowerCase() === user.email.toLowerCase()))
        const tags = mine?.tags || []
        if (tags.includes('project_manager')) role = 'project_manager'
        else if (tags.some((t) => t.startsWith('crew'))) role = 'crew'
      }
      if (!cancelled) setMyRole(role)
    }
    find().catch(() => {})
    return () => { cancelled = true }
  }, [user?.id, currentProject?.id])

  // Log whenever currentProject changes
  useEffect(() => {
    console.log('📍 currentProject changed to:', currentProject)
  }, [currentProject])

  // Initialize auth
  useEffect(() => {
    const checkAuth = async () => {
      console.log('🔐 checkAuth started')
      const { data: { session } } = await supabase.auth.getSession()
      console.log('🔐 Session:', session?.user?.id)
      setUser(session?.user || null)
      if (session?.user) {
        console.log('🔐 Calling fetchLastProject for user:', session.user.id)
        await fetchLastProject(session.user.id)
      }
      
      // Delay before marking as not loading (prevents "no project" flash)
      setTimeout(() => {
        console.log('✅ Loading complete')
        setLoading(false)
      }, 500)
    }

    checkAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('🔐 Auth state changed:', event)
      setUser(session?.user || null)
      if (session?.user) await fetchLastProject(session.user.id)
      else setCurrentProject(null)
    })

    return () => subscription?.unsubscribe()
  }, [])

  const fetchLastProject = async (userId) => {
    try {
      console.log('🔍 fetchLastProject called with userId:', userId)
      const { data, error } = await supabase.from('user_preferences').select('last_project_id').eq('user_id', userId)
      console.log('📊 user_preferences query result:', { data, error })
      
      if (error || !data || data.length === 0) {
        console.log('⚠️ No project preference found - creating new one')
        // Create a new user_preferences row for this user
        await createUserPreferences(userId)
        return
      }

      console.log('✅ Found last_project_id:', data[0].last_project_id)
      const { data: project } = await supabase.from('projects').select('id, name, description, picture_url, timezone, archive_at').eq('id', data[0].last_project_id).single()
      console.log('✅ Loaded project:', project)
      if (project && !isArchived(project)) setCurrentProject({ id: project.id, name: project.name, description: project.description, picture_url: project.picture_url, timezone: project.timezone, archive_at: project.archive_at })
    } catch (err) {
      console.error('❌ Error fetching last project:', err)
    }
  }

  const createUserPreferences = async (userId) => {
    try {
      console.log('➕ Creating user_preferences row for userId:', userId)
      const { error } = await supabase
        .from('user_preferences')
        .insert([{ user_id: userId, last_project_id: null }])
      if (error) throw error
      console.log('✅ Created user_preferences row')
    } catch (err) {
      console.error('❌ Error creating user_preferences:', err)
    }
  }

  const saveLastProject = async (projectId) => {
    if (!user || !projectId) {
      console.log('⚠️ saveLastProject: missing user or projectId', { user: user?.id, projectId })
      return
    }
    try {
      console.log('💾 Saving last project:', { userId: user.id, projectId })
      const result = await supabase
        .from('user_preferences')
        .update({ last_project_id: projectId })
        .eq('user_id', user.id)
      console.log('✅ Save result:', result)
    } catch (err) {
      console.error('❌ Error saving last project:', err)
    }
  }

  const handleProjectSelect = async (project) => {
    console.log('🚀 handleProjectSelect called with:', project)
    setCurrentProject(project)
    if (project?.id) await saveLastProject(project.id)
  }

  // Re-read the active project from the database (after it was edited in the project selector),
  // so every page and the header show the latest name, picture and description
  const refreshCurrentProject = async () => {
    if (!currentProject?.id) return
    const { data } = await supabase.from('projects').select('id, name, description, picture_url, timezone, archive_at').eq('id', currentProject.id)
    if (!data || !data[0]) return
    // An archived project is no longer open: pick another one in the project selector
    if (isArchived(data[0])) setCurrentProject(null)
    else setCurrentProject({ id: data[0].id, name: data[0].name, description: data[0].description, picture_url: data[0].picture_url, timezone: data[0].timezone, archive_at: data[0].archive_at })
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setCurrentProject(null)
  }

  const value = {
    user,
    currentProject,
    myRole,
    loading,
    handleProjectSelect,
    refreshCurrentProject,
    handleLogout,
  }

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  )
}

// HOC - wrap pages to get currentProject prop
export const withProject = (Component) => {
  return (props) => {
    const { currentProject } = useAppContext()
    return <Component {...props} currentProject={currentProject} />
  }
}

// HOC - wrap pages to get user + currentProject props
export const withAuth = (Component) => {
  return (props) => {
    const { user, currentProject, loading } = useAppContext()
    return <Component {...props} user={user} currentProject={currentProject} loading={loading} />
  }
}