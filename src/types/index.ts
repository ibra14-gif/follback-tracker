/** A single account in a followers or following list. */
export interface AccountEntry {
  /** Normalized username (lowercase, no "@"); used for comparisons and links. */
  username: string
  /** Username as written in the source data, used for display. */
  displayUsername: string
  /** Epoch milliseconds when the relationship started, or null if the export has no date. */
  timestamp: number | null
}

/** Where a snapshot came from: a user's Instagram export, or synthetic demo data. */
export type SnapshotSource = 'import' | 'demo'

/** One analyzed Instagram export, captured at a point in time. */
export interface Snapshot {
  id: string
  /** Import date and time, epoch milliseconds. */
  createdAt: number
  source: SnapshotSource
  followers: AccountEntry[]
  following: AccountEntry[]
}

export type RelationshipCategory = 'notFollowingBack' | 'mutual' | 'followersOnly'

export interface RelationshipAnalysis extends Record<RelationshipCategory, AccountEntry[]> {
  /** Unique account counts after de-duplication. */
  totals: { followers: number; following: number }
}

export interface SnapshotSummary {
  followers: number
  following: number
  notFollowingBack: number
  mutual: number
  followersOnly: number
}

export interface SnapshotWithSummary extends Snapshot {
  summary: SnapshotSummary
}

export interface SnapshotComparison {
  newFollowers: AccountEntry[]
  lostFollowers: AccountEntry[]
  newFollowing: AccountEntry[]
  unfollowed: AccountEntry[]
  /** Accounts that entered the "not following back" list. */
  addedNotFollowingBack: AccountEntry[]
  /** Accounts that left the "not following back" list. */
  removedNotFollowingBack: AccountEntry[]
}
