import { IMPORT_LIMITS, type ImportErrorInfo } from './parserTypes'

const ZIP_MIME_TYPES = new Set(['application/zip', 'application/x-zip-compressed', 'application/x-zip', 'multipart/x-zip'])

/**
 * Cheap checks on file metadata before reading any bytes.
 * The ZIP signature is verified again after reading.
 */
export function validateExportFile(file: { name: string; size: number; type: string }): ImportErrorInfo | null {
  const hasZipExtension = file.name.toLowerCase().endsWith('.zip')
  if (!hasZipExtension && !ZIP_MIME_TYPES.has(file.type)) {
    return { code: 'NOT_A_ZIP', message: `“${file.name}” is not a ZIP file. Select the .zip archive you downloaded from Instagram.` }
  }
  if (file.size === 0) {
    return { code: 'EMPTY_ZIP', message: 'This file is empty.' }
  }
  if (file.size > IMPORT_LIMITS.maxZipBytes) {
    return {
      code: 'FILE_TOO_LARGE',
      message: 'This file is too large. Request a download with only “Followers and following” selected — it is usually a few megabytes.',
    }
  }
  return null
}
