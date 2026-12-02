import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/data/db'
import { chooseBackupFile, clearBackupDelivery, stubCancelledShare, stubDownload, stubShare } from '../helpers/backupFile'
import { freezeDate } from '../helpers/clock'
import { resetDb } from '../helpers/db'
import { entry } from '../helpers/entries'
import { alertShown, clickAlertButton } from '../helpers/overlays'
import { renderAt } from '../helpers/renderAt'

const NOW = new Date(2026, 10, 7, 9, 30).getTime()

const EARLIER_EXPORT = new Date(2026, 10, 1, 20, 15).getTime()

const toasts = () => Array.from(document.querySelectorAll('ion-toast'), (toast) => toast.message)

async function exportFromSettings() {
  fireEvent.click(await screen.findByRole('button', { name: 'ייצוא גיבוי' }))
}

describe('the last backup in settings', () => {
  beforeEach(async () => {
    await resetDb()
    await db.entries.add(entry({ title: 'Dune' }))
  })

  freezeDate(NOW)

  afterEach(() => {
    clearBackupDelivery()
    vi.restoreAllMocks()
  })

  it('says no backup is recorded before the first one', async () => {
    renderAt('/tabs/settings')

    expect(await screen.findByText('לא נרשם גיבוי')).toBeVisible()
  })

  it('shows when a shared backup was made', async () => {
    stubShare()
    renderAt('/tabs/settings')

    await exportFromSettings()

    expect(await screen.findByText('גיבוי אחרון: 7.11.2026, 9:30')).toBeVisible()
    expect(screen.queryByText('לא נרשם גיבוי')).not.toBeInTheDocument()
  })

  it('counts nothing when the share sheet is closed without sharing, and says nothing', async () => {
    const share = stubCancelledShare()

    renderAt('/tabs/settings')
    await exportFromSettings()
    await waitFor(() => expect(share).toHaveBeenCalledOnce())

    expect(screen.getByText('לא נרשם גיבוי')).toBeVisible()
    expect(toasts()).toEqual([])
  })

  it('counts a backup saved as a download where sharing a file is not possible', async () => {
    const download = stubDownload()

    renderAt('/tabs/settings')
    await exportFromSettings()

    expect(await screen.findByText('גיבוי אחרון: 7.11.2026, 9:30')).toBeVisible()
    expect(download).toHaveBeenCalledOnce()
  })

  it('shows the time an imported backup was exported', async () => {
    renderAt('/tabs/settings')
    await screen.findByRole('button', { name: 'ייבוא גיבוי' })

    const shown = alertShown()

    chooseBackupFile(JSON.stringify({ version: 3, exportedAt: EARLIER_EXPORT, entries: [entry()] }))
    await shown
    clickAlertButton('החלפת הרשימה')

    expect(await screen.findByText('גיבוי אחרון: 1.11.2026, 20:15')).toBeVisible()
  })
})
