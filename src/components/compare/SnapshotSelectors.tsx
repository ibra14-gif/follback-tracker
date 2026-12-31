import { ArrowRight, History } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select, type SelectOption } from '@/components/ui/Select'
import type { SnapshotWithSummary } from '@/types'
import { formatDateTime, formatNumber } from '@/utils/format'

interface SnapshotSelectorsProps {
  snapshots: SnapshotWithSummary[]
  baseId: string
  targetId: string
  onBaseChange: (id: string) => void
  onTargetChange: (id: string) => void
  onSelectLatestTwo: () => void
}

function SelectorField({
  label,
  value,
  options,
  onChange,
  snapshot,
  isLatest,
}: {
  label: string
  value: string
  options: readonly SelectOption<string>[]
  onChange: (id: string) => void
  snapshot: SnapshotWithSummary | undefined
  isLatest: boolean
}) {
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
        <span className="font-medium text-fg-muted" aria-hidden="true">
          {label}
        </span>
        {snapshot && (
          <span className="inline-flex items-center gap-1.5 text-fg-muted tabular-nums">
            {formatNumber(snapshot.summary.followers)} followers
            {isLatest && <Badge tone="accent" className="px-1.5 py-0 text-[11px]">Latest</Badge>}
          </span>
        )}
      </div>
      <Select label={label} hideLabel value={value} options={options} onChange={onChange} />
    </div>
  )
}

export function SnapshotSelectors({
  snapshots,
  baseId,
  targetId,
  onBaseChange,
  onTargetChange,
  onSelectLatestTwo,
}: SnapshotSelectorsProps) {
  const latest = snapshots[0]
  const previous = snapshots[1]
  const base = snapshots.find((s) => s.id === baseId)
  const target = snapshots.find((s) => s.id === targetId)

  const isLatestTwo =
    latest !== undefined &&
    previous !== undefined &&
    ((baseId === previous.id && targetId === latest.id) || (baseId === latest.id && targetId === previous.id))

  // Keep option labels strictly to the date/time so full dates never truncate even at 320px.
  const fromOptions: SelectOption<string>[] = snapshots.map((snapshot) => ({
    value: snapshot.id,
    label: formatDateTime(snapshot.createdAt),
    disabled: snapshot.id === targetId,
  }))

  const toOptions: SelectOption<string>[] = snapshots.map((snapshot) => ({
    value: snapshot.id,
    label: formatDateTime(snapshot.createdAt),
    disabled: snapshot.id === baseId,
  }))

  return (
    <Card className="space-y-3 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-fg-muted uppercase">Compare period</span>
        {snapshots.length > 2 && (
          <Button size="sm" variant="secondary" onClick={onSelectLatestTwo} disabled={isLatestTwo} className="h-7 px-2.5 text-xs">
            <History aria-hidden="true" />
            Latest two
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:gap-3">
        <SelectorField
          label="From"
          value={baseId}
          options={fromOptions}
          onChange={onBaseChange}
          snapshot={base}
          isLatest={base?.id === latest?.id}
        />

        <span className="hidden h-9 shrink-0 items-center justify-center text-fg-muted sm:flex" aria-hidden="true">
          <ArrowRight className="size-4" />
        </span>

        <SelectorField
          label="To"
          value={targetId}
          options={toOptions}
          onChange={onTargetChange}
          snapshot={target}
          isLatest={target?.id === latest?.id}
        />
      </div>
    </Card>
  )
}
