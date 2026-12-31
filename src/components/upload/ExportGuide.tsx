import { Check, ChevronDown, Clock, ExternalLink, HelpCircle, Lock, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { cn } from '@/utils/cn'

/**
 * Direct link to Accounts Center > Your information and permissions >
 * Export your information ("Create export"). Verified against the 2026 UI.
 */
export const EXPORT_GUIDE_URL = 'https://accountscenter.instagram.com/info_and_permissions/dyi/'

/** Short hint reused wherever an import fails because of wrong export settings. */
export const EXPORT_RETRY_HINT =
  'Re-request the export with only "Followers and following", date range "All time", and format "JSON".'

const EXPORT_STEPS = [
  'Open the Instagram export page, then select "Create export".',
  'Pick the Instagram profile you want to analyze.',
  'Choose "Export to device".',
  'Choose "Some of your information".',
  'Select ONLY "Followers and following" — leave everything else unchecked.',
  'Set the date range to "All time" so older followers are included.',
  'Set the format to "JSON" and click "Start export".',
  'When Instagram emails you that it is ready, download the ZIP from "Available downloads" and import it here — do not unzip it first.',
] as const

const KEY_SETTINGS = [
  { label: 'Followers and following', note: 'Only this category — leave everything else unchecked.' },
  { label: 'All time', note: 'A shorter range misses older followers.' },
  { label: 'JSON', note: 'HTML exports cannot be read by this app.' },
] as const

interface ExportGuideProps {
  /** Optional 1-indexed steps to highlight (for example, after an export-setting error). */
  highlightedSteps?: readonly number[]
}

export function ExportGuide({ highlightedSteps = [] }: ExportGuideProps) {
  const highlighted = new Set(highlightedSteps)

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-canvas/50 p-4">
        <p className="text-sm font-semibold text-fg">Three settings that matter</p>
        <ul className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {KEY_SETTINGS.map(({ label, note }) => (
            <li key={label} className="flex items-start gap-2 rounded-lg border border-line/80 bg-card p-2.5 text-xs">
              <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
              <span className="min-w-0">
                <strong className="block font-semibold text-fg">{label}</strong>
                <span className="mt-0.5 block text-fg-muted">{note}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <a
          href={EXPORT_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
          Open Instagram export page
        </a>
        <p className="mt-2 text-xs text-fg-muted">
          If the link moves, go to Instagram → Settings → Accounts Center → Your information and permissions → Export
          your information.
        </p>
      </div>

      <ol className="space-y-2.5">
        {EXPORT_STEPS.map((step, index) => {
          const stepNumber = index + 1
          const isHighlighted = highlighted.has(stepNumber)
          return (
            <li
              key={step}
              className={cn(
                'flex gap-3 rounded-lg px-2 py-1.5 text-sm',
                isHighlighted ? 'border border-warning/40 bg-warning/10 text-fg' : 'text-fg-muted',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums',
                  isHighlighted
                    ? 'border-warning/60 bg-warning/15 text-warning'
                    : 'border-line bg-canvas text-fg',
                )}
              >
                {stepNumber}
              </span>
              <span>{step}</span>
            </li>
          )
        })}
      </ol>

      <div className="space-y-2 text-xs text-fg-muted">
        <p className="flex items-start gap-2">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          Choosing HTML format will fail: this app can only read JSON exports.
        </p>
        <p className="flex items-start gap-2">
          <Clock className="mt-0.5 size-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
          Instagram emails you when the export is ready. Download the ZIP within 4 days from “Available downloads” and
          import it as-is without unzipping.
        </p>
        <p className="flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-3 py-2">
          <Lock className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          No Instagram login, password, or cookies are ever required.
        </p>
      </div>
    </div>
  )
}

interface CollapsibleExportGuideProps {
  open: boolean
  onToggle: () => void
  toggleLabel?: string
  highlightedSteps?: readonly number[]
  className?: string
}

export function CollapsibleExportGuide({
  open,
  onToggle,
  toggleLabel = 'How to get your ZIP',
  highlightedSteps,
  className,
}: CollapsibleExportGuideProps) {
  const panelId = useId()

  return (
    <div className={cn('rounded-xl border border-line bg-canvas/30', className)}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-fg transition-colors hover:bg-card-hover/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="flex items-center gap-2">
          <HelpCircle className="size-4 shrink-0 text-accent" aria-hidden="true" />
          {toggleLabel}
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-fg-muted transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div id={panelId} className="border-t border-line p-4">
          <ExportGuide highlightedSteps={highlightedSteps} />
        </div>
      )}
    </div>
  )
}
