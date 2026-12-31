import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/format'

export interface TabItem<T extends string> {
  id: T
  label: string
  count?: number
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  /** Prefix for tab/panel ids; the panel must use `${idPrefix}-panel`. */
  idPrefix: string
  className?: string
}

/**
 * Scrolls ONLY the horizontal tablist container just enough so the active tab
 * (plus the container's border/padding inset) is completely visible without
 * moving keyboard focus or changing vertical page scroll.
 */
function revealActiveTab(list: HTMLDivElement | null, tab: HTMLButtonElement | null): void {
  if (!list || !tab) return
  const maxScroll = list.scrollWidth - list.clientWidth
  if (maxScroll <= 0) {
    if (list.scrollLeft !== 0) list.scrollLeft = 0
    return
  }

  const listRect = list.getBoundingClientRect()
  const tabRect = tab.getBoundingClientRect()
  const inset = list.clientLeft + 4 // border + p-1 padding so the active ring isn't clipped
  const visibleLeft = listRect.left + inset
  const visibleRight = listRect.right - inset

  let delta = 0
  if (tabRect.left < visibleLeft) {
    delta = tabRect.left - visibleLeft
  } else if (tabRect.right > visibleRight) {
    delta = tabRect.right - visibleRight
  }

  if (delta !== 0) {
    list.scrollLeft = Math.min(maxScroll, Math.max(0, list.scrollLeft + delta))
  }
}

/** Accessible tab list (WAI-ARIA tabs pattern, arrow-key navigation). */
export function Tabs<T extends string>({ items, value, onChange, label, idPrefix, className }: TabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const activeIndex = items.findIndex((item) => item.id === value)

  // Keep the selected tab horizontally visible on mount, external value changes,
  // and container/viewport shrinks (without stealing focus or scrolling the page).
  useLayoutEffect(() => {
    const list = listRef.current
    const reveal = () => {
      const currentTab = activeIndex >= 0 ? (tabRefs.current[activeIndex] ?? null) : null
      revealActiveTab(list, currentTab)
    }

    reveal()

    if (!list) return
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(reveal) : null
    observer?.observe(list)
    window.addEventListener('resize', reveal)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', reveal)
    }
  }, [activeIndex, items.length])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = activeIndex
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % items.length
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + items.length) % items.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = items.length - 1
    const next = nextIndex === null ? undefined : items[nextIndex]
    if (!next || nextIndex === null) return
    event.preventDefault()
    onChange(next.id)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn(
        'flex w-full gap-1 overflow-x-auto rounded-lg border border-line bg-canvas/50 p-1 sm:w-fit',
        className,
      )}
    >
      {items.map((item, index) => {
        const selected = item.id === value
        return (
          <button
            key={item.id}
            ref={(node) => {
              tabRefs.current[index] = node
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={cn(
              'flex shrink-0 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-center text-xs font-medium whitespace-nowrap transition-colors sm:gap-2 sm:px-3 sm:py-1.5 sm:text-sm',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
              selected ? 'bg-card text-fg shadow-sm ring-1 ring-line' : 'text-fg-muted hover:text-fg',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'rounded px-1.5 text-xs tabular-nums',
                  selected ? 'bg-accent/15 text-accent-hover' : 'bg-line/60 text-fg-muted',
                )}
              >
                {formatNumber(item.count)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
