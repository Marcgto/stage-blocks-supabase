import React from 'react'
import { Image } from 'lucide-react'
import { useAppContext } from '../components/common/PageWrapper'
import { colors, cards, borders, dashboard, spacing } from '../designTokens'
import PageTemplate from '../components/layout/PageTemplate'
import Card from '../components/common/Card'
import UpcomingEventsCard from '../components/common/UpcomingEventsCard'

const Dashboard = () => {
  const { currentProject, loading } = useAppContext()

  const pictureStyle = {
    width: dashboard.pictureSize,
    height: dashboard.pictureSize,
    borderRadius: borders.radius.card,
    objectFit: 'cover',
    border: `2px solid ${colors.textMuted}`,
    flexShrink: 0,
  }

  return (
    // The project name is already in the top bar, so the page has no title of its own
    <PageTemplate isLoading={loading}>
      {currentProject && !loading && (
        <div style={{ ...cards.layouts.twoColumn, gap: cards.gapBetween, alignItems: 'start' }}>
          {/* Card 1: Project picture + description */}
          <Card>
            <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'flex-start' }}>
              {currentProject.picture_url ? (
                <img src={currentProject.picture_url} alt={currentProject.name} style={pictureStyle} />
              ) : (
                <div style={{ ...pictureStyle, backgroundColor: colors.textMuted, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Image size={32} color={colors.white} />
                </div>
              )}
              <p style={{ color: colors.textMuted, margin: 0, minWidth: 0, overflowWrap: 'anywhere' }}>
                {currentProject.description || 'No description added yet.'}
              </p>
            </div>
          </Card>

          {/* Card 2: Next events from the calendar */}
          <UpcomingEventsCard currentProject={currentProject} />
        </div>
      )}
    </PageTemplate>
  )
}

export default Dashboard
