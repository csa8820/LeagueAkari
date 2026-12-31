import { AugmentEffects, AugmentSynergies } from './augment-effects'
import { adviseReroll } from './reroll'
import { expectedMaximum } from './statistics'
import { toAugmentTier } from './tiers'
import type { MayhemAugmentQuery, MayhemAugmentResult } from './types'

const LAST_STAGE = 4
const CHOICES_PER_STAGE = 3

/**
 * 为当前候选海克斯排序。
 *
 * 当前收益按贪心累加，再向后看一轮：下一轮的抽取权重没有公开，假设各稀有度机会均等，
 * 同稀有度内等概率。
 */
export function adviseMayhemAugments(query: MayhemAugmentQuery): MayhemAugmentResult {
  const { candidates, rerollable, picked, stage } = query
  const effects = new AugmentEffects(query.overall)
  const synergies = new AugmentSynergies(query.pairs, effects, query.baseWinRate)
  const overall = new Map(query.overall.map((stat) => [stat.augmentId, stat]))
  const current = new Map(query.current.map((stat) => [stat.augmentId, stat]))

  const evaluate = (augmentId: number) =>
    picked.reduce(
      (sum, id) => sum + synergies.get(augmentId, id),
      effects.atStage(augmentId, current.get(augmentId))
    )

  const unavailable = new Set([...candidates, ...picked, ...query.seen])
  const pool = query.overall.filter((stat) => !unavailable.has(stat.augmentId))
  const poolByRarity = Map.groupBy(pool, (stat) => stat.rarity)
  const rarities = [...poolByRarity.keys()].filter((rarity) => rarity !== null)

  // 只保留候选带来的增量，各候选共有的后续收益不参与比较。
  const getPotential = (candidate: number) => {
    if (stage >= LAST_STAGE || rarities.length === 0) {
      return 0
    }

    const gains = rarities.map((rarity) => {
      const values = poolByRarity.get(rarity)!.map(({ augmentId }) => {
        const value = picked.reduce(
          (sum, id) => sum + synergies.get(augmentId, id),
          effects.overall(augmentId)
        )

        return { value, withCandidate: value + synergies.get(augmentId, candidate) }
      })

      return (
        expectedMaximum(
          values.map((item) => item.withCandidate),
          CHOICES_PER_STAGE
        )! -
        expectedMaximum(
          values.map((item) => item.value),
          CHOICES_PER_STAGE
        )!
      )
    })

    return gains.reduce((sum, gain) => sum + gain, 0) / gains.length
  }

  const ranking = candidates
    .map((augmentId) => {
      const total = evaluate(augmentId) + getPotential(augmentId)

      return { augmentId, total, tier: overall.has(augmentId) ? toAugmentTier(total) : null }
    })
    .toSorted((a, b) => b.total - a.total)

  // 后续搭配只对候选加载了数据，比较重随时两边都不计入。
  const reroll = adviseReroll(
    ranking.map(({ augmentId }) => ({
      augmentId,
      value: evaluate(augmentId),
      pool: rerollable.includes(augmentId)
        ? (poolByRarity.get(overall.get(augmentId)?.rarity ?? null) ?? [])
        : []
    })),
    evaluate
  )

  return { ranking, reroll }
}
