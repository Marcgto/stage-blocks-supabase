import React from 'react'
import { useAppContext } from '../components/common/PageWrapper'
import { cards } from '../designTokens'
import PageTemplate from '../components/layout/PageTemplate'
import UpcomingEventsCard from '../components/common/UpcomingEventsCard'
import { ProjectCard, RecentCommunicationsCard, StarredResourcesCard, EquipmentRequestsCard } from '../components/common/DashboardCards'

const Dashboard = () => {
  const { currentProject, loading } = useAppContext()

  return (
    // The project name is already in the top bar, so the page has no title of its own
    <PageTemplate isLoading={loading}>
      {currentProject && !loading && (
        // Every card has the same fixed height (dashboard.cardHeight), so the rows line up
        <div style={{ ...cards.layouts.twoColumn, gap: cards.gapBetween, alignItems: 'start' }}>
          <ProjectCard currentProject={currentProject} />
          <UpcomingEventsCard currentProject={currentProject} />
          {/* Each of these shows only if this role may see that area (src/permissions.js) */}
          <RecentCommunicationsCard currentProject={currentProject} />
          <StarredResourcesCard currentProject={currentProject} />
          <EquipmentRequestsCard currentProject={currentProject} />
        </div>
      )}
    </PageTemplate>
  )
}

export default Dashboard
