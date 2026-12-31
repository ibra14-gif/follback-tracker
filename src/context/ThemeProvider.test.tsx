import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { THEME_STORAGE_KEY } from './theme-context'

function mockMatchMedia(prefersLight: boolean) {
  let light = prefersLight
  const listeners = new Set<() => void>()

  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('light') ? light : !light
    },
    media: query,
    onchange: null,
    addEventListener: (_event: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_event: string, listener: () => void) => listeners.delete(listener),
    addListener: (listener: () => void) => listeners.add(listener),
    removeListener: (listener: () => void) => listeners.delete(listener),
    dispatchEvent: () => true,
  }))

  return {
    setLight(next: boolean) {
      light = next
      listeners.forEach((listener) => listener())
    },
  }
}

describe('Theme toggle and Appearance settings', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.dataset['theme'] = 'dark'
    document.documentElement.classList.add('dark')
    window.location.hash = ''
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('defaults to dark, toggles to light, and persists in localStorage across remount', async () => {
    const user = userEvent.setup()
    mockMatchMedia(false)
    const view = render(<App initialDemoData />)

    expect(document.documentElement.dataset['theme']).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    await user.click(screen.getAllByRole('button', { name: 'Switch to light theme' })[0]!)
    expect(document.documentElement.dataset['theme']).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    view.unmount()

    // Remounting restores the stored light preference automatically.
    render(<App initialDemoData />)
    expect(document.documentElement.dataset['theme']).toBe('light')
    expect(screen.getAllByRole('button', { name: 'Switch to dark theme' }).length).toBeGreaterThan(0)
  })

  it('supports Dark, Light, and System options in Settings', async () => {
    const user = userEvent.setup()
    const media = mockMatchMedia(true)
    window.location.hash = '#/settings'
    render(<App initialDemoData />)

    const group = screen.getByRole('group', { name: 'Theme preference' })
    await user.click(within(group).getByRole('button', { name: 'Light' }))
    expect(document.documentElement.dataset['theme']).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    await user.click(within(group).getByRole('button', { name: 'System' }))
    expect(document.documentElement.dataset['theme']).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')

    act(() => media.setLight(false))
    expect(document.documentElement.dataset['theme']).toBe('dark')

    await user.click(within(group).getByRole('button', { name: 'Light' }))
    expect(document.documentElement.dataset['theme']).toBe('light')
  })
})
