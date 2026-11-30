type SourceName ='tmdb' | 'openlibrary' | 'igdb'

export const SEARCH_TYPES = ['anime', 'series', 'movie', 'book', 'game'] as const

export type SearchType = (typeof SEARCH_TYPES)[number]

export type SearchResult = {
  source: SourceName
  sourceId: string
  title: string
  type: SearchType
  year?: number
  posterUrl?: string
  genreIds?: number[]
}

export type SourcePage = {
  results: SearchResult[]
  hasMore: boolean
}

export type Source = {
  name: SourceName
  search: (query: string, page: number, env: Env) => Promise<SourcePage>
}

export type SearchResponse = {
  results: SearchResult[]
  unavailable: SourceName[]
  hasMore: boolean
}

export type TitleDetails = {
  originalTitle?: string
  genres: { id: number; name: string }[]
  creators: string[]
  cast: string[]
  networks: string[]
  episodes?: number
  episodeMinutes?: number
  runtimeMinutes?: number
  nextEpisodeDate?: string
  watchInIsrael: string[]
}

export type TitleLength = { minutes?: number }

export type Env = {
  ALLOWED_ORIGINS: string
  TMDB_TOKEN?: string
  TWITCH_CLIENT_ID?: string
  TWITCH_CLIENT_SECRET?: string
}
