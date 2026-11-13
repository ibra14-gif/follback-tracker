import type JSZip from 'jszip'
import {
  buildProfileUrl,
  dedupeAccounts,
  normalizeTimestamp,
  normalizeUsername,
  toDisplayUsername,
  usernameFromProfileUrl,
} from './dataNormalizer'
import {
  IMPORT_LIMITS,
  ImportError,
  type ImportWarning,
  type InstagramAccount,
  type ListStats,
  type ParsedInstagramExport,
} from './parserTypes'
import { readEntryText } from './zipReader'

export type RelationshipKind = 'followers' | 'following'

const FOLLOWERS_FILE = /^followers(?:_(\d+))?\.json$/i
const FOLLOWING_FILE = /^following\.json$/i
const HTML_RELATIONSHIP_FILE = /^(?:followers(?:_\d+)?|following)\.html?$/i

export interface LocatedFiles {
  followers: string[]
  following: string[]
}

function splitPath(path: string): { dir: string; name: string } {
  const index = path.lastIndexOf('/')
  return index === -1 ? { dir: '', name: path } : { dir: path.slice(0, index), name: path.slice(index + 1) }
}

function followerFileNumber(path: string): number {
  const match = FOLLOWERS_FILE.exec(splitPath(path).name)
  return match?.[1] ? Number(match[1]) : 0
}

/**
 * Finds followers/following files anywhere in the archive by exact file name
 * (folder layout varies between export versions). Lookalike files such as
 * `pending_follow_requests.json` or `following_hashtags.json` never match.
 */
export function locateRelationshipFiles(paths: string[]): LocatedFiles {
  if (paths.length === 0) {
    throw new ImportError('EMPTY_ZIP', 'This ZIP file is empty.')
  }

  const followers = paths
    .filter((path) => FOLLOWERS_FILE.test(splitPath(path).name))
    .sort((a, b) => followerFileNumber(a) - followerFileNumber(b) || a.localeCompare(b))
  const following = paths.filter((path) => FOLLOWING_FILE.test(splitPath(path).name)).sort()

  if (followers.length === 0 && following.length === 0) {
    if (paths.some((path) => HTML_RELATIONSHIP_FILE.test(splitPath(path).name))) {
      throw new ImportError(
        'HTML_EXPORT',
        'This export is in HTML format. Request a new download from Instagram and choose the JSON format.',
      )
    }
    throw new ImportError(
      'NO_RELATIONSHIP_DATA',
      'No followers or following data was found. Make sure “Followers and following” is selected when you request your download.',
    )
  }
  if (followers.length === 0) {
    throw new ImportError(
      'MISSING_FOLLOWERS',
      'The export contains a following list but no followers files (followers_1.json). Request a new download that includes “Followers and following”.',
    )
  }
  if (following.length === 0) {
    throw new ImportError(
      'MISSING_FOLLOWING',
      'The export contains followers but no following list (following.json). Request a new download that includes “Followers and following”.',
    )
  }

  const directories = new Set([...followers, ...following].map((path) => splitPath(path).dir))
  if (following.length > 1 || directories.size > 1) {
    throw new ImportError(
      'MULTIPLE_EXPORTS',
      'This ZIP seems to contain more than one Instagram export. Upload a single export at a time.',
    )
  }
  if (followers.length > IMPORT_LIMITS.maxFollowerFiles) {
    throw new ImportError('TOO_MANY_ENTRIES', 'This export contains an unexpected number of followers files.')
  }

  return { followers, following }
}

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseJson(text: string, file: string): unknown {
  try {
    return JSON.parse(text.replace(/^﻿/, '')) as unknown
  } catch {
    throw new ImportError('MALFORMED_JSON', 'A data file in the export is damaged and could not be read.', file)
  }
}

/**
 * Returns the record list from a followers/following file.
 * Known shapes:
 *   followers_N.json → `[ {...}, ... ]` or `{ "relationships_followers": [...] }`
 *   following.json   → `{ "relationships_following": [...] }` or `[ {...}, ... ]`
 */
function extractRecords(json: unknown, kind: RelationshipKind, file: string): unknown[] {
  if (Array.isArray(json)) return json
  if (isObject(json)) {
    const prefix = kind === 'followers' ? 'relationships_followers' : 'relationships_following'
    const key = Object.keys(json).find((name) => name === prefix || name.startsWith(`${prefix}_`))
    const records = key === undefined ? undefined : json[key]
    if (Array.isArray(records)) return records
  }
  throw new ImportError('UNRECOGNIZED_FORMAT', `This doesn’t look like an Instagram ${kind} file.`, file)
}

/** A record is recognizable when it has Instagram's `string_list_data` array. */
function isRecognizableRecord(record: unknown): record is JsonObject {
  return isObject(record) && Array.isArray(record['string_list_data'])
}

/**
 * Extracts one account. The username lives in `string_list_data[].value`
 * (older exports) or in `title` (newer exports); the profile link is the fallback.
 */
export function recordToAccount(record: JsonObject): InstagramAccount | null {
  const items = record['string_list_data']
  const item = Array.isArray(items) ? items.find(isObject) : undefined

  let username: string | null = null
  let displayUsername = ''
  for (const raw of [item?.['value'], record['title']]) {
    username = normalizeUsername(raw)
    if (username && typeof raw === 'string') {
      displayUsername = toDisplayUsername(raw)
      break
    }
  }
  if (!username) {
    username = usernameFromProfileUrl(item?.['href'])
    displayUsername = username ?? ''
  }
  if (!username) return null

  return {
    username,
    displayUsername,
    profileUrl: buildProfileUrl(username),
    followedAt: normalizeTimestamp(item?.['timestamp']),
  }
}

export interface ParsedFile {
  accounts: InstagramAccount[]
  records: number
  invalid: number
}

export function parseRelationshipFile(text: string, kind: RelationshipKind, file: string): ParsedFile {
  const records = extractRecords(parseJson(text, file), kind, file)
  const recognizable = records.filter(isRecognizableRecord)

  if (records.length > 0 && recognizable.length === 0) {
    throw new ImportError('UNRECOGNIZED_FORMAT', `This doesn’t look like an Instagram ${kind} file.`, file)
  }

  const accounts: InstagramAccount[] = []
  for (const record of recognizable) {
    const account = recordToAccount(record)
    if (account) accounts.push(account)
  }

  return { accounts, records: records.length, invalid: records.length - accounts.length }
}

export interface ParseOptions {
  /** Called with a 0–1 fraction and the file being processed. */
  onProgress?: (fraction: number, currentFile: string) => void
  signal?: AbortSignal
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new ImportError('CANCELLED', 'Import cancelled.')
}

function buildList(parsed: ParsedFile[]): { accounts: InstagramAccount[]; stats: ListStats } {
  const all = parsed.flatMap((file) => file.accounts)
  const { accounts, duplicates } = dedupeAccounts(all)
  return {
    accounts,
    stats: {
      records: parsed.reduce((sum, file) => sum + file.records, 0),
      invalid: parsed.reduce((sum, file) => sum + file.invalid, 0),
      duplicates,
    },
  }
}

function collectWarnings(kind: RelationshipKind, stats: ListStats, count: number): ImportWarning[] {
  const warnings: ImportWarning[] = []
  if (stats.invalid > 0) {
    warnings.push({
      code: 'INVALID_RECORDS',
      message: `${stats.invalid} ${kind} record${stats.invalid === 1 ? ' was' : 's were'} skipped because no valid username was found.`,
    })
  }
  if (stats.duplicates > 0) {
    warnings.push({
      code: 'DUPLICATES_REMOVED',
      message: `${stats.duplicates} duplicate ${kind} entr${stats.duplicates === 1 ? 'y was' : 'ies were'} merged.`,
    })
  }
  if (count === 0) {
    warnings.push({ code: 'EMPTY_LIST', message: `No ${kind} were found in the export.` })
  }
  return warnings
}

/** Parses the followers/following data from an opened export archive. */
export async function parseInstagramExport(zip: JSZip, paths: string[], options: ParseOptions = {}): Promise<ParsedInstagramExport> {
  const { onProgress, signal } = options
  const located = locateRelationshipFiles(paths)
  const files: Array<[RelationshipKind, string]> = [
    ...located.followers.map((path): [RelationshipKind, string] => ['followers', path]),
    ...located.following.map((path): [RelationshipKind, string] => ['following', path]),
  ]

  const parsed: Record<RelationshipKind, ParsedFile[]> = { followers: [], following: [] }

  for (const [index, [kind, path]] of files.entries()) {
    throwIfAborted(signal)
    const text = await readEntryText(zip, path, (fraction) => onProgress?.((index + fraction * 0.9) / files.length, path))
    throwIfAborted(signal)
    parsed[kind].push(parseRelationshipFile(text, kind, path))
    onProgress?.((index + 1) / files.length, path)
  }

  const followers = buildList(parsed.followers)
  const following = buildList(parsed.following)

  return {
    dataset: { followers: followers.accounts, following: following.accounts },
    sourceFiles: located,
    stats: { followers: followers.stats, following: following.stats },
    warnings: [
      ...collectWarnings('followers', followers.stats, followers.accounts.length),
      ...collectWarnings('following', following.stats, following.accounts.length),
    ],
  }
}
