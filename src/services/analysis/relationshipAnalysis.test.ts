import { describe, expect, it } from 'vitest'
import type { AccountEntry } from '@/types'
import {
  analyzeRelationships,
  compareSnapshots,
  indexAccounts,
  summarizeComparisonMatches,
  summarizeSnapshot,
  toUsernameKey,
} from './relationshipAnalysis'

/** Synthetic account; `displayUsername` keeps the given spelling. */
const acc = (displayUsername: string, timestamp: number | null = null): AccountEntry => ({
  username: displayUsername,
  displayUsername,
  timestamp,
})

const keys = (list: AccountEntry[]) => list.map((a) => a.username).sort()
const shown = (list: AccountEntry[]) => list.map((a) => a.displayUsername).sort()

describe('analyzeRelationships — normal comparisons', () => {
  const result = analyzeRelationships({
    followers: [acc('sample_mutual_a'), acc('sample_mutual_b'), acc('sample_fan')],
    following: [acc('sample_mutual_a'), acc('sample_mutual_b'), acc('sample_celebrity'), acc('sample_brand')],
  })

  it('finds accounts that do not follow back', () => {
    expect(keys(result.notFollowingBack)).toEqual(['sample_brand', 'sample_celebrity'])
  })

  it('finds mutual followers', () => {
    expect(keys(result.mutual)).toEqual(['sample_mutual_a', 'sample_mutual_b'])
  })

  it('finds followers you do not follow back', () => {
    expect(keys(result.followersOnly)).toEqual(['sample_fan'])
  })

  it('puts every account in exactly one category', () => {
    const all = [...result.notFollowingBack, ...result.mutual, ...result.followersOnly].map((a) => a.username)
    expect(new Set(all).size).toBe(all.length)
    expect(result.totals).toEqual({ followers: 3, following: 4 })
  })

  it('dates a mutual relationship from the later of the two follows', () => {
    const { mutual } = analyzeRelationships({
      followers: [acc('sample_x', 500)],
      following: [acc('sample_x', 200)],
    })
    expect(mutual[0]?.timestamp).toBe(500)
  })
})

describe('analyzeRelationships — empty lists', () => {
  it('handles both lists empty', () => {
    const result = analyzeRelationships({ followers: [], following: [] })
    expect(result).toEqual({ notFollowingBack: [], mutual: [], followersOnly: [], totals: { followers: 0, following: 0 } })
  })

  it('handles an empty followers list', () => {
    const result = analyzeRelationships({ followers: [], following: [acc('sample_a'), acc('sample_b')] })
    expect(keys(result.notFollowingBack)).toEqual(['sample_a', 'sample_b'])
    expect(result.mutual).toEqual([])
    expect(result.followersOnly).toEqual([])
  })

  it('handles an empty following list', () => {
    const result = analyzeRelationships({ followers: [acc('sample_a')], following: [] })
    expect(keys(result.followersOnly)).toEqual(['sample_a'])
    expect(result.notFollowingBack).toEqual([])
  })

  it('skips blank usernames', () => {
    const result = analyzeRelationships({ followers: [acc('   '), acc('@')], following: [acc('')] })
    expect(result.totals).toEqual({ followers: 0, following: 0 })
  })
})

describe('analyzeRelationships — duplicates', () => {
  it('never returns the same account twice', () => {
    const result = analyzeRelationships({
      followers: [acc('sample_a'), acc('sample_a'), acc('sample_fan'), acc('sample_fan')],
      following: [acc('sample_a'), acc('sample_a'), acc('sample_b'), acc('sample_b')],
    })
    expect(keys(result.mutual)).toEqual(['sample_a'])
    expect(keys(result.notFollowingBack)).toEqual(['sample_b'])
    expect(keys(result.followersOnly)).toEqual(['sample_fan'])
    expect(result.totals).toEqual({ followers: 2, following: 2 })
  })

  it('keeps the earliest known date for duplicates', () => {
    const index = indexAccounts([acc('sample_a', 300), acc('sample_a', null), acc('sample_a', 100)])
    expect(index.get('sample_a')?.timestamp).toBe(100)
  })
})

describe('analyzeRelationships — username casing', () => {
  it('compares case-insensitively', () => {
    const result = analyzeRelationships({
      followers: [acc('Sample_User'), acc('ANOTHER.one')],
      following: [acc('sample_user'), acc('Another.One')],
    })
    expect(keys(result.mutual)).toEqual(['another.one', 'sample_user'])
    expect(result.notFollowingBack).toEqual([])
    expect(result.followersOnly).toEqual([])
  })

  it('preserves the original spelling for display', () => {
    const result = analyzeRelationships({
      followers: [acc('sample_user'), acc('Fan.Account')],
      following: [acc('Sample_User'), acc('Big_Brand')],
    })
    // Mutual accounts show the spelling from the following list.
    expect(shown(result.mutual)).toEqual(['Sample_User'])
    expect(shown(result.notFollowingBack)).toEqual(['Big_Brand'])
    expect(shown(result.followersOnly)).toEqual(['Fan.Account'])
    expect(result.notFollowingBack[0]?.username).toBe('big_brand')
  })

  it('treats "@name" and surrounding spaces as the same account', () => {
    const result = analyzeRelationships({ followers: [acc('  @Sample_A ')], following: [acc('sample_a')] })
    expect(keys(result.mutual)).toEqual(['sample_a'])
    expect(toUsernameKey('  @@Sample_A ')).toBe('sample_a')
  })
})

describe('analyzeRelationships — special characters', () => {
  it('handles periods, underscores and digits as distinct usernames', () => {
    const names = ['sample.user', 'sample_user', 'sampleuser', 'sample__user', 'sample.user.1', '_sample_', '1234']
    const result = analyzeRelationships({ followers: names.map((n) => acc(n)), following: [acc('sample.user'), acc('1234')] })
    expect(keys(result.mutual)).toEqual(['1234', 'sample.user'])
    expect(result.followersOnly).toHaveLength(names.length - 2)
  })

  it('does not treat regex or object-key characters specially', () => {
    const tricky = ['sample.*', '__proto__', 'constructor', 'hasOwnProperty', 'sample[1]']
    const result = analyzeRelationships({ followers: tricky.map((n) => acc(n)), following: tricky.map((n) => acc(n)) })
    expect(keys(result.mutual)).toEqual(tricky.map((n) => n.toLowerCase()).sort())
  })

  it('handles non-ASCII characters', () => {
    const result = analyzeRelationships({ followers: [acc('ÉMILE.café')], following: [acc('émile.CAFÉ')] })
    expect(keys(result.mutual)).toEqual(['émile.café'])
  })
})

describe('analyzeRelationships — performance', () => {
  it('analyzes 100,000 followers and 10,000 following quickly', () => {
    const followers = Array.from({ length: 100_000 }, (_, i) => acc(`sample_${i}`))
    const following = Array.from({ length: 10_000 }, (_, i) => acc(`sample_${i * 20}`))
    const start = performance.now()
    const result = analyzeRelationships({ followers, following })
    expect(performance.now() - start).toBeLessThan(500)
    expect(result.mutual).toHaveLength(5_000)
    expect(result.notFollowingBack).toHaveLength(5_000)
    expect(result.followersOnly).toHaveLength(95_000)
  })
})

describe('summarizeSnapshot', () => {
  it('counts unique accounts per category', () => {
    expect(
      summarizeSnapshot({
        followers: [acc('a'), acc('A'), acc('fan')],
        following: [acc('a'), acc('ghost')],
      }),
    ).toEqual({ followers: 2, following: 2, notFollowingBack: 1, mutual: 1, followersOnly: 1 })
  })
})

describe('compareSnapshots', () => {
  // Synthetic scenario covering every category and its edge cases.
  const older = {
    followers: [
      acc('mutual_stays'),
      acc('mutual_leaves'), // they stop following you
      acc('mutual_you_drop'), // you stop following them, they still follow you
      acc('fan_leaves'),
      acc('Case_User'),
    ],
    following: [
      acc('mutual_stays'),
      acc('mutual_leaves'),
      acc('mutual_you_drop'),
      acc('ghost_follows_back'), // didn't follow you back, later does
      acc('ghost_you_drop'), // didn't follow you back, you unfollow
      acc('ghost_stays'),
      acc('case_user'),
    ],
  }
  const newer = {
    followers: [acc('mutual_stays'), acc('mutual_you_drop'), acc('ghost_follows_back'), acc('newcomer'), acc('CASE_USER')],
    following: [
      acc('mutual_stays'),
      acc('mutual_leaves'),
      acc('ghost_follows_back'),
      acc('ghost_stays'),
      acc('brand_new_follow'),
      acc('Case_User'),
    ],
  }
  const result = compareSnapshots(older, newer)

  it('finds new followers (in newer followers only)', () => {
    expect(keys(result.newFollowers)).toEqual(['ghost_follows_back', 'newcomer'])
  })

  it('finds lost followers (in older followers only)', () => {
    expect(keys(result.lostFollowers)).toEqual(['fan_leaves', 'mutual_leaves'])
  })

  it('finds new following (in newer following only)', () => {
    expect(keys(result.newFollowing)).toEqual(['brand_new_follow'])
  })

  it('finds unfollowed accounts (in older following only)', () => {
    expect(keys(result.unfollowed)).toEqual(['ghost_you_drop', 'mutual_you_drop'])
  })

  it('finds accounts newly not following back (were mutual, now only you follow them)', () => {
    expect(keys(result.newlyNotFollowingBack)).toEqual(['mutual_leaves'])
    // You unfollowed a mutual: that is "unfollowed", not "not following back".
    expect(keys(result.newlyNotFollowingBack)).not.toContain('mutual_you_drop')
  })

  it('finds accounts no longer not following back (now mutual)', () => {
    expect(keys(result.noLongerNotFollowingBack)).toEqual(['ghost_follows_back'])
    // Dropping a non-follower removes them from the list but they did not follow back.
    expect(keys(result.noLongerNotFollowingBack)).not.toContain('ghost_you_drop')
  })

  it('ignores username casing and unchanged accounts', () => {
    const everything = Object.values(result).flat().map((a) => a.username)
    expect(everything).not.toContain('case_user')
    expect(everything).not.toContain('mutual_stays')
    expect(everything).not.toContain('ghost_stays')
  })

  it('returns no changes for identical snapshots', () => {
    const same = compareSnapshots(older, { followers: [...older.followers], following: [...older.following] })
    expect(Object.values(same).every((list) => list.length === 0)).toBe(true)
  })

  it('handles empty snapshots', () => {
    const empty = { followers: [], following: [] }
    expect(Object.values(compareSnapshots(empty, empty)).every((list) => list.length === 0)).toBe(true)

    const fromEmpty = compareSnapshots(empty, newer)
    expect(fromEmpty.newFollowers).toHaveLength(5)
    expect(fromEmpty.newFollowing).toHaveLength(6)
    expect(fromEmpty.lostFollowers).toEqual([])
    expect(fromEmpty.newlyNotFollowingBack).toEqual([])
    expect(fromEmpty.noLongerNotFollowingBack).toEqual([])

    const toEmpty = compareSnapshots(older, empty)
    expect(toEmpty.lostFollowers).toHaveLength(5)
    expect(toEmpty.unfollowed).toHaveLength(7)
    expect(toEmpty.newlyNotFollowingBack).toEqual([])
  })

  it('never lists an account twice, even with duplicate input', () => {
    const dup = compareSnapshots(
      { followers: [], following: [acc('sample_x'), acc('SAMPLE_X')] },
      { followers: [acc('sample_x'), acc('Sample_X')], following: [acc('sample_x')] },
    )
    expect(keys(dup.newFollowers)).toEqual(['sample_x'])
    expect(keys(dup.noLongerNotFollowingBack)).toEqual(['sample_x'])
  })

  it('keeps the original display spelling', () => {
    const shownResult = compareSnapshots(
      { followers: [], following: [] },
      { followers: [acc('Sample.Display')], following: [] },
    )
    expect(shownResult.newFollowers[0]).toMatchObject({ username: 'sample.display', displayUsername: 'Sample.Display' })
  })
})

describe('summarizeComparisonMatches', () => {
  const emptyComparison = {
    newFollowers: [],
    lostFollowers: [],
    newFollowing: [],
    unfollowed: [],
    newlyNotFollowingBack: [],
    noLongerNotFollowingBack: [],
  }

  it('returns zero for empty results', () => {
    expect(summarizeComparisonMatches(emptyComparison)).toEqual({ uniqueAccounts: 0, categoryCount: 0 })
  })

  it('counts one account appearing in one category', () => {
    expect(
      summarizeComparisonMatches({
        ...emptyComparison,
        newFollowers: [acc('alpha_one')],
      }),
    ).toEqual({ uniqueAccounts: 1, categoryCount: 1 })
  })

  it('deduplicates accounts appearing across multiple categories and normalizes casing/prefix', () => {
    expect(
      summarizeComparisonMatches({
        ...emptyComparison,
        lostFollowers: [acc('pebble.olive')],
        newlyNotFollowingBack: [acc('  @PEBBLE.OLIVE ')],
      }),
    ).toEqual({ uniqueAccounts: 1, categoryCount: 2 })
  })

  it('counts multiple unique accounts across several categories accurately', () => {
    expect(
      summarizeComparisonMatches({
        ...emptyComparison,
        newFollowers: [acc('alpha'), acc('beta')],
        lostFollowers: [acc('gamma')],
        newlyNotFollowingBack: [acc('GAMMA'), acc('delta')],
      }),
    ).toEqual({ uniqueAccounts: 4, categoryCount: 3 })
  })
})
