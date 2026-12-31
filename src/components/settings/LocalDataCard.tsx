import { Database, FlaskConical, HardDrive, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LocalStorageNotice } from '@/components/history/LocalStorageNotice'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useSnapshots } from '@/context/snapshots-context'
import { useToast } from '@/context/toast-context'
import { formatDate, formatFileSize, formatNumber } from '@/utils/format'

/** Approximate storage used by this site, when the browser reports it. */
function useStorageEstimate(dependency: unknown): number | null {
  const [usage, setUsage] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    navigator.storage
      ?.estimate?.()
      .then((estimate) => {
        if (!cancelled) setUsage(estimate.usage ?? null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [dependency])
  return usage
}

export function LocalDataCard() {
  const { snapshots, isDemoData, storage, clearHistory, loadDemoData } = useSnapshots()
  const showToast = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const usage = useStorageEstimate(snapshots.length)

  const recordCount = snapshots.reduce((total, s) => total + s.followers.length + s.following.length, 0)
  const oldest = snapshots[snapshots.length - 1]
  const storageMode = isDemoData
    ? {
        tone: 'warning' as const,
        icon: FlaskConical,
        label: 'Demo mode (memory only)',
        summary: 'Synthetic sample data is loaded in memory only and is never written to browser storage.',
      }
    : storage.error
      ? {
          tone: 'danger' as const,
          icon: TriangleAlert,
          label: 'Temporary session (not saved)',
          summary: 'IndexedDB storage failed. Current snapshots stay in memory only and will be lost on reload.',
        }
      : {
          tone: 'success' as const,
          icon: HardDrive,
          label: 'Saved locally (IndexedDB)',
          summary: 'Snapshots persist in this browser on this device. Clearing browser data removes them.',
        }
  const StatusIcon = storageMode.icon

  const stats = [
    { label: isDemoData ? 'Demo snapshots' : 'Saved snapshots', value: formatNumber(snapshots.length) },
    { label: 'Account records', value: formatNumber(recordCount) },
    { label: 'Oldest import', value: oldest ? formatDate(oldest.createdAt) : '—' },
    { label: 'Storage used', value: usage === null ? '—' : `≈ ${formatFileSize(usage)}` },
  ]

  async function handleClear() {
    setBusy(true)
    const result = await clearHistory()
    setBusy(false)
    setConfirmOpen(false)
    showToast(
      result.ok
        ? { variant: 'success', title: 'History cleared', description: 'All snapshots were removed from this browser.' }
        : { variant: 'danger', title: 'Could not clear history', description: result.error.message },
    )
  }

  const canLoadDemo = snapshots.length === 0 || isDemoData
  const storedCount = snapshots.length + storage.skippedRecords

  function handleLoadDemo() {
    loadDemoData()
    showToast({ variant: 'info', title: 'Demo data loaded', description: 'Synthetic sample snapshots are shown in memory only.' })
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Database className="size-4 text-fg-muted" aria-hidden="true" />
            Local data
          </span>
        }
        description={storageMode.summary}
        action={
          <Badge tone={storageMode.tone}>
            <StatusIcon aria-hidden="true" />
            {storageMode.label}
          </Badge>
        }
      />
      <div className="space-y-4 p-5">
        <LocalStorageNotice className="bg-canvas/30" />
        {storage.error && (
          <p role="alert" className="flex items-start gap-2 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {storage.error.message}
          </p>
        )}
        {storage.skippedRecords > 0 && (
          <p className="flex items-start gap-2 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {formatNumber(storage.skippedRecords)} saved snapshot{storage.skippedRecords === 1 ? ' is' : 's are'} damaged
            and could not be loaded. Clearing history removes {storage.skippedRecords === 1 ? 'it' : 'them'}.
          </p>
        )}
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value }) => (
            <div key={label} className="rounded-lg border border-line bg-canvas/30 p-3">
              <dt className="text-xs text-fg-muted">{label}</dt>
              <dd className="mt-1 text-sm font-medium text-fg tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-4 border-t border-line p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-fg">Clear history</p>
          <p className="mt-0.5 text-sm text-fg-muted">Permanently delete every saved snapshot from this browser.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canLoadDemo && (
            <Button onClick={handleLoadDemo}>
              <RotateCcw aria-hidden="true" />
              {isDemoData ? 'Reset demo data' : 'Load demo data'}
            </Button>
          )}
          <Button variant="danger" onClick={() => setConfirmOpen(true)} disabled={storedCount === 0}>
            <Trash2 aria-hidden="true" />
            Clear history
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        destructive
        title="Clear all history?"
        description={`This permanently deletes all ${formatNumber(storedCount)} snapshots stored in this browser. This cannot be undone.`}
        confirmLabel={busy ? 'Clearing…' : 'Clear history'}
        onConfirm={() => void handleClear()}
        onCancel={() => setConfirmOpen(false)}
      />
    </Card>
  )
}
