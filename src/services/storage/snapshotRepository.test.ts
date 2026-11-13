// @vitest-environment node
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { openDB } from 'idb'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AccountEntry, Snapshot } from '@/types'
import { DB_NAME, DB_VERSION, SNAPSHOT_STORE } from './database'
import { fromRecord, RECORD_SCHEMA_VERSION, toRecord } from './snapshotRecord'
import { createSnapshotRepository, type SnapshotRepository } from './snapshotRepository'
import { StorageError, toStorageError } from './storageErrors'

/** Synthetic snapshot; usernames are invented. */
function makeSnapshot(id: string, createdAt: number, extra: Partial<Snapshot> = {}): Snapshot {
  const acc = (displayUsername: string, timestamp: number | null = 1_700_000_000_000): AccountEntry => ({
    username: displayUsername.toLowerCase(),
    displayUsername,
    timestamp,
  })
  return {
    id,
    createdAt,
    source: 'import',
    followers: [acc('sample_mutual'), acc('Sample_Fan', null)],
    following: [acc('sample_mutual'), acc('sample_brand')],
    ...extra,
  }
}

let repository: SnapshotRepository

beforeEach(() => {
  // Fresh, isolated in-memory IndexedDB for every test.
  globalThis.indexedDB = new IDBFactory()
  repository = createSnapshotRepository()
})

afterEach(() => {
  repository.close()
})

async function putRawRecord(record: unknown) {
  const db = await openDB(DB_NAME, DB_VERSION)
  await db.put(SNAPSHOT_STORE, record as never)
  db.close()
}

describe('snapshotRepository — saving and retrieving', () => {
  it('saves a snapshot and loads it back', async () => {
    const snapshot = makeSnapshot('a', 1000)
    await repository.saveSnapshot(snapshot)

    const { snapshots, skipped } = await repository.listSnapshots()
    expect(skipped).toBe(0)
    expect(snapshots).toEqual([snapshot])
    expect(await repository.getSnapshot('a')).toEqual(snapshot)
  })

  it('lists snapshots newest first by import date', async () => {
    await repository.saveSnapshot(makeSnapshot('middle', 2000))
    await repository.saveSnapshot(makeSnapshot('oldest', 1000))
    await repository.saveSnapshot(makeSnapshot('newest', 3000))
    const { snapshots } = await repository.listSnapshots()
    expect(snapshots.map((s) => s.id)).toEqual(['newest', 'middle', 'oldest'])
  })

  it('keeps every import as a separate snapshot and never overwrites', async () => {
    await repository.saveSnapshot(makeSnapshot('a', 1000))
    await repository.saveSnapshot(makeSnapshot('b', 1000))
    await expect(repository.saveSnapshot(makeSnapshot('a', 5000, { followers: [] }))).rejects.toMatchObject({
      code: 'DUPLICATE',
    })
    const stored = await repository.getSnapshot('a')
    expect(stored?.createdAt).toBe(1000)
    expect(stored?.followers).toHaveLength(2)
    expect((await repository.listSnapshots()).snapshots).toHaveLength(2)
  })

  it('persists across repository instances (e.g. a page reload)', async () => {
    await repository.saveSnapshot(makeSnapshot('a', 1000))
    repository.close()
    const reopened = createSnapshotRepository()
    expect((await reopened.listSnapshots()).snapshots.map((s) => s.id)).toEqual(['a'])
    reopened.close()
  })

  it('returns null for a missing snapshot', async () => {
    expect(await repository.getSnapshot('does-not-exist')).toBeNull()
  })
})

describe('snapshotRepository — deleting', () => {
  it('deletes a single snapshot', async () => {
    await repository.saveSnapshot(makeSnapshot('a', 1000))
    await repository.saveSnapshot(makeSnapshot('b', 2000))
    await repository.deleteSnapshot('a')
    expect((await repository.listSnapshots()).snapshots.map((s) => s.id)).toEqual(['b'])
  })

  it('ignores deleting a snapshot that does not exist', async () => {
    await expect(repository.deleteSnapshot('missing')).resolves.toBeUndefined()
  })

  it('clears all snapshots, including damaged records', async () => {
    await repository.saveSnapshot(makeSnapshot('a', 1000))
    await putRawRecord({ id: 'broken', createdAt: 5, garbage: true })
    await repository.clearSnapshots()
    expect(await repository.listSnapshots()).toEqual({ snapshots: [], skipped: 0 })
  })
})

describe('snapshotRepository — corrupted and unsupported records', () => {
  it('skips corrupted records and still loads valid ones', async () => {
    await repository.saveSnapshot(makeSnapshot('good', 1000))
    const valid = toRecord(makeSnapshot('x', 2000))
    await putRawRecord({ id: 'no-version', createdAt: 2 })
    await putRawRecord({ ...valid, id: 'bad-followers', followers: 'not an array' })
    await putRawRecord({ ...valid, id: 'bad-account', following: [{ username: 42, timestamp: null }] })
    await putRawRecord({ ...valid, id: 'bad-date', createdAt: 'yesterday' })
    await putRawRecord({ ...valid, id: 'future', schemaVersion: RECORD_SCHEMA_VERSION + 1 })

    const { snapshots, skipped } = await repository.listSnapshots()
    expect(snapshots.map((s) => s.id)).toEqual(['good'])
    expect(skipped).toBe(5)
    expect(await repository.getSnapshot('bad-account')).toBeNull()
  })
})

describe('snapshotRepository — versionchange and reconnection', () => {
  it('releases its connection when another tab upgrades the schema, preserving data', async () => {
    await repository.saveSnapshot(makeSnapshot('kept', 1000))

    // A newer version of the app opens the database at a higher version. If the
    // older connection did not close on `versionchange`, this open would be blocked.
    const newerTab = createSnapshotRepository({ dbVersion: DB_VERSION + 1 })
    const { snapshots } = await newerTab.listSnapshots()
    expect(snapshots.map((s) => s.id)).toEqual(['kept'])

    // The outdated tab can no longer use the upgraded database and says so clearly.
    await expect(repository.listSnapshots()).rejects.toMatchObject({ code: 'VERSION_CHANGED' })
    newerTab.close()
  })

  it('opens a fresh connection after a versionchange closed the old one', async () => {
    await repository.saveSnapshot(makeSnapshot('before', 1000))

    // Another tab deletes the database (also a `versionchange`). It must not be blocked.
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(DB_NAME)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('delete was blocked by a stale connection'))
    })

    // The same repository reconnects transparently for the next operations.
    await repository.saveSnapshot(makeSnapshot('after', 2000))
    expect((await repository.listSnapshots()).snapshots.map((s) => s.id)).toEqual(['after'])
  })

  it('maps a newer stored schema to a clear message', () => {
    expect(toStorageError(new DOMException('older', 'VersionError'))).toMatchObject({
      code: 'VERSION_CHANGED',
      message: expect.stringMatching(/Reload this page/) as unknown as string,
    })
  })
})

describe('snapshotRepository — unavailable storage', () => {
  it('reports UNAVAILABLE when IndexedDB does not exist', async () => {
    const original = globalThis.indexedDB
    // @ts-expect-error simulate a browser without IndexedDB
    delete globalThis.indexedDB
    try {
      const unavailable = createSnapshotRepository()
      await expect(unavailable.listSnapshots()).rejects.toBeInstanceOf(StorageError)
      await expect(unavailable.saveSnapshot(makeSnapshot('a', 1))).rejects.toMatchObject({ code: 'UNAVAILABLE' })
    } finally {
      globalThis.indexedDB = original
    }
  })

  it('maps browser exceptions to friendly storage errors', () => {
    expect(toStorageError(new DOMException('full', 'QuotaExceededError')).code).toBe('QUOTA_EXCEEDED')
    expect(toStorageError(new DOMException('dup', 'ConstraintError')).code).toBe('DUPLICATE')
    expect(toStorageError(new DOMException('no', 'InvalidStateError')).code).toBe('UNAVAILABLE')
    expect(toStorageError(new Error('???')).code).toBe('UNKNOWN')
  })
})

describe('snapshotRecord', () => {
  it('stores totals and the analysis summary', () => {
    const record = toRecord(makeSnapshot('a', 1000))
    expect(record.totals).toEqual({ followers: 2, following: 2 })
    expect(record.summary).toEqual({ followers: 2, following: 2, notFollowingBack: 1, mutual: 1, followersOnly: 1 })
  })

  it('stores only what is needed', () => {
    const record = toRecord(makeSnapshot('a', 1000))
    expect(Object.keys(record).sort()).toEqual(
      ['createdAt', 'followers', 'following', 'id', 'schemaVersion', 'source', 'summary', 'totals'].sort(),
    )
    // The display spelling is only stored when it differs from the normalized username.
    expect(record.followers).toEqual([
      { username: 'sample_mutual', timestamp: 1_700_000_000_000 },
      { username: 'sample_fan', displayUsername: 'Sample_Fan', timestamp: null },
    ])
  })

  it('round-trips through toRecord/fromRecord', () => {
    const snapshot = makeSnapshot('a', 1000)
    expect(fromRecord(toRecord(snapshot))).toEqual(snapshot)
  })

  it.each([[null], ['string'], [[]], [{}], [{ schemaVersion: 1, id: '', createdAt: 1, source: 'import' }]])(
    'rejects invalid record %#',
    (raw) => {
      expect(fromRecord(raw)).toBeNull()
    },
  )
})
