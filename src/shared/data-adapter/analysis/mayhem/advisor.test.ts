import { describe, expect, it } from 'vitest'

import {
  type MayhemAugmentQuery,
  type MayhemAugmentStat,
  adviseMayhemAugments,
  createOpggStrength,
  getAugmentStrength,
  pickStrongPairs,
  toAugmentTier
} from '.'
import { expectedMaximum } from './statistics'

const BASE = 0.5

function stat(
  augmentId: number,
  winRate: number,
  games = 100_000,
  rarity: MayhemAugmentStat['rarity'] = 'kGold'
): MayhemAugmentStat {
  return {
    augmentId,
    rarity,
    games,
    winRate,
    lift: winRate - BASE,
    rank: Math.round(1000 * (1 - winRate)),
    grade: 'A'
  }
}

function query(overrides: Partial<MayhemAugmentQuery>): MayhemAugmentQuery {
  return {
    stage: 4,
    candidates: [1, 2, 3],
    rerollable: [1, 2, 3],
    picked: [],
    seen: [],
    baseWinRate: BASE,
    overall: [stat(1, 0.55), stat(2, 0.52), stat(3, 0.48)],
    current: [],
    pairs: [],
    ...overrides
  }
}

function order(overrides: Partial<MayhemAugmentQuery>) {
  return adviseMayhemAugments(query(overrides)).ranking.map(({ augmentId }) => augmentId)
}

describe('mayhem augment advice', () => {
  it('ranks by strength, using the current stage only as far as its sample allows', () => {
    expect(order({})).toEqual([1, 2, 3])
    expect(order({ current: [stat(3, 0.7, 50_000)] })).toEqual([3, 1, 2])
    expect(order({ current: [stat(3, 0.7, 20)] })).toEqual([1, 2, 3])
  })

  it('does not let a tiny sample or missing data beat a proven augment', () => {
    const { ranking: advice } = adviseMayhemAugments(
      query({
        candidates: [1, 4, 99],
        overall: [stat(1, 0.55), stat(2, 0.52), stat(3, 0.48), stat(4, 1, 3)]
      })
    )

    expect(advice[0]).toMatchObject({ augmentId: 1, tier: 'SS' })
    expect(advice.find(({ augmentId }) => augmentId === 99)).toMatchObject({
      tier: null
    })
    expect(advice.every(({ total }) => Number.isFinite(total))).toBe(true)
  })

  it('raises the tier of a card that fits the picked augments', () => {
    const { ranking: synergy } = adviseMayhemAugments(
      query({ picked: [9], pairs: [{ augmentIds: [9, 2], games: 100_000, winRate: 0.65 }] })
    )

    expect(synergy[0]).toMatchObject({ augmentId: 2, tier: 'SSS' })
  })

  it('values a pick that enables a later combo until the last stage', () => {
    const overrides = {
      candidates: [1, 2],
      overall: [stat(1, 0.521), stat(2, 0.52), stat(5, 0.5), stat(6, 0.5), stat(7, 0.5)],
      pairs: [{ augmentIds: [2, 5] as [number, number], games: 100_000, winRate: 0.7 }]
    }

    expect(order({ ...overrides, stage: 1 })[0]).toBe(2)
    expect(order({ ...overrides, stage: 4 })[0]).toBe(1)
  })

  it('tiers augments around the champion average, ignoring wins from tiny samples', () => {
    const tier = (winRate: number, games?: number) =>
      toAugmentTier(getAugmentStrength(stat(1, winRate, games)))

    expect([0.58, 0.54, 0.52, 0.5, 0.49, 0.4].map((rate) => tier(rate))).toEqual([
      'SSS',
      'SS',
      'S',
      'A',
      'B',
      'C'
    ])
    expect(tier(1, 3)).toBe('A')
  })

  it('finds pairs that are much stronger together than apart', () => {
    const stats = [stat(1, 0.56), stat(2, 0.5), stat(3, 0.56), stat(4, 0.49)]
    const pairs = [
      { augmentIds: [1, 2] as [number, number], games: 50_000, winRate: 0.78 },
      // 从另一张查到的同一对。
      { augmentIds: [2, 1] as [number, number], games: 50_000, winRate: 0.78 },
      // 两张都强，但放在一起没有额外收益。
      { augmentIds: [1, 3] as [number, number], games: 50_000, winRate: 0.62 },
      { augmentIds: [1, 4] as [number, number], games: 400, winRate: 0.9 }
    ]

    expect(
      pickStrongPairs(pairs, stats, BASE).map(({ augmentIds }) => augmentIds.toSorted())
    ).toEqual([[1, 2]])
  })

  it('tiers OP.GG augments by performance rather than popularity', () => {
    const common = { performance: 80, popular: 50 }
    const popularButWeak = { performance: 78, popular: 5 }
    const nicheButStrong = { performance: 93, popular: 0.5 }
    const barelyPicked = { performance: 100, popular: 0.01 }
    const strength = createOpggStrength([common, popularButWeak, nicheButStrong, barelyPicked])

    expect(
      [common, popularButWeak, nicheButStrong, barelyPicked].map((row) =>
        toAugmentTier(strength(row))
      )
    ).toEqual(['A', 'B', 'SSS', 'S'])
  })

  it('computes the exact expected best of a draw', () => {
    // 六种等可能的两两组合：4, 4, 4, 3, 3, 2。
    expect(expectedMaximum([1, 2, 3, 4], 2)).toBeCloseTo(20 / 6)
    expect(expectedMaximum([1, 2], 3)).toBe(2)
    expect(expectedMaximum([], 3)).toBeNull()
  })
})

describe('mayhem reroll advice', () => {
  const pool = [stat(5, 0.64), stat(6, 0.5), stat(7, 0.45), stat(8, 0.44)]
  const reroll = (hand: MayhemAugmentStat[], rerollable = hand.map(({ augmentId }) => augmentId)) =>
    adviseMayhemAugments(
      query({
        candidates: hand.map(({ augmentId }) => augmentId),
        rerollable,
        overall: [...hand, ...pool, stat(9, 0.9, 100_000, 'kPrismatic')]
      })
    ).reroll

  it('rerolls the weaker cards while the best one stays as a fallback', () => {
    const advice = reroll([stat(1, 0.6), stat(2, 0.5), stat(3, 0.48)])

    expect(advice).toMatchObject({ augmentIds: [2, 3], risky: false, targets: [5] })
    // 四张里只有一张更好，抽两张不重复的卡。
    expect(advice.improveChance).toBeCloseTo(0.5)
  })

  it('leaves out cards already seen this game', () => {
    const overall = [stat(1, 0.6), stat(2, 0.5), stat(3, 0.48), ...pool]

    expect(adviseMayhemAugments(query({ overall, seen: [5] })).reroll.targets).toEqual([])
  })

  it('picks right away when nothing in the pool is better or no reroll is left', () => {
    expect(reroll([stat(1, 0.7), stat(2, 0.5), stat(3, 0.48)]).augmentIds).toEqual([])
    expect(reroll([stat(1, 0.6), stat(2, 0.5)], []).augmentIds).toEqual([])
  })

  it('gives up the best card only when the expected result is better', () => {
    expect(reroll([stat(1, 0.46), stat(2, 0.45)], [1])).toMatchObject({
      augmentIds: [1],
      risky: true
    })
    expect(reroll([stat(1, 0.6), stat(2, 0.45)], [1]).augmentIds).toEqual([])
  })
})
