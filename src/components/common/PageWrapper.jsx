import React, { useContext, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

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
  const [currentProject, setCurrentProject] = useState(null)
  const [loading, setLoading] = useState(true)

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
      const { data: project } = await supabase.from('projects').select('id, name, description').eq('id', data[0].last_project_id).single()
      console.log('✅ Loaded project:', project)
      if (project) setCurrentProject({ id: project.id, name: project.name, description: project.description })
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

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setCurrentProject(null)
  }

  const value = {
    user,
    currentProject,
    loading,
    handleProjectSelect,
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