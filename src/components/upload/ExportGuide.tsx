import { Check, Clock, ExternalLink, Lock, TriangleAlert } from 'lucide-react'

/**
 * Direct link to Accounts Center > Your information and permissions >
 * Export your information ("Create export"). Verified against the 2026 UI.
 */
export const EXPORT_GUIDE_URL = 'https://accountscenter.instagram.com/info_and_permissions/dyi/'

/** Short hint reused wherever an import fails because of wrong export settings. */
export const EXPORT_RETRY_HINT =
  'Re-request the export with only "Followers and following", date range "All time", and format "JSON".'

const EXPORT_STEPS = [
  'Click "Open Instagram export page" below, then "Create export".',
  'Pick the Instagram profile you want to analyze.',
  'Choose "Export to device".',
  'Choose "Some of your information".',
  'Select ONLY "Followers and following" — leave everything else unchecked.',
  'Set the date range to "All time" so older followers are included.',
  'Set the format to "JSON" and click "Start export".',
  'When Instagram emails you that it is ready, download the ZIP from "Available downloads" and upload it here — do not unzip it first.',
] as const

const SETTINGS_THAT_MATTER = [
  { label: 'Only "Followers and following" selected', note: 'Selecting everything makes a huge, slow export.' },
  { label: 'Date range: "All time"', note: 'A short range misses older followers.' },
  { label: 'Format: "JSON"', note: 'HTML exports cannot be read by this app.' },
] as const

export function ExportGuide() {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">How to get your export</h3>
        <a
          href={EXPORT_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
          Open Instagram export page
        </a>
        <p className="mt-2 text-xs text-fg-muted">
          If the link moves, go Instagram → Settings → Accounts Center → Your information and permissions → Export
          your information.
        </p>
      </div>

      <ol className="space-y-2.5">
        {EXPORT_STEPS.map((step, index) => (
          <li key={step} className="flex gap-3 text-sm text-fg-muted">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-xs font-medium text-fg tabular-nums">
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>

      <div className="rounded-xl border border-line bg-card p-4">
        <p className="text-sm font-medium text-fg">Settings that matter</p>
        <ul className="mt-2.5 space-y-2">
          {SETTINGS_THAT_MATTER.map(({ label, note }) => (
            <li key={label} className="flex items-start gap-2 text-sm text-fg-muted">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <span>
                <span className="text-fg">{label}</span> — {note}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-start gap-2 text-xs text-fg-muted">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          Choosing HTML format will fail: this app can only read JSON exports.
        </p>
      </div>

      <p className="flex items-start gap-2 text-xs text-fg-muted">
        <Clock className="mt-0.5 size-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
        While you wait: Instagram emails you when the export is ready. Download the ZIP within 4 days from
        “Available downloads” — a followers-only export usually takes minutes to a few hours. Upload the ZIP file
        as-is; do not unzip it first.
      </p>

      <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-3 py-2.5 text-xs text-fg-muted">
        <Lock className="size-3.5 shrink-0 text-success" aria-hidden="true" />
        No Instagram login, password, or cookies are ever required.
      </div>
    </div>
  )
}
