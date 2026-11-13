import { ArrowLeftRight } from 'lucide-react'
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
  onSwap: () => void
}

export function SnapshotSelectors({
  snapshots,
  baseId,
  targetId,
  onBaseChange,
  onTargetChange,
  onSwap,
}: SnapshotSelectorsProps) {
  const options: SelectOption<string>[] = snapshots.map((snapshot, index) => ({
    value: snapshot.id,
    // Include the time so snapshots imported on the same day are distinguishable.
    label: `${formatDateTime(snapshot.createdAt)} · ${formatNumber(snapshot.summary.followers)} followers${index === 0 ? ' (latest)' : ''}`,
  }))

  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
      <Select label="Older snapshot" value={baseId} options={options} onChange={onBaseChange} className="flex-1" />
      <Button variant="secondary" size="icon" onClick={onSwap} aria-label="Swap snapshots" title="Swap snapshots" className="self-center sm:mb-0.5 sm:self-auto">
        <ArrowLeftRight aria-hidden="true" />
      </Button>
      <Select label="Newer snapshot" value={targetId} options={options} onChange={onTargetChange} className="flex-1" />
    </Card>
  )
}
