import { describe, expect, it } from 'vitest'
import {
  awaitingTmdbFill,
  filterEntries,
  findExisting,
  homeTiles,
  normalizeEntry,
  offeredGenres,
  offeredRatings,
  offeredStatuses,
  sortNewestFirst,
  verdictLabel,
} from '../../src/domain/entries'
import { entry } from '../helpers/entries'

const titles = (entries: { title: string }[]) => entries.map(({ title }) => title)

describe('sortNewestFirst', () => {
  it('orders by finish date, with year-only after exact dates of that year and blanks last', () => {
    const entries = [
      entry({ title: 'blank', finishedOn: undefined }),
      entry({ title: '2024 only', finishedOn: '2024' }),
      entry({ title: 'March 2024', finishedOn: '2024-03-10' }),
      entry({ title: '2025', finishedOn: '2025-01-01' }),
      entry({ title: 'June 2024', finishedOn: '2024-06-01' }),
    ]

    expect(titles(sortNewestFirst(entries))).toEqual(['2025', 'June 2024', 'March 2024', '2024 only', 'blank'])
  })

  it('puts the later-added entry first on a tie', () => {
    const entries = [
      entry({ title: 'earlier', finishedOn: '2025', createdAt: 1 }),
      entry({ title: 'later', finishedOn: '2025', createdAt: 2 }),
      entry({ title: 'blank earlier', createdAt: 3 }),
      entry({ title: 'blank later', createdAt: 4 }),
    ]

    expect(titles(sortNewestFirst(entries))).toEqual(['later', 'earlier', 'blank later', 'blank earlier'])
  })
})

describe('verdictLabel', () => {
  it('shows the rating of a finished entry', () => {
    expect(verdictLabel(entry({ rating: 'favorite' }))).toBe('אהוב במיוחד')
  })

  it('adds the seasons watched', () => {
    expect(verdictLabel(entry({ type: 'anime', rating: 'liked', seasons: 4 }))).toBe('אהבתי · 4 עונות')
  })

  it('leaves out a single season, which says little in a small grid', () => {
    expect(verdictLabel(entry({ type: 'series', rating: 'favorite', seasons: 1 }))).toBe('אהוב במיוחד')
  })

  it('is empty when a finished entry has nothing to show', () => {
    expect(verdictLabel(entry())).toBe('')
  })

  it('shows where a show stopped', () => {
    expect(verdictLabel(entry({ type: 'series', status: 'stopped', stoppedSeason: 2, rating: 'okay' }))).toBe('נעצר בעונה 2')
  })

  it('shows stopped without a season', () => {
    expect(verdictLabel(entry({ type: 'book', status: 'stopped' }))).toBe('נעצר')
  })

  it('shows that a game is still being played, whatever its rating', () => {
    expect(verdictLabel(entry({ type: 'game', status: 'ongoing', rating: 'loved' }))).toBe('ממשיך')
  })
})

describe('filterEntries', () => {
  const entries = [
    entry({ title: 'Dune', type: 'movie' }),
    entry({ title: 'Lost', type: 'series', status: 'stopped' }),
    entry({ title: 'Dark', type: 'series' }),
  ]

  it('keeps one type', () => {
    expect(titles(filterEntries(entries, { type: 'series', status: 'all', query: '' }))).toEqual(['Lost', 'Dark'])
  })

  it('keeps one status', () => {
    expect(titles(filterEntries(entries, { type: 'series', status: 'stopped', query: '' }))).toEqual(['Lost'])
  })

  it('searches titles ignoring case and surrounding spaces', () => {
    expect(titles(filterEntries(entries, { type: 'series', status: 'all', query: '  dAr ' }))).toEqual(['Dark'])
  })

  it('can span every type', () => {
    expect(titles(filterEntries(entries, { type: 'all', status: 'all', query: 'd' }))).toEqual(['Dune', 'Dark'])
  })
})

describe('filterEntries search folding', () => {
  const entries = [
    entry({ title: 'Shōgun', type: 'series' }),
    entry({ title: 'Spider-Man: No Way Home', type: 'movie' }),
    entry({ title: 'צ׳ארלי ואנדרסון', type: 'series' }),
    entry({ title: 'דוד ״הגדול״', type: 'book' }),
    entry({ title: 'Mr. Robot', type: 'series' }),
    entry({ title: 'Love, Death + Robots', type: 'series' }),
  ]

  const searched = (query: string) => titles(filterEntries(entries, { type: 'all', status: 'all', query }))

  it('ignores accents', () => {
    expect(searched('shogun')).toEqual(['Shōgun'])
  })

  it('ignores hyphens, spaces and punctuation on both sides', () => {
    expect(searched('spiderman nowayhome')).toEqual(['Spider-Man: No Way Home'])
    expect(searched('mr robot')).toEqual(['Mr. Robot'])
  })

  it('ignores symbols such as a plus sign', () => {
    expect(searched('love death robots')).toEqual(['Love, Death + Robots'])
  })

  it('treats a Hebrew geresh or gershayim like a plain quote or apostrophe', () => {
    expect(searched("צ'ארלי")).toEqual(['צ׳ארלי ואנדרסון'])
    expect(searched('"הגדול"')).toEqual(['דוד ״הגדול״'])
  })
})

describe('filterEntries by rating and genre', () => {
  const entries = [
    entry({ title: 'Dune', rating: 'favorite', genres: ['scifi', 'drama'] }),
    entry({ title: 'Lost', rating: 'favorite', status: 'stopped', genres: ['drama', 'mystery'] }),
    entry({ title: 'Dark', rating: 'loved', genres: ['scifi'] }),
    entry({ title: 'Diner', rating: 'liked' }),
  ]

  const everything = { type: 'all', status: 'all', query: '' } as const

  it('keeps the exact rating word, stopped titles included', () => {
    expect(titles(filterEntries(entries, { ...everything, rating: 'favorite' }))).toEqual(['Dune', 'Lost'])
  })

  it('keeps titles that have the genre among theirs', () => {
    expect(titles(filterEntries(entries, { ...everything, genre: 'scifi' }))).toEqual(['Dune', 'Dark'])
  })

  it('combines rating and genre with status and search', () => {
    expect(titles(filterEntries(entries, { ...everything, rating: 'favorite', genre: 'drama' }))).toEqual(['Dune', 'Lost'])
    expect(titles(filterEntries(entries, { ...everything, status: 'stopped', genre: 'drama' }))).toEqual(['Lost'])
    expect(titles(filterEntries(entries, { ...everything, query: 'da', genre: 'scifi' }))).toEqual(['Dark'])
    expect(titles(filterEntries(entries, { ...everything, rating: 'loved', genre: 'drama' }))).toEqual([])
  })
})

describe('offeredRatings and offeredGenres', () => {
  const entries = [
    entry({ rating: 'okay', genres: ['western', 'action'] }),
    entry({ rating: 'favorite', status: 'stopped', genres: [] }),
    entry({ rating: 'okay', genres: ['action', 'horror'] }),
    entry({}),
  ]

  it('offers only the ratings some title has, in rating order', () => {
    expect(offeredRatings(entries)).toEqual(['favorite', 'okay'])
  })

  it('offers only the genres some title has, in genre order', () => {
    expect(offeredGenres(entries)).toEqual(['horror', 'action', 'western'])
  })

  it('offers nothing for titles without ratings or genres', () => {
    expect(offeredRatings([entry({})])).toEqual([])
    expect(offeredGenres([entry({ genres: [] })])).toEqual([])
  })
})

describe('offeredStatuses', () => {
  it('offers only the statuses some title has, finished then stopped then ongoing', () => {
    const entries = [
      entry({ type: 'game', status: 'ongoing' }),
      entry({ type: 'game', status: 'finished' }),
      entry({ type: 'game', status: 'ongoing' }),
    ]

    expect(offeredStatuses(entries)).toEqual(['finished', 'ongoing'])
  })

  it('offers nothing for an empty list', () => {
    expect(offeredStatuses([])).toEqual([])
  })
})

describe('awaitingTmdbFill', () => {
  it('lists TMDB titles whose genres or lengths were never set', () => {
    const entries = [
      entry({ title: 'Waiting for both', source: 'tmdb', sourceId: 'movie/1' }),
      entry({ title: 'Waiting for genres', source: 'tmdb', sourceId: 'movie/2', lengthMinutes: [120] }),
      entry({ title: 'Waiting for a length', source: 'tmdb', sourceId: 'movie/3', genres: ['drama'] }),
      entry({ title: 'Cleared', source: 'tmdb', sourceId: 'movie/4', genres: [], lengthMinutes: [] }),
      entry({ title: 'Filled', source: 'tmdb', sourceId: 'tv/5', genres: ['drama'], lengthMinutes: [480, 0] }),
      entry({ title: 'Manual' }),
      entry({ title: 'Book', type: 'book', source: 'openlibrary', sourceId: '/works/OL1W' }),
    ]

    expect(titles(awaitingTmdbFill(entries))).toEqual(['Waiting for both', 'Waiting for genres', 'Waiting for a length'])
  })
})

describe('homeTiles', () => {
  it('has a tile per type, with counts, even when empty', () => {
    const tiles = homeTiles([entry({ type: 'anime' }), entry({ type: 'anime' }), entry({ type: 'book' })])

    expect(tiles.map(({ type, count }) => [type, count])).toEqual([
      ['anime', 2],
      ['series', 0],
      ['movie', 0],
      ['book', 1],
      ['game', 0],
      ['comic', 0],
      ['other', 0],
    ])
  })

  it('fans the three most recent titles, including those with no poster', () => {
    const tiles = homeTiles([
      entry({ title: 'Oldest', type: 'anime', finishedOn: '2021', posterUrl: 'oldest.jpg' }),
      entry({ title: 'Third', type: 'anime', finishedOn: '2022', posterUrl: 'third.jpg' }),
      entry({ title: 'No poster', type: 'anime', finishedOn: '2023' }),
      entry({ title: 'Newest', type: 'anime', finishedOn: '2025', posterUrl: 'newest.jpg' }),
    ])

    expect(tiles[0].posters.map(({ title }) => title)).toEqual(['Newest', 'No poster', 'Third'])
  })
})

describe('findExisting', () => {
  const dune = entry({ title: 'Dune', type: 'movie', source: 'tmdb', sourceId: '438631' })
  const notes = entry({ title: 'My Comic', type: 'comic' })

  it('matches the same source and source ID, even if the title was edited', () => {
    const edited = { ...dune, title: 'Dune 2021' }

    expect(findExisting([edited], { title: 'Dune', type: 'movie', source: 'tmdb', sourceId: '438631' })).toBe(edited)
  })

  it('does not match another record with the same title', () => {
    expect(findExisting([dune], { title: 'Dune', type: 'movie', source: 'tmdb', sourceId: '841' })).toBeUndefined()
  })

  it('matches a manual entry on type and title, ignoring case and surrounding spaces', () => {
    expect(findExisting([notes], { title: '  my comic ', type: 'comic' })).toBe(notes)
  })

  it('does not match the same title under another type', () => {
    expect(findExisting([notes], { title: 'My Comic', type: 'book' })).toBeUndefined()
  })

  const dune1984 = { title: 'Dune', type: 'movie', source: 'tmdb', sourceId: 'movie/841', releaseYear: 1984 } as const

  it('does not match a search result to a title added by hand without a year', () => {
    expect(findExisting([entry({ title: 'Dune', type: 'movie' })], dune1984)).toBeUndefined()
  })

  it('matches a search result to a title added by hand with the same release year', () => {
    const manual = entry({ title: 'arrival', type: 'movie', releaseYear: 2016 })

    expect(
      findExisting([manual], {
        title: 'Arrival',
        type: 'movie',
        source: 'tmdb',
        sourceId: 'movie/329865',
        releaseYear: 2016,
      }),
    ).toBe(manual)
  })

  it('does not match a title added by hand with another release year', () => {
    expect(findExisting([entry({ title: 'Dune', type: 'movie', releaseYear: 2021 })], dune1984)).toBeUndefined()
  })
})

describe('normalizeEntry', () => {
  it('trims the title and drops blank text', () => {
    const normalized = normalizeEntry(entry({ title: '  Dune ', note: '   ', status: 'stopped', stopReason: ' ' }))

    expect(normalized.title).toBe('Dune')
    expect(normalized.note).toBeUndefined()
    expect(normalized.stopReason).toBeUndefined()
  })

  it('keeps seasons watched only for finished shows', () => {
    expect(normalizeEntry(entry({ type: 'anime', seasons: 3 })).seasons).toBe(3)
    expect(normalizeEntry(entry({ type: 'movie', seasons: 3 })).seasons).toBeUndefined()
    expect(normalizeEntry(entry({ type: 'anime', status: 'stopped', seasons: 3 })).seasons).toBeUndefined()
  })

  it('keeps the stopped season only for stopped shows', () => {
    expect(normalizeEntry(entry({ type: 'series', status: 'stopped', stoppedSeason: 2 })).stoppedSeason).toBe(2)
    expect(normalizeEntry(entry({ type: 'series', stoppedSeason: 2 })).stoppedSeason).toBeUndefined()
    expect(normalizeEntry(entry({ type: 'book', status: 'stopped', stoppedSeason: 2 })).stoppedSeason).toBeUndefined()
  })

  it('keeps the end year only for shows, finished or stopped', () => {
    expect(normalizeEntry(entry({ type: 'series', endYear: 2013 })).endYear).toBe(2013)
    expect(normalizeEntry(entry({ type: 'anime', status: 'stopped', endYear: 2013 })).endYear).toBe(2013)
    expect(normalizeEntry(entry({ type: 'movie', endYear: 2013 })).endYear).toBeUndefined()
    expect(normalizeEntry(entry({ type: 'book', endYear: 2013 })).endYear).toBeUndefined()
  })

  it('keeps the reason only for stopped entries', () => {
    expect(normalizeEntry(entry({ status: 'stopped', stopReason: 'נמרח' })).stopReason).toBe('נמרח')
    expect(normalizeEntry(entry({ stopReason: 'נמרח' })).stopReason).toBeUndefined()
  })

  it('keeps genres whatever the type or status, an empty list included', () => {
    expect(normalizeEntry(entry({ type: 'book', status: 'stopped', genres: ['drama'] })).genres).toEqual(['drama'])
    expect(normalizeEntry(entry({ type: 'series', genres: [] })).genres).toEqual([])
    expect(normalizeEntry(entry({})).genres).toBeUndefined()
  })

  it('keeps the hours played only for games, whatever the status', () => {
    expect(normalizeEntry(entry({ type: 'game', hours: 120 })).hours).toBe(120)
    expect(normalizeEntry(entry({ type: 'game', status: 'stopped', hours: 8 })).hours).toBe(8)
    expect(normalizeEntry(entry({ type: 'game', status: 'ongoing', hours: 900 })).hours).toBe(900)
    expect(normalizeEntry(entry({ type: 'movie', hours: 3 })).hours).toBeUndefined()
  })

  it('keeps ongoing only for games, turning it into finished elsewhere', () => {
    expect(normalizeEntry(entry({ type: 'game', status: 'ongoing' })).status).toBe('ongoing')
    expect(normalizeEntry(entry({ type: 'comic', status: 'ongoing' })).status).toBe('finished')
  })
})
