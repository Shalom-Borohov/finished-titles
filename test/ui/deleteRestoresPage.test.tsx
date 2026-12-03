import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/data/db'
import { pressButton } from '../helpers/addFlow'
import { resetDb } from '../helpers/db'
import { entry } from '../helpers/entries'
import { alertShown } from '../helpers/overlays'
import { renderAt } from '../helpers/renderAt'

async function openGone() {
  await db.entries.add(entry({ id: 'gone', title: 'Gone', type: 'movie' }))
  renderAt('/tabs/home/movie')
  fireEvent.click(await screen.findByRole('button', { name: /Gone/ }))
  const shown = alertShown()

  await pressButton('מחיקת הכותר')
  await shown
}

const sheetDismissed = () =>
  new Promise((resolve) => {
    document.addEventListener('ionModalDidDismiss', resolve, { once: true })
  })

const confirmDelete = async () => fireEvent.click(await screen.findByRole('button', { name: 'מחיקה' }))

describe('deleting a title', () => {
  beforeEach(resetDb)

  it('deletes only once the confirmation has closed', async () => {
    const deletion = vi.spyOn(db.entries, 'delete')
    const deletesWhenAlertStartedClosing: number[] = []

    document.addEventListener('ionAlertWillDismiss', () => deletesWhenAlertStartedClosing.push(deletion.mock.calls.length), {
      once: true,
    })
    await openGone()
    await confirmDelete()

    await waitFor(async () => expect(await db.entries.count()).toBe(0))
    expect(deletesWhenAlertStartedClosing).toEqual([0])
  })

  it('leaves the list readable, with focus on its name', async () => {
    await openGone()
    await confirmDelete()

    await waitFor(async () => expect(await db.entries.count()).toBe(0))
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'סרטים' })).toHaveFocus())
    expect(document.querySelector('ion-router-outlet')).not.toHaveAttribute('aria-hidden')
  })

  it('leaves focus alone when the sheet is cancelled', async () => {
    await db.entries.add(entry({ id: 'kept', title: 'Kept', type: 'movie' }))
    renderAt('/tabs/home/movie')
    fireEvent.click(await screen.findByRole('button', { name: /Kept/ }))
    await screen.findByLabelText('שם')
    const sheetClosed = sheetDismissed()

    fireEvent.click(screen.getByText('ביטול'))
    await sheetClosed

    expect(screen.getByRole('heading', { level: 1, name: 'סרטים' })).not.toHaveFocus()
  })
})
