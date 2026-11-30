import { afterEach, vi } from 'vitest'
import worker from '../../src/index'
import type { Env, SearchResponse } from '../../src/types'

export const APP_ORIGIN = 'https://shalom-borohov.github.io'
export const LOCAL_ORIGIN = 'http://localhost:5173'
export const OTHER_ORIGIN = 'https://not-the-app.example'
export const BASE_ENV: Env = { ALLOWED_ORIGINS: `${APP_ORIGIN},${LOCAL_ORIGIN}` }
export const ALLOWED_ORIGIN_HEADERS = { Origin: APP_ORIGIN }
export const TMDB_HOST = 'api.themoviedb.org'
export const TMDB_ENV: Env = { ...BASE_ENV, TMDB_TOKEN: 'tmdb-test-token' }

export const ALL_CREDENTIALS_ENV: Env = {
  ...TMDB_ENV,
  TWITCH_CLIENT_ID: 'test-client-id',
  TWITCH_CLIENT_SECRET: 'test-client-secret',
}

export const OPEN_LIBRARY_HOST = 'openlibrary.org'
export const TWITCH_HOST = 'id.twitch.tv'
export const IGDB_HOST = 'api.igdb.com'
export const WORKER_URL = 'https://finished-titles-search.example'
export const TODAY = '2026-11-12'

export function freezeToday() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(`${TODAY}T12:00:00Z`)
}

export const emptyOpenLibraryReply = () => Response.json({ docs: [], numFound: 0 })

export const twitchReply = () => Response.json({ access_token: 'token' })

export function igdbGames(count: number) {
  return Array.from({ length: count }, (_, position) => ({ id: position + 1, name: `Game ${position + 1}` }))
}

export type RecordedRequest = {
  url: URL
  method: string
  headers: Headers
  body: string
}

type UpstreamHandler = (request: RecordedRequest) => Response | Promise<Response>

export function stubUpstreams(handlers: Record<string, UpstreamHandler>): RecordedRequest[] {
  const recorded: RecordedRequest[] = []

  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const outgoing = new Request(input, init)
    const url = new URL(outgoing.url)

    const request: RecordedRequest = {
      url,
      method: outgoing.method,
      headers: outgoing.headers,
      body: await outgoing.text(),
    }

    recorded.push(request)

    if (!Object.hasOwn(handlers, url.hostname)) {
      throw new Error(`Unexpected upstream ${url.hostname}`)
    }

    return handlers[url.hostname](request)
  })

  return recorded
}

export function requestTo(recorded: RecordedRequest[], hostname: string): RecordedRequest {
  const request = recorded.find(({ url }) => url.hostname === hostname)

  if (!request) {
    throw new Error(`No request reached ${hostname}`)
  }

  return request
}

export function callWorker(path: string, init: RequestInit, env: Env = BASE_ENV) {
  return worker.fetch(new Request(`${WORKER_URL}${path}`, init), env)
}

export function searchPath(query: string, page?: number, type?: string) {
  const params = new URLSearchParams({ q: query })

  if (page !== undefined) {
    params.set('page', String(page))
  }

  if (type !== undefined) {
    params.set('type', type)
  }

  return `/search?${params}`
}

type SearchOptions = {
  env?: Env
  page?: number
  type?: string
}

export function search(query: string, { env = BASE_ENV, page, type }: SearchOptions = {}) {
  return callWorker(searchPath(query, page, type), { headers: ALLOWED_ORIGIN_HEADERS }, env)
}

export async function searchBody(query: string, options: SearchOptions = {}) {
  const response = await search(query, options)

  return response.json<SearchResponse>()
}

export async function freshSearcher(env: Env) {
  const { default: freshWorker } = await import('../../src/index')

  return async (query: string, page?: number, type?: string) => {
    const response = await freshWorker.fetch(
      new Request(`${WORKER_URL}${searchPath(query, page, type)}`, { headers: ALLOWED_ORIGIN_HEADERS }),
      env,
    )

    return response.json<SearchResponse>()
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
