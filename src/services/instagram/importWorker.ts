/**
 * Web Worker that runs the import off the main thread so large exports
 * don't freeze the interface. It has no network access and only posts
 * results back to the page.
 */
import { importInstagramExport } from './instagramImporter'
import type { WorkerRequest, WorkerResponse } from './workerProtocol'

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: WorkerResponse) => void
}

scope.onmessage = async (event) => {
  if (event.data.type !== 'start') return
  const result = await importInstagramExport(event.data.file, {
    onProgress: (progress) => scope.postMessage({ type: 'progress', progress }),
  })
  scope.postMessage({ type: 'result', result })
}
