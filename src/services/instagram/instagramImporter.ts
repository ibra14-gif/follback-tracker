import { parseInstagramExport } from './instagramParser'
import { validateExportFile } from './fileValidation'
import {
  ImportError,
  type ImportResult,
  type ImportSource,
  type ImportStage,
  type ProgressCallback,
} from './parserTypes'
import { listEntries, openZip, readBlobBytes } from './zipReader'

/** Overall progress ranges per stage. */
const STAGE_RANGES: Record<Exclude<ImportStage, 'done'>, [number, number]> = {
  reading: [0, 40],
  unzipping: [40, 50],
  parsing: [50, 99],
}

export interface ImportOptions {
  onProgress?: ProgressCallback
  signal?: AbortSignal
}

/**
 * Reads, validates and parses an Instagram export ZIP entirely in memory.
 * Never throws: failures are returned as `{ ok: false }` results.
 */
export async function importInstagramExport(file: File, options: ImportOptions = {}): Promise<ImportResult> {
  const { onProgress, signal } = options
  const source: ImportSource = { fileName: file.name, fileSize: file.size }

  const report = (stage: Exclude<ImportStage, 'done'>, fraction: number, currentFile?: string) => {
    const [start, end] = STAGE_RANGES[stage]
    const percent = Math.round(start + (end - start) * Math.min(1, Math.max(0, fraction)))
    onProgress?.(currentFile === undefined ? { stage, percent } : { stage, percent, currentFile })
  }
  const throwIfAborted = () => {
    if (signal?.aborted) throw new ImportError('CANCELLED', 'Import cancelled.')
  }

  try {
    const invalid = validateExportFile(file)
    if (invalid) return { ok: false, source, error: invalid }

    report('reading', 0)
    const bytes = await readBlobBytes(file, (fraction) => report('reading', fraction))
    throwIfAborted()

    report('unzipping', 0)
    const zip = await openZip(bytes)
    const paths = listEntries(zip)
    report('unzipping', 1)
    throwIfAborted()

    const data = await parseInstagramExport(zip, paths, {
      signal,
      onProgress: (fraction, currentFile) => report('parsing', fraction, currentFile),
    })

    onProgress?.({ stage: 'done', percent: 100 })
    return { ok: true, source, data }
  } catch (error) {
    if (error instanceof ImportError) return { ok: false, source, error: error.toInfo() }
    // Never surface raw error details: they could include file contents.
    return { ok: false, source, error: { code: 'UNKNOWN', message: 'Something went wrong while reading this file.' } }
  }
}
