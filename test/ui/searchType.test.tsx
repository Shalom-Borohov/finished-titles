import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  openAdd,
  pickSearchType,
  pressButton,
  searchFor,
  searchStatus,
  searchTypePill,
  searchTypePills,
  typeQuery,
} from '../helpers/addFlow'
import { resetDb } from '../helpers/db'
import { revealEndOfResults, stubIntersectionObserver } from '../helpers/intersection'
import { expectInOrder } from '../helpers/ionic'
import { renderAt } from '../helpers/renderAt'
import {
  DUNE,
  DUNE_MESSIAH,
  DUNE_PART_TWO,
  holdingWhen,
  pagesReply,
  SEARCH_URL,
  type SearchReply,
  searchCalls,
  searchPageReply,
  SEVERANCE,
  settle,
  stubSearchPages,
  stubSearchResults,
} from '../helpers/searchService'

const SPICE_WARS = { source: 'igdb', sourceId: '146906', title: 'Dune: Spice Wars', type: 'game' } as const

const FRIEREN = { source: 'tmdb', sourceId: 'tv/209867', title: 'Frieren', type: 'anime' } as const

const isEveryType = (request: URL) => !request.searchParams.has('type')

const everyTypeOrGames: SearchReply = async (request) =>
  searchPageReply({ results: isEveryType(request) ? [DUNE, SPICE_WARS] : [SPICE_WARS] })

describe('picking a type to search', () => {
  beforeEach(async () => {
    await resetDb()
    stubIntersectionObserver()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('offers every searchable type from home, with all of them picked, and searches every type', async () => {
    const fetchStub = stubSearchResults([DUNE])

    renderAt('/tabs/home')
    await searchFor('dune')
    await screen.findByText('Dune')

    const pillNames = (await searchTypePills()).getAllByRole('button').map((pill) => pill.textContent)

    expect(pillNames).toEqual(['הכל', 'אנימה', 'סדרות', 'סרטים', 'ספרים', 'משחקים'])
    expect(await searchTypePill('הכל')).toHaveAttribute('aria-pressed', 'true')
    expect(searchCalls(fetchStub)).toEqual([`${SEARCH_URL}/search?q=dune&page=1`])
  })

  it('picks the type of the list it was opened from, and searches only that type', async () => {
    const fetchStub = stubSearchResults([DUNE])

    renderAt('/tabs/home/movie')
    await searchFor('dune')
    await screen.findByText('Dune')

    expect(await searchTypePill('סרטים')).toHaveAttribute('aria-pressed', 'true')
    expect(await searchTypePill('הכל')).toHaveAttribute('aria-pressed', 'false')
    expect(searchCalls(fetchStub)).toEqual([`${SEARCH_URL}/search?q=dune&page=1&type=movie`])
  })

  it('searches again for games only when games are picked, even when the reply holds every type', async () => {
    const fetchStub = stubSearchResults([DUNE, DUNE_MESSIAH, SPICE_WARS])

    renderAt('/tabs/home')
    await searchFor('dune')
    await screen.findByText('Dune')
    await pickSearchType('משחקים')

    await waitFor(() => expect(screen.queryByText('Dune')).not.toBeInTheDocument())
    expect(await screen.findByText('Dune: Spice Wars')).toBeVisible()
    expect(screen.queryByText('Dune Messiah')).not.toBeInTheDocument()
    expect(await searchTypePill('משחקים')).toHaveAttribute('aria-pressed', 'true')
    expect(searchCalls(fetchStub).at(-1)).toBe(`${SEARCH_URL}/search?q=dune&page=1&type=game`)
  })

  it('shows every show when anime is picked, anime first, and leaves out the rest', async () => {
    stubSearchResults([DUNE, SEVERANCE, FRIEREN])

    renderAt('/tabs/home')
    await searchFor('frieren')
    await screen.findByText('Dune')
    await pickSearchType('אנימה')

    await waitFor(() => expect(screen.queryByText('Dune')).not.toBeInTheDocument())
    await expectInOrder(['Frieren', 'Severance'])
  })

  it('never shows or wipes the results of a type picked earlier, when they arrive late', async () => {
    const { reply, release } = holdingWhen(isEveryType, everyTypeOrGames)
    const fetchStub = stubSearchPages(reply)

    renderAt('/tabs/home')
    await searchFor('dune')
    await waitFor(() => expect(searchCalls(fetchStub)).toHaveLength(1))
    await pickSearchType('משחקים')
    await screen.findByText('Dune: Spice Wars')
    release()
    await settle()

    expect(screen.queryByText('Dune')).not.toBeInTheDocument()
    expect(screen.getByText('Dune: Spice Wars')).toBeVisible()
  })

  it('keeps the picked type when loading the next page', async () => {
    const fetchStub = stubSearchPages(pagesReply([{ results: [DUNE], hasMore: true }, { results: [DUNE_PART_TWO] }]))

    renderAt('/tabs/home/movie')
    await searchFor('dune')
    await screen.findByText('Dune')
    await revealEndOfResults()
    await screen.findByText('Dune: Part Two')

    expect(searchCalls(fetchStub)).toEqual([
      `${SEARCH_URL}/search?q=dune&page=1&type=movie`,
      `${SEARCH_URL}/search?q=dune&page=2&type=movie`,
    ])
  })

  it.each([
    ['אנימה', 'לא נמצאה אנימה'],
    ['סדרות', 'לא נמצאו סדרות'],
    ['סרטים', 'לא נמצאו סרטים'],
    ['ספרים', 'לא נמצאו ספרים'],
    ['משחקים', 'לא נמצאו משחקים'],
  ])('names the picked type %s when the search finds nothing', async (pill, message) => {
    stubSearchResults([])
    renderAt('/tabs/home')
    await openAdd()
    await pickSearchType(pill)
    await typeQuery('zzzz')

    const status = await searchStatus()

    await waitFor(() => expect(status).toHaveTextContent(message))
  })

  it('names the type of the list it was opened from when the search finds nothing', async () => {
    stubSearchResults([])
    renderAt('/tabs/home/movie')
    await searchFor('zzzz')

    const status = await searchStatus()

    await waitFor(() => expect(status).toHaveTextContent('לא נמצאו סרטים'))
  })

  it('names the picked type only once no more pages are on their way', async () => {
    const fetchStub = stubSearchPages(pagesReply([{ results: [], hasMore: true }, { results: [] }]))

    renderAt('/tabs/home/movie')
    await searchFor('dune')
    await waitFor(() => expect(searchCalls(fetchStub)).toHaveLength(1))
    await settle()

    expect(screen.queryByText(/לא נמצאו/)).not.toBeInTheDocument()

    await revealEndOfResults()

    expect(await screen.findByText('לא נמצאו סרטים')).toBeVisible()
  })

  it('says search is unavailable, not that no type was found, when the picked type source fails', async () => {
    stubSearchResults([], { unavailable: ['tmdb'] })
    renderAt('/tabs/home')
    await openAdd()
    await pickSearchType('סרטים')
    await typeQuery('zzzz')

    const status = await searchStatus()

    await waitFor(() => expect(status).toHaveTextContent('החיפוש לא זמין כרגע. אפשר להוסיף ידנית.'))
    expect(status).not.toHaveTextContent('לא נמצאו סרטים')
  })

  it('starts a manual entry with the picked type', async () => {
    stubSearchResults([])
    renderAt('/tabs/home')
    await openAdd()
    await pickSearchType('משחקים')
    await pressButton('לא מצאתי, הוספה ידנית')

    expect(await screen.findByLabelText('סוג')).toHaveValue('game')
  })

  it('starts a manual entry with the type of the list when every type is picked', async () => {
    stubSearchResults([])
    renderAt('/tabs/home/game')
    await openAdd()
    await pickSearchType('הכל')
    await pressButton('לא מצאתי, הוספה ידנית')

    expect(await screen.findByLabelText('סוג')).toHaveValue('game')
  })

  it('forgets the picked type once the sheet closes', async () => {
    stubSearchResults([])
    renderAt('/tabs/home/movie')
    await openAdd()
    await pickSearchType('משחקים')
    fireEvent.click(screen.getByText('ביטול'))
    await waitFor(() => expect(screen.queryByLabelText('חיפוש כותר')).not.toBeInTheDocument())
    await openAdd()

    expect(await searchTypePill('סרטים')).toHaveAttribute('aria-pressed', 'true')
  })
})
