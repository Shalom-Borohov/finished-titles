import { describe, expect, it, vi } from 'vitest'
import {
  ALL_CREDENTIALS_ENV,
  BASE_ENV,
  emptyOpenLibraryReply,
  freshSearcher,
  IGDB_HOST,
  OPEN_LIBRARY_HOST,
  search,
  searchBody,
  stubUpstreams,
  TMDB_HOST,
  TWITCH_HOST,
  twitchReply,
} from './helpers/worker'

const SINGLE_PAGE = 1
const SEARCH_MOVIE_PATH = '/3/search/movie'
const SEARCH_TV_PATH = '/3/search/tv'
const OPEN_LIBRARY_SEARCH_PATH = '/search.json'
const TWITCH_TOKEN_PATH = '/oauth2/token'
const IGDB_GAMES_PATH = '/v4/games'

const tmdbMovies = [{ id: 438631, title: 'Dune', release_date: '2021-09-15' }]

const tmdbShows = [
  { id: 209867, name: 'Frieren', first_air_date: '2023-09-29', genre_ids: [16, 10765], origin_country: ['JP'] },
  { id: 1396, name: 'Breaking Bad', first_air_date: '2008-01-20', genre_ids: [18], origin_country: ['US'] },
]

const tmdbReply = (results: object[]) => Response.json({ page: SINGLE_PAGE, results, total_pages: SINGLE_PAGE })
const igdbReply = () => Response.json([{ id: 1, name: 'Dune: Awakening' }])

function everySourceAnswering(tmdbResults: object[]) {
  return {
    [TMDB_HOST]: () => tmdbReply(tmdbResults),
    [OPEN_LIBRARY_HOST]: emptyOpenLibraryReply,
    [TWITCH_HOST]: twitchReply,
    [IGDB_HOST]: igdbReply,
  }
}

function hostsAndPaths(requests: ReturnType<typeof stubUpstreams>) {
  return requests.map(({ url }) => `${url.hostname}${url.pathname}`)
}

describe('search by type', () => {
  it('asks only TMDB movie search for a movie and keys results as movies', async () => {
    const requests = stubUpstreams(everySourceAnswering(tmdbMovies))

    const body = await searchBody('dune', { env: ALL_CREDENTIALS_ENV, type: 'movie' })

    expect(hostsAndPaths(requests)).toEqual([`${TMDB_HOST}${SEARCH_MOVIE_PATH}`])
    expect(body).toEqual({
      results: [{ source: 'tmdb', sourceId: 'movie/438631', title: 'Dune', type: 'movie', year: 2021 }],
      unavailable: [],
      hasMore: false,
    })
  })

  it.each(['anime', 'series'])('asks only TMDB TV search for %s and keeps the anime guess', async (type) => {
    const requests = stubUpstreams(everySourceAnswering(tmdbShows))

    const body = await searchBody('frieren', { env: ALL_CREDENTIALS_ENV, type })

    expect(hostsAndPaths(requests)).toEqual([`${TMDB_HOST}${SEARCH_TV_PATH}`])
    expect(body.results).toEqual([
      { source: 'tmdb', sourceId: 'tv/209867', title: 'Frieren', type: 'anime', year: 2023, genreIds: [16, 10765] },
      { source: 'tmdb', sourceId: 'tv/1396', title: 'Breaking Bad', type: 'series', year: 2008, genreIds: [18] },
    ])
  })

  it('asks only Open Library for a book', async () => {
    const requests = stubUpstreams(everySourceAnswering(tmdbMovies))

    const body = await searchBody('dune', { env: ALL_CREDENTIALS_ENV, type: 'book' })

    expect(hostsAndPaths(requests)).toEqual([`${OPEN_LIBRARY_HOST}${OPEN_LIBRARY_SEARCH_PATH}`])
    expect(body).toEqual({ results: [], unavailable: [], hasMore: false })
  })

  it('asks only Twitch and IGDB for a game', async () => {
    vi.resetModules()

    const requests = stubUpstreams(everySourceAnswering(tmdbMovies))
    const searchFresh = await freshSearcher(ALL_CREDENTIALS_ENV)

    const body = await searchFresh('dune', SINGLE_PAGE, 'game')

    expect(hostsAndPaths(requests)).toEqual([`${TWITCH_HOST}${TWITCH_TOKEN_PATH}`, `${IGDB_HOST}${IGDB_GAMES_PATH}`])
    expect(body.results).toEqual([{ source: 'igdb', sourceId: '1', title: 'Dune: Awakening', type: 'game' }])
  })

  it('lists only the asked source as unavailable when it fails', async () => {
    const requests = stubUpstreams(everySourceAnswering(tmdbMovies))

    const body = await searchBody('dune', { env: BASE_ENV, type: 'movie' })

    expect(requests).toEqual([])
    expect(body).toEqual({ results: [], unavailable: ['tmdb'], hasMore: false })
  })
})

describe('search type validation', () => {
  it.each([
    ['a type with no source', 'comic'],
    ['empty', ''],
    ['upper case', 'MOVIE'],
  ])('answers 400 with an empty body and no upstream call when type is %s', async (_description, type) => {
    const requests = stubUpstreams({})

    const response = await search('dune', { env: ALL_CREDENTIALS_ENV, type })

    expect(response.status).toBe(400)
    expect(await response.text()).toBe('')
    expect(requests).toEqual([])
  })
})
