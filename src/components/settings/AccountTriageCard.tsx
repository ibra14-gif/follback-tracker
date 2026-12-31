import { CheckCircle2, EyeOff, RotateCcw, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useAccountStatuses } from '@/context/account-status-context'
import { useSnapshots } from '@/context/snapshots-context'
import { useToast } from '@/context/toast-context'
import { formatNumber } from '@/utils/format'

export function AccountTriageCard() {
  const { statuses, storageError, restoreAccount, clearAllStatuses } = useAccountStatuses()
  const { isDemoData } = useSnapshots()
  const showToast = useToast()
  const [confirmReset, setConfirmReset] = useState(false)

  const entries = useMemo(
    () => [...statuses.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    [statuses],
  )
  const ignoredCount = entries.filter((entry) => entry.status === 'ignored').length
  const reviewedCount = entries.filter((entry) => entry.status === 'reviewed').length

  async function handleRestore(username: string, displayUsername: string) {
    await restoreAccount(username)
    showToast({ variant: 'info', title: `Restored @${displayUsername}`, description: 'Moved back to Needs review.' })
  }

  async function handleResetAll() {
    await clearAllStatuses()
    setConfirmReset(false)
    showToast({
      variant: 'success',
      title: 'Review markers cleared',
      description: 'All ignored and reviewed accounts returned to Needs review.',
    })
  }

  return (
    <Card>
      <CardHeader
        title="Ignored & reviewed accounts"
        description={
          isDemoData
            ? 'Stored in memory only while in demo mode. Raw snapshots are never modified.'
            : 'Stored separately in this browser. Raw imported snapshots are never modified.'
        }
        action={
          entries.length > 0 ? (
            <Button size="sm" variant="danger" onClick={() => setConfirmReset(true)}>
              <RotateCcw aria-hidden="true" />
              Reset all
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-4 p-5">
        {storageError && (
          <p role="alert" className="flex items-start gap-2 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {storageError.message}
          </p>
        )}

        <dl className="grid grid-cols-2 gap-3 sm:max-w-sm">
          <div className="rounded-lg border border-line bg-canvas/30 p-3">
            <dt className="text-xs text-fg-muted">Reviewed</dt>
            <dd className="mt-1 text-lg font-semibold text-fg tabular-nums">{formatNumber(reviewedCount)}</dd>
          </div>
          <div className="rounded-lg border border-line bg-canvas/30 p-3">
            <dt className="text-xs text-fg-muted">Ignored</dt>
            <dd className="mt-1 text-lg font-semibold text-fg tabular-nums">{formatNumber(ignoredCount)}</dd>
          </div>
        </dl>

        {entries.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No accounts marked yet. Mark accounts as reviewed or ignored from the Accounts page to keep track of your list.
          </p>
        ) : (
          <ul className="divide-y divide-line/70 rounded-xl border border-line bg-canvas/20">
            {entries.map((entry) => (
              <li key={entry.username} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-fg">@{entry.displayUsername}</span>
                  {entry.status === 'reviewed' ? (
                    <Badge tone="success">
                      <CheckCircle2 aria-hidden="true" />
                      Reviewed
                    </Badge>
                  ) : (
                    <Badge tone="neutral">
                      <EyeOff aria-hidden="true" />
                      Ignored
                    </Badge>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleRestore(entry.username, entry.displayUsername)}
                  aria-label={`Restore @${entry.displayUsername}`}
                >
                  <RotateCcw aria-hidden="true" />
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmReset}
        destructive
        title="Reset all review markers?"
        description={`This restores all ${formatNumber(entries.length)} marked accounts (${formatNumber(reviewedCount)} reviewed, ${formatNumber(ignoredCount)} ignored) back to Needs review. Your imported snapshots will not be affected.`}
        confirmLabel="Reset all"
        onConfirm={() => void handleResetAll()}
        onCancel={() => setConfirmReset(false)}
      />
    </Card>
  )
}
