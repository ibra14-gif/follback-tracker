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
  /** Mutual in the older snapshot; in the newer one you still follow them but they don't follow you. */
  newlyNotFollowingBack: AccountEntry[]
  /** Not following back in the older snapshot; mutual in the newer one. */
  noLongerNotFollowingBack: AccountEntry[]
}

/** Optional user triage status kept separate from raw imported snapshots. */
export type AccountStatusKind = 'ignored' | 'reviewed'

export type AccountTriageFilter = 'needsReview' | 'reviewed' | 'ignored' | 'all'

export interface AccountStatusEntry {
  /** Normalized username key (matches AccountEntry.username). */
  username: string
  /** Display spelling preserved when the user marked the account. */
  displayUsername: string
  status: AccountStatusKind
  /** Epoch milliseconds when the status was last updated. */
  updatedAt: number
}
