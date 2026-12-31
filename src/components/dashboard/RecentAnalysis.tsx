import { ArrowRight, FileArchive } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { DeltaIndicator } from '@/components/ui/DeltaIndicator'
import { buildHref } from '@/hooks/useHashRoute'
import type { SnapshotWithSummary } from '@/types'
import { formatDate, formatNumber, formatRelativeTime } from '@/utils/format'

const MAX_ITEMS = 4

interface RecentAnalysisProps {
  snapshots: SnapshotWithSummary[]
}

export function RecentAnalysis({ snapshots }: RecentAnalysisProps) {
  const recent = snapshots.slice(0, MAX_ITEMS)

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Recent analysis"
        description="Latest snapshots and follower changes"
        action={
          <a
            href={buildHref('history')}
            className="flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            View history
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        }
      />
      <ul className="flex-1 divide-y divide-line/70 px-5 pt-3 pb-2">
        {recent.map((snapshot, index) => {
          const older = snapshots[index + 1]
          return (
            <li key={snapshot.id} className="flex items-center gap-3 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas/50">
                <FileArchive className="size-4 text-fg-muted" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <a
                  href={buildHref('history', { snapshot: snapshot.id })}
                  className="block truncate text-sm font-medium text-fg hover:text-accent"
                >
                  {formatDate(snapshot.createdAt)}
                </a>
                <p className="text-xs text-fg-muted">
                  {formatRelativeTime(snapshot.createdAt)} · {formatNumber(snapshot.summary.notFollowingBack)} not
                  following back
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium text-fg tabular-nums">{formatNumber(snapshot.summary.followers)}</p>
                {older ? (
                  <DeltaIndicator value={snapshot.summary.followers - older.summary.followers} />
                ) : (
                  <span className="text-xs text-fg-muted">First</span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
