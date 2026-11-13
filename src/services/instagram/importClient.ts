import type { ImportResult, ProgressCallback } from './parserTypes'
import type { WorkerRequest, WorkerResponse } from './workerProtocol'

export interface ImportTask {
  promise: Promise<ImportResult>
  /** Stops the import; the promise resolves with a CANCELLED result. */
  cancel: () => void
}

function cancelledResult(file: File): ImportResult {
  return {
    ok: false,
    source: { fileName: file.name, fileSize: file.size },
    error: { code: 'CANCELLED', message: 'Import cancelled.' },
  }
}

/** Fallback without a worker. Loaded lazily so JSZip stays out of the main bundle. */
function runOnMainThread(file: File, onProgress: ProgressCallback): ImportTask {
  const controller = new AbortController()
  const promise = import('./instagramImporter').then(({ importInstagramExport }) =>
    importInstagramExport(file, { onProgress, signal: controller.signal }),
  )
  return { promise, cancel: () => controller.abort() }
}

function createWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  try {
    return new Worker(new URL('./importWorker.ts', import.meta.url), { type: 'module' })
  } catch {
    return null
  }
}

/**
 * Starts an import in a Web Worker, falling back to the main thread when
 * workers are unavailable (e.g. in tests).
 */
export function startImport(file: File, onProgress: ProgressCallback): ImportTask {
  const worker = createWorker()
  if (!worker) return runOnMainThread(file, onProgress)

  let settle: (result: ImportResult) => void = () => {}
  let finished = false

  const promise = new Promise<ImportResult>((resolve) => {
    settle = (result) => {
      if (finished) return
      finished = true
      worker.terminate()
      resolve(result)
    }
  })

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    if (event.data.type === 'progress') onProgress(event.data.progress)
    else settle(event.data.result)
  }
  worker.onerror = () =>
    settle({
      ok: false,
      source: { fileName: file.name, fileSize: file.size },
      error: { code: 'UNKNOWN', message: 'The file could not be processed in the background.' },
    })

  const request: WorkerRequest = { type: 'start', file }
  worker.postMessage(request)

  return { promise, cancel: () => settle(cancelledResult(file)) }
}
