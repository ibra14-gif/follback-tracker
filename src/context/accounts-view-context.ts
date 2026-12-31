import { createContext, useContext } from 'react'
import type { AccountTriageFilter, RelationshipCategory } from '@/types'
import { DEFAULT_DIRECTION, type AccountPeriod, type SortDirection, type SortField } from '@/utils/accountFilters'

export const ACCOUNTS_PAGE_SIZE = 25

export interface AccountTabViewState {
  query: string
  sortField: SortField
  sortDirection: SortDirection
  period: AccountPeriod
  triage: AccountTriageFilter
  visibleCount: number
}

export const DEFAULT_ACCOUNT_TAB_STATE: AccountTabViewState = {
  query: '',
  sortField: 'username',
  sortDirection: DEFAULT_DIRECTION.username,
  period: 'all',
  triage: 'needsReview',
  visibleCount: ACCOUNTS_PAGE_SIZE,
}

export interface AccountsViewContextValue {
  getLastTab: (snapshotId: string | null) => RelationshipCategory
  setLastTab: (snapshotId: string | null, tab: RelationshipCategory) => void
  getTabState: (snapshotId: string | null, tab: RelationshipCategory) => AccountTabViewState
  updateTabState: (
    snapshotId: string | null,
    tab: RelationshipCategory,
    patch: Partial<AccountTabViewState>,
  ) => void
  resetTabState: (snapshotId: string | null, tab: RelationshipCategory) => void
}

export const AccountsViewContext = createContext<AccountsViewContextValue | null>(null)

export function useAccountsView(): AccountsViewContextValue {
  const context = useContext(AccountsViewContext)
  if (!context) throw new Error('useAccountsView must be used inside <AccountsViewProvider>')
  return context
}
