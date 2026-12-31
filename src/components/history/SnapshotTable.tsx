import { Eye, FileArchive, FlaskConical, GitCompareArrows, MoreVertical, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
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

function OverflowDeleteMenu({ row, onDelete }: { row: SnapshotRow; onDelete: SnapshotTableProps['onDelete'] }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const { snapshot, number } = row
  const when = formatDateTime(snapshot.createdAt)

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`More actions for snapshot ${number} imported on ${when}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={buttonStyles({ variant: 'ghost', size: 'icon', className: 'size-9' })}
      >
        <MoreVertical aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-20 mt-1 min-w-40 rounded-lg border border-line bg-card p-1 shadow-xl shadow-black/15 dark:shadow-black/50"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onDelete(snapshot)
            }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
          >
            <Trash2 className="size-4 shrink-0" aria-hidden="true" />
            Delete snapshot
          </button>
        </div>
      )}
    </div>
  )
}

function RowActions({
  row,
  onDelete,
  compact = false,
}: {
  row: SnapshotRow
  onDelete: SnapshotTableProps['onDelete']
  compact?: boolean
}) {
  const { snapshot, previous, number } = row
  const when = formatDateTime(snapshot.createdAt)
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
      <a
        href={buildHref('history', { snapshot: snapshot.id })}
        className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'h-9' })}
        aria-label={`View details of snapshot ${number} imported on ${when}`}
      >
        <Eye aria-hidden="true" />
        <span>{compact ? 'Details' : 'View details'}</span>
      </a>
      {previous && (
        <a
          href={buildHref('compare', { base: previous.id, target: snapshot.id })}
          className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'h-9' })}
          aria-label={`Compare snapshot ${number} imported on ${when} with the previous one`}
        >
          <GitCompareArrows aria-hidden="true" />
          <span>Compare</span>
        </a>
      )}
      <OverflowDeleteMenu row={row} onDelete={onDelete} />
    </div>
  )
}

function SnapshotPrimaryHeading({ row }: { row: SnapshotRow }) {
  const when = formatDateTime(row.snapshot.createdAt)
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={buildHref('history', { snapshot: row.snapshot.id })}
          className="text-sm font-semibold text-fg hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {when}
        </a>
        {row.isLatest && <Badge tone="accent">Latest</Badge>}
        {row.snapshot.source === 'demo' && (
          <Badge tone="warning">
            <FlaskConical aria-hidden="true" />
            Demo
          </Badge>
        )}
      </div>
      <p className="mt-0.5 text-xs text-fg-muted">
        Snapshot #{row.number} · Imported {formatRelativeTime(row.snapshot.createdAt)}
      </p>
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
              <th scope="col" className="px-5 py-3 font-medium">Imported on</th>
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
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas/50">
                        <FileArchive className="size-4 text-fg-muted" aria-hidden="true" />
                      </span>
                      <SnapshotPrimaryHeading row={row} />
                    </div>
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
            <li key={snapshot.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <SnapshotPrimaryHeading row={row} />
                <OverflowDeleteMenu row={row} onDelete={onDelete} />
              </div>
              <dl className="grid grid-cols-3 gap-2 text-xs">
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
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildHref('history', { snapshot: snapshot.id })}
                  className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'h-9 flex-1' })}
                >
                  <Eye aria-hidden="true" />
                  View details
                </a>
                {row.previous && (
                  <a
                    href={buildHref('compare', { base: row.previous.id, target: snapshot.id })}
                    className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'h-9 flex-1 border border-line' })}
                  >
                    <GitCompareArrows aria-hidden="true" />
                    Compare
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
