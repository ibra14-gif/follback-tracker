/**
 * Local snapshot storage (IndexedDB). This is the only module that reads or
 * writes snapshots; nothing here ever leaves the browser.
 */
import type { Snapshot } from '@/types'
import { DB_NAME, openFollowbackDatabase, SNAPSHOT_STORE, type FollowbackDatabase } from './database'
import { fromRecord, toRecord } from './snapshotRecord'
import { toStorageError } from './storageErrors'

export interface LoadSnapshotsResult {
  /** Valid snapshots, newest first. */
  snapshots: Snapshot[]
  /** Records that were corrupted or from an unsupported schema and were skipped. */
  skipped: number
}

export interface SnapshotRepository {
  listSnapshots(): Promise<LoadSnapshotsResult>
  getSnapshot(id: string): Promise<Snapshot | null>
  /** Adds a new snapshot. Fails with DUPLICATE instead of overwriting an existing one. */
  saveSnapshot(snapshot: Snapshot): Promise<void>
  deleteSnapshot(id: string): Promise<void>
  clearSnapshots(): Promise<void>
  close(): void
}

export function createSnapshotRepository({ dbName = DB_NAME }: { dbName?: string } = {}): SnapshotRepository {
  let connection: { factory: IDBFactory; promise: Promise<FollowbackDatabase> } | null = null

  /** Opens lazily and reconnects if the IndexedDB factory changed (e.g. reset between tests). */
  function getDatabase(): Promise<FollowbackDatabase> {
    const factory = typeof indexedDB === 'undefined' ? null : indexedDB
    if (!connection || connection.factory !== factory) {
      const promise = openFollowbackDatabase(dbName)
      // Allow a retry after a failed open instead of caching the failure.
      promise.catch(() => {
        if (connection?.promise === promise) connection = null
      })
      connection = factory ? { factory, promise } : null
      return promise
    }
    return connection.promise
  }

  async function run<T>(operation: (db: FollowbackDatabase) => Promise<T>): Promise<T> {
    try {
      return await operation(await getDatabase())
    } catch (error) {
      throw toStorageError(error)
    }
  }

  return {
    listSnapshots: () =>
      run(async (db) => {
        const records: unknown[] = await db.getAllFromIndex(SNAPSHOT_STORE, 'by-createdAt')
        const snapshots: Snapshot[] = []
        let skipped = 0
        for (const record of records) {
          const snapshot = fromRecord(record)
          if (snapshot) snapshots.push(snapshot)
          else skipped++
        }
        return { snapshots: snapshots.reverse(), skipped }
      }),

    getSnapshot: (id) => run(async (db) => fromRecord(await db.get(SNAPSHOT_STORE, id))),

    saveSnapshot: (snapshot) =>
      run(async (db) => {
        await db.add(SNAPSHOT_STORE, toRecord(snapshot))
      }),

    deleteSnapshot: (id) => run((db) => db.delete(SNAPSHOT_STORE, id)),

    clearSnapshots: () => run((db) => db.clear(SNAPSHOT_STORE)),

    close() {
      const current = connection
      connection = null
      void current?.promise.then((db) => db.close(), () => {})
    },
  }
}

/** Shared repository used by the app. */
export const snapshotRepository = createSnapshotRepository()
