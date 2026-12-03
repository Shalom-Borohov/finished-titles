import { COMMON_COPY } from '../copy/common'
import { type Backup, exportBackup, NewerBackupError, parseBackup } from '../data/backup'
import { toIsoDate } from '../domain/finishDate'

const BACKUP_FILE_PREFIX = 'finished-titles-backup-'

const BACKUP_EXTENSION = '.json'

const BACKUP_MIME_TYPE = 'application/json'

const SHARE_CANCELLED_ERROR = 'AbortError'

const DOWNLOAD_URL_LIFETIME_MS = 60_000

export const BACKUP_FILE_ACCEPT = [BACKUP_MIME_TYPE, BACKUP_EXTENSION].join(',')

export const backupReadFailure = (error: unknown) =>
  error instanceof NewerBackupError ? COMMON_COPY.newerBackup : COMMON_COPY.invalidBackup

export async function readChosenBackup(input: HTMLInputElement) {
  const file = input.files?.[0]

  input.value = ''

  return file ? parseBackup(await file.text()) : null
}

export type BackupDelivery = 'delivered' | 'cancelled'

async function shareFile(file: File): Promise<BackupDelivery> {
  try {
    await navigator.share({ files: [file] })

    return 'delivered'
  } catch (error) {
    if (error instanceof DOMException && error.name === SHARE_CANCELLED_ERROR) {
      return 'cancelled'
    }

    throw error
  }
}

export async function shareBackup(backup: Backup): Promise<BackupDelivery> {
  const fileName = `${BACKUP_FILE_PREFIX}${toIsoDate(new Date(backup.exportedAt))}${BACKUP_EXTENSION}`
  const file = new File([JSON.stringify(backup)], fileName, { type: BACKUP_MIME_TYPE })

  if (navigator.canShare?.({ files: [file] })) {
    return shareFile(file)
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')

  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS)

  return 'delivered'
}

export async function shareStoredBackup() {
  const backup = await exportBackup(Date.now())

  return { delivery: await shareBackup(backup), exportedAt: backup.exportedAt }
}
