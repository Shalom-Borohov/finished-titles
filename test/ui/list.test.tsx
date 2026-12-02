import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/data/db'
import { resetDb } from '../helpers/db'
import { entry } from '../helpers/entries'
import { expectInOrder } from '../helpers/ionic'
import { currentPath, renderAt } from '../helpers/renderAt'

describe('type list', () => {
  beforeEach(resetDb)

  it('shows only that type, newest first, with counts', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'Older', type: 'anime', finishedOn: '2020' }),
      entry({ title: 'Newer', type: 'anime', finishedOn: '2026-01-01' }),
      entry({ title: 'A Movie', type: 'movie' }),
    ])
    renderAt('/tabs/home/anime')

    expect(await screen.findByRole('heading', { name: 'אנימה' })).toBeVisible()
    await expectInOrder(['Newer', 'Older'])
    expect(screen.queryByText('A Movie')).not.toBeInTheDocument()
    expect(screen.getByText('2 כותרים')).toBeVisible()
  })

  it('shows the rating and where a show stopped', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'Frieren', type: 'anime', rating: 'favorite' }),
      entry({ title: 'Naruto', type: 'anime', status: 'stopped', stoppedSeason: 3 }),
    ])
    renderAt('/tabs/home/anime')

    expect(within(await screen.findByRole('button', { name: /Frieren/ })).getByText('אהוב במיוחד')).toBeVisible()
    expect(screen.getByText('נעצר בעונה 3')).toBeVisible()
  })

  it('filters by status, showing each count', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'Done', type: 'book' }),
      entry({ title: 'Dropped', type: 'book', status: 'stopped' }),
    ])
    renderAt('/tabs/home/book')

    fireEvent.click(await screen.findByRole('button', { name: 'עצרתי 1' }))

    await waitFor(() => expect(screen.queryByText('Done')).not.toBeInTheDocument())
    expect(screen.getByText('Dropped')).toBeVisible()
    expect(screen.getByRole('button', { name: 'סיימתי 1' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /ממשיך/ })).not.toBeInTheDocument()
  })

  it('shows only the statuses the list has', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'Portal', type: 'game' }),
      entry({ title: 'Destiny', type: 'game', status: 'ongoing' }),
    ])
    renderAt('/tabs/home/game')

    expect(await screen.findByRole('button', { name: 'סיימתי 1' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'ממשיך 1' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /עצרתי/ })).not.toBeInTheDocument()
  })

  it('hides the status pills while every title has the same status', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'Destiny', type: 'game', status: 'ongoing' }),
      entry({ title: 'Dune', type: 'book' }),
      entry({ title: 'Emma', type: 'book' }),
    ])
    const { unmount } = renderAt('/tabs/home/game')
    await screen.findByText('Destiny')

    expect(screen.queryByRole('group', { name: 'סינון לפי מצב' })).not.toBeInTheDocument()

    unmount()
    renderAt('/tabs/home/book')
    await screen.findByText('Emma')

    expect(screen.queryByRole('group', { name: 'סינון לפי מצב' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('חיפוש')).toBeInTheDocument()
  })

  it('filters the games still being played, labelled as such', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'Portal', type: 'game' }),
      entry({ title: 'Destiny', type: 'game', status: 'ongoing' }),
    ])
    renderAt('/tabs/home/game')

    fireEvent.click(await screen.findByRole('button', { name: 'ממשיך 1' }))

    await waitFor(() => expect(screen.queryByText('Portal')).not.toBeInTheDocument())
    expect(screen.getByText('Destiny')).toBeVisible()
    expect(screen.getByText('ממשיך')).toBeVisible()
  })

  it('goes back to every status when the last game still being played is finished', async () => {
    const ongoingGame = entry({ title: 'Destiny', type: 'game', status: 'ongoing' })

    await db.entries.bulkAdd([
      entry({ title: 'Portal', type: 'game' }),
      entry({ title: 'Anthem', type: 'game', status: 'stopped' }),
      ongoingGame,
    ])
    renderAt('/tabs/home/game')
    fireEvent.click(await screen.findByRole('button', { name: 'ממשיך 1' }))
    await waitFor(() => expect(screen.queryByText('Portal')).not.toBeInTheDocument())

    await db.entries.put({ ...ongoingGame, status: 'finished' })

    expect(await screen.findByText('Portal')).toBeVisible()
    expect(screen.getByRole('button', { name: 'הכל' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /ממשיך/ })).not.toBeInTheDocument()
  })

  it('goes back to every status when the last stopped title is deleted', async () => {
    const stoppedGame = entry({ title: 'Anthem', type: 'game', status: 'stopped' })

    await db.entries.bulkAdd([
      entry({ title: 'Portal', type: 'game' }),
      entry({ title: 'Destiny', type: 'game', status: 'ongoing' }),
      stoppedGame,
    ])
    renderAt('/tabs/home/game')
    fireEvent.click(await screen.findByRole('button', { name: 'עצרתי 1' }))
    await waitFor(() => expect(screen.queryByText('Portal')).not.toBeInTheDocument())

    await db.entries.delete(stoppedGame.id)

    expect(await screen.findByText('Portal')).toBeVisible()
    expect(screen.getByText('Destiny')).toBeVisible()
    expect(screen.getByRole('button', { name: 'הכל' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('goes back to every status when the status pills hide', async () => {
    const dropped = entry({ title: 'Dropped', type: 'book', status: 'stopped' })

    await db.entries.bulkAdd([entry({ title: 'Done', type: 'book' }), dropped])
    renderAt('/tabs/home/book')
    fireEvent.click(await screen.findByRole('button', { name: 'סיימתי 1' }))
    await waitFor(() => expect(screen.queryByText('Dropped')).not.toBeInTheDocument())
    await db.entries.delete(dropped.id)
    await waitFor(() => expect(screen.queryByRole('group', { name: 'סינון לפי מצב' })).not.toBeInTheDocument())

    await db.entries.add(entry({ title: 'Abandoned', type: 'book', status: 'stopped' }))

    expect(await screen.findByText('Abandoned')).toBeVisible()
    expect(screen.getByText('Done')).toBeVisible()
    expect(screen.getByRole('button', { name: 'הכל' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('searches inside the list', async () => {
    await db.entries.bulkAdd([entry({ title: 'Dune', type: 'book' }), entry({ title: 'Emma', type: 'book' })])
    renderAt('/tabs/home/book')

    fireEvent.change(await screen.findByLabelText('חיפוש'), { target: { value: 'dun' } })

    await waitFor(() => expect(screen.queryByText('Emma')).not.toBeInTheDocument())
    expect(screen.getByText('Dune')).toBeVisible()
  })

  it('clears the search when the list empties', async () => {
    const dune = entry({ title: 'Dune', type: 'book' })

    await db.entries.add(dune)
    renderAt('/tabs/home/book')
    fireEvent.change(await screen.findByLabelText('חיפוש'), { target: { value: 'dune' } })
    await db.entries.delete(dune.id)
    await screen.findByText('עדיין אין כאן כותרים')

    await db.entries.add(entry({ title: 'Emma', type: 'book' }))

    expect(await screen.findByText('Emma')).toBeVisible()
    expect(screen.getByLabelText('חיפוש')).toHaveValue('')
  })

  it('says so when a search finds nothing', async () => {
    await db.entries.add(entry({ title: 'Dune', type: 'book' }))
    renderAt('/tabs/home/book')

    fireEvent.change(await screen.findByLabelText('חיפוש'), { target: { value: 'zzz' } })

    expect(await screen.findByText('לא נמצאו כותרים')).toBeVisible()
  })

  it('says so when a type is still empty, with nothing to search or filter', async () => {
    renderAt('/tabs/home/game')

    expect(await screen.findByText('עדיין אין כאן כותרים')).toBeVisible()
    expect(screen.queryByLabelText('חיפוש')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'סינון לפי מצב' })).not.toBeInTheDocument()
    expect(document.querySelector('.menu-pills')).not.toBeInTheDocument()
    expect(screen.queryByText('0 כותרים')).not.toBeInTheDocument()
  })

  it('shows a placeholder with the title when an entry has no poster', async () => {
    await db.entries.add(entry({ title: 'My Comic', type: 'comic' }))
    renderAt('/tabs/home/comic')

    await screen.findByText('My Comic')

    expect(document.querySelector('.poster-placeholder')).toHaveAttribute('data-title', 'My Comic')
  })

  it('falls back to the placeholder when a poster fails to load', async () => {
    await db.entries.add(entry({ title: 'Gone', type: 'movie', posterUrl: 'https://image.test/gone.jpg' }))
    renderAt('/tabs/home/movie')

    await screen.findByText('Gone')
    fireEvent.error(document.querySelector('.poster img') ?? document.body)

    await waitFor(() => expect(document.querySelector('.poster-placeholder')).toHaveAttribute('data-title', 'Gone'))
  })

  it('goes back home', async () => {
    renderAt('/tabs/home/movie')

    fireEvent.click(await screen.findByRole('link', { name: 'חזרה לבית' }))

    await waitFor(() => expect(currentPath()).toBe('/tabs/home'))
  })
})

describe('all titles', () => {
  beforeEach(resetDb)

  it('shows every type, newest first', async () => {
    await db.entries.bulkAdd([
      entry({ title: 'A Book', type: 'book', finishedOn: '2020' }),
      entry({ title: 'A Game', type: 'game', finishedOn: '2026' }),
    ])
    renderAt('/tabs/home/all')

    expect(await screen.findByRole('heading', { name: 'כל הכותרים' })).toBeVisible()
    await expectInOrder(['A Game', 'A Book'])
  })

  it('offers no search or status pills while nothing is logged', async () => {
    renderAt('/tabs/home/all')

    expect(await screen.findByText('עדיין אין כאן כותרים')).toBeVisible()
    expect(screen.queryByLabelText('חיפוש')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'סינון לפי מצב' })).not.toBeInTheDocument()
  })

  it('finds a title without knowing its type', async () => {
    await db.entries.bulkAdd([entry({ title: 'Dune', type: 'book' }), entry({ title: 'Hades', type: 'game' })])
    renderAt('/tabs/home/all')

    fireEvent.change(await screen.findByLabelText('חיפוש'), { target: { value: 'hades' } })

    await waitFor(() => expect(screen.queryByText('Dune')).not.toBeInTheDocument())
    expect(screen.getByText('Hades')).toBeVisible()
  })
})
