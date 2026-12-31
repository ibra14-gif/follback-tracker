/**
 * Pure triage helpers for separating accounts into Needs review, Reviewed,
 * and Ignored without modifying raw snapshot lists or analysis counts.
 */
import { toUsernameKey } from '@/services/analysis/relationshipAnalysis'
import type { AccountEntry, AccountStatusEntry, AccountTriageFilter } from '@/types'

export interface TriagePartition {
  total: number
  needsReview: AccountEntry[]
  reviewed: AccountEntry[]
  ignored: AccountEntry[]
}

export function partitionAccountsByStatus(
  accounts: readonly AccountEntry[],
  statuses: ReadonlyMap<string, AccountStatusEntry>,
): TriagePartition {
  const needsReview: AccountEntry[] = []
  const reviewed: AccountEntry[] = []
  const ignored: AccountEntry[] = []

  for (const account of accounts) {
    const entry = statuses.get(toUsernameKey(account.username || account.displayUsername))
    if (entry?.status === 'ignored') ignored.push(account)
    else if (entry?.status === 'reviewed') reviewed.push(account)
    else needsReview.push(account)
  }

  return {
    total: accounts.length,
    needsReview,
    reviewed,
    ignored,
  }
}

export function filterAccountsByTriage(
  partition: TriagePartition,
  filter: AccountTriageFilter,
): AccountEntry[] {
  switch (filter) {
    case 'needsReview':
      return partition.needsReview
    case 'reviewed':
      return partition.reviewed
    case 'ignored':
      return partition.ignored
    case 'all':
      return [...partition.needsReview, ...partition.reviewed, ...partition.ignored]
  }
}
