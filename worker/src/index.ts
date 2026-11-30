import {
  check,
  maxLength,
  maxValue,
  minLength,
  minValue,
  nullable,
  nullish,
  object,
  picklist,
  pipe,
  regex,
  safeParse,
  string,
  transform,
  trim,
} from 'valibot'
import { corsHeaders, forbiddenResponse, isAllowedOrigin, preflightResponse } from './cors'
import { searchIgdb } from './igdb'
import { searchOpenLibrary } from './openLibrary'
import { searchTmdb, searchTmdbMovies, searchTmdbShows, TV_REFERENCE_PREFIX, tmdbSeasonFacts } from './tmdb'
import { tmdbTitleDetails } from './tmdbDetails'
import { tmdbTitleMinutes } from './tmdbLength'
import { type Env, SEARCH_TYPES, type SearchResponse, type SearchType, type Source } from './types'

const SEARCH_PATH = '/search'
const SEASONS_PATH = '/seasons'
const DETAILS_PATH = '/details'
const LENGTH_PATH = '/length'
const READ_METHOD = 'GET'
const PREFLIGHT_METHOD = 'OPTIONS'
const QUERY_PARAMETER = 'q'
const PAGE_PARAMETER = 'page'
const TYPE_PARAMETER = 'type'
const TV_PARAMETER = 'tv'
const TITLE_PARAMETER = 'title'
const SEASON_PARAMETER = 'season'
const MIN_QUERY_LENGTH = 2
const MAX_QUERY_LENGTH = 100
const FIRST_PAGE = 1
const MAX_PAGE = 500
const FIRST_SEASON = 1
const MAX_SEASON = 1000
const DIGITS_ONLY = /^\d+$/
const TMDB_TITLE_REFERENCE = /^(tv|movie)\/\d+$/
const SOURCE_DEADLINE_MS = 8000
const BAD_REQUEST_STATUS = 400
const NOT_FOUND_STATUS = 404
const BAD_GATEWAY_STATUS = 502

const OPEN_LIBRARY_SOURCE: Source = { name: 'openlibrary', search: searchOpenLibrary }
const IGDB_SOURCE: Source = { name: 'igdb', search: searchIgdb }
const TMDB_SHOWS_SOURCE: Source = { name: 'tmdb', search: searchTmdbShows }

const SOURCES: readonly Source[] = [{ name: 'tmdb', search: searchTmdb }, OPEN_LIBRARY_SOURCE, IGDB_SOURCE]

const SOURCES_BY_TYPE: Record<SearchType, readonly Source[]> = {
  movie: [{ name: 'tmdb', search: searchTmdbMovies }],
  anime: [TMDB_SHOWS_SOURCE],
  series: [TMDB_SHOWS_SOURCE],
  book: [OPEN_LIBRARY_SOURCE],
  game: [IGDB_SOURCE],
}

const querySchema = pipe(string(), trim(), minLength(MIN_QUERY_LENGTH), maxLength(MAX_QUERY_LENGTH))

const pageSchema = nullish(
  pipe(string(), regex(DIGITS_ONLY), transform(Number), minValue(FIRST_PAGE), maxValue(MAX_PAGE)),
  String(FIRST_PAGE),
)

const typeSchema = nullish(picklist(SEARCH_TYPES))

const tvIdSchema = pipe(string(), regex(DIGITS_ONLY))
const titleSchema = pipe(string(), regex(TMDB_TITLE_REFERENCE))

const seasonNumberSchema = pipe(
  string(),
  regex(DIGITS_ONLY),
  transform(Number),
  minValue(FIRST_SEASON),
  maxValue(MAX_SEASON),
)

const lengthSchema = pipe(
  object({ title: titleSchema, season: nullable(seasonNumberSchema) }),
  check(({ title, season }) => title.startsWith(TV_REFERENCE_PREFIX) === (season !== null)),
)

function rejectAtDeadline(): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(() => reject(new Error('Source missed the deadline')), SOURCE_DEADLINE_MS)
  })
}

async function searchSources(
  query: string,
  page: number,
  env: Env,
  sources: readonly Source[],
): Promise<SearchResponse> {
  const outcomes = await Promise.allSettled(
    sources.map((source) => Promise.race([source.search(query, page, env), rejectAtDeadline()])),
  )

  const answeredPages = outcomes.flatMap((outcome) => (outcome.status === 'fulfilled' ? [outcome.value] : []))

  return {
    results: answeredPages.flatMap((sourcePage) => sourcePage.results),
    unavailable: sources.filter((_source, index) => outcomes[index].status === 'rejected').map((source) => source.name),
    hasMore: page < MAX_PAGE && answeredPages.some((sourcePage) => sourcePage.hasMore),
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin')

    if (!isAllowedOrigin(origin, env.ALLOWED_ORIGINS)) {
      return forbiddenResponse()
    }

    if (request.method === PREFLIGHT_METHOD) {
      return preflightResponse(origin)
    }

    const headers = corsHeaders(origin)
    const url = new URL(request.url)

    if (request.method !== READ_METHOD) {
      return new Response(null, { status: NOT_FOUND_STATUS, headers })
    }

    if (url.pathname === SEARCH_PATH) {
      const query = safeParse(querySchema, url.searchParams.get(QUERY_PARAMETER))
      const page = safeParse(pageSchema, url.searchParams.get(PAGE_PARAMETER))
      const type = safeParse(typeSchema, url.searchParams.get(TYPE_PARAMETER))

      if (!query.success || !page.success || !type.success) {
        return new Response(null, { status: BAD_REQUEST_STATUS, headers })
      }

      const sources = type.output ? SOURCES_BY_TYPE[type.output] : SOURCES

      return Response.json(await searchSources(query.output, page.output, env, sources), { headers })
    }

    if (url.pathname === SEASONS_PATH) {
      const tvId = safeParse(tvIdSchema, url.searchParams.get(TV_PARAMETER))

      if (!tvId.success) {
        return new Response(null, { status: BAD_REQUEST_STATUS, headers })
      }

      try {
        return Response.json(await tmdbSeasonFacts(tvId.output, env), { headers })
      } catch {
        return new Response(null, { status: BAD_GATEWAY_STATUS, headers })
      }
    }

    if (url.pathname === DETAILS_PATH) {
      const title = safeParse(titleSchema, url.searchParams.get(TITLE_PARAMETER))

      if (!title.success) {
        return new Response(null, { status: BAD_REQUEST_STATUS, headers })
      }

      try {
        return Response.json(await tmdbTitleDetails(title.output, env), { headers })
      } catch {
        return new Response(null, { status: BAD_GATEWAY_STATUS, headers })
      }
    }

    if (url.pathname === LENGTH_PATH) {
      const length = safeParse(lengthSchema, {
        title: url.searchParams.get(TITLE_PARAMETER),
        season: url.searchParams.get(SEASON_PARAMETER),
      })

      if (!length.success) {
        return new Response(null, { status: BAD_REQUEST_STATUS, headers })
      }

      const { title, season } = length.output

      try {
        return Response.json(await tmdbTitleMinutes(title, season, env), { headers })
      } catch {
        return new Response(null, { status: BAD_GATEWAY_STATUS, headers })
      }
    }

    return new Response(null, { status: NOT_FOUND_STATUS, headers })
  },
} satisfies ExportedHandler<Env>
