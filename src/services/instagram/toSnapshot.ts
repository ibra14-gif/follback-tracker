import type { AccountEntry, Snapshot } from '@/types'
import type { InstagramAccount, ParsedInstagramExport } from './parserTypes'

function toEntries(accounts: InstagramAccount[]): AccountEntry[] {
  return accounts.map((account) => ({
    username: account.username,
    displayUsername: account.displayUsername,
    timestamp: account.followedAt,
  }))
}

function createId(createdAt: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `import-${createdAt}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Converts a parsed export into an app snapshot. The ZIP file name is not kept:
 * Instagram includes the account username in it.
 */
export function createSnapshotFromImport(data: ParsedInstagramExport, createdAt: number = Date.now()): Snapshot {
  return {
    id: createId(createdAt),
    createdAt,
    source: 'import',
    followers: toEntries(data.dataset.followers),
    following: toEntries(data.dataset.following),
  }
}
