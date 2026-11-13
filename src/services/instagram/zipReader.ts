import JSZip from 'jszip'
import { IMPORT_LIMITS, ImportError } from './parserTypes'

/** Reads a Blob into memory, reporting progress as a 0–1 fraction. */
export async function readBlobBytes(blob: Blob, onProgress?: (fraction: number) => void): Promise<Uint8Array> {
  if (typeof blob.stream === 'function') {
    const reader = blob.stream().getReader()
    const bytes = new Uint8Array(blob.size)
    let offset = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bytes.set(value, offset)
      offset += value.length
      onProgress?.(blob.size === 0 ? 1 : offset / blob.size)
    }
    return bytes
  }
  const buffer = await blob.arrayBuffer()
  onProgress?.(1)
  return new Uint8Array(buffer)
}

/** ZIP local-file header ("PK\x03\x04") or empty-archive end record ("PK\x05\x06"). */
export function hasZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  )
}

export async function openZip(bytes: Uint8Array): Promise<JSZip> {
  if (!hasZipSignature(bytes)) {
    throw new ImportError('NOT_A_ZIP', 'This file is not a valid ZIP archive.')
  }
  try {
    return await JSZip.loadAsync(bytes)
  } catch {
    throw new ImportError('CORRUPT_ZIP', 'The ZIP file could not be opened. It may be damaged or incomplete.')
  }
}

/** Normalized path: forward slashes, no leading "./" or "/". */
function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^(\.\/|\/)+/, '')
}

/** macOS metadata and other entries that are never part of an export. */
function isIgnoredEntry(path: string): boolean {
  const name = path.split('/').pop() ?? ''
  return path.startsWith('__MACOSX/') || name.startsWith('._') || name === '.DS_Store'
}

/** Lists file paths in the archive (directories and OS metadata excluded). */
export function listEntries(zip: JSZip): string[] {
  const entries = Object.values(zip.files)
  if (entries.length > IMPORT_LIMITS.maxEntries) {
    throw new ImportError('TOO_MANY_ENTRIES', 'This ZIP contains too many files to be an Instagram followers export.')
  }
  return entries
    .filter((entry) => !entry.dir)
    .map((entry) => normalizePath(entry.name))
    .filter((path) => !isIgnoredEntry(path))
}

/** Uncompressed size from the ZIP header, when JSZip exposes it. */
function declaredSize(file: JSZip.JSZipObject): number | null {
  const size = (file as unknown as { _data?: { uncompressedSize?: unknown } })._data?.uncompressedSize
  return typeof size === 'number' ? size : null
}

/**
 * Reads a text entry, enforcing the size limit before and after decompression.
 * Content is only ever treated as text — never executed or rendered.
 */
export async function readEntryText(
  zip: JSZip,
  path: string,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const file =
    zip.file(path) ?? Object.values(zip.files).find((entry) => !entry.dir && normalizePath(entry.name) === path)
  if (!file) throw new ImportError('UNKNOWN', 'A file listed in the archive could not be read.', path)

  const tooLarge = () =>
    new ImportError('ENTRY_TOO_LARGE', 'A file inside the ZIP is too large to be a followers list.', path)

  const size = declaredSize(file)
  if (size !== null && size > IMPORT_LIMITS.maxEntryBytes) throw tooLarge()

  let text: string
  try {
    text = await file.async('string', (meta) => onProgress?.(meta.percent / 100))
  } catch {
    throw new ImportError('CORRUPT_ZIP', 'A file inside the ZIP could not be extracted.', path)
  }
  if (text.length > IMPORT_LIMITS.maxEntryBytes) throw tooLarge()
  return text
}
