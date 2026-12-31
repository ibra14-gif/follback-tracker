/**
 * Account analysis engine: compares followers and following lists.
 *
 * - Comparison is case-insensitive and ignores a leading "@" and whitespace.
 * - Lookups use Map/Set, so analysis is O(followers + following).
 * - Each account appears at most once per result list.
 * - The original spelling is kept in `displayUsername` for display.
 *
 * Pure functions only: no React, no I/O.
 */
import type {
  AccountEntry,
  RelationshipAnalysis,
  RelationshipCategory,
  Snapshot,
  SnapshotComparison,
  SnapshotSummary,
} from '@/types'

export const RELATIONSHIP_CATEGORIES: readonly RelationshipCategory[] = ['notFollowingBack', 'mutual', 'followersOnly']

type AccountLists = Pick<Snapshot, 'followers' | 'following'>

function stripPrefix(username: string): string {
  return username.trim().replace(/^@+/, '')
}

/** Comparison key: trimmed, without leading "@", lowercased. */
export function toUsernameKey(username: string): string {
  return stripPrefix(username).toLowerCase()
}

function earlierOf(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.min(a, b)
}

function laterOf(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.max(a, b)
}

/**
 * Indexes a list by comparison key, merging duplicates. The first spelling
 * seen is kept for display; the earliest known date is kept.
 */
export function indexAccounts(accounts: readonly AccountEntry[]): Map<string, AccountEntry> {
  const index = new Map<string, AccountEntry>()

  for (const account of accounts) {
    const key = toUsernameKey(account.username)
    if (key === '') continue

    const existing = index.get(key)
    if (existing) {
      const timestamp = earlierOf(existing.timestamp, account.timestamp)
      if (timestamp !== existing.timestamp) index.set(key, { ...existing, timestamp })
      continue
    }
    index.set(key, {
      username: key,
      displayUsername: stripPrefix(account.displayUsername || account.username),
      timestamp: account.timestamp,
    })
  }

  return index
}

/**
 * Splits accounts into the three relationship categories.
 * Mutual accounts use the display spelling from the following list and are
 * dated from the later of the two follows (when the relationship became mutual).
 */
export function analyzeRelationships(lists: AccountLists): RelationshipAnalysis {
  const followers = indexAccounts(lists.followers)
  const following = indexAccounts(lists.following)

  const notFollowingBack: AccountEntry[] = []
  const mutual: AccountEntry[] = []
  const followersOnly: AccountEntry[] = []

  for (const [key, account] of following) {
    const follower = followers.get(key)
    if (follower) mutual.push({ ...account, timestamp: laterOf(account.timestamp, follower.timestamp) })
    else notFollowingBack.push(account)
  }

  for (const [key, account] of followers) {
    if (!following.has(key)) followersOnly.push(account)
  }

  return {
    notFollowingBack,
    mutual,
    followersOnly,
    totals: { followers: followers.size, following: following.size },
  }
}

export function summarizeAnalysis(analysis: RelationshipAnalysis): SnapshotSummary {
  return {
    followers: analysis.totals.followers,
    following: analysis.totals.following,
    notFollowingBack: analysis.notFollowingBack.length,
    mutual: analysis.mutual.length,
    followersOnly: analysis.followersOnly.length,
  }
}

export function summarizeSnapshot(lists: AccountLists): SnapshotSummary {
  return summarizeAnalysis(analyzeRelationships(lists))
}

/** Accounts in `source` whose key is not in `exclude`. */
function difference(source: Map<string, AccountEntry>, exclude: ReadonlyMap<string, unknown>): AccountEntry[] {
  const result: AccountEntry[] = []
  for (const [key, account] of source) if (!exclude.has(key)) result.push(account)
  return result
}

function toMap(accounts: AccountEntry[]): Map<string, AccountEntry> {
  return new Map(accounts.map((account) => [account.username, account]))
}

/** Accounts in `source` whose key is also in `include`. */
function intersection(source: AccountEntry[], include: ReadonlyMap<string, unknown>): AccountEntry[] {
  return source.filter((account) => include.has(account.username))
}

/**
 * Compares an older `base` snapshot against a newer `target` snapshot.
 *
 * - newFollowers / lostFollowers: followers added / removed.
 * - newFollowing / unfollowed: accounts you started / stopped following.
 * - newlyNotFollowingBack: mutual before; now you still follow them but they
 *   don't follow you. (If you unfollowed them, they appear in `unfollowed`.)
 * - noLongerNotFollowingBack: not following back before; mutual now.
 *
 * These are observed differences between two exports, not proof of why an
 * account changed (it may have been deactivated, renamed or deleted).
 */
export function compareSnapshots(base: AccountLists, target: AccountLists): SnapshotComparison {
  const baseFollowers = indexAccounts(base.followers)
  const targetFollowers = indexAccounts(target.followers)
  const baseFollowing = indexAccounts(base.following)
  const targetFollowing = indexAccounts(target.following)
  const baseAnalysis = analyzeRelationships(base)
  const targetAnalysis = analyzeRelationships(target)

  return {
    newFollowers: difference(targetFollowers, baseFollowers),
    lostFollowers: difference(baseFollowers, targetFollowers),
    newFollowing: difference(targetFollowing, baseFollowing),
    unfollowed: difference(baseFollowing, targetFollowing),
    newlyNotFollowingBack: intersection(targetAnalysis.notFollowingBack, toMap(baseAnalysis.mutual)),
    noLongerNotFollowingBack: intersection(targetAnalysis.mutual, toMap(baseAnalysis.notFollowingBack)),
  }
}

export interface ComparisonMatchSummary {
  /** Number of unique usernames (normalized) across all comparison lists. */
  uniqueAccounts: number
  /** Number of comparison lists containing at least one matching account. */
  categoryCount: number
}

/**
 * Counts unique accounts and non-empty categories across a (typically filtered)
 * comparison result without removing legitimate entries from individual lists.
 */
export function summarizeComparisonMatches(comparison: SnapshotComparison): ComparisonMatchSummary {
  const unique = new Set<string>()
  let categoryCount = 0

  for (const list of Object.values(comparison) as AccountEntry[][]) {
    if (list.length === 0) continue
    categoryCount++
    for (const account of list) {
      const key = toUsernameKey(account.username || account.displayUsername)
      if (key !== '') unique.add(key)
    }
  }

  return { uniqueAccounts: unique.size, categoryCount }
}
