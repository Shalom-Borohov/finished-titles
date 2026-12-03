import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LAST_BACKUP_KEY, readLastBackup, saveLastBackup, useLastBackup } from '../../src/data/lastBackup'
import { freezeDate } from '../helpers/clock'

const NOW = new Date(2026, 11, 2, 21, 5).getTime()

const SIBLING_KEYS = ['last-backup-at', 'social-log:last-backup-at', 'grocery-list:last-backup-at']

describe('last backup', () => {
  freezeDate(NOW)

  it('has no record until a backup is saved', () => {
    expect(readLastBackup()).toBeUndefined()

    saveLastBackup(NOW - 1_000)

    expect(readLastBackup()).toBe(NOW - 1_000)
  })

  it('saves a time in the future as now', () => {
    saveLastBackup(NOW + 86_400_000)

    expect(readLastBackup()).toBe(NOW)
  })

  it.each(['', '  ', 'abc', 'Infinity'])('reads %j as no record', (stored) => {
    localStorage.setItem(LAST_BACKUP_KEY, stored)

    expect(readLastBackup()).toBeUndefined()
  })

  it('ignores the backup times of the sibling apps on the same site', () => {
    SIBLING_KEYS.forEach((key) => localStorage.setItem(key, String(NOW)))

    expect(readLastBackup()).toBeUndefined()

    SIBLING_KEYS.forEach((key) => localStorage.removeItem(key))
  })

  it('updates the hook when a backup is saved', () => {
    const { result } = renderHook(() => useLastBackup())

    expect(result.current).toBeUndefined()

    act(() => saveLastBackup(NOW))

    expect(result.current).toBe(NOW)
  })
})
