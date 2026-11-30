import { array, type GenericSchema, type InferOutput, nullish, number, object, string } from 'valibot'
import type { Env, SearchResult, SourcePage } from './types'
import { isUsableTitle, parseUpstreamJson } from './upstream'

export const TMDB_URL = 'https://api.themoviedb.org/3'
const MULTI_SEARCH_PATH = 'search/multi'
const MOVIE_SEARCH_PATH = 'search/movie'
const TV_SEARCH_PATH = 'search/tv'
const TV_URL = `${TMDB_URL}/tv`
export const TV_REFERENCE_PREFIX = 'tv/'
const POSTER_URL = 'https://image.tmdb.org/t/p/w342'
const MOVIE_MEDIA_TYPE = 'movie'
const TV_MEDIA_TYPE = 'tv'
const ANIMATION_GENRE_ID = 16
const JAPAN_COUNTRY_CODE = 'JP'
const LEADING_YEAR = /^\d{4}/
const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/
const ISO_DATE_LENGTH = 10
const FIRST_REGULAR_SEASON = 1
const FINISHED_STATUSES: readonly string[] = ['Ended', 'Canceled']
const FIXED_SEARCH_PARAMS = { include_adult: 'false', language: 'en-US' }

const entrySchema = object({
  id: number(),
  media_type: nullish(string()),
  title: nullish(string()),
  name: nullish(string()),
  release_date: nullish(string()),
  first_air_date: nullish(string()),
  poster_path: nullish(string()),
  genre_ids: nullish(array(number())),
  origin_country: nullish(array(string())),
})

const responseSchema = object({ results: array(entrySchema), total_pages: number() })

const seasonSchema = object({ season_number: number(), air_date: nullish(string()) })
const tvDetailsSchema = object({
  seasons: nullish(array(seasonSchema), []),
  status: nullish(string()),
  last_air_date: nullish(string()),
})

type TmdbSeason = InferOutput<typeof seasonSchema>

type SeasonFacts = { seasons: number; endYear?: number }

type TmdbEntry = InferOutput<typeof entrySchema>

type TmdbMediaKind = typeof MOVIE_MEDIA_TYPE | typeof TV_MEDIA_TYPE

function isMovieOrTv(kind: string | null | undefined): kind is TmdbMediaKind {
  return kind === MOVIE_MEDIA_TYPE || kind === TV_MEDIA_TYPE
}

function tvType(entry: TmdbEntry): SearchResult['type'] {
  const isAnimation = entry.genre_ids?.includes(ANIMATION_GENRE_ID)
  const isFromJapan = entry.origin_country?.includes(JAPAN_COUNTRY_CODE)

  return isAnimation && isFromJapan ? 'anime' : 'series'
}

function yearOf(date: string | null | undefined) {
  const leadingYear = date?.match(LEADING_YEAR)

  return leadingYear ? Number(leadingYear[0]) : undefined
}

export function isFullDate(date: string | null | undefined): date is string {
  return typeof date === 'string' && FULL_DATE.test(date)
}

export function todayUtc() {
  return new Date().toISOString().slice(0, ISO_DATE_LENGTH)
}

function hasAiredRegularSeason(season: TmdbSeason, today: string) {
  return season.season_number >= FIRST_REGULAR_SEASON && isFullDate(season.air_date) && season.air_date <= today
}

function toSearchResults(entry: TmdbEntry, kind: TmdbMediaKind): SearchResult[] {
  const isMovie = kind === MOVIE_MEDIA_TYPE
  const title = isMovie ? entry.title : entry.name
  const date = isMovie ? entry.release_date : entry.first_air_date

  if (!isUsableTitle(title)) {
    return []
  }

  return [
    {
      source: 'tmdb',
      sourceId: `${kind}/${entry.id}`,
      title,
      type: isMovie ? 'movie' : tvType(entry),
      year: yearOf(date),
      posterUrl: entry.poster_path ? `${POSTER_URL}${entry.poster_path}` : undefined,
      ...(entry.genre_ids ? { genreIds: entry.genre_ids } : {}),
    },
  ]
}

function isFinishedStatus(status: string | null | undefined) {
  return typeof status === 'string' && FINISHED_STATUSES.includes(status)
}

export function authorizedHeaders(env: Env) {
  if (!env.TMDB_TOKEN) {
    throw new Error('TMDB_TOKEN is not set')
  }

  return { Authorization: `Bearer ${env.TMDB_TOKEN}` }
}

export async function tmdbJson<Output>(path: string, headers: HeadersInit, schema: GenericSchema<unknown, Output>) {
  return parseUpstreamJson(await fetch(`${TMDB_URL}/${path}`, { headers }), schema)
}

function entryResults(entry: TmdbEntry, stampedKind?: TmdbMediaKind): SearchResult[] {
  const kind = entry.media_type ?? stampedKind

  return isMovieOrTv(kind) ? toSearchResults(entry, kind) : []
}

async function searchTmdbAt(
  path: string,
  query: string,
  page: number,
  env: Env,
  stampedKind?: TmdbMediaKind,
): Promise<SourcePage> {
  const headers = authorizedHeaders(env)
  const url = new URL(`${TMDB_URL}/${path}`)

  url.search = new URLSearchParams({ query, ...FIXED_SEARCH_PARAMS, page: String(page) }).toString()

  const response = await fetch(url, { headers })
  const { results, total_pages: totalPages } = await parseUpstreamJson(response, responseSchema)

  return { results: results.flatMap((entry) => entryResults(entry, stampedKind)), hasMore: page < totalPages }
}

export function searchTmdb(query: string, page: number, env: Env): Promise<SourcePage> {
  return searchTmdbAt(MULTI_SEARCH_PATH, query, page, env)
}

export function searchTmdbMovies(query: string, page: number, env: Env): Promise<SourcePage> {
  return searchTmdbAt(MOVIE_SEARCH_PATH, query, page, env, MOVIE_MEDIA_TYPE)
}

export function searchTmdbShows(query: string, page: number, env: Env): Promise<SourcePage> {
  return searchTmdbAt(TV_SEARCH_PATH, query, page, env, TV_MEDIA_TYPE)
}

export async function tmdbSeasonFacts(tvId: string, env: Env): Promise<SeasonFacts> {
  const headers = authorizedHeaders(env)
  const response = await fetch(`${TV_URL}/${tvId}`, { headers })
  const { seasons, status, last_air_date } = await parseUpstreamJson(response, tvDetailsSchema)
  const today = todayUtc()
  const airedSeasons = seasons.filter((season) => hasAiredRegularSeason(season, today)).length
  const endYear = isFinishedStatus(status) ? yearOf(last_air_date) : undefined

  return { seasons: airedSeasons, endYear }
}
