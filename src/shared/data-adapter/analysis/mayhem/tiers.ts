import { PRIOR_GAMES, getDeviation, logit } from './statistics'
import type { MayhemAugmentStat } from './types'

export const AUGMENT_TIERS = ['SSS', 'SS', 'S', 'A', 'B', 'C'] as const

export type AugmentTier = (typeof AUGMENT_TIERS)[number]

/**
 * 各档的下限，单位为对数几率增量，0.04 约等于 1% 胜率。
 * A 及以上高于英雄自身的平均胜率。按 16.24 的数据，每个英雄通常只有一两张 SSS，近半数落在 C。
 */
const TIER_FLOORS: readonly [AugmentTier, number][] = [
  ['SSS', 0.25],
  ['SS', 0.15],
  ['S', 0.07],
  ['A', 0],
  ['B', -0.08]
]

export function toAugmentTier(total: number): AugmentTier {
  return TIER_FLOORS.find(([, floor]) => total >= floor)?.[0] ?? 'C'
}

/** 单张海克斯相对英雄平均胜率的影响，样本越少越接近 0。 */
export function getAugmentStrength({
  winRate,
  lift,
  games
}: Pick<MayhemAugmentStat, 'winRate' | 'lift' | 'games'>) {
  return getDeviation(winRate, games, logit(winRate - lift), PRIOR_GAMES.augment)
}

/** 以选取份额表示，单位为百分比。来源精确到 0.01，过低时强度分波动很大。 */
const OPGG_PRIOR_POPULARITY = 0.05
/** 强度分与胜率成正比，胜率在 50% 附近时，相对变化的两倍约等于对数几率增量。 */
const OPGG_STRENGTH_SCALE = 2

/**
 * 将 OP.GG 的强度分换算为与 getAugmentStrength 相同的尺度。
 * 来源自带的档位主要反映热度，不能用来比较强弱。
 */
export function createOpggStrength(stats: readonly { performance: number; popular: number }[]) {
  const total = stats.reduce((sum, { popular }) => sum + popular, 0)
  const average = stats.reduce((sum, stat) => sum + stat.performance * stat.popular, 0) / total

  return ({ performance, popular }: { performance: number; popular: number }) =>
    (performance / average - 1) *
    OPGG_STRENGTH_SCALE *
    (popular / (popular + OPGG_PRIOR_POPULARITY))
}
