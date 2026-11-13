import { EyeOff, HardDrive, Lock, UploadCloud } from 'lucide-react'
import { UploadButton } from '@/components/upload/UploadButton'

const GUARANTEES = [
  { icon: HardDrive, label: 'Processed in your browser' },
  { icon: Lock, label: 'No Instagram login' },
  { icon: EyeOff, label: 'No tracking or uploads' },
] as const

export function UploadCta() {
  return (
    <section
      aria-labelledby="upload-cta-title"
      className="relative overflow-hidden rounded-xl border border-accent/25 bg-card p-6 sm:p-8"
    >
      <div
        className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-accent/15 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-4">
          <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 sm:flex">
            <UploadCloud className="size-5 text-accent" aria-hidden="true" />
          </span>
          <div>
            <h2 id="upload-cta-title" className="text-base font-semibold text-fg">
              Analyze a new Instagram export
            </h2>
            <p className="mt-1 max-w-xl text-sm text-fg-muted">
              Upload the ZIP file from Instagram’s “Download your information” tool to create a new snapshot and
              track who followed or unfollowed you.
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {GUARANTEES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-1.5 text-xs text-fg-muted">
                  <Icon className="size-3.5 text-success" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <UploadButton />
      </div>
    </section>
  )
}
