import { type RefObject, useState } from 'react'
import { ShareIcon } from '../../components/icons'
import { COMMON_COPY } from '../../copy/common'
import type { BackupReminder } from '../../domain/backupReminder'
import { HOME_COPY } from './copy'
import './backupReminder.css'

type BackupReminderRowProps = {
  reminder: BackupReminder | null
  onExport: () => Promise<boolean>
  nextFocus: RefObject<HTMLAnchorElement | null>
}

const reminderLabel = (reminder: BackupReminder) =>
  reminder.kind === 'stale' ? HOME_COPY.lastBackupDaysAgo(reminder.days) : COMMON_COPY.noBackupRecorded

export function BackupReminderRow({ reminder, onExport, nextFocus }: BackupReminderRowProps) {
  const label = reminder && reminderLabel(reminder)
  const [shownLabel, setShownLabel] = useState(label)
  const [shownOnFirstDraw] = useState(Boolean(label))
  const [hiddenOnce, setHiddenOnce] = useState(false)

  if (label && label !== shownLabel) {
    setShownLabel(label)
  }

  if (!label && shownLabel && !hiddenOnce) {
    setHiddenOnce(true)
  }

  const animated = !shownOnFirstDraw || hiddenOnce

  async function exportFromRow() {
    if (await onExport()) {
      nextFocus.current?.focus()
    }
  }

  if (!shownLabel) {
    return null
  }

  return (
    <div className="backup-reminder" hidden={!reminder} inert={!reminder} data-animated={animated || undefined}>
      <div className="backup-reminder-clip">
        <button type="button" className="backup-reminder-row" onClick={() => void exportFromRow()}>
          <ShareIcon />
          <span className="backup-reminder-label">{shownLabel}</span>{' '}
          <span className="backup-reminder-action">{HOME_COPY.exportShort}</span>
        </button>
      </div>
    </div>
  )
}
