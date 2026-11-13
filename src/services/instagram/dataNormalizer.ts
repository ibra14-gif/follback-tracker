import type { InstagramAccount } from './parserTypes'

/**
 * Instagram usernames: 1–30 characters of letters, digits, periods and
 * underscores. Instagram treats them case-insensitively.
 */
const USERNAME_PATTERN = /^[a-z0-9._]{1,30}$/

const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com'])

/** Path segments that are routing prefixes, not usernames (e.g. /_u/username). */
const NON_USERNAME_SEGMENTS = new Set(['_u', 'accounts', 'explore', 'p', 'reel', 'stories'])

/** Trims, removes a leading "@", lowercases and validates. Returns null if invalid. */
export function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const username = raw.trim().replace(/^@/, '').toLowerCase()
  return USERNAME_PATTERN.test(username) ? username : null
}

/** Original spelling for display: trimmed, without a leading "@". */
export function toDisplayUsername(raw: string): string {
  return raw.trim().replace(/^@/, '')
}

/** Extracts the username from an Instagram profile URL, e.g. https://www.instagram.com/_u/name. */
export function usernameFromProfileUrl(href: unknown): string | null {
  if (typeof href !== 'string' || href.length > 2048) return null
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return null
  }
  if (!INSTAGRAM_HOSTS.has(url.hostname.toLowerCase())) return null

  const segment = url.pathname.split('/').find((part) => part !== '' && !NON_USERNAME_SEGMENTS.has(part))
  return segment ? normalizeUsername(decodeURIComponent(segment)) : null
}

export function buildProfileUrl(username: string): string {
  return `https://www.instagram.com/${encodeURIComponent(username)}/`
}

/** Instagram timestamps are Unix seconds. Returns epoch ms, or null if absent/invalid. */
export function normalizeTimestamp(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return null
  // Values that already look like milliseconds are kept as-is.
  const ms = raw > 1e12 ? raw : raw * 1000
  return Math.round(ms)
}

export interface DedupeResult {
  accounts: InstagramAccount[]
  duplicates: number
}

/**
 * Removes repeated usernames. When duplicates disagree on the follow date,
 * the earliest known date is kept.
 */
export function dedupeAccounts(accounts: InstagramAccount[]): DedupeResult {
  const byUsername = new Map<string, InstagramAccount>()
  let duplicates = 0

  for (const account of accounts) {
    const existing = byUsername.get(account.username)
    if (!existing) {
      byUsername.set(account.username, account)
      continue
    }
    duplicates++
    if (account.followedAt !== null && (existing.followedAt === null || account.followedAt < existing.followedAt)) {
      byUsername.set(account.username, { ...existing, followedAt: account.followedAt })
    }
  }

  return { accounts: [...byUsername.values()], duplicates }
}
