import { IonModal } from '@ionic/react'
import { useRef, useState } from 'react'
import { ALL_TYPES, type TypeFilter } from '../../domain/entries'
import { todayIso } from '../../domain/finishDate'
import { type Entry, isSearchableType, type MediaType } from '../../domain/types'
import { type SearchResult, tmdbTitleId } from '../../search/client'
import { genresFromTmdb } from '../../search/tmdbGenres'
import { EntryForm } from './EntryForm'
import { type EntryFormState, formFromDraft, formFromEntry } from './formState'
import { SearchStep } from './SearchStep'
import './entry.css'

const DEFAULT_MANUAL_TYPE: MediaType = 'movie'

type SheetStep = { kind: 'search' } | { kind: 'form'; initial: EntryFormState; editing?: Entry; pickedTitleId?: string }

const manualType = (type: TypeFilter) => (type === ALL_TYPES ? DEFAULT_MANUAL_TYPE : type)

function formFromResult({ title, type, year, posterUrl, source, sourceId, genreIds }: SearchResult) {
  const genres = genreIds && genresFromTmdb(genreIds)

  return formFromDraft({ title, type, releaseYear: year, posterUrl, source, sourceId, genres, status: 'finished' }, todayIso())
}

type EntrySheetOptions = {
  onDeleted?: () => void
}

export function useEntrySheet(listType: TypeFilter, { onDeleted }: EntrySheetOptions = {}) {
  const [step, setStep] = useState<SheetStep>({ kind: 'search' })
  const [isOpen, setIsOpen] = useState(false)
  const closedByDelete = useRef(false)
  const keyboardHolder = useRef<HTMLInputElement>(null)
  const defaultType = manualType(listType)
  const close = () => setIsOpen(false)

  function closeAfterDelete() {
    closedByDelete.current = true
    close()
  }

  function finishClosing() {
    const wasDeleted = closedByDelete.current

    close()
    closedByDelete.current = false

    if (wasDeleted && onDeleted) {
      queueMicrotask(onDeleted)
    }
  }

  function show(next: SheetStep) {
    setStep(next)
    setIsOpen(true)
  }

  const openManual = (title: string, type: TypeFilter) =>
    show({ kind: 'form', initial: formFromDraft({ title, type: manualType(type), status: 'finished' }, todayIso()) })

  function openManualFromSearch(title: string, type: TypeFilter) {
    if (title === '') {
      keyboardHolder.current?.focus()
    }

    openManual(title, type)
  }

  const openEdit = (entry: Entry) => show({ kind: 'form', initial: formFromEntry(entry, todayIso()), editing: entry })

  const pickResult = (result: SearchResult) =>
    show({ kind: 'form', initial: formFromResult(result), pickedTitleId: tmdbTitleId(result) })

  function openAdd() {
    if (isSearchableType(defaultType)) {
      show({ kind: 'search' })

      return
    }

    openManual('', listType)
  }

  const sheet = (
    <IonModal isOpen={isOpen} backdropDismiss={false} onDidDismiss={finishClosing}>
      <input ref={keyboardHolder} className="keyboard-holder" aria-hidden="true" tabIndex={-1} autoComplete="off" />
      {step.kind === 'search' && (
        <SearchStep
          listType={listType}
          onPickResult={pickResult}
          onOpenExisting={openEdit}
          onManualEntry={openManualFromSearch}
          onClose={close}
        />
      )}
      {step.kind === 'form' && (
        <EntryForm
          key={step.editing?.id}
          initial={step.initial}
          editing={step.editing}
          pickedTitleId={step.pickedTitleId}
          onOpenExisting={openEdit}
          onClose={close}
          onDeleted={closeAfterDelete}
        />
      )}
    </IonModal>
  )

  return { openAdd, openEdit, sheet }
}
