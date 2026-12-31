import { CircleCheck, HardDrive, TriangleAlert, XCircle } from 'lucide-react'
import type { ImportErrorCode, ImportErrorInfo, ImportWarning, ParsedInstagramExport } from '@/services/instagram/parserTypes'
import type { StorageErrorInfo } from '@/services/storage/storageErrors'
import { formatNumber } from '@/utils/format'
import { EXPORT_GUIDE_URL, EXPORT_RETRY_HINT } from './ExportGuide'

/**
 * Errors caused by requesting the export with the wrong settings
 * (wrong format, wrong categories, or too short a date range).
 * Map each code to the guide steps that need to be repeated.
 */
const ERROR_GUIDE_STEPS: Partial<Record<ImportErrorCode, { steps: readonly number[]; note: string }>> = {
  HTML_EXPORT: {
    steps: [7],
    note: 'Repeat step 7 and choose "JSON" instead of "HTML".',
  },
  NO_RELATIONSHIP_DATA: {
    steps: [5, 6],
    note: 'Repeat steps 5 and 6 to include only "Followers and following" with "All time".',
  },
  MISSING_FOLLOWERS: {
    steps: [5, 6],
    note: 'Repeat steps 5 and 6 so the followers list is included with date range "All time".',
  },
  MISSING_FOLLOWING: {
    steps: [5, 6],
    note: 'Repeat steps 5 and 6 so the following list is included with date range "All time".',
  },
}

interface ImportSuccessViewProps {
  data: ParsedInstagramExport
  notFollowingBack: number
  replacedDemoData: boolean
  saveError: StorageErrorInfo | null
}

export function ImportSuccessView({ data, notFollowingBack, replacedDemoData, saveError }: ImportSuccessViewProps) {
  const stats = [
    { label: 'Followers', value: data.dataset.followers.length },
    { label: 'Following', value: data.dataset.following.length },
    { label: 'Not following back', value: notFollowingBack },
  ]
  const fileCount = data.sourceFiles.followers.length + data.sourceFiles.following.length

  return (
    <div className="space-y-4">
      <div role="status" className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-4">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-fg">Import complete</p>
          <p className="mt-0.5 text-sm text-fg-muted">
            Read {fileCount} data file{fileCount === 1 ? '' : 's'} from your export.
            {replacedDemoData && ' The demo data has been replaced with your results.'}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {stats.map(({ label, value }) => (
          <div key={label} className="rounded-lg border border-line bg-canvas/40 p-3">
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className="mt-1 text-xl font-semibold text-fg tabular-nums">{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>

      {saveError ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-fg">Not saved to this browser</p>
            <p className="mt-0.5 text-sm text-fg-muted">{saveError.message}</p>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-xs text-fg-muted">
          <HardDrive className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          Saved as a new snapshot in this browser only. It is never uploaded.
        </p>
      )}

      {data.warnings.length > 0 && <WarningList warnings={data.warnings} />}
    </div>
  )
}

function WarningList({ warnings }: { warnings: ImportWarning[] }) {
  return (
    <div className="rounded-xl border border-warning/30 bg-warning/5 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-fg">
        <TriangleAlert className="size-4 text-warning" aria-hidden="true" />
        Notes about this import
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-fg-muted">
        {warnings.map((warning) => (
          <li key={warning.message}>{warning.message}</li>
        ))}
      </ul>
    </div>
  )
}

interface ImportErrorViewProps {
  error: ImportErrorInfo
  onOpenGuide?: (highlightedSteps: readonly number[]) => void
}

export function ImportErrorView({ error, onOpenGuide }: ImportErrorViewProps) {
  const guideHint = ERROR_GUIDE_STEPS[error.code]

  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4">
      <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-medium text-fg">Import failed</p>
        <p className="mt-0.5 text-sm text-fg-muted">{error.message}</p>
        {guideHint && (
          <div className="mt-2.5 space-y-2 text-sm text-fg-muted">
            <p>
              {guideHint.note} {EXPORT_RETRY_HINT}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={() => onOpenGuide(guideHint.steps)}
                  className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  View export guide
                </button>
              )}
              <a
                href={EXPORT_GUIDE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Open Instagram export page
              </a>
            </div>
          </div>
        )}
        {error.file && <p className="mt-2 truncate font-mono text-xs text-fg-muted">File: {error.file}</p>}
      </div>
    </div>
  )
}
