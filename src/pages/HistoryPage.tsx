import { ArrowDownWideNarrow, ArrowUpNarrowWide, SearchX, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { LocalStorageNotice } from '@/components/history/LocalStorageNotice'
import { SnapshotDetails } from '@/components/history/SnapshotDetails'
import { SnapshotTable, type SnapshotRow } from '@/components/history/SnapshotTable'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { NoSnapshotsState } from '@/components/upload/NoSnapshotsState'
import { UploadButton } from '@/components/upload/UploadButton'
import { useSnapshots } from '@/context/snapshots-context'
import { useToast } from '@/context/toast-context'
import { buildHref, navigate } from '@/hooks/useHashRoute'
import type { SnapshotWithSummary } from '@/types'
import { formatDateTime, formatNumber } from '@/utils/format'
import { numberSnapshots } from '@/utils/snapshotLabels'

type SortOrder = 'newest' | 'oldest'

interface HistoryPageProps {
  params: URLSearchParams
}

export function HistoryPage({ params }: HistoryPageProps) {
  const { snapshots, isDemoData, deleteSnapshot, clearHistory } = useSnapshots()
  const showToast = useToast()
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const [pendingDelete, setPendingDelete] = useState<SnapshotWithSummary | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)

  const numbers = useMemo(() => numberSnapshots(snapshots), [snapshots])
  // `snapshots` is newest first; the chronologically previous snapshot is the next item.
  const rows = useMemo<SnapshotRow[]>(() => {
    const chronological = snapshots.map((snapshot, index) => ({
      snapshot,
      number: numbers.get(snapshot.id) ?? index + 1,
      previous: snapshots[index + 1],
      isLatest: index === 0,
    }))
    return sortOrder === 'newest' ? chronological : [...chronological].reverse()
  }, [snapshots, numbers, sortOrder])

  const detailId = params.get('snapshot')
  const detailRow = detailId ? rows.find((row) => row.snapshot.id === detailId) : undefined

  async function confirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setBusy(true)
    const result = await deleteSnapshot(target.id)
    setBusy(false)
    setPendingDelete(null)
    if (!result.ok) {
      showToast({ variant: 'danger', title: 'Could not delete snapshot', description: result.error.message })
      return
    }
    showToast({
      variant: 'success',
      title: 'Snapshot deleted',
      description: `Removed the snapshot from ${formatDateTime(target.createdAt)}.`,
    })
    if (detailId === target.id) navigate('history')
  }

  async function confirmClearAll() {
    setBusy(true)
    const result = await clearHistory()
    setBusy(false)
    setConfirmClear(false)
    showToast(
      result.ok
        ? { variant: 'success', title: 'History cleared', description: 'All snapshots were removed from this browser.' }
        : { variant: 'danger', title: 'Could not clear history', description: result.error.message },
    )
  }

  const dialogs = (
    <>
      <ConfirmDialog
        open={pendingDelete !== null}
        destructive
        title="Delete this snapshot?"
        description={
          pendingDelete
            ? `The snapshot from ${formatDateTime(pendingDelete.createdAt)} will be permanently removed from this browser.`
            : ''
        }
        confirmLabel={busy ? 'Deleting…' : 'Delete snapshot'}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
      <ConfirmDialog
        open={confirmClear}
        destructive
        title="Clear all history?"
        description={`This permanently deletes all ${formatNumber(snapshots.length)} snapshots stored in this browser. This cannot be undone.`}
        confirmLabel={busy ? 'Clearing…' : 'Clear history'}
        onConfirm={() => void confirmClearAll()}
        onCancel={() => setConfirmClear(false)}
      />
    </>
  )

  if (detailId) {
    return (
      <>
        {detailRow ? (
          <SnapshotDetails
            snapshot={detailRow.snapshot}
            number={detailRow.number}
            total={snapshots.length}
            previous={detailRow.previous}
            onDelete={setPendingDelete}
          />
        ) : (
          <>
            <PageHeader title="History" />
            <Card>
              <EmptyState
                icon={SearchX}
                title="Snapshot not found"
                description="It may have been deleted, or browser storage was cleared."
                action={
                  <a href={buildHref('history')} className={buttonStyles()}>
                    Back to all snapshots
                  </a>
                }
              />
            </Card>
          </>
        )}
        {dialogs}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="History"
        description={
          <span className="flex flex-wrap items-center gap-2">
            Every export you’ve imported, saved as a snapshot.
            <DemoBadge />
          </span>
        }
        actions={<UploadButton />}
      />

      <div className="space-y-4">
        {!isDemoData && <LocalStorageNotice />}

        {snapshots.length === 0 ? (
          <NoSnapshotsState
            title="No snapshots yet"
            description="Each export you import is saved here as a snapshot, so you can track changes over time."
          />
        ) : (
          <Card>
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-fg">
                  {formatNumber(snapshots.length)} snapshot{snapshots.length === 1 ? '' : 's'}
                </h2>
                <p className="mt-1 text-sm text-fg-muted">
                  Sorted by import date. Select a snapshot to view its accounts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setSortOrder(sortOrder === 'newest' ? 'oldest' : 'newest')}
                  aria-label={`Sorted ${sortOrder} first. Switch to ${sortOrder === 'newest' ? 'oldest' : 'newest'} first`}
                >
                  {sortOrder === 'newest' ? <ArrowDownWideNarrow aria-hidden="true" /> : <ArrowUpNarrowWide aria-hidden="true" />}
                  {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmClear(true)}>
                  <Trash2 aria-hidden="true" />
                  Clear all
                </Button>
              </div>
            </div>
            <div className="border-t border-line">
              <SnapshotTable rows={rows} onDelete={setPendingDelete} />
            </div>
          </Card>
        )}
      </div>

      {dialogs}
    </>
  )
}
