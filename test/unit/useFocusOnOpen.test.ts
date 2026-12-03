import { act, fireEvent, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useFocusOnOpen } from '../../src/pages/entry/useFocusOnOpen'

const HIDDEN_SHEET_CLASS = 'overlay-hidden'
const RENDERED_COMPONENT_CLASS = 'hydrated'

async function openingSheetWithTitle() {
  const sheet = document.createElement('ion-modal')
  const content = document.createElement('ion-content')
  const title = document.createElement('textarea')
  const typeMenu = document.createElement('select')

  content.append(title, typeMenu)
  sheet.append(content)
  document.body.append(sheet)
  sheet.classList.add(HIDDEN_SHEET_CLASS)
  await waitFor(() => expect(content).toHaveClass(RENDERED_COMPONENT_CLASS))

  const finishOpening = () =>
    act(() => {
      sheet.classList.remove(HIDDEN_SHEET_CLASS)
      sheet.dispatchEvent(new Event('ionModalDidPresent'))
    })

  return { title, typeMenu, finishOpening }
}

describe('useFocusOnOpen', () => {
  afterEach(() => document.body.replaceChildren())

  it('focuses the field again once the sheet has finished opening', async () => {
    const { title, finishOpening } = await openingSheetWithTitle()

    renderHook(() => useFocusOnOpen({ current: title }, true))
    title.blur()
    finishOpening()

    expect(title).toHaveFocus()
  })

  it('leaves focus where the owner put it while the sheet was still opening', async () => {
    const { title, typeMenu, finishOpening } = await openingSheetWithTitle()

    renderHook(() => useFocusOnOpen({ current: title }, true))
    fireEvent.pointerDown(typeMenu)
    typeMenu.focus()
    finishOpening()

    expect(typeMenu).toHaveFocus()
  })

  it('leaves the field alone when it should not take focus', async () => {
    const { title, finishOpening } = await openingSheetWithTitle()

    renderHook(() => useFocusOnOpen({ current: title }, false))
    finishOpening()

    expect(title).not.toHaveFocus()
  })
})
