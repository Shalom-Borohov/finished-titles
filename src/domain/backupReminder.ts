import { toIsoDate } from './finishDate'
import type { Entry } from './types'

export const BACKUP_INTERVAL_DAYS = 7

const DAY_MS = 86_400_000

export type BackupReminder = { kind: 'none-recorded' } | { kind: 'stale'; days: number }

function utcDay(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)

  return Date.UTC(year, month - 1, day)
}

export const daysBetween = (fromIso: string, toIso: string) => Math.round((utcDay(toIso) - utcDay(fromIso)) / DAY_MS)

const daysSince = (time: number, today: string) => daysBetween(toIsoDate(new Date(time)), today)

export function backupReminder(entries: Entry[], lastBackupAt: number | undefined, today: string): BackupReminder | null {
  if (entries.length === 0) {
    return null
  }

  if (lastBackupAt === undefined) {
    const oldestTitleAt = Math.min(...entries.map(({ createdAt }) => createdAt))

    return daysSince(oldestTitleAt, today) >= BACKUP_INTERVAL_DAYS ? { kind: 'none-recorded' } : null
  }

  const addedSinceBackup = entries.some(({ createdAt }) => createdAt > lastBackupAt)
  const days = daysSince(lastBackupAt, today)

  return addedSinceBackup && days >= BACKUP_INTERVAL_DAYS ? { kind: 'stale', days } : null
}
