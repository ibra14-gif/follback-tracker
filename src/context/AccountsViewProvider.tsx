import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { RelationshipCategory } from '@/types'
import {
  AccountsViewContext,
  DEFAULT_ACCOUNT_TAB_STATE,
  type AccountTabViewState,
  type AccountsViewContextValue,
} from './accounts-view-context'

interface StoredState {
  snapshotId: string | null
  lastTab: RelationshipCategory
  tabs: Partial<Record<RelationshipCategory, AccountTabViewState>>
}

const INITIAL_STORED: StoredState = {
  snapshotId: null,
  lastTab: 'notFollowingBack',
  tabs: {},
}

/**
 * Preserves search query, filters, sort order, active tab, and loaded
 * pagination count while navigating between pages inside a single app session.
 * Automatically resets when the latest snapshot changes.
 */
export function AccountsViewProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredState>(INITIAL_STORED)

  const getLastTab = useCallback(
    (snapshotId: string | null): RelationshipCategory => {
      if (stored.snapshotId !== snapshotId) return 'notFollowingBack'
      return stored.lastTab
    },
    [stored],
  )

  const setLastTab = useCallback((snapshotId: string | null, tab: RelationshipCategory) => {
    setStored((current) => {
      const tabs = current.snapshotId === snapshotId ? current.tabs : {}
      if (current.snapshotId === snapshotId && current.lastTab === tab) return current
      return {
        snapshotId,
        lastTab: tab,
        tabs,
      }
    })
  }, [])

  const getTabState = useCallback(
    (snapshotId: string | null, tab: RelationshipCategory): AccountTabViewState => {
      if (stored.snapshotId !== snapshotId) return DEFAULT_ACCOUNT_TAB_STATE
      return stored.tabs[tab] ?? DEFAULT_ACCOUNT_TAB_STATE
    },
    [stored],
  )

  const updateTabState = useCallback(
    (snapshotId: string | null, tab: RelationshipCategory, patch: Partial<AccountTabViewState>) => {
      setStored((current) => {
        const tabs = current.snapshotId === snapshotId ? current.tabs : {}
        const previous = tabs[tab] ?? DEFAULT_ACCOUNT_TAB_STATE
        return {
          snapshotId,
          lastTab: tab,
          tabs: {
            ...tabs,
            [tab]: { ...previous, ...patch },
          },
        }
      })
    },
    [],
  )

  const resetTabState = useCallback((snapshotId: string | null, tab: RelationshipCategory) => {
    setStored((current) => {
      const tabs = current.snapshotId === snapshotId ? current.tabs : {}
      return {
        snapshotId,
        lastTab: tab,
        tabs: {
          ...tabs,
          [tab]: DEFAULT_ACCOUNT_TAB_STATE,
        },
      }
    })
  }, [])

  const value = useMemo<AccountsViewContextValue>(
    () => ({ getLastTab, setLastTab, getTabState, updateTabState, resetTabState }),
    [getLastTab, setLastTab, getTabState, updateTabState, resetTabState],
  )

  return <AccountsViewContext value={value}>{children}</AccountsViewContext>
}
