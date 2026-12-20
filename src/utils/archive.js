// Project archiving. `archive_at` on a project: empty = active,
// a future date = countdown running, a past date = archived.

export const ARCHIVE_DELAY_DAYS = 7

const DAY_MS = 24 * 60 * 60 * 1000

export const isArchived = (project) =>
  !!project?.archive_at && new Date(project.archive_at) <= new Date()

export const isArchiving = (project) =>
  !!project?.archive_at && new Date(project.archive_at) > new Date()

export const archiveCountdownLabel = (project) => {
  const days = Math.max(1, Math.ceil((new Date(project.archive_at) - new Date()) / DAY_MS))
  return `Archiving in ${days} ${days === 1 ? 'day' : 'days'}`
}

export const countdownDate = () => new Date(Date.now() + ARCHIVE_DELAY_DAYS * DAY_MS).toISOString()
