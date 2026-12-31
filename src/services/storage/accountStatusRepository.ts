/**
 * Local storage repository for optional account triage statuses (ignored / reviewed).
 * Uses a separate IndexedDB store inside the existing database so snapshots remain untouched.
 */
import type { AccountStatusEntry } from '@/types'
import { fromStatusRecord, toStatusRecord } from './accountStatusRecord'
import { ACCOUNT_STATUS_STORE, DB_NAME, DB_VERSION, openFollowbackDatabase, type FollowbackDatabase } from './database'
import { toStorageError } from './storageErrors'

export interface LoadStatusesResult {
  statuses: AccountStatusEntry[]
  skipped: number
}

export interface AccountStatusRepository {
  listStatuses(): Promise<LoadStatusesResult>
  saveStatus(entry: AccountStatusEntry): Promise<void>
  deleteStatus(username: string): Promise<void>
  deleteStatuses(usernames: readonly string[]): Promise<void>
  clearStatuses(): Promise<void>
  close(): void
}

interface RepositoryOptions {
  dbName?: string
  dbVersion?: number
}

function isClosedConnectionError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'InvalidStateError'
}

export function createAccountStatusRepository({
  dbName = DB_NAME,
  dbVersion = DB_VERSION,
}: RepositoryOptions = {}): AccountStatusRepository {
  let connection: { factory: IDBFactory; promise: Promise<FollowbackDatabase> } | null = null

  function dropConnection(promise: Promise<FollowbackDatabase>) {
    if (connection?.promise === promise) connection = null
  }

  function getDatabase(): Promise<FollowbackDatabase> {
    const factory = typeof indexedDB === 'undefined' ? null : indexedDB
    if (connection && connection.factory === factory) return connection.promise

    let promise: Promise<FollowbackDatabase>
    promise = openFollowbackDatabase({
      name: dbName,
      version: dbVersion,
      onConnectionLost: () => dropConnection(promise),
    })
    promise.catch(() => dropConnection(promise))
    connection = factory ? { factory, promise } : null
    return promise
  }

  async function run<T>(operation: (db: FollowbackDatabase) => Promise<T>): Promise<T> {
    try {
      return await operation(await getDatabase())
    } catch (error) {
      if (!isClosedConnectionError(error)) throw toStorageError(error)
      connection = null
      try {
        return await operation(await getDatabase())
      } catch (retryError) {
        throw toStorageError(retryError)
      }
    }
  }

  return {
    listStatuses: () =>
      run(async (db) => {
        const records: unknown[] = await db.getAll(ACCOUNT_STATUS_STORE)
        const statuses: AccountStatusEntry[] = []
        let skipped = 0
        for (const record of records) {
          const entry = fromStatusRecord(record)
          if (entry) statuses.push(entry)
          else skipped++
        }
        return { statuses, skipped }
      }),

    saveStatus: (entry) =>
      run(async (db) => {
        await db.put(ACCOUNT_STATUS_STORE, toStatusRecord(entry))
      }),

    deleteStatus: (username) => run((db) => db.delete(ACCOUNT_STATUS_STORE, username)),

    deleteStatuses: (usernames) =>
      run(async (db) => {
        if (usernames.length === 0) return
        const tx = db.transaction(ACCOUNT_STATUS_STORE, 'readwrite')
        for (const username of usernames) {
          void tx.store.delete(username)
        }
        await tx.done
      }),

    clearStatuses: () => run((db) => db.clear(ACCOUNT_STATUS_STORE)),

    close() {
      const current = connection
      connection = null
      void current?.promise.then((db) => db.close(), () => {})
    },
  }
}

export const accountStatusRepository = createAccountStatusRepository()
