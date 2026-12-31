import { FileArchive, UploadCloud, X } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/utils/cn'
import { formatFileSize } from '@/utils/format'

interface UploadDropzoneProps {
  selectedFile: File | null
  error: string | null
  onFileSelected: (file: File) => void
  onClear: () => void
}

/**
 * File picker with drag-and-drop. Only metadata (name, MIME type, size) is
 * checked before the user clicks Analyze export; archive integrity is verified
 * during parsing so corrupt ZIPs are never labeled valid prematurely.
 */
export function UploadDropzone({ selectedFile, error, onFileSelected, onClear }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const errorId = useId()

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) onFileSelected(file)
  }

  return (
    <div className="space-y-2">
      {selectedFile ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line-strong bg-canvas/60 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent/15">
            <FileArchive className="size-5 text-accent" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 basis-40">
            <p className="truncate text-sm font-medium text-fg">{selectedFile.name}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
              <span>{formatFileSize(selectedFile.size)}</span>
              <span aria-hidden="true">·</span>
              <span>File selected · Ready to analyze</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" onClick={() => inputRef.current?.click()}>
              Change file
            </Button>
            <button
              type="button"
              onClick={onClear}
              aria-label="Remove selected file"
              className="flex size-9 items-center justify-center rounded-lg text-fg-muted hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-6 py-9 text-center transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            isDragging
              ? 'border-accent bg-accent/10'
              : error
                ? 'border-danger/50 bg-danger/5'
                : 'border-line-strong bg-canvas/40 hover:border-accent/50 hover:bg-accent/5',
          )}
        >
          <span className="mb-3 flex size-11 items-center justify-center rounded-xl border border-line bg-card">
            <UploadCloud className="size-5 text-accent" aria-hidden="true" />
          </span>
          {isDragging ? (
            <span className="text-sm font-medium text-fg">Drop your ZIP file</span>
          ) : (
            <>
              <span className="text-sm font-medium text-fg sm:hidden [@media(pointer:coarse)]:inline">
                Choose ZIP file
              </span>
              <span className="hidden text-sm font-medium text-fg sm:inline [@media(pointer:coarse)]:hidden">
                Drag &amp; drop your Instagram ZIP
              </span>
            </>
          )}
          <span className="mt-1 text-xs text-fg-muted sm:hidden [@media(pointer:coarse)]:inline">
            Tap to select your Instagram export · .zip files only
          </span>
          <span className="mt-1 hidden text-xs text-fg-muted sm:inline [@media(pointer:coarse)]:hidden">
            or click to browse · .zip files only
          </span>
        </button>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        className="hidden"
        data-testid="upload-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFileSelected(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
