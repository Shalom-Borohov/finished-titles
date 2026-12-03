import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/data/db'
import { openAdd, pressButton, searchFor } from '../helpers/addFlow'
import { resetDb } from '../helpers/db'
import { entry } from '../helpers/entries'
import { renderAt } from '../helpers/renderAt'
import { stubSearchResults } from '../helpers/searchService'

const FOCUS_WAIT_MS = 300

const titleField = () => screen.findByLabelText('שם')

const sheetPresented = () =>
  new Promise((resolve) => {
    document.addEventListener('ionModalDidPresent', resolve, { once: true })
  })

async function openComicForm() {
  renderAt('/tabs/home/comic')
  const presented = sheetPresented()

  await openAdd()
  await presented

  return titleField()
}

describe('the type menu', () => {
  beforeEach(resetDb)

  it('shows the chosen type on its pill', async () => {
    await openComicForm()

    fireEvent.change(screen.getByLabelText('סוג'), { target: { value: 'movie' } })

    expect(screen.getByText('סרט', { selector: '.menu-pill > span' })).toBeInTheDocument()
  })
})

describe('the title field', () => {
  beforeEach(resetDb)

  it('is focused when manual entry opens with no title', async () => {
    stubSearchResults([])
    renderAt('/tabs/home')
    await openAdd()
    await pressButton('לא מצאתי, הוספה ידנית')

    const field = await titleField()

    await waitFor(() => expect(field).toHaveFocus())
  })

  it('holds the keyboard up from the manual entry tap until the title takes it', async () => {
    stubSearchResults([])
    renderAt('/tabs/home')
    await openAdd()
    const manualEntry = await screen.findByRole('button', { name: 'לא מצאתי, הוספה ידנית' })

    fireEvent.click(manualEntry)

    expect(document.activeElement).toBeInstanceOf(HTMLInputElement)
  })

  it('is focused when a list that skips search opens the form', async () => {
    const field = await openComicForm()

    await waitFor(() => expect(field).toHaveFocus())
  })

  it('is not focused when it opens with the typed title', async () => {
    stubSearchResults([])
    renderAt('/tabs/home')
    await searchFor('obscure film')
    await pressButton('לא מצאתי, הוספה ידנית')

    const field = await titleField()

    expect(field).toHaveValue('obscure film')
    await expect(waitFor(() => expect(field).toHaveFocus(), { timeout: FOCUS_WAIT_MS })).rejects.toThrow()
  })

  it('is not focused when editing', async () => {
    await db.entries.add(entry({ title: 'Lost', type: 'series' }))
    renderAt('/tabs/home/series')
    const presented = sheetPresented()

    fireEvent.click(await screen.findByRole('button', { name: /Lost/ }))
    await presented
    const field = await titleField()

    await expect(waitFor(() => expect(field).toHaveFocus(), { timeout: FOCUS_WAIT_MS })).rejects.toThrow()
  })

  it('closes the keyboard on return, which reads as done', async () => {
    const field = await openComicForm()
    await waitFor(() => expect(field).toHaveFocus())

    const returnKept = fireEvent.keyDown(field, { key: 'Enter' })

    expect(field).toHaveAttribute('enterkeyhint', 'done')
    expect(returnKept).toBe(false)
    expect(field).not.toHaveFocus()
  })

  it('leaves return alone while a word is being composed', async () => {
    const field = await openComicForm()
    await waitFor(() => expect(field).toHaveFocus())

    const returnKept = fireEvent.keyDown(field, { key: 'Enter', isComposing: true })

    expect(returnKept).toBe(true)
    expect(field).toHaveFocus()
  })

  it.each([
    ['a line break', 'Frieren:\nBeyond'],
    ['a Windows line break and a blank line', 'Frieren: \r\n\r\n Beyond'],
  ])('turns %s into one space', async (_, pasted) => {
    const field = await openComicForm()

    fireEvent.change(field, { target: { value: pasted } })

    expect(field).toHaveValue('Frieren: Beyond')
  })
})
