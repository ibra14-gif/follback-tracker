import { describe, expect, it } from 'vitest'
import { createMockSnapshots } from './mockSnapshots'

describe('createMockSnapshots', () => {
  it('is deterministic', () => {
    expect(createMockSnapshots()).toEqual(createMockSnapshots())
  })

  it('returns snapshots newest first with unique usernames per list', () => {
    const snapshots = createMockSnapshots()
    expect(snapshots.length).toBeGreaterThanOrEqual(2)

    for (let i = 1; i < snapshots.length; i++) {
      expect(snapshots[i - 1]!.createdAt).toBeGreaterThan(snapshots[i]!.createdAt)
    }
    for (const snapshot of snapshots) {
      expect(new Set(snapshot.followers.map((e) => e.username)).size).toBe(snapshot.followers.length)
      expect(new Set(snapshot.following.map((e) => e.username)).size).toBe(snapshot.following.length)
      expect(snapshot.source).toBe('demo')
    }
  })
})
