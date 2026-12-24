import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider, useAppContext, withProject } from './components/common/PageWrapper'
import { colors, fonts } from './designTokens'
import DashboardLayout from './components/layout/DashboardLayout'
import LoginPage from './pages/LoginPage'
import ProjectSelectorPage from './pages/ProjectSelectorPage'
import Dashboard from './pages/Dashboard'
import ProjectSetupPage from './pages/ProjectSetupPage'
import StageDirectionsPage from './pages/StageDirectionsPage'
import ProfileSettingsPage from './pages/ProfileSettingsPage'
import CastCrewPage from './pages/CastCrewPage'
import CharactersPage from './pages/CharactersPage'
import ScriptPage from './pages/ScriptPage'
import BlocksPage from './pages/BlocksPage'
import CalendarPage from './pages/CalendarPage'
import CommunicationsPMPage from './pages/CommunicationsPMPage'
import ResourcesPage from './pages/ResourcesPage'
import SoundCuesPage from './pages/SoundCuesPage'
import MusicCuesPage from './pages/MusicCuesPage'
import MicrophonesCuesPage from './pages/MicrophonesCuesPage'
import LightingCuesPage from './pages/LightingCuesPage'
import CueSetupPage from './pages/CueSetupPage'
import EquipmentPage from './pages/EquipmentPage'
import ModernHome from './pages/ModernHome'
import { getDisplayMode, isPhoneScreen } from './displayMode'

// Wrap all pages with withProject HOC
const WrappedDashboard = withProject(Dashboard)
const WrappedProjectSelector = withProject(ProjectSelectorPage)
const WrappedCastCrew = withProject(CastCrewPage)
const WrappedCharacters = withProject(CharactersPage)
const WrappedScript = withProject(ScriptPage)
const WrappedStageDirections = withProject(StageDirectionsPage)
const WrappedBlocks = withProject(BlocksPage)
const WrappedCalendar = withProject(CalendarPage)
const WrappedCommunicationsPM = withProject(CommunicationsPMPage)
const WrappedResources = withProject(ResourcesPage)
const WrappedSoundCues = withProject(SoundCuesPage)
const WrappedMusicCues = withProject(MusicCuesPage)
const WrappedMicrophonesCues = withProject(MicrophonesCuesPage)
const WrappedLightingCues = withProject(LightingCuesPage)
const WrappedCueSetup = withProject(CueSetupPage)
const WrappedEquipment = withProject(EquipmentPage)

function AppContent() {
  const { user } = useAppContext()
  
  // Get last viewed page from localStorage, default to /dashboard
  const getDefaultRoute = () => {
    if (typeof window !== 'undefined') {
      // Modern display on a phone: the block home screen is the landing page
      if (getDisplayMode() === 'modern' && isPhoneScreen()) return '/modern'
      const lastPage = localStorage.getItem('lastViewedPage')
      return lastPage && lastPage !== '/' ? lastPage : '/dashboard'
    }
    return '/dashboard'
  }

  return (
    <Router>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={user ? <Navigate to={getDefaultRoute()} /> : <LoginPage />} />
        <Route path="/login" element={user ? <Navigate to={getDefaultRoute()} /> : <LoginPage />} />

        {/* Protected routes - all wrapped in DashboardLayout with persistent Sidebar */}
        {user === undefined ? (
          <Route path="*" element={<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: colors.background, fontFamily: fonts.primary, fontSize: '18px', color: colors.textPrimary }}>Loading your projects...</div>} />
        ) : user ? (
          <>
          {/* Prototype of the "modern" phone layout (not in any menu; see pages/ModernHome.jsx) */}
          <Route path="/modern" element={<ModernHome />} />
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<WrappedDashboard />} />
            <Route path="/projects" element={<WrappedProjectSelector />} />
            <Route path="/cast-crew" element={<WrappedCastCrew />} />
            <Route path="/characters" element={<WrappedCharacters />} />
            <Route path="/script" element={<WrappedScript />} />
            <Route path="/stage-directions" element={<WrappedStageDirections />} />
            <Route path="/stage-directions/blocks" element={<WrappedBlocks />} />
            {/* Old rehearsal sub-section addresses lead to the pages that replaced them */}
            <Route path="/rehearsal-notes/calendar" element={<Navigate to="/calendars" replace />} />
            <Route path="/rehearsal-notes/*" element={<Navigate to="/stage-directions" replace />} />
            <Route path="/calendars"element={<WrappedCalendar key="all-calendars" />} />
            <Route path="/calendars/*" element={<Navigate to="/calendars" replace />} />
            <Route path="/communications" element={<WrappedCommunicationsPM />} />
            <Route path="/resources" element={<WrappedResources />} />
            {/* Old sub-section addresses now lead to the single Communications page */}
            <Route path="/communications/*" element={<Navigate to="/communications" replace />} />
            <Route path="/show-cues/sound" element={<WrappedSoundCues />} />
            <Route path="/show-cues/music" element={<WrappedMusicCues />} />
            <Route path="/show-cues/microphones" element={<WrappedMicrophonesCues />} />
            <Route path="/show-cues/lighting" element={<WrappedLightingCues />} />
            <Route path="/show-cues/setup" element={<WrappedCueSetup />} />
            <Route path="/equipment" element={<WrappedEquipment />} />
            <Route path="/equipment/*" element={<Navigate to="/equipment" replace />} />
            <Route path="/profile" element={<ProfileSettingsPage />} />
            <Route path="*" element={<Navigate to={getDefaultRoute()} />} />
          </Route>
          </>
        ) : (
          <Route path="*" element={<Navigate to="/login" />} />
        )}
      </Routes>
    </Router>
  )
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  )
}


export default App