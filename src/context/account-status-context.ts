import { createContext, useContext } from 'react'
import type { AccountEntry, AccountStatusEntry, AccountStatusKind } from '@/types'
import type { StorageErrorInfo } from '@/services/storage/storageErrors'

export interface AccountStatusContextValue {
  statuses: ReadonlyMap<string, AccountStatusEntry>
  storageError: StorageErrorInfo | null
  setStatus: (account: Pick<AccountEntry, 'username' | 'displayUsername'>, status: AccountStatusKind) => Promise<boolean>
  restoreAccount: (username: string) => Promise<boolean>
  restoreMany: (usernames: readonly string[]) => Promise<boolean>
  clearAllStatuses: () => Promise<boolean>
}

export const AccountStatusContext = createContext<AccountStatusContextValue | null>(null)

export function useAccountStatuses(): AccountStatusContextValue {
  const context = useContext(AccountStatusContext)
  if (!context) throw new Error('useAccountStatuses must be used inside <AccountStatusProvider>')
  return context
}
