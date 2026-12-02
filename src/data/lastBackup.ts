import { useSyncExternalStore } from 'react'

export const LAST_BACKUP_KEY = 'finished-titles:last-backup-at'

const listeners = new Set<() => void>()

export function readLastBackup() {
  const stored = localStorage.getItem(LAST_BACKUP_KEY)

  if (stored === null || stored.trim() === '') {
    return undefined
  }

  const time = Number(stored)

  return Number.isFinite(time) ? time : undefined
}

export function saveLastBackup(time: number) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(Math.min(time, Date.now())))
  } catch {
    return
  }

  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)

  return () => {
    listeners.delete(notify)
  }
}

export const useLastBackup = () => useSyncExternalStore(subscribe, readLastBackup)
