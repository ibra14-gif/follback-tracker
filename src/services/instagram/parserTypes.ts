/**
 * Types for importing an official Instagram "Download your information" export.
 * Everything here is processed locally in the browser.
 */

/** A single Instagram account found in the export. */
export interface InstagramAccount {
  /** Normalized (lowercase, no "@") username. */
  username: string
  /** Username as written in the export (trimmed, no "@"), for display. */
  displayUsername: string
  profileUrl: string
  /** Epoch ms when the follow happened, if the export includes it. */
  followedAt: number | null
}

export interface InstagramDataset {
  followers: InstagramAccount[]
  following: InstagramAccount[]
}

export type ImportWarningCode = 'INVALID_RECORDS' | 'DUPLICATES_REMOVED' | 'EMPTY_LIST' | 'MULTIPLE_FOLLOWING_FILES'

export interface ImportWarning {
  code: ImportWarningCode
  message: string
}

export interface ListStats {
  /** Records found in the files before validation. */
  records: number
  /** Records skipped because no valid username could be extracted. */
  invalid: number
  /** Repeated usernames that were merged. */
  duplicates: number
}

export interface ParsedInstagramExport {
  dataset: InstagramDataset
  sourceFiles: {
    followers: string[]
    following: string[]
  }
  stats: {
    followers: ListStats
    following: ListStats
  }
  warnings: ImportWarning[]
}

export type ImportErrorCode =
  | 'NOT_A_ZIP'
  | 'FILE_TOO_LARGE'
  | 'CORRUPT_ZIP'
  | 'EMPTY_ZIP'
  | 'TOO_MANY_ENTRIES'
  | 'HTML_EXPORT'
  | 'NO_RELATIONSHIP_DATA'
  | 'MISSING_FOLLOWERS'
  | 'MISSING_FOLLOWING'
  | 'MULTIPLE_EXPORTS'
  | 'ENTRY_TOO_LARGE'
  | 'MALFORMED_JSON'
  | 'UNRECOGNIZED_FORMAT'
  | 'CANCELLED'
  | 'UNKNOWN'

export interface ImportErrorInfo {
  code: ImportErrorCode
  message: string
  /** Path inside the ZIP the error relates to, if any. */
  file?: string
}

export interface ImportSource {
  fileName: string
  fileSize: number
}

export type ImportResult =
  | { ok: true; source: ImportSource; data: ParsedInstagramExport }
  | { ok: false; source: ImportSource; error: ImportErrorInfo }

export type ImportStage = 'reading' | 'unzipping' | 'parsing' | 'done'

export interface ImportProgress {
  stage: ImportStage
  /** Overall progress, 0–100. */
  percent: number
  /** Path of the file currently being processed (never account data). */
  currentFile?: string
}

export type ProgressCallback = (progress: ImportProgress) => void

/** Safety limits for untrusted ZIP input. */
export const IMPORT_LIMITS = {
  /** Largest ZIP accepted. Followers-only exports are usually well under 10 MB. */
  maxZipBytes: 1024 * 1024 * 1024,
  /** Largest uncompressed JSON file read from the archive (zip-bomb guard). */
  maxEntryBytes: 100 * 1024 * 1024,
  /** Maximum number of entries inspected in the archive. */
  maxEntries: 100_000,
  /** Maximum number of followers_N.json files. */
  maxFollowerFiles: 500,
} as const

/** Error with a stable code, thrown inside the import pipeline. */
export class ImportError extends Error {
  readonly code: ImportErrorCode
  readonly file: string | undefined

  constructor(code: ImportErrorCode, message: string, file?: string) {
    super(message)
    this.name = 'ImportError'
    this.code = code
    this.file = file
  }

  toInfo(): ImportErrorInfo {
    return this.file === undefined
      ? { code: this.code, message: this.message }
      : { code: this.code, message: this.message, file: this.file }
  }
}
