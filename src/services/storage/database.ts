import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { AccountStatusRecord } from './accountStatusRecord'
import type { SnapshotRecord } from './snapshotRecord'
import { StorageError, toStorageError } from './storageErrors'

export const DB_NAME = 'followback-tracker'

/**
 * IndexedDB schema version. Bump it and add a migration step in `upgrade`
 * whenever stores or indexes change.
 *   v1: `snapshots` store (keyPath "id") with a `by-createdAt` index.
 *   v2: `accountStatuses` store (keyPath "username") for ignore/reviewed triage.
 */
export const DB_VERSION = 2

export const SNAPSHOT_STORE = 'snapshots'
export const ACCOUNT_STATUS_STORE = 'accountStatuses'

export interface FollowbackDB extends DBSchema {
  snapshots: {
    key: string
    value: SnapshotRecord
    indexes: { 'by-createdAt': number }
  }
  accountStatuses: {
    key: string
    value: AccountStatusRecord
  }
}

export type FollowbackDatabase = IDBPDatabase<FollowbackDB>

export interface OpenDatabaseOptions {
  name?: string
  /** Schema version to open. Only tests pass anything other than DB_VERSION. */
  version?: number
  /**
   * Called when this connection stops being usable: another tab requested a
   * version change or deleted the database (`versionchange`), or the browser
   * closed it unexpectedly. The caller should drop it and reconnect on next use.
   */
  onConnectionLost?: () => void
}

export async function openFollowbackDatabase({
  name = DB_NAME,
  version = DB_VERSION,
  onConnectionLost,
}: OpenDatabaseOptions = {}): Promise<FollowbackDatabase> {
  if (typeof indexedDB === 'undefined') throw new StorageError('UNAVAILABLE')

  try {
    const db = await openDB<FollowbackDB>(name, version, {
      upgrade(database, oldVersion) {
        // Migrations are additive, so existing snapshots are preserved.
        if (oldVersion < 1) {
          const store = database.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' })
          store.createIndex('by-createdAt', 'createdAt')
        }
        if (oldVersion < 2 && version >= 2) {
          database.createObjectStore(ACCOUNT_STATUS_STORE, { keyPath: 'username' })
        }
      },
      blocked() {
        // Another tab still holds an older connection; it closes itself in its `blocking` handler.
      },
      blocking() {
        // `versionchange`: another tab wants to upgrade or delete the database.
        // Release this connection immediately so it isn't blocked, and let the
        // repository open a fresh one for the next operation.
        db.close()
        onConnectionLost?.()
      },
      terminated() {
        onConnectionLost?.()
      },
    })
    return db
  } catch (error) {
    throw toStorageError(error)
  }
}
