import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toUsernameKey } from '@/services/analysis/relationshipAnalysis'
import {
  accountStatusRepository,
  type AccountStatusRepository,
} from '@/services/storage/accountStatusRepository'
import { toStorageError, type StorageErrorInfo } from '@/services/storage/storageErrors'
import type { AccountEntry, AccountStatusEntry, AccountStatusKind } from '@/types'
import { AccountStatusContext, type AccountStatusContextValue } from './account-status-context'
import { useSnapshots } from './snapshots-context'

interface AccountStatusProviderProps {
  children: ReactNode
  /** Storage backend (injectable for tests). */
  repository?: AccountStatusRepository
}

function toMap(entries: readonly AccountStatusEntry[]): Map<string, AccountStatusEntry> {
  return new Map(entries.map((entry) => [entry.username, entry]))
}

/**
 * Stores optional user triage markers (reviewed / ignored) completely separate
 * from raw snapshots. In demo mode markers live in memory only and are never
 * written to IndexedDB.
 */
export function AccountStatusProvider({
  children,
  repository = accountStatusRepository,
}: AccountStatusProviderProps) {
  const { isDemoData } = useSnapshots()
  const [persisted, setPersisted] = useState<Map<string, AccountStatusEntry>>(() => new Map())
  const [demoStatuses, setDemoStatuses] = useState<Map<string, AccountStatusEntry>>(() => new Map())
  const [storageError, setStorageError] = useState<StorageErrorInfo | null>(null)
  const isDemoRef = useRef(isDemoData)

  useEffect(() => {
    isDemoRef.current = isDemoData
  }, [isDemoData])

  // Load saved triage statuses once on startup (and whenever repository changes in tests).
  useEffect(() => {
    let cancelled = false
    repository.listStatuses().then(
      ({ statuses }) => {
        if (cancelled) return
        setPersisted(toMap(statuses))
        setStorageError(null)
      },
      (error: unknown) => {
        if (cancelled) return
        setStorageError(toStorageError(error).toInfo())
      },
    )
    return () => {
      cancelled = true
    }
  }, [repository])

  const activeStatuses = isDemoData ? demoStatuses : persisted

  const setStatus = useCallback(
    async (
      account: Pick<AccountEntry, 'username' | 'displayUsername'>,
      status: AccountStatusKind,
    ): Promise<boolean> => {
      const key = toUsernameKey(account.username || account.displayUsername)
      if (!key) return false
      const entry: AccountStatusEntry = {
        username: key,
        displayUsername: account.displayUsername.trim().replace(/^@+/, '') || key,
        status,
        updatedAt: Date.now(),
      }

      if (isDemoRef.current) {
        setDemoStatuses((current) => {
          const next = new Map(current)
          next.set(key, entry)
          return next
        })
        return true
      }

      let saved = true
      try {
        await repository.saveStatus(entry)
        setStorageError(null)
      } catch (error) {
        saved = false
        setStorageError(toStorageError(error).toInfo())
      }
      // Keep status visible in memory for the current session even if storage fails.
      setPersisted((current) => {
        const next = new Map(current)
        next.set(key, entry)
        return next
      })
      return saved
    },
    [repository],
  )

  const restoreAccount = useCallback(
    async (username: string): Promise<boolean> => {
      const key = toUsernameKey(username)
      if (!key) return false

      if (isDemoRef.current) {
        setDemoStatuses((current) => {
          const next = new Map(current)
          next.delete(key)
          return next
        })
        return true
      }

      let deleted = true
      try {
        await repository.deleteStatus(key)
        setStorageError(null)
      } catch (error) {
        deleted = false
        setStorageError(toStorageError(error).toInfo())
      }
      setPersisted((current) => {
        const next = new Map(current)
        next.delete(key)
        return next
      })
      return deleted
    },
    [repository],
  )

  const restoreMany = useCallback(
    async (usernames: readonly string[]): Promise<boolean> => {
      const keys = usernames.map((name) => toUsernameKey(name)).filter((key) => key !== '')
      if (keys.length === 0) return true

      if (isDemoRef.current) {
        setDemoStatuses((current) => {
          const next = new Map(current)
          for (const key of keys) next.delete(key)
          return next
        })
        return true
      }

      let deleted = true
      try {
        await repository.deleteStatuses(keys)
        setStorageError(null)
      } catch (error) {
        deleted = false
        setStorageError(toStorageError(error).toInfo())
      }
      setPersisted((current) => {
        const next = new Map(current)
        for (const key of keys) next.delete(key)
        return next
      })
      return deleted
    },
    [repository],
  )

  const clearAllStatuses = useCallback(async (): Promise<boolean> => {
    if (isDemoRef.current) {
      setDemoStatuses(new Map())
      return true
    }

    let cleared = true
    try {
      await repository.clearStatuses()
      setStorageError(null)
    } catch (error) {
      cleared = false
      setStorageError(toStorageError(error).toInfo())
    }
    setPersisted(new Map())
    return cleared
  }, [repository])

  const value = useMemo<AccountStatusContextValue>(
    () => ({
      statuses: activeStatuses,
      storageError,
      setStatus,
      restoreAccount,
      restoreMany,
      clearAllStatuses,
    }),
    [activeStatuses, storageError, setStatus, restoreAccount, restoreMany, clearAllStatuses],
  )

  return <AccountStatusContext value={value}>{children}</AccountStatusContext>
}
