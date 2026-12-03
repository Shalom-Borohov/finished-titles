import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { backupReminder } from '../../src/domain/backupReminder'
import { entry } from '../helpers/entries'

const ISRAEL_TIME_ZONE = 'Asia/Jerusalem'

const at = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour).getTime()

describe('backupReminder', () => {
  const originalTimeZone = process.env.TZ

  beforeAll(() => {
    process.env.TZ = ISRAEL_TIME_ZONE
  })

  afterAll(() => {
    process.env.TZ = originalTimeZone
  })

  it('stays quiet with no titles, even with no backup on record', () => {
    expect(backupReminder([], undefined, '2026-12-02')).toBeNull()
    expect(backupReminder([], at(2026, 1, 1), '2026-12-02')).toBeNull()
  })

  it('waits a week after the oldest title when no backup is recorded', () => {
    const titles = [entry({ createdAt: at(2026, 11, 20) }), entry({ createdAt: at(2026, 11, 25) })]

    expect(backupReminder(titles, undefined, '2026-11-26')).toBeNull()
    expect(backupReminder(titles, undefined, '2026-11-27')).toEqual({ kind: 'none-recorded' })
  })

  it('is due seven days after the last backup when a title was added since', () => {
    const titles = [entry({ createdAt: at(2026, 11, 1) }), entry({ createdAt: at(2026, 11, 22) })]
    const lastBackup = at(2026, 11, 20)

    expect(backupReminder(titles, lastBackup, '2026-11-26')).toBeNull()
    expect(backupReminder(titles, lastBackup, '2026-11-27')).toEqual({ kind: 'stale', days: 7 })
    expect(backupReminder(titles, lastBackup, '2026-11-29')).toEqual({ kind: 'stale', days: 9 })
  })

  it('stays quiet when nothing was added since the last backup, however old', () => {
    const titles = [entry({ createdAt: at(2026, 1, 1) }), entry({ createdAt: at(2026, 3, 1) })]

    expect(backupReminder(titles, at(2026, 3, 2), '2026-12-02')).toBeNull()
  })

  it('counts by date, so a late-night backup is due on the morning of the seventh date', () => {
    const titles = [entry({ createdAt: at(2026, 11, 23) })]

    expect(backupReminder(titles, at(2026, 11, 22, 23), '2026-11-29')).toEqual({ kind: 'stale', days: 7 })
  })

  it('counts whole days across the clock changes', () => {
    const autumnTitles = [entry({ createdAt: at(2026, 10, 22) })]
    const springTitles = [entry({ createdAt: at(2027, 3, 23) })]

    expect(backupReminder(autumnTitles, at(2026, 10, 21, 0), '2026-10-28')).toEqual({ kind: 'stale', days: 7 })
    expect(backupReminder(springTitles, at(2027, 3, 22, 0), '2027-03-29')).toEqual({ kind: 'stale', days: 7 })
  })
})
