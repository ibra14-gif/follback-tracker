import { FileArchive, LoaderCircle } from 'lucide-react'
import type { ImportProgress, ImportStage } from '@/services/instagram/parserTypes'
import { formatFileSize } from '@/utils/format'

const STAGE_LABELS: Record<ImportStage, string> = {
  reading: 'Analyzing… Reading file',
  unzipping: 'Analyzing… Opening ZIP archive',
  parsing: 'Analyzing… Extracting followers and following',
  done: 'Saving snapshot',
}

interface ImportProgressViewProps {
  file: File
  progress: ImportProgress
}

export function ImportProgressView({ file, progress }: ImportProgressViewProps) {
  const label = STAGE_LABELS[progress.stage]
  const fileName = progress.currentFile?.split('/').pop()

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent/10">
          <FileArchive className="size-5 text-accent" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{file.name}</p>
          <p className="text-xs text-fg-muted">{formatFileSize(file.size)}</p>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-2 text-fg">
            <LoaderCircle className="size-4 shrink-0 animate-spin text-accent" aria-hidden="true" />
            <span className="truncate">
              {label}
              {fileName && <span className="text-fg-muted"> · {fileName}</span>}
            </span>
          </span>
          <span className="text-fg-muted tabular-nums">{progress.percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Import progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
          aria-valuetext={`${label}, ${progress.percent}%`}
          className="h-2 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${progress.percent}%` }} />
        </div>
        <p className="mt-3 text-xs text-fg-muted">Processing locally on your device. Nothing is uploaded.</p>
      </div>
    </div>
  )
}
