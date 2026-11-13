import { createContext, useContext } from 'react'
import type { StorageErrorInfo } from '@/services/storage/storageErrors'
import type { Snapshot, SnapshotWithSummary } from '@/types'

export interface StorageStatus {
  /** Set when browser storage could not be read or written. */
  error: StorageErrorInfo | null
  /** Stored records that were corrupted and skipped while loading. */
  skippedRecords: number
}

/** Outcome of a storage write. */
export type StorageResult = { ok: true } | { ok: false; error: StorageErrorInfo }

export interface SnapshotsContextValue {
  /** 'loading' while saved snapshots are being read from browser storage. */
  status: 'loading' | 'ready'
  /** All snapshots, newest first. */
  snapshots: SnapshotWithSummary[]
  latest: SnapshotWithSummary | undefined
  previous: SnapshotWithSummary | undefined
  /** True while the app is showing synthetic demo data (never persisted). */
  isDemoData: boolean
  storage: StorageStatus
  /**
   * Saves an imported snapshot as a new record and shows it. Replaces demo data.
   * If saving fails the snapshot is still shown for this session.
   */
  addSnapshot: (snapshot: Snapshot) => Promise<StorageResult>
  deleteSnapshot: (id: string) => Promise<StorageResult>
  clearHistory: () => Promise<StorageResult>
  /** Shows synthetic demo data in memory. Only applies when no real snapshots exist. */
  loadDemoData: () => void
}

export const SnapshotsContext = createContext<SnapshotsContextValue | null>(null)

export function useSnapshots(): SnapshotsContextValue {
  const context = useContext(SnapshotsContext)
  if (!context) throw new Error('useSnapshots must be used inside <SnapshotsProvider>')
  return context
}
