export type StorageErrorCode = 'UNAVAILABLE' | 'QUOTA_EXCEEDED' | 'DUPLICATE' | 'BLOCKED' | 'VERSION_CHANGED' | 'UNKNOWN'

export interface StorageErrorInfo {
  code: StorageErrorCode
  message: string
}

const MESSAGES: Record<StorageErrorCode, string> = {
  UNAVAILABLE:
    'Browser storage is unavailable (for example in some private browsing modes). Snapshots will only be kept until you close this tab.',
  QUOTA_EXCEEDED: 'Your browser’s storage is full. Delete old snapshots or free up space to save new ones.',
  DUPLICATE: 'A snapshot with this ID already exists. It was not overwritten.',
  BLOCKED: 'FollowBack Tracker is open in another tab with an older version. Close other tabs and reload.',
  VERSION_CHANGED: 'FollowBack Tracker was updated in another tab. Reload this page to keep using your saved snapshots.',
  UNKNOWN: 'Browser storage could not be accessed.',
}

export class StorageError extends Error {
  readonly code: StorageErrorCode

  constructor(code: StorageErrorCode, message: string = MESSAGES[code]) {
    super(message)
    this.name = 'StorageError'
    this.code = code
  }

  toInfo(): StorageErrorInfo {
    return { code: this.code, message: this.message }
  }
}

/** Maps IndexedDB/DOM exceptions to a StorageError with a user-friendly message. */
export function toStorageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''
  switch (name) {
    case 'QuotaExceededError':
      return new StorageError('QUOTA_EXCEEDED')
    case 'ConstraintError':
      return new StorageError('DUPLICATE')
    case 'InvalidStateError':
    case 'SecurityError':
    case 'NotFoundError':
      return new StorageError('UNAVAILABLE')
    case 'VersionError':
      // The stored database is newer than this tab's code (upgraded by another tab).
      return new StorageError('VERSION_CHANGED')
    default:
      return new StorageError('UNKNOWN')
  }
}
