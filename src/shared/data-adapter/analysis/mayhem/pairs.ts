import { PRIOR_GAMES, getDeviation, logit } from './statistics'
import { getAugmentStrength, toAugmentTier } from './tiers'
import type { MayhemAugmentPair, MayhemAugmentStat } from './types'

const MIN_GAMES = 1000
/** 超出两张各自影响之和的部分，对数几率 0.1 约等于 2.5% 胜率。 */
const MIN_SYNERGY = 0.1
const CORE_COUNT = 6

/**
 * 值得查询搭配的海克斯。来源只能按单张查询，而最强的搭配中总有一张本身就很强。
 */
export function getPairCores(stats: readonly MayhemAugmentStat[]) {
  return stats
    .filter(({ games }) => games >= MIN_GAMES)
    .toSorted((a, b) => getAugmentStrength(b) - getAugmentStrength(a))
    .slice(0, CORE_COUNT)
    .map(({ augmentId }) => augmentId)
}

/** 一起拿时达到 SSS，且明显强于分开拿的搭配，从强到弱。 */
export function pickStrongPairs(
  pairs: readonly MayhemAugmentPair[],
  stats: readonly MayhemAugmentStat[],
  baseWinRate: number
): MayhemAugmentPair[] {
  const strengths = new Map(stats.map((stat) => [stat.augmentId, getAugmentStrength(stat)]))
  const unique = new Map(pairs.map((pair) => [pair.augmentIds.toSorted().join(), pair]))

  return [...unique.values()]
    .filter(
      ({ augmentIds, games }) => games >= MIN_GAMES && augmentIds.every((id) => strengths.has(id))
    )
    .map((pair) => {
      const separate = pair.augmentIds.reduce((sum, id) => sum + strengths.get(id)!, 0)
      const synergy = getDeviation(
        pair.winRate,
        pair.games,
        logit(baseWinRate) + separate,
        PRIOR_GAMES.augmentPair
      )

      return { pair, synergy, total: separate + synergy }
    })
    .filter(({ synergy, total }) => synergy >= MIN_SYNERGY && toAugmentTier(total) === 'SSS')
    .toSorted((a, b) => b.total - a.total)
    .map(({ pair }) => pair)
}
