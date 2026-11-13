/**
 * Stored snapshot format (schema version 1).
 *
 * Only what the app needs is stored: usernames, display spellings that differ
 * from the normalized username, follow dates, and derived counts. File names
 * (which contain the Instagram username), profile URLs and any other export
 * content are deliberately not persisted.
 */
import { summarizeSnapshot } from '@/services/analysis/relationshipAnalysis'
import type { AccountEntry, Snapshot, SnapshotSource, SnapshotSummary } from '@/types'

export const RECORD_SCHEMA_VERSION = 1

export interface StoredAccount {
  username: string
  /** Omitted when identical to `username`. */
  displayUsername?: string
  timestamp: number | null
}

export interface SnapshotRecord {
  schemaVersion: typeof RECORD_SCHEMA_VERSION
  id: string
  /** Import date and time, epoch ms. */
  createdAt: number
  source: SnapshotSource
  followers: StoredAccount[]
  following: StoredAccount[]
  /** Unique account totals at save time. */
  totals: { followers: number; following: number }
  /** Analysis summary at save time. Recomputed on load; stored for reference. */
  summary: SnapshotSummary
}

const MAX_USERNAME_LENGTH = 100

function toStoredAccount(account: AccountEntry): StoredAccount {
  return account.displayUsername === account.username
    ? { username: account.username, timestamp: account.timestamp }
    : { username: account.username, displayUsername: account.displayUsername, timestamp: account.timestamp }
}

export function toRecord(snapshot: Snapshot): SnapshotRecord {
  const summary = summarizeSnapshot(snapshot)
  return {
    schemaVersion: RECORD_SCHEMA_VERSION,
    id: snapshot.id,
    createdAt: snapshot.createdAt,
    source: snapshot.source,
    followers: snapshot.followers.map(toStoredAccount),
    following: snapshot.following.map(toStoredAccount),
    totals: { followers: summary.followers, following: summary.following },
    summary,
  }
}

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength
}

function parseAccount(raw: unknown): AccountEntry | null {
  if (!isObject(raw)) return null
  const { username, displayUsername, timestamp } = raw
  if (!isNonEmptyString(username, MAX_USERNAME_LENGTH)) return null
  if (displayUsername !== undefined && !isNonEmptyString(displayUsername, MAX_USERNAME_LENGTH)) return null
  if (timestamp !== null && (typeof timestamp !== 'number' || !Number.isFinite(timestamp))) return null
  return { username, displayUsername: displayUsername ?? username, timestamp }
}

function parseAccounts(raw: unknown): AccountEntry[] | null {
  if (!Array.isArray(raw)) return null
  const accounts: AccountEntry[] = []
  for (const item of raw) {
    const account = parseAccount(item)
    if (!account) return null // any damaged entry makes the record untrustworthy
    accounts.push(account)
  }
  return accounts
}

/**
 * Validates a stored record and converts it to a Snapshot.
 * Returns null for corrupted records or records from an unknown schema version.
 */
export function fromRecord(raw: unknown): Snapshot | null {
  if (!isObject(raw) || raw['schemaVersion'] !== RECORD_SCHEMA_VERSION) return null

  const { id, createdAt, source } = raw
  if (!isNonEmptyString(id, 200)) return null
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt <= 0) return null
  if (source !== 'import' && source !== 'demo') return null

  const followers = parseAccounts(raw['followers'])
  const following = parseAccounts(raw['following'])
  if (!followers || !following) return null

  return { id, createdAt, source, followers, following }
}
