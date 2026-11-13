import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createMockSnapshots } from '@/data/mockSnapshots'
import { summarizeSnapshot } from '@/services/analysis/relationshipAnalysis'
import { snapshotRepository, type SnapshotRepository } from '@/services/storage/snapshotRepository'
import { toStorageError, type StorageErrorInfo } from '@/services/storage/storageErrors'
import type { Snapshot, SnapshotWithSummary } from '@/types'
import {
  SnapshotsContext,
  type SnapshotsContextValue,
  type StorageResult,
  type StorageStatus,
} from './snapshots-context'

interface SnapshotsProviderProps {
  children: ReactNode
  /** Start with synthetic demo data instead of loading saved snapshots. */
  initialDemoData?: boolean
  /** Storage backend (injectable for tests). */
  repository?: SnapshotRepository
}

interface SnapshotState {
  status: 'loading' | 'ready'
  snapshots: Snapshot[]
  isDemoData: boolean
}

function failure(error: unknown): { ok: false; error: StorageErrorInfo } {
  return { ok: false, error: toStorageError(error).toInfo() }
}

/**
 * Snapshot state backed by IndexedDB. Saved snapshots load on startup;
 * demo data lives in memory only and is never written to storage.
 */
export function SnapshotsProvider({
  children,
  initialDemoData = false,
  repository = snapshotRepository,
}: SnapshotsProviderProps) {
  const [state, setState] = useState<SnapshotState>(() =>
    initialDemoData
      ? { status: 'ready', snapshots: createMockSnapshots(), isDemoData: true }
      : { status: 'loading', snapshots: [], isDemoData: false },
  )
  const [storage, setStorage] = useState<StorageStatus>({ error: null, skippedRecords: 0 })
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  // Load previously saved snapshots.
  useEffect(() => {
    if (initialDemoData) return
    let cancelled = false
    repository.listSnapshots().then(
      ({ snapshots, skipped }) => {
        if (cancelled) return
        setState((current) => (current.status === 'loading' ? { status: 'ready', snapshots, isDemoData: false } : current))
        setStorage({ error: null, skippedRecords: skipped })
      },
      (error: unknown) => {
        if (cancelled) return
        setState((current) => (current.status === 'loading' ? { ...current, status: 'ready' } : current))
        setStorage({ error: toStorageError(error).toInfo(), skippedRecords: 0 })
      },
    )
    return () => {
      cancelled = true
    }
  }, [repository, initialDemoData])

  const withSummaries = useMemo<SnapshotWithSummary[]>(
    () =>
      [...state.snapshots]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((snapshot) => ({ ...snapshot, summary: summarizeSnapshot(snapshot) })),
    [state.snapshots],
  )

  const addSnapshot = useCallback(
    async (snapshot: Snapshot): Promise<StorageResult> => {
      let result: StorageResult = { ok: true }
      try {
        await repository.saveSnapshot(snapshot)
      } catch (error) {
        const failed = failure(error)
        result = failed
        setStorage((current) => ({ ...current, error: failed.error }))
      }
      // Keep the results visible for this session even if saving failed.
      setState((current) => ({
        status: 'ready',
        snapshots: current.isDemoData
          ? [snapshot]
          : [...current.snapshots.filter((existing) => existing.id !== snapshot.id), snapshot],
        isDemoData: false,
      }))
      return result
    },
    [repository],
  )

  const deleteSnapshot = useCallback(
    async (id: string): Promise<StorageResult> => {
      if (!stateRef.current.isDemoData) {
        try {
          await repository.deleteSnapshot(id)
        } catch (error) {
          return failure(error)
        }
      }
      setState((current) => ({ ...current, snapshots: current.snapshots.filter((snapshot) => snapshot.id !== id) }))
      return { ok: true }
    },
    [repository],
  )

  const clearHistory = useCallback(async (): Promise<StorageResult> => {
    if (!stateRef.current.isDemoData) {
      try {
        await repository.clearSnapshots()
      } catch (error) {
        return failure(error)
      }
      setStorage((current) => ({ ...current, skippedRecords: 0 }))
    }
    setState({ status: 'ready', snapshots: [], isDemoData: false })
    return { ok: true }
  }, [repository])

  const loadDemoData = useCallback(() => {
    setState((current) =>
      current.snapshots.length === 0 || current.isDemoData
        ? { status: 'ready', snapshots: createMockSnapshots(), isDemoData: true }
        : current,
    )
  }, [])

  const value = useMemo<SnapshotsContextValue>(
    () => ({
      status: state.status,
      snapshots: withSummaries,
      latest: withSummaries[0],
      previous: withSummaries[1],
      isDemoData: state.isDemoData,
      storage,
      addSnapshot,
      deleteSnapshot,
      clearHistory,
      loadDemoData,
    }),
    [state.status, state.isDemoData, withSummaries, storage, addSnapshot, deleteSnapshot, clearHistory, loadDemoData],
  )

  return <SnapshotsContext value={value}>{children}</SnapshotsContext>
}
