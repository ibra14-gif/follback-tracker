import { Lock } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useSnapshots } from '@/context/snapshots-context'
import { useToast } from '@/context/toast-context'
import { UploadDialogContext } from '@/context/upload-dialog-context'
import { navigate } from '@/hooks/useHashRoute'
import { startImport, type ImportTask } from '@/services/instagram/importClient'
import { validateExportFile } from '@/services/instagram/fileValidation'
import type { ImportErrorCode, ImportErrorInfo, ImportProgress, ParsedInstagramExport } from '@/services/instagram/parserTypes'
import { createSnapshotFromImport } from '@/services/instagram/toSnapshot'
import type { StorageErrorInfo } from '@/services/storage/storageErrors'
import { formatNumber } from '@/utils/format'
import { summarizeSnapshot } from '@/services/analysis/relationshipAnalysis'
import { ImportProgressView } from './ImportProgressView'
import { ImportErrorView, ImportSuccessView } from './ImportResultView'
import { UploadDropzone } from './UploadDropzone'

const EXPORT_STEPS = [
  'Open Instagram → Settings → Accounts Center → Your information and permissions.',
  'Choose “Download your information”, then “Some of your information”.',
  'Select “Followers and following”, set the format to JSON, and request the download.',
  'Upload the ZIP file Instagram sends you here.',
] as const

type UploadState =
  | { status: 'idle'; file: File | null; validationError: string | null }
  | { status: 'processing'; file: File; progress: ImportProgress }
  | {
      status: 'success'
      file: File
      data: ParsedInstagramExport
      notFollowingBack: number
      replacedDemoData: boolean
      saveError: StorageErrorInfo | null
    }
  | { status: 'error'; file: File; error: ImportErrorInfo }

/** Errors where retrying the same file can help; the rest need a different file. */
const RETRYABLE_ERRORS = new Set<ImportErrorCode>(['UNKNOWN', 'CANCELLED'])

const INITIAL_STATE: UploadState = { status: 'idle', file: null, validationError: null }

export function UploadDialogProvider({ children }: { children: ReactNode }) {
  const showToast = useToast()
  const { addSnapshot, isDemoData } = useSnapshots()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<UploadState>(INITIAL_STATE)
  const taskRef = useRef<ImportTask | null>(null)
  /**
   * Incremented whenever the dialog is closed or reset. Async work started in an
   * earlier session must not update the dialog afterwards (e.g. a save finishing
   * after the user closed the dialog would otherwise reappear on reopen).
   */
  const sessionRef = useRef(0)

  const openUploadDialog = useCallback(() => setOpen(true), [])
  const contextValue = useMemo(() => ({ openUploadDialog }), [openUploadDialog])

  // Stop any running import if the provider unmounts.
  useEffect(() => () => taskRef.current?.cancel(), [])

  function cancelImport() {
    taskRef.current?.cancel()
    taskRef.current = null
  }

  function resetDialog() {
    cancelImport()
    sessionRef.current++
    setState(INITIAL_STATE)
  }

  function close() {
    resetDialog()
    setOpen(false)
  }

  function handleFileSelected(file: File) {
    const invalid = validateExportFile(file)
    setState({ status: 'idle', file: invalid ? null : file, validationError: invalid?.message ?? null })
  }

  async function runImport(file: File) {
    cancelImport()
    const session = ++sessionRef.current
    setState({ status: 'processing', file, progress: { stage: 'reading', percent: 0 } })

    const task = startImport(file, (progress) =>
      setState((current) => (current.status === 'processing' && current.file === file ? { ...current, progress } : current)),
    )
    taskRef.current = task
    const result = await task.promise
    if (taskRef.current !== task) return // superseded or cancelled by the user
    taskRef.current = null

    if (!result.ok) {
      setState({ status: 'error', file, error: result.error })
      return
    }

    // Each successful import becomes a new snapshot; cancelled imports never reach this point.
    // The save is not tied to the dialog: closing the dialog meanwhile still keeps the snapshot.
    const snapshot = createSnapshotFromImport(result.data)
    const replacedDemoData = isDemoData
    setState({ status: 'processing', file, progress: { stage: 'done', percent: 100 } })
    const saved = await addSnapshot(snapshot)
    const toast = {
      variant: saved.ok ? ('success' as const) : ('warning' as const),
      title: saved.ok ? 'Snapshot saved' : 'Imported, but not saved',
      description: saved.ok
        ? `${formatNumber(result.data.dataset.followers.length)} followers and ${formatNumber(result.data.dataset.following.length)} following found.`
        : saved.error.message,
    }
    showToast(toast)
    if (sessionRef.current !== session) return // dialog was closed or reset while saving
    setState({
      status: 'success',
      file,
      data: result.data,
      notFollowingBack: summarizeSnapshot(snapshot).notFollowingBack,
      replacedDemoData,
      saveError: saved.ok ? null : saved.error,
    })
  }

  function handleCancelImport() {
    cancelImport()
    sessionRef.current++
    setState((current) => ({ status: 'idle', file: current.file, validationError: null }))
  }

  function renderBody() {
    switch (state.status) {
      case 'processing':
        return <ImportProgressView file={state.file} progress={state.progress} />
      case 'success':
        return (
          <ImportSuccessView
            data={state.data}
            notFollowingBack={state.notFollowingBack}
            replacedDemoData={state.replacedDemoData}
            saveError={state.saveError}
          />
        )
      case 'error':
        return <ImportErrorView error={state.error} />
      case 'idle':
        return (
          <div className="space-y-5">
            <UploadDropzone
              selectedFile={state.file}
              error={state.validationError}
              onFileSelected={handleFileSelected}
              onClear={resetDialog}
            />
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">How to get your export</h3>
              <ol className="mt-3 space-y-2.5">
                {EXPORT_STEPS.map((step, index) => (
                  <li key={step} className="flex gap-3 text-sm text-fg-muted">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-xs font-medium text-fg tabular-nums">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-3 py-2.5 text-xs text-fg-muted">
              <Lock className="size-3.5 shrink-0 text-success" aria-hidden="true" />
              No Instagram login, password, or cookies are ever required.
            </div>
          </div>
        )
    }
  }

  function renderFooter() {
    switch (state.status) {
      case 'processing':
        // Once parsing is done the snapshot is being saved; it can no longer be cancelled.
        return state.progress.stage === 'done' ? (
          <Button disabled>Saving…</Button>
        ) : (
          <Button onClick={handleCancelImport}>Cancel import</Button>
        )
      case 'success':
        return (
          <>
            <Button onClick={close}>Close</Button>
            <Button
              variant="primary"
              onClick={() => {
                close()
                navigate('accounts', { tab: 'notFollowingBack' })
              }}
            >
              View accounts
            </Button>
          </>
        )
      case 'error':
        return (
          <>
            <Button onClick={resetDialog}>Choose another file</Button>
            {RETRYABLE_ERRORS.has(state.error.code) && (
              <Button variant="primary" onClick={() => void runImport(state.file)}>
                Try again
              </Button>
            )}
          </>
        )
      case 'idle': {
        const { file } = state
        return (
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" disabled={!file} onClick={() => file && void runImport(file)}>
              Analyze export
            </Button>
          </>
        )
      }
    }
  }

  return (
    <UploadDialogContext value={contextValue}>
      {children}
      <Modal
        open={open}
        onClose={close}
        size="lg"
        title="Upload Instagram data export"
        description="Your ZIP file is processed entirely in this browser. It is never uploaded to a server."
        footer={renderFooter()}
      >
        {renderBody()}
      </Modal>
    </UploadDialogContext>
  )
}
