import '@testing-library/jest-dom/vitest'
// In-memory IndexedDB (installs IDB globals); reset before every test below.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

// DOM-only setup; service tests run in the Node environment.
if (typeof window !== 'undefined') {
  // jsdom lacks these browser APIs used by Recharts and the router.
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

  const { cleanup } = await import('@testing-library/react')
  afterEach(() => {
    cleanup()
    window.location.hash = ''
  })
}
