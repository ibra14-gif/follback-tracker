import { TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useSnapshots } from '@/context/snapshots-context'
import { buildHref } from '@/hooks/useHashRoute'
import { formatNumber } from '@/utils/format'

/** App-wide warning when browser storage fails or saved records are damaged. */
export function StorageStatusBanner() {
  const { storage } = useSnapshots()
  const [dismissed, setDismissed] = useState<string | null>(null)

  const message = storage.error
    ? storage.error.message
    : storage.skippedRecords > 0
      ? `${formatNumber(storage.skippedRecords)} saved snapshot${storage.skippedRecords === 1 ? ' is' : 's are'} damaged and could not be loaded.`
      : null

  if (!message || dismissed === message) return null

  return (
    <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
      <p className="flex-1 text-sm text-fg-muted">
        <span className="font-medium text-fg">Storage problem. </span>
        {message}{' '}
        <a href={buildHref('settings')} className="font-medium text-accent hover:text-accent-hover">
          Manage local data
        </a>
      </p>
      <button
        type="button"
        onClick={() => setDismissed(message)}
        aria-label="Dismiss storage warning"
        className="-mt-1 -mr-1 flex size-7 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-card-hover hover:text-fg"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}
