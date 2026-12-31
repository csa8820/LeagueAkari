import type { MayhemAugmentStat, MayhemRerollAdvice } from './types'

/** 约等于 0.5% 胜率，低于该值不值得放弃手中最好的卡。 */
const MIN_RISKY_GAIN = 0.02
const TARGET_COUNT = 3

interface RerollCard {
  augmentId: number
  value: number
  /** 重随可能得到的卡，不能重随时为空。 */
  pool: readonly MayhemAugmentStat[]
}

/**
 * 每张卡单独重随一次，因此先重随较差的卡，首选留作保底；
 * 只剩首选可以重随时，再比较放弃它的期望收益。抽取权重没有公开，按同稀有度等概率计算。
 */
export function adviseReroll(
  cards: readonly RerollCard[],
  evaluate: (augmentId: number) => number
): MayhemRerollAdvice {
  const keep = { augmentIds: [], risky: false, improveChance: 0, targets: [] }
  if (cards.length < 2) {
    return keep
  }

  const [best, ...others] = cards.toSorted((a, b) => b.value - a.value)
  const free = others.filter(({ pool }) => pool.length > 0)
  const rerolled = free.length > 0 ? free : best.pool.length > 0 ? [best] : []
  if (rerolled.length === 0) {
    return keep
  }

  const values = new Map(
    rerolled.flatMap(({ pool }) =>
      pool.map(({ augmentId }) => [augmentId, evaluate(augmentId)] as const)
    )
  )

  const isBetter = ({ augmentId }: MayhemAugmentStat) => values.get(augmentId)! > best.value
  if (![...values.values()].some((value) => value > best.value)) {
    return keep
  }

  const risky = free.length === 0
  if (risky) {
    const fallback = others[0].value
    const expected =
      best.pool.reduce(
        (sum, { augmentId }) => sum + Math.max(values.get(augmentId)!, fallback),
        0
      ) / best.pool.length

    if (expected - best.value < MIN_RISKY_GAIN) {
      return keep
    }
  }

  // 同一奖池的多次重随不会得到相同的卡。
  let missChance = 1
  for (const [pool, group] of Map.groupBy(rerolled, (card) => card.pool)) {
    const worse = pool.filter((stat) => !isBetter(stat)).length
    for (let i = 0; i < group.length && i < pool.length; i++) {
      missChance *= Math.max(worse - i, 0) / (pool.length - i)
    }
  }

  return {
    augmentIds: rerolled.map(({ augmentId }) => augmentId),
    risky,
    improveChance: 1 - missChance,
    targets: [...values]
      .filter(([, value]) => value > best.value)
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, TARGET_COUNT)
      .map(([augmentId]) => augmentId)
  }
}
