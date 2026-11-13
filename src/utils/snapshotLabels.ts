import type { Snapshot } from '@/types'

/** Chronological number for each snapshot (oldest = 1). */
export function numberSnapshots(snapshots: readonly Snapshot[]): Map<string, number> {
  const ordered = [...snapshots].sort((a, b) => a.createdAt - b.createdAt)
  return new Map(ordered.map((snapshot, index) => [snapshot.id, index + 1]))
}
