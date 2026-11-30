import { useCallback, useEffect, useState } from 'react'
import type { SearchTypeFilter, TypeFilter } from '../../domain/entries'
import { searchTitles } from '../../search/client'
import { appendPage, type LoadedPages, type MoreStatus, NO_PAGES } from '../../search/pages'

const MINIMUM_QUERY_LENGTH = 2

const SEARCH_DELAY_MS = 300

const FIRST_PAGE = 1

type SearchOutcome = { phase: 'failed' } | ({ phase: 'done' } & LoadedPages)

export type SearchState = { phase: 'idle' } | { phase: 'searching' } | SearchOutcome

type Settled = { query: string; searchType: SearchTypeFilter; signal: AbortSignal; outcome: SearchOutcome }

const isShowing = (
  settled: Settled | undefined,
  query: string,
  searchType: SearchTypeFilter,
): settled is Settled => settled?.query === query && settled.searchType === searchType && !settled.signal.aborted

function searchState(
  settled: Settled | undefined,
  trimmedQuery: string,
  searchType: SearchTypeFilter,
  isSearchable: boolean,
): SearchState {
  if (!isSearchable) {
    return { phase: 'idle' }
  }

  return isShowing(settled, trimmedQuery, searchType) ? settled.outcome : { phase: 'searching' }
}

export function useTitleSearch(query: string, searchType: SearchTypeFilter, leadType: TypeFilter) {
  const [settled, setSettled] = useState<Settled>()
  const trimmedQuery = query.trim()
  const isSearchable = trimmedQuery.length >= MINIMUM_QUERY_LENGTH

  useEffect(() => {
    if (!isSearchable) {
      return
    }

    const controller = new AbortController()
    const { signal } = controller

    const settle = (outcome: SearchOutcome) => {
      if (!signal.aborted) {
        setSettled({ query: trimmedQuery, searchType, signal, outcome })
      }
    }

    const timer = setTimeout(() => {
      searchTitles(trimmedQuery, FIRST_PAGE, searchType, signal)
        .then((response) =>
          settle({ phase: 'done', ...appendPage(NO_PAGES, response, FIRST_PAGE, searchType, leadType) }),
        )
        .catch(() => settle({ phase: 'failed' }))
    }, SEARCH_DELAY_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedQuery, isSearchable, searchType, leadType])

  const fetchNextPage = useCallback(
    ({ query: shownQuery, searchType: shownType, signal }: Settled, nextPage: number) => {
      const update = (change: (latest: LoadedPages) => LoadedPages) =>
        setSettled((latest) =>
          latest?.signal === signal && latest.outcome.phase === 'done'
            ? { ...latest, outcome: { phase: 'done', ...change(latest.outcome) } }
            : latest,
        )

      update((latest) => ({ ...latest, more: 'loading' }))
      searchTitles(shownQuery, nextPage, shownType, signal)
        .then((response) => update((latest) => appendPage(latest, response, nextPage, shownType, leadType)))
        .catch(() => {
          if (!signal.aborted) {
            update((latest) => ({ ...latest, more: 'failed' }))
          }
        })
    },
    [leadType],
  )

  const loadFrom = useCallback(
    (expected: MoreStatus) => {
      if (
        isShowing(settled, trimmedQuery, searchType) &&
        settled.outcome.phase === 'done' &&
        settled.outcome.more === expected &&
        settled.outcome.hasMore
      ) {
        fetchNextPage(settled, settled.outcome.page + 1)
      }
    },
    [settled, trimmedQuery, searchType, fetchNextPage],
  )

  const loadMore = useCallback(() => loadFrom('idle'), [loadFrom])

  const retryLoadMore = useCallback(() => loadFrom('failed'), [loadFrom])

  return { search: searchState(settled, trimmedQuery, searchType, isSearchable), loadMore, retryLoadMore }
}
