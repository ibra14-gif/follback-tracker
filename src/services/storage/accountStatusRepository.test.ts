import { openDB } from 'idb'
import { describe, expect, it } from 'vitest'
import type { AccountStatusEntry, Snapshot } from '@/types'
import { createAccountStatusRepository } from './accountStatusRepository'
import { ACCOUNT_STATUS_STORE, DB_VERSION, SNAPSHOT_STORE } from './database'
import { toRecord } from './snapshotRecord'
import { createSnapshotRepository } from './snapshotRepository'

const uniqueDbName = (label: string) => `followback-test-${label}-${Math.random().toString(36).slice(2, 10)}`

const entry = (username: string, status: AccountStatusEntry['status'], updatedAt = 1000): AccountStatusEntry => ({
  username,
  displayUsername: username,
  status,
  updatedAt,
})

describe('accountStatusRepository', () => {
  it('saves, lists, updates, deletes, and clears statuses independently of snapshots', async () => {
    const dbName = uniqueDbName('crud')
    const repo = createAccountStatusRepository({ dbName })

    await repo.saveStatus(entry('sample_a', 'ignored', 100))
    await repo.saveStatus(entry('sample_b', 'reviewed', 200))
    expect((await repo.listStatuses()).statuses).toHaveLength(2)

    // Updating the same username overwrites its triage marker cleanly.
    await repo.saveStatus(entry('sample_a', 'reviewed', 300))
    const afterUpdate = (await repo.listStatuses()).statuses
    expect(afterUpdate.find((s) => s.username === 'sample_a')?.status).toBe('reviewed')

    await repo.deleteStatus('sample_a')
    expect((await repo.listStatuses()).statuses.map((s) => s.username)).toEqual(['sample_b'])

    await repo.clearStatuses()
    expect((await repo.listStatuses()).statuses).toEqual([])
    repo.close()
  })

  it('skips corrupted status records and reports them', async () => {
    const dbName = uniqueDbName('corrupt')
    const repo = createAccountStatusRepository({ dbName })
    await repo.saveStatus(entry('valid_user', 'ignored'))

    const db = await openDB(dbName, DB_VERSION)
    await db.put(ACCOUNT_STATUS_STORE, { username: 'bad_user', status: 'unknown', schemaVersion: 99 })
    db.close()

    const result = await repo.listStatuses()
    expect(result.statuses.map((s) => s.username)).toEqual(['valid_user'])
    expect(result.skipped).toBe(1)
    repo.close()
  })

  it('upgrades a v1 database to v2 without losing existing snapshots', async () => {
    const dbName = uniqueDbName('upgrade-v1-v2')
    const v1Snapshot: Snapshot = {
      id: 'snap-v1',
      createdAt: 1_700_000_000_000,
      source: 'import',
      followers: [{ username: 'alice', displayUsername: 'alice', timestamp: null }],
      following: [
        { username: 'alice', displayUsername: 'alice', timestamp: null },
        { username: 'bob', displayUsername: 'bob', timestamp: null },
      ],
    }

    // Seed a legacy v1 database with only the snapshots store.
    const v1Db = await openDB(dbName, 1, {
      upgrade(database) {
        const store = database.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' })
        store.createIndex('by-createdAt', 'createdAt')
      },
    })
    await v1Db.add(SNAPSHOT_STORE, toRecord(v1Snapshot))
    v1Db.close()

    // Opening with v2 repositories adds accountStatuses and preserves snap-v1.
    const snapRepo = createSnapshotRepository({ dbName })
    const statusRepo = createAccountStatusRepository({ dbName })

    const loadedSnapshots = await snapRepo.listSnapshots()
    expect(loadedSnapshots.snapshots).toHaveLength(1)
    expect(loadedSnapshots.snapshots[0]?.id).toBe('snap-v1')

    await statusRepo.saveStatus(entry('bob', 'ignored'))
    expect((await statusRepo.listStatuses()).statuses.map((s) => s.username)).toEqual(['bob'])
    expect((await snapRepo.listSnapshots()).snapshots[0]?.following).toHaveLength(2)

    snapRepo.close()
    statusRepo.close()
  })
})
