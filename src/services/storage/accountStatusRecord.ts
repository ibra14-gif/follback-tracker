/**
 * Stored account triage status format (schema version 1).
 * Lives in its own IndexedDB store so raw imported snapshots are never mutated.
 */
import type { AccountStatusEntry, AccountStatusKind } from '@/types'

export const STATUS_RECORD_SCHEMA_VERSION = 1

export interface AccountStatusRecord {
  schemaVersion: typeof STATUS_RECORD_SCHEMA_VERSION
  username: string
  displayUsername?: string
  status: AccountStatusKind
  updatedAt: number
}

const MAX_USERNAME_LENGTH = 100

export function toStatusRecord(entry: AccountStatusEntry): AccountStatusRecord {
  return entry.displayUsername === entry.username
    ? {
        schemaVersion: STATUS_RECORD_SCHEMA_VERSION,
        username: entry.username,
        status: entry.status,
        updatedAt: entry.updatedAt,
      }
    : {
        schemaVersion: STATUS_RECORD_SCHEMA_VERSION,
        username: entry.username,
        displayUsername: entry.displayUsername,
        status: entry.status,
        updatedAt: entry.updatedAt,
      }
}

export function fromStatusRecord(raw: unknown): AccountStatusEntry | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (record['schemaVersion'] !== STATUS_RECORD_SCHEMA_VERSION) return null

  const { username, displayUsername, status, updatedAt } = record
  if (typeof username !== 'string' || username.length === 0 || username.length > MAX_USERNAME_LENGTH) return null
  if (
    displayUsername !== undefined &&
    (typeof displayUsername !== 'string' || displayUsername.length === 0 || displayUsername.length > MAX_USERNAME_LENGTH)
  ) {
    return null
  }
  if (status !== 'ignored' && status !== 'reviewed') return null
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) || updatedAt <= 0) return null

  return {
    username,
    displayUsername: displayUsername ?? username,
    status,
    updatedAt,
  }
}
