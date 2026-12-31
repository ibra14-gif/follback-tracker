import { ArrowDownAZ, ArrowDownZA, ArrowDownWideNarrow, ArrowUpNarrowWide, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { useId, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/SearchInput'
import { Select, type SelectOption } from '@/components/ui/Select'
import { cn } from '@/utils/cn'
import { DEFAULT_DIRECTION, type AccountPeriod, type SortDirection, type SortField } from '@/utils/accountFilters'

const SORT_FIELD_OPTIONS: readonly SelectOption<SortField>[] = [
  { value: 'username', label: 'Sort by username' },
  { value: 'date', label: 'Sort by follow date' },
]

const PERIOD_OPTIONS: readonly SelectOption<AccountPeriod>[] = [
  { value: 'all', label: 'All time' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '365d', label: 'Last 12 months' },
]

const DIRECTION_LABELS: Record<SortField, Record<SortDirection, string>> = {
  username: { asc: 'A–Z', desc: 'Z–A' },
  date: { asc: 'Oldest first', desc: 'Newest first' },
}

const DIRECTION_ICONS = {
  username: { asc: ArrowDownAZ, desc: ArrowDownZA },
  date: { asc: ArrowUpNarrowWide, desc: ArrowDownWideNarrow },
} as const

interface AccountFiltersProps {
  query: string
  sortField: SortField
  sortDirection: SortDirection
  period: AccountPeriod
  isFiltered: boolean
  onQueryChange: (query: string) => void
  onSortFieldChange: (field: SortField) => void
  onSortDirectionChange: (direction: SortDirection) => void
  onPeriodChange: (period: AccountPeriod) => void
  onReset: () => void
}

export function AccountFilters({
  query,
  sortField,
  sortDirection,
  period,
  isFiltered,
  onQueryChange,
  onSortFieldChange,
  onSortDirectionChange,
  onPeriodChange,
  onReset,
}: AccountFiltersProps) {
  const [panelOpen, setPanelOpen] = useState(false)
  const panelId = useId()

  const DirectionIcon = DIRECTION_ICONS[sortField][sortDirection]
  const directionLabel = DIRECTION_LABELS[sortField][sortDirection]
  const nextDirection: SortDirection = sortDirection === 'asc' ? 'desc' : 'asc'

  const sortChanged = sortField !== 'username' || sortDirection !== DEFAULT_DIRECTION.username
  const periodChanged = period !== 'all'
  const activeControlCount = (sortChanged ? 1 : 0) + (periodChanged ? 1 : 0)
  const periodLabel = PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? 'All time'

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2 lg:max-w-xs lg:flex-1">
          <SearchInput
            value={query}
            onChange={onQueryChange}
            label="Search accounts by username"
            placeholder="Search"
            className="min-w-0 flex-1"
          />
          <Button
            type="button"
            variant={activeControlCount > 0 ? 'primary' : 'secondary'}
            onClick={() => setPanelOpen((open) => !open)}
            aria-expanded={panelOpen}
            aria-controls={panelId}
            className="h-9 shrink-0 px-2.5 sm:px-3 lg:hidden"
          >
            <SlidersHorizontal aria-hidden="true" />
            <span>Filters</span>
            {activeControlCount > 0 && (
              <span className="ml-0.5 rounded bg-on-accent/20 px-1.5 text-xs tabular-nums">{activeControlCount}</span>
            )}
          </Button>
        </div>

        <div
          id={panelId}
          className={cn(
            'rounded-xl border border-line bg-canvas/40 p-3 lg:ml-auto lg:flex lg:flex-wrap lg:items-center lg:gap-2 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0',
            panelOpen ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2' : 'hidden lg:flex',
          )}
        >
          <Select
            label="Sort by"
            hideLabel
            value={sortField}
            options={SORT_FIELD_OPTIONS}
            onChange={onSortFieldChange}
            className="min-w-44"
          />
          <Button
            onClick={() => onSortDirectionChange(nextDirection)}
            aria-label={`Sort direction: ${directionLabel}. Switch to ${DIRECTION_LABELS[sortField][nextDirection]}`}
            className="min-w-32 justify-center"
          >
            <DirectionIcon aria-hidden="true" />
            {directionLabel}
          </Button>
          <Select
            label="Time period"
            hideLabel
            value={period}
            options={PERIOD_OPTIONS}
            onChange={onPeriodChange}
            className="min-w-40 sm:col-span-2 lg:col-span-1"
          />
          {isFiltered && (
            <Button variant="ghost" onClick={onReset} className="hidden lg:inline-flex">
              <RotateCcw aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Compact active filter summary on mobile/tablet so users see and clear filters without opening menus */}
      {isFiltered && (
        <div className="flex flex-wrap items-center gap-2 lg:hidden">
          {sortChanged && (
            <Badge tone="accent">
              Sort: {sortField === 'date' ? 'Date' : 'Username'} ({directionLabel})
            </Badge>
          )}
          {periodChanged && <Badge tone="accent">{periodLabel}</Badge>}
          <Button variant="ghost" size="sm" onClick={onReset} className="h-7 px-2 text-xs">
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
        </div>
      )}
    </div>
  )
}
