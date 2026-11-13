import { ArrowDownAZ, ArrowDownZA, ArrowDownWideNarrow, ArrowUpNarrowWide, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/SearchInput'
import { Select, type SelectOption } from '@/components/ui/Select'
import type { AccountPeriod, SortDirection, SortField } from '@/utils/accountFilters'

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
  const DirectionIcon = DIRECTION_ICONS[sortField][sortDirection]
  const directionLabel = DIRECTION_LABELS[sortField][sortDirection]
  const nextDirection: SortDirection = sortDirection === 'asc' ? 'desc' : 'asc'

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <SearchInput
        value={query}
        onChange={onQueryChange}
        label="Search accounts by username"
        placeholder="Search by username…"
        className="lg:max-w-xs lg:flex-1"
      />
      <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
        <Select
          label="Sort by"
          hideLabel
          value={sortField}
          options={SORT_FIELD_OPTIONS}
          onChange={onSortFieldChange}
          className="min-w-44 flex-1 sm:flex-none"
        />
        <Button
          onClick={() => onSortDirectionChange(nextDirection)}
          aria-label={`Sort direction: ${directionLabel}. Switch to ${DIRECTION_LABELS[sortField][nextDirection]}`}
          className="min-w-32"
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
          className="min-w-40 flex-1 sm:flex-none"
        />
        {isFiltered && (
          <Button variant="ghost" onClick={onReset}>
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
        )}
      </div>
    </div>
  )
}
