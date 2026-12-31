import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tabs, type TabItem } from './Tabs'

const ITEMS: readonly TabItem<'notFollowingBack' | 'mutual' | 'followersOnly'>[] = [
  { id: 'notFollowingBack', label: 'Not following back', count: 52 },
  { id: 'mutual', label: 'Mutual followers', count: 230 },
  { id: 'followersOnly', label: 'Followers only', count: 117 },
]

function rect(left: number, width: number): DOMRect {
  return {
    left,
    right: left + width,
    top: 0,
    bottom: 40,
    width,
    height: 40,
    x: left,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect
}

function mockScrollableTablist(list: HTMLElement, tabs: HTMLElement[], getViewportWidth: () => number) {
  let scrollLeft = 0
  const scrollWidth = 457
  const positions = [
    { left: 20, width: 158 }, // notFollowingBack
    { left: 182, width: 148 }, // mutual
    { left: 334, width: 136 }, // followersOnly
  ]

  Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => scrollWidth })
  Object.defineProperty(list, 'clientWidth', { configurable: true, get: () => getViewportWidth() })
  Object.defineProperty(list, 'clientLeft', { configurable: true, get: () => 1 })
  Object.defineProperty(list, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  list.getBoundingClientRect = () => rect(16, getViewportWidth() + 2)
  tabs.forEach((tab, index) => {
    const pos = positions[index]!
    tab.getBoundingClientRect = () => rect(pos.left - scrollLeft, pos.width)
  })

  return {
    getScrollLeft: () => scrollLeft,
  }
}

describe('Tabs active visibility', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reveals an offscreen active tab on initial mount without moving focus', () => {
    const width = 286 // 320px screen minus outer padding/borders
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'tablist') return rect(16, 288)
      const id = this.getAttribute('id')
      if (id === 'accounts-tab-notFollowingBack') return rect(20 - this.parentElement!.scrollLeft, 158)
      if (id === 'accounts-tab-mutual') return rect(182 - this.parentElement!.scrollLeft, 148)
      if (id === 'accounts-tab-followersOnly') return rect(334 - this.parentElement!.scrollLeft, 136)
      return rect(0, 0)
    })
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get() { return this.getAttribute('role') === 'tablist' ? 457 : 0 } })
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.getAttribute('role') === 'tablist' ? width : 0 } })
    Object.defineProperty(HTMLElement.prototype, 'clientLeft', { configurable: true, get() { return this.getAttribute('role') === 'tablist' ? 1 : 0 } })

    const scrollMap = new WeakMap<HTMLElement, number>()
    Object.defineProperty(HTMLElement.prototype, 'scrollLeft', {
      configurable: true,
      get() { return scrollMap.get(this) ?? 0 },
      set(v: number) { scrollMap.set(this, v) },
    })

    render(
      <Tabs
        items={ITEMS}
        value="followersOnly"
        onChange={() => {}}
        label="Relationship type"
        idPrefix="accounts"
      />,
    )

    const list = screen.getByRole('tablist', { name: 'Relationship type' })
    const activeTab = screen.getByRole('tab', { name: /Followers only/ })
    expect(list.scrollLeft).toBeGreaterThan(0)
    expect(activeTab.getBoundingClientRect().right).toBeLessThanOrEqual(list.getBoundingClientRect().right)
    expect(activeTab.getBoundingClientRect().left).toBeGreaterThanOrEqual(list.getBoundingClientRect().left)
    expect(document.activeElement).not.toBe(activeTab)

    // Cleanup prototype overrides defined with defineProperty
    for (const prop of ['scrollWidth', 'clientWidth', 'clientLeft', 'scrollLeft'] as const) {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>)[prop]
    }
  })

  it('reveals the active tab on external value changes and viewport resize', () => {
    let viewportWidth = 600 // starts wide (desktop)
    const { rerender } = render(
      <Tabs
        items={ITEMS}
        value="followersOnly"
        onChange={() => {}}
        label="Relationship type"
        idPrefix="accounts"
      />,
    )

    const list = screen.getByRole('tablist', { name: 'Relationship type' })
    const tabs = screen.getAllByRole('tab')
    const tracker = mockScrollableTablist(list, tabs, () => viewportWidth)

    // Shrink viewport from desktop to 320px width
    viewportWidth = 286
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    expect(tracker.getScrollLeft()).toBeGreaterThan(0)
    expect(tabs[2]!.getBoundingClientRect().right).toBeLessThanOrEqual(list.getBoundingClientRect().right)

    // Switch externally back to the first tab
    rerender(
      <Tabs
        items={ITEMS}
        value="notFollowingBack"
        onChange={() => {}}
        label="Relationship type"
        idPrefix="accounts"
      />,
    )
    expect(tracker.getScrollLeft()).toBe(0)
    expect(tabs[0]!.getBoundingClientRect().left).toBeGreaterThanOrEqual(list.getBoundingClientRect().left)
  })

  it('preserves ArrowRight, ArrowLeft, Home, and End keyboard navigation', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [value, setValue] = useState<'notFollowingBack' | 'mutual' | 'followersOnly'>('notFollowingBack')
      return <Tabs items={ITEMS} value={value} onChange={setValue} label="Relationship type" idPrefix="accounts" />
    }

    render(<Harness />)
    const [first, second, third] = screen.getAllByRole('tab')
    first!.focus()

    await user.keyboard('{ArrowRight}')
    expect(second).toHaveAttribute('aria-selected', 'true')
    expect(document.activeElement).toBe(second)

    await user.keyboard('{End}')
    expect(third).toHaveAttribute('aria-selected', 'true')
    expect(document.activeElement).toBe(third)

    await user.keyboard('{Home}')
    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(document.activeElement).toBe(first)

    await user.keyboard('{ArrowLeft}')
    expect(third).toHaveAttribute('aria-selected', 'true')
    expect(document.activeElement).toBe(third)
  })
})
