import { Eye, FileArchive, FlaskConical, GitCompareArrows, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { DeltaIndicator } from '@/components/ui/DeltaIndicator'
import { buildHref } from '@/hooks/useHashRoute'
import type { SnapshotWithSummary } from '@/types'
import { formatDateTime, formatNumber, formatRelativeTime } from '@/utils/format'

export interface SnapshotRow {
  snapshot: SnapshotWithSummary
  number: number
  /** The chronologically previous snapshot, for deltas and comparison. */
  previous: SnapshotWithSummary | undefined
  isLatest: boolean
}

interface SnapshotTableProps {
  rows: SnapshotRow[]
  onDelete: (snapshot: SnapshotWithSummary) => void
}

function RowActions({ row, onDelete }: { row: SnapshotRow; onDelete: SnapshotTableProps['onDelete'] }) {
  const { snapshot, previous, number } = row
  const when = formatDateTime(snapshot.createdAt)
  return (
    <div className="flex shrink-0 justify-end gap-0.5">
      <a
        href={buildHref('history', { snapshot: snapshot.id })}
        className={buttonStyles({ variant: 'ghost', size: 'icon' })}
        aria-label={`View details of snapshot ${number} from ${when}`}
        title="View details"
      >
        <Eye aria-hidden="true" />
      </a>
      {previous && (
        <a
          href={buildHref('compare', { base: previous.id, target: snapshot.id })}
          className={buttonStyles({ variant: 'ghost', size: 'icon' })}
          aria-label={`Compare snapshot ${number} from ${when} with the previous one`}
          title="Compare with previous"
        >
          <GitCompareArrows aria-hidden="true" />
        </a>
      )}
      <button
        type="button"
        onClick={() => onDelete(snapshot)}
        className={buttonStyles({ variant: 'ghost', size: 'icon', className: 'hover:text-danger!' })}
        aria-label={`Delete snapshot ${number} from ${when}`}
        title="Delete snapshot"
      >
        <Trash2 aria-hidden="true" />
      </button>
    </div>
  )
}

function SnapshotName({ row }: { row: SnapshotRow }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={buildHref('history', { snapshot: row.snapshot.id })} className="font-medium text-fg hover:text-accent">
        Snapshot {row.number}
      </a>
      {row.isLatest && <Badge tone="accent">Latest</Badge>}
      {row.snapshot.source === 'demo' && (
        <Badge tone="warning">
          <FlaskConical aria-hidden="true" />
          Demo
        </Badge>
      )}
    </div>
  )
}

export function SnapshotTable({ rows, onDelete }: SnapshotTableProps) {
  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Saved snapshots</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-fg-muted">
              <th scope="col" className="px-5 py-3 font-medium">Snapshot</th>
              <th scope="col" className="px-5 py-3 font-medium">Imported</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Followers</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Following</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Not following back</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((row) => {
              const { snapshot, previous } = row
              return (
                <tr key={snapshot.id} className="transition-colors hover:bg-card-hover/50">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas/50">
                        <FileArchive className="size-4 text-fg-muted" aria-hidden="true" />
                      </span>
                      <SnapshotName row={row} />
                    </div>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <p className="text-fg">{formatDateTime(snapshot.createdAt)}</p>
                    <p className="text-xs text-fg-muted">{formatRelativeTime(snapshot.createdAt)}</p>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <p className="text-fg tabular-nums">{formatNumber(snapshot.summary.followers)}</p>
                    {previous && <DeltaIndicator value={snapshot.summary.followers - previous.summary.followers} />}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <p className="text-fg tabular-nums">{formatNumber(snapshot.summary.following)}</p>
                    {previous && (
                      <DeltaIndicator value={snapshot.summary.following - previous.summary.following} increaseIsGood={null} />
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right text-fg tabular-nums">
                    {formatNumber(snapshot.summary.notFollowingBack)}
                  </td>
                  <td className="px-5 py-3.5">
                    <RowActions row={row} onDelete={onDelete} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-line/70 md:hidden">
        {rows.map((row) => {
          const { snapshot } = row
          return (
            <li key={snapshot.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <SnapshotName row={row} />
                  <p className="mt-0.5 text-xs text-fg-muted">{formatDateTime(snapshot.createdAt)}</p>
                </div>
                <RowActions row={row} onDelete={onDelete} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                {(
                  [
                    ['Followers', snapshot.summary.followers],
                    ['Following', snapshot.summary.following],
                    ['Not following back', snapshot.summary.notFollowingBack],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-line bg-canvas/40 p-2">
                    <dt className="text-fg-muted">{label}</dt>
                    <dd className="mt-0.5 text-sm font-medium text-fg tabular-nums">{formatNumber(value)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          )
        })}
      </ul>
    </>
  )
}
