import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SnapshotRecord } from './snapshotRecord'
import { StorageError, toStorageError } from './storageErrors'

export const DB_NAME = 'followback-tracker'

/**
 * IndexedDB schema version. Bump it and add a migration step in `upgrade`
 * whenever stores or indexes change.
 *   v1: `snapshots` store (keyPath "id") with a `by-createdAt` index.
 */
export const DB_VERSION = 1

export const SNAPSHOT_STORE = 'snapshots'

export interface FollowbackDB extends DBSchema {
  snapshots: {
    key: string
    value: SnapshotRecord
    indexes: { 'by-createdAt': number }
  }
}

export type FollowbackDatabase = IDBPDatabase<FollowbackDB>

export async function openFollowbackDatabase(name: string = DB_NAME): Promise<FollowbackDatabase> {
  if (typeof indexedDB === 'undefined') throw new StorageError('UNAVAILABLE')

  try {
    const db = await openDB<FollowbackDB>(name, DB_VERSION, {
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          const store = database.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' })
          store.createIndex('by-createdAt', 'createdAt')
        }
      },
      blocked() {
        // An older connection in another tab is preventing an upgrade; it will close itself (see `blocking`).
      },
      blocking() {
        // A newer version wants to upgrade: release this connection so it can proceed.
        db.close()
      },
    })
    return db
  } catch (error) {
    throw toStorageError(error)
  }
}
