import { FileArchive, UploadCloud, X } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { cn } from '@/utils/cn'
import { formatFileSize } from '@/utils/format'

interface UploadDropzoneProps {
  selectedFile: File | null
  error: string | null
  onFileSelected: (file: File) => void
  onClear: () => void
}

/**
 * File picker with drag-and-drop. Only the file name and size are inspected
 * here; nothing is read or uploaded.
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

  if (selectedFile) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent/10">
          <FileArchive className="size-5 text-accent" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{selectedFile.name}</p>
          <p className="text-xs text-fg-muted">{formatFileSize(selectedFile.size)} · Ready to analyze</p>
        </div>
        <button
          type="button"
          onClick={onClear}
          aria-label="Remove selected file"
          className="flex size-8 items-center justify-center rounded-lg text-fg-muted hover:bg-card-hover hover:text-fg"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    )
  }

  return (
    <div>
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
          'flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors',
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
        <span className="text-sm font-medium text-fg">
          {isDragging ? 'Drop your ZIP file' : 'Drag & drop your Instagram ZIP'}
        </span>
        <span className="mt-1 text-xs text-fg-muted">or click to browse · .zip files only</span>
      </button>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-xs text-danger">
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
