/**
 * SYNTHETIC DEMO DATA — NOT REAL INSTAGRAM ACCOUNTS.
 *
 * Generates a deterministic history of fake snapshots so the interface can be
 * demonstrated without any personal data. Usernames are random combinations of
 * dictionary words. Shown only when the user chooses "Explore demo data", kept
 * in memory, and never saved to browser storage.
 */
import type { AccountEntry, Snapshot } from '@/types'

const SEED = 20261113
const DAY = 86_400_000

/** Fixed dates keep the demo data (and tests) deterministic. */
const SNAPSHOT_DATES = [
  Date.UTC(2026, 5, 2, 9, 14),
  Date.UTC(2026, 6, 1, 18, 40),
  Date.UTC(2026, 7, 4, 12, 5),
  Date.UTC(2026, 8, 2, 20, 22),
  Date.UTC(2026, 9, 6, 8, 47),
  Date.UTC(2026, 10, 10, 16, 30),
] as const

const ADJECTIVES = [
  'quiet', 'lunar', 'velvet', 'amber', 'crimson', 'misty', 'golden', 'silver', 'wild', 'urban',
  'cosmic', 'sunny', 'frosty', 'mellow', 'bold', 'gentle', 'swift', 'hidden', 'rustic', 'neon',
  'pixel', 'coastal', 'north', 'soft', 'still', 'bright', 'paper', 'indigo', 'salty', 'olive',
] as const

const NOUNS = [
  'harbor', 'fern', 'atlas', 'pine', 'studio', 'orbit', 'river', 'sparrow', 'canvas', 'meadow',
  'echo', 'summit', 'lantern', 'willow', 'tide', 'ember', 'grove', 'comet', 'pebble', 'maple',
  'reef', 'cedar', 'prism', 'voyage', 'dune', 'bloom', 'kettle', 'fable', 'quartz', 'lagoon',
] as const

type Rng = () => number

/** Small seeded PRNG (mulberry32). */
function createRng(seed: number): Rng {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function randomInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) throw new Error('Cannot pick from an empty list')
  return item
}

/** Returns up to `count` random items without replacement. */
function sample<T>(rng: Rng, items: readonly T[], count: number): T[] {
  const copy = [...items]
  const result: T[] = []
  while (result.length < count && copy.length > 0) {
    const index = Math.floor(rng() * copy.length)
    const [item] = copy.splice(index, 1)
    if (item !== undefined) result.push(item)
  }
  return result
}

function randomTime(rng: Rng, from: number, to: number): number {
  return Math.floor(from + rng() * (to - from))
}

function createUsernameFactory(rng: Rng): () => string {
  const used = new Set<string>()
  const formats: Array<(adjective: string, noun: string, n: number) => string> = [
    (a, n) => `${a}.${n}`,
    (a, n, num) => `${a}_${n}${num}`,
    (a, n) => `${n}.${a}`,
    (_a, n, num) => `the${n}${num}`,
    (a, n) => `${a}${n}.studio`,
    (a, n, num) => `${n}_${a}.${num}`,
  ]

  return () => {
    for (;;) {
      const format = pick(rng, formats)
      const username = format(pick(rng, ADJECTIVES), pick(rng, NOUNS), randomInt(rng, 1, 99))
      if (!used.has(username)) {
        used.add(username)
        return username
      }
    }
  }
}

function toEntries(map: Map<string, number>): AccountEntry[] {
  return [...map]
    .map(([username, timestamp]) => ({ username, displayUsername: username, timestamp }))
    .sort((a, b) => b.timestamp - a.timestamp)
}

function evolve(
  rng: Rng,
  nextUsername: () => string,
  followers: Map<string, number>,
  following: Map<string, number>,
  from: number,
  to: number,
): void {
  const time = () => randomTime(rng, from, to)

  // Lose a few followers.
  for (const username of sample(rng, [...followers.keys()], randomInt(rng, 5, 12))) {
    followers.delete(username)
  }

  // Gain followers: some are accounts you already follow (they follow back).
  const gained = randomInt(rng, 18, 34)
  const notFollowingBack = [...following.keys()].filter((u) => !followers.has(u))
  const followBacks = sample(rng, notFollowingBack, Math.round(gained * 0.35))
  for (const username of followBacks) followers.set(username, time())
  for (let i = followBacks.length; i < gained; i++) followers.set(nextUsername(), time())

  // Follow new accounts: some are followers you follow back.
  const followed = randomInt(rng, 6, 15)
  const followersOnly = [...followers.keys()].filter((u) => !following.has(u))
  const followedBack = sample(rng, followersOnly, Math.round(followed * 0.5))
  for (const username of followedBack) following.set(username, time())
  for (let i = followedBack.length; i < followed; i++) following.set(nextUsername(), time())

  // Unfollow a few accounts that never followed back.
  const unfollowCandidates = [...following.keys()].filter((u) => !followers.has(u))
  for (const username of sample(rng, unfollowCandidates, randomInt(rng, 2, 7))) {
    following.delete(username)
  }
}

/** Builds the synthetic snapshot history, newest first. */
export function createMockSnapshots(): Snapshot[] {
  const rng = createRng(SEED)
  const nextUsername = createUsernameFactory(rng)
  const followers = new Map<string, number>()
  const following = new Map<string, number>()

  const firstDate = SNAPSHOT_DATES[0]
  const historyStart = firstDate - 3 * 365 * DAY

  for (let i = 0; i < 236; i++) {
    const username = nextUsername()
    following.set(username, randomTime(rng, historyStart, firstDate))
    if (rng() < 0.74) followers.set(username, randomTime(rng, historyStart, firstDate))
  }
  for (let i = 0; i < 96; i++) {
    followers.set(nextUsername(), randomTime(rng, historyStart, firstDate))
  }

  const snapshots = SNAPSHOT_DATES.map((createdAt, index): Snapshot => {
    const previousDate = SNAPSHOT_DATES[index - 1]
    if (previousDate !== undefined) {
      evolve(rng, nextUsername, followers, following, previousDate, createdAt)
    }
    return {
      id: `demo-${index + 1}`,
      createdAt,
      source: 'demo',
      followers: toEntries(followers),
      following: toEntries(following),
    }
  })

  return snapshots.reverse()
}
