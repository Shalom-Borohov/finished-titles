import { useRef } from 'react'
import { COMMON_COPY } from '../copy/common'
import { saveLastBackup } from '../data/lastBackup'
import { shareStoredBackup } from './backupFile'
import { useMessageToast } from './useMessageToast'

export function useBackupExport() {
  const exporting = useRef(false)
  const toast = useMessageToast()

  return async function exportBackup() {
    if (exporting.current) {
      return false
    }

    exporting.current = true

    try {
      const { delivery, exportedAt } = await shareStoredBackup()

      if (delivery === 'delivered') {
        saveLastBackup(exportedAt)
      }

      return delivery === 'delivered'
    } catch {
      void toast(COMMON_COPY.actionFailed)

      return false
    } finally {
      exporting.current = false
    }
  }
}
