import { type KeyboardEvent, useRef } from 'react'
import { PillSelect } from '../../components/PillSelect'
import { Poster } from '../../components/Poster'
import { YearRange } from '../../components/YearRange'
import { MEDIA_TYPE_SINGULAR_LABELS } from '../../copy/labels'
import { isMediaType, isShowType, MEDIA_TYPES } from '../../domain/types'
import { ENTRY_COPY } from './copy'
import type { EntryFormState } from './formState'
import { useFocusOnOpen } from './useFocusOnOpen'

type FormIdentityProps = {
  form: EntryFormState
  onChange: (changes: Partial<EntryFormState>) => void
}

const LINE_BREAK_RUN = /\s*[\r\n]+\s*/g

const TYPE_OPTIONS = MEDIA_TYPES.map((type) => ({ value: type, text: MEDIA_TYPE_SINGULAR_LABELS[type] }))

function closeKeyboardOnReturn(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
    return
  }

  event.preventDefault()
  event.currentTarget.blur()
}

export function FormIdentity({ form, onChange }: FormIdentityProps) {
  const titleField = useRef<HTMLTextAreaElement>(null)

  useFocusOnOpen(titleField, form.title === '')

  return (
    <div className="form-identity">
      <div className="form-identity-poster">
        <Poster title={form.title} posterUrl={form.posterUrl} compact />
      </div>
      <div className="form-identity-inputs">
        <label>
          <span className="visually-hidden">{ENTRY_COPY.titleField}</span>
          <textarea
            className="title-input"
            dir="auto"
            rows={1}
            enterKeyHint="done"
            placeholder={ENTRY_COPY.titleField}
            ref={titleField}
            value={form.title}
            onChange={(event) => onChange({ title: event.target.value.replace(LINE_BREAK_RUN, ' ') })}
            onKeyDown={closeKeyboardOnReturn}
          />
        </label>
        <div className="form-identity-meta">
          <PillSelect
            label={ENTRY_COPY.typeField}
            options={TYPE_OPTIONS}
            value={form.type}
            onChange={(picked) => isMediaType(picked) && onChange({ type: picked })}
          />
          <YearRange
            className="release-year"
            releaseYear={form.releaseYear}
            endYear={isShowType(form.type) ? form.endYear : undefined}
          />
        </div>
      </div>
    </div>
  )
}
