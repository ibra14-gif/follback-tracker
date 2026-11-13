/**
 * SYNTHETIC Instagram export fixtures. All usernames are invented
 * (sample_*, demo_*) and do not represent real people.
 *
 * Shapes mirror the official "Download your information" JSON format:
 *   followers_N.json → [ { title, media_list_data, string_list_data: [{ href, value, timestamp }] } ]
 *   following.json   → { relationships_following: [ ...same record shape... ] }
 * Newer exports put the username in `title` and use /_u/ profile links.
 */
import JSZip from 'jszip'

export const DEFAULT_ROOT = 'connections/followers_and_following'
const BASE_TIMESTAMP = 1_767_225_600 // 2026-01-01T00:00:00Z, in seconds

export interface RecordOptions {
  timestamp?: number
  /** `legacy`: username in string_list_data.value; `titled`: username in title with /_u/ href. */
  style?: 'legacy' | 'titled'
}

export function relationshipRecord(username: string, { timestamp = BASE_TIMESTAMP, style = 'legacy' }: RecordOptions = {}) {
  if (style === 'titled') {
    return {
      title: username,
      string_list_data: [{ href: `https://www.instagram.com/_u/${username}`, timestamp }],
    }
  }
  return {
    title: '',
    media_list_data: [],
    string_list_data: [{ href: `https://www.instagram.com/${username}`, value: username, timestamp }],
  }
}

export function followersJson(usernames: string[], options?: RecordOptions): string {
  return JSON.stringify(usernames.map((username) => relationshipRecord(username, options)))
}

export function followingJson(usernames: string[], options?: RecordOptions): string {
  return JSON.stringify({ relationships_following: usernames.map((username) => relationshipRecord(username, options)) })
}

export async function buildZip(files: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip()
  for (const [path, content] of Object.entries(files)) zip.file(path, content)
  return zip.generateAsync({ type: 'uint8array' })
}

export function toZipFile(bytes: Uint8Array, name = 'instagram-sample-export.zip'): File {
  return new File([bytes as BlobPart], name, { type: 'application/zip' })
}

/** A typical export with followers split over two files. */
export async function buildStandardExport(root = DEFAULT_ROOT): Promise<File> {
  const bytes = await buildZip({
    [`${root}/followers_1.json`]: followersJson(['sample_alpha', 'sample_bravo', 'sample_charlie']),
    [`${root}/followers_2.json`]: followersJson(['sample_delta']),
    [`${root}/following.json`]: followingJson(['sample_alpha', 'sample_bravo', 'demo_echo', 'demo_foxtrot']),
    [`${root}/pending_follow_requests.json`]: JSON.stringify({ relationships_follow_requests_sent: [] }),
    'personal_information/personal_information.json': '{"profile_user":[]}',
  })
  return toZipFile(bytes)
}
