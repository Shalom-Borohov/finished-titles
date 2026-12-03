import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/data/db'
import { saveLastBackup } from '../../src/data/lastBackup'
import { clearBackupDelivery, stubCancelledShare, stubShare } from '../helpers/backupFile'
import { freezeDate } from '../helpers/clock'
import { resetDb } from '../helpers/db'
import { entry } from '../helpers/entries'
import { currentPath, renderAt } from '../helpers/renderAt'

const NOW = new Date(2026, 11, 2, 10).getTime()

const DAY_MS = 86_400_000

const daysAgo = (days: number) => NOW - days * DAY_MS

const REMINDER_NAME = /^(גיבוי אחרון לפני|לא נרשם גיבוי)/

const toasts = () => Array.from(document.querySelectorAll('ion-toast'), (toast) => toast.message)

async function openHome() {
  renderAt('/tabs/home')
  await screen.findByRole('link', { name: /^אנימה/ })
}

const reminderRow = () => screen.queryByRole('button', { name: REMINDER_NAME })

function expectNoReminder() {
  const row = reminderRow()

  if (row) {
    expect(row).not.toBeVisible()
  }
}

describe('the backup reminder on home', () => {
  beforeEach(resetDb)
  freezeDate(NOW)

  afterEach(() => {
    clearBackupDelivery()
    vi.restoreAllMocks()
  })

  it('says no backup is recorded once the oldest title is a week old', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(7) }))
    await openHome()

    expect(await screen.findByRole('button', { name: 'לא נרשם גיבוי ייצוא' })).toBeVisible()
  })

  it('waits a week after the first title before asking for a backup', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(6) }))
    await openHome()

    expectNoReminder()
  })

  it('says how long ago the last backup was once a title was added after it', async () => {
    saveLastBackup(daysAgo(9))
    await db.entries.bulkAdd([entry({ createdAt: daysAgo(30) }), entry({ createdAt: daysAgo(8) })])
    await openHome()

    expect(await screen.findByRole('button', { name: 'גיבוי אחרון לפני 9 ימים ייצוא' })).toBeVisible()
  })

  it('stays away when nothing was added since the last backup', async () => {
    saveLastBackup(daysAgo(60))
    await db.entries.add(entry({ createdAt: daysAgo(61) }))
    await openHome()

    expectNoReminder()
  })

  it('stays away while the last backup is less than a week old', async () => {
    saveLastBackup(daysAgo(6))
    await db.entries.add(entry({ createdAt: daysAgo(1) }))
    await openHome()

    expectNoReminder()
  })

  it('stays away from an empty list', async () => {
    await openHome()

    expectNoReminder()
  })

  it('shares a backup on tap, then leaves and hands focus to the search field', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(10) }))

    const share = stubShare()

    await openHome()

    const row = await screen.findByRole('button', { name: REMINDER_NAME })

    fireEvent.click(row)

    await waitFor(() => expect(row).not.toBeVisible())
    expect(share).toHaveBeenCalledOnce()
    expect(screen.getByRole('link', { name: 'חיפוש בכל הכותרים' })).toHaveFocus()
  })

  it('stays, with no message, when the share sheet is closed without sharing', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(10) }))

    const share = stubCancelledShare()

    await openHome()
    fireEvent.click(await screen.findByRole('button', { name: REMINDER_NAME }))
    await waitFor(() => expect(share).toHaveBeenCalledOnce())

    expect(reminderRow()).toBeVisible()
    expect(toasts()).toEqual([])
  })

  it('says so when the backup cannot be shared', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(10) }))
    stubShare().mockRejectedValue(new Error('share failed'))

    await openHome()
    fireEvent.click(await screen.findByRole('button', { name: REMINDER_NAME }))

    await waitFor(() => expect(toasts()).toContain('הפעולה לא הצליחה'))
    expect(reminderRow()).toBeVisible()
  })

  it('opens one share sheet for a double tap', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(10) }))

    const share = stubShare().mockReturnValue(new Promise(() => {}))

    await openHome()

    const row = await screen.findByRole('button', { name: REMINDER_NAME })

    fireEvent.click(row)
    fireEvent.click(row)
    await waitFor(() => expect(share).toHaveBeenCalled())

    expect(share).toHaveBeenCalledOnce()
  })

  it('leaves after a backup is exported from settings', async () => {
    await db.entries.add(entry({ createdAt: daysAgo(10) }))
    stubShare()

    await openHome()
    await screen.findByRole('button', { name: REMINDER_NAME })

    fireEvent.click(screen.getByText('הגדרות', { selector: 'ion-label' }))
    await waitFor(() => expect(currentPath()).toBe('/tabs/settings'))
    fireEvent.click(await screen.findByRole('button', { name: 'ייצוא גיבוי' }))
    await screen.findByText(/^גיבוי אחרון: /)
    fireEvent.click(screen.getByText('בית', { selector: 'ion-label' }))
    await waitFor(() => expect(currentPath()).toBe('/tabs/home'))

    expectNoReminder()
  })
})
