import { IonButton, IonContent, useIonAlert } from '@ionic/react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Segmented, TextAreaField } from '../../components/formFields'
import { SheetHeader } from '../../components/SheetHeader'
import { useMessageToast } from '../../components/useMessageToast'
import { useToday } from '../../components/useToday'
import { COMMON_COPY } from '../../copy/common'
import { STATUS_LABELS } from '../../copy/labels'
import { useAllEntries } from '../../data/hooks'
import { addEntry, deleteEntry, updateEntry } from '../../data/repo'
import { findExisting } from '../../domain/entries'
import { type Entry, isGameType, isShowType, statusesFor } from '../../domain/types'
import { tmdbTitleId } from '../../search/client'
import { TitleDetailsPage } from '../details/TitleDetailsPage'
import { ENTRY_COPY } from './copy'
import { DateFields, RatingPills, SeasonStepper } from './formFields'
import { FormIdentity } from './FormIdentity'
import { GenreField } from './GenreField'
import {
  dateProblem,
  draftFromForm,
  earliestYearOf,
  type EntryFormState,
  lastSeasonOf,
  seasonProblem,
  withChanges,
} from './formState'
import { HoursField } from './HoursField'
import { MoreDetailsRow } from './MoreDetailsRow'
import { usePickPrefill } from './usePickPrefill'
import './entryForm.css'

const DELETE_ROLE = 'destructive'

type EntryFormProps = {
  initial: EntryFormState
  editing?: Entry
  pickedTitleId?: string
  onOpenExisting: (entry: Entry) => void
  onClose: () => void
  onDeleted: () => void
}

export function EntryForm({ initial, editing, pickedTitleId, onOpenExisting, onClose, onDeleted }: EntryFormProps) {
  const [form, setForm] = useState(initial)
  const [airedSeasons, setAiredSeasons] = useState<number>()
  const [isSaving, setIsSaving] = useState(false)
  const [showingDetails, setShowingDetails] = useState(false)
  const [hasEditedIdentity, setHasEditedIdentity] = useState(false)
  const moreDetailsRow = useRef<HTMLButtonElement>(null)
  const [presentAlert] = useIonAlert()
  const toast = useMessageToast()
  const entries = useAllEntries()
  const today = useToday()
  const change = (changes: Partial<EntryFormState>) => setForm((current) => withChanges(current, changes, today))
  const isStopped = form.status === 'stopped'
  const isShow = isShowType(form.type)
  const isGame = isGameType(form.type)
  const earliestYear = earliestYearOf(form, today, airedSeasons)
  const problem = dateProblem(form, today, editing?.finishedOn, earliestYear)
  const lastSeason = lastSeasonOf(form, airedSeasons)
  const problemWithSeasons = seasonProblem(form, airedSeasons, editing)
  const hasTitle = form.title.trim() !== ''
  const duplicate = !editing && !isSaving && hasTitle ? findExisting(entries ?? [], form) : undefined
  const detailsTitleId = tmdbTitleId(form)
  const sheetTitle = editing ? ENTRY_COPY.editTitle : COMMON_COPY.addTitle

  if (!hasEditedIdentity && (form.title !== initial.title || form.type !== initial.type)) {
    setHasEditedIdentity(true)
  }

  usePickPrefill(pickedTitleId, {
    onShow: ({ seasons, endYear }) => {
      setAiredSeasons(seasons > 0 ? seasons : undefined)
      setForm((current) => ({
        ...current,
        seasons: current.seasons === undefined && seasons > 0 ? seasons : current.seasons,
        endYear: endYear ?? current.endYear,
      }))
    },
    onLength: (lengthMinutes) => setForm((current) => ({ ...current, lengthMinutes })),
  })

  async function save() {
    const draft = draftFromForm(form)

    setIsSaving(true)

    try {
      await (editing ? updateEntry({ ...editing, ...draft }) : addEntry(draft, Date.now()))
      onClose()
    } catch {
      setIsSaving(false)
      void toast(COMMON_COPY.actionFailed)
    }
  }

  function closeDetails() {
    flushSync(() => setShowingDetails(false))
    moreDetailsRow.current?.focus()
  }

  function confirmDelete(entry: Entry) {
    presentAlert({
      header: ENTRY_COPY.deleteQuestion,
      message: ENTRY_COPY.deleteWarning,
      buttons: [
        { text: COMMON_COPY.cancel, role: 'cancel' },
        { text: ENTRY_COPY.deleteConfirm, role: DELETE_ROLE },
      ],
      onDidDismiss: ({ detail }) => {
        if (detail.role === DELETE_ROLE) {
          void deleteEntry(entry.id).then(onDeleted, () => toast(COMMON_COPY.actionFailed))
        }
      },
    })
  }

  return (
    <>
      <div className="ion-page" inert={showingDetails}>
        <SheetHeader title={sheetTitle} onClose={onClose}>
          <IonButton
            className="save-button"
            fill="solid"
            shape="round"
            disabled={!hasTitle || Boolean(problem) || Boolean(problemWithSeasons) || isSaving}
            onClick={() => void save()}
          >
            {ENTRY_COPY.save}
          </IonButton>
        </SheetHeader>
        <IonContent>
          <form className="sheet-body" onSubmit={(event) => event.preventDefault()}>
            <FormIdentity form={form} onChange={change} />

            {detailsTitleId && <MoreDetailsRow ref={moreDetailsRow} onOpen={() => setShowingDetails(true)} />}

            <div
              className="duplicate-hint"
              hidden={!duplicate}
              inert={!duplicate}
              data-animated={hasEditedIdentity || undefined}
            >
              <div className="duplicate-hint-clip">
                <p className="duplicate-hint-card">
                  {ENTRY_COPY.duplicateTitle}
                  <button type="button" onClick={() => duplicate && onOpenExisting(duplicate)}>
                    {ENTRY_COPY.openExisting}
                  </button>
                </p>
              </div>
            </div>

            <GenreField genres={form.genres} onChange={(genres) => change({ genres })} />

            <Segmented
              label={ENTRY_COPY.statusField}
              options={statusesFor(form.type)}
              labels={STATUS_LABELS}
              selected={form.status}
              onSelect={(status) => change({ status })}
            />

            {isStopped && isShow && (
              <SeasonStepper
                label={ENTRY_COPY.stoppedAtSeason}
                season={form.stoppedSeason}
                lastSeason={lastSeason}
                problem={problemWithSeasons}
                onChange={(stoppedSeason) => change({ stoppedSeason })}
              />
            )}

            {isStopped && (
              <TextAreaField
                label={ENTRY_COPY.whyStopped}
                text={form.stopReason}
                onChange={(stopReason) => change({ stopReason })}
              />
            )}

            <RatingPills
              legend={ENTRY_COPY.ratingLegends[form.status]}
              selected={form.rating}
              onSelect={(rating) => change({ rating })}
            />

            {!isStopped && isShow && (
              <SeasonStepper
                label={ENTRY_COPY.seasonsWatched}
                season={form.seasons}
                lastSeason={lastSeason}
                problem={problemWithSeasons}
                onChange={(seasons) => change({ seasons })}
              />
            )}

            {isGame && <HoursField hours={form.hours} onChange={(hours) => change({ hours })} />}

            <DateFields
              legend={ENTRY_COPY.dateLegends[form.status]}
              form={form}
              today={today}
              firstYear={earliestYear?.year}
              problem={problem}
              onChange={change}
            />

            <TextAreaField
              label={ENTRY_COPY.note}
              text={form.note}
              placeholder={ENTRY_COPY.notePlaceholder}
              onChange={(note) => change({ note })}
            />

            {editing && (
              <button type="button" className="delete-entry" onClick={() => confirmDelete(editing)}>
                {ENTRY_COPY.deleteTitle}
              </button>
            )}
          </form>
        </IonContent>
      </div>
      {showingDetails && detailsTitleId && (
        <TitleDetailsPage
          titleId={detailsTitleId}
          identity={form}
          backLabel={sheetTitle}
          onBack={closeDetails}
        />
      )}
    </>
  )
}
