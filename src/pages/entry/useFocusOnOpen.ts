import { type RefObject, useEffect, useRef } from 'react'

const SHEET_SHOWN_EVENT = 'ionModalDidPresent'
const HIDDEN_SHEET_CLASS = 'overlay-hidden'
const OWNER_TOUCH_EVENT = 'pointerdown'

export function useFocusOnOpen(field: RefObject<HTMLElement | null>, shouldFocus: boolean) {
  const shouldFocusOnOpen = useRef(shouldFocus)

  useEffect(() => {
    const target = field.current
    const content = target?.closest('ion-content')
    const sheet = target?.closest('ion-modal')

    if (!shouldFocusOnOpen.current || !target || !content || !sheet) {
      return
    }

    const contentWatcher = new MutationObserver(tryFocus)

    function stopTrying() {
      contentWatcher.disconnect()
      sheet?.removeEventListener(SHEET_SHOWN_EVENT, tryFocus)
      sheet?.removeEventListener(OWNER_TOUCH_EVENT, stopTrying)
    }

    function tryFocus() {
      target?.focus()

      if (document.activeElement === target && !sheet?.classList.contains(HIDDEN_SHEET_CLASS)) {
        stopTrying()
      }
    }

    contentWatcher.observe(content, { attributeFilter: ['class'] })
    sheet.addEventListener(SHEET_SHOWN_EVENT, tryFocus)
    sheet.addEventListener(OWNER_TOUCH_EVENT, stopTrying)
    tryFocus()

    return stopTrying
  }, [field])
}
