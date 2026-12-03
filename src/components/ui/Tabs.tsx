import { useRef, type KeyboardEvent } from 'react'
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

/** Accessible tab list (WAI-ARIA tabs pattern, arrow-key navigation). */
export function Tabs<T extends string>({ items, value, onChange, label, idPrefix, className }: TabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = items.findIndex((item) => item.id === value)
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
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn(
        'flex w-full gap-1 rounded-lg border border-line bg-canvas/50 p-1 sm:w-fit',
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
              'flex flex-1 flex-col items-center justify-center gap-1 rounded-md px-2 py-1.5 text-center text-xs font-medium transition-colors sm:flex-none sm:flex-row sm:gap-2 sm:px-3 sm:text-sm',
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
