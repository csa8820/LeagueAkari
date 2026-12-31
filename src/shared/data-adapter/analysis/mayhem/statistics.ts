/**
 * 收缩强度，单位为场次。样本量等于该值时，观测与先验各占一半。
 * 用 24 个不同热度英雄的 16.23 数据预测 16.24，取误差最小的量级。
 */
export const PRIOR_GAMES = {
  augment: 150,
  stage: 300,
  item: 150,
  augmentPair: 2000
} as const

export function logit(rate: number) {
  const bounded = Math.min(Math.max(rate, 0.001), 0.999)

  return Math.log(bounded / (1 - bounded))
}

/**
 * 观测胜率相对预期的偏离，以对数几率表示。样本越少越接近 0。
 * 先在胜率上收缩再转换，避免极少场次的 0% 或 100% 被对数几率放大。
 */
export function getDeviation(
  winRate: number,
  games: number,
  expectedLogit: number,
  priorGames: number
) {
  const expected = 1 / (1 + Math.exp(-expectedLogit))
  const shrunk = (winRate * games + expected * priorGames) / (games + priorGames)

  return logit(shrunk) - expectedLogit
}

/** 从 values 中等概率、不放回地抽取 draws 个，返回最大值的期望。 */
export function expectedMaximum(values: readonly number[], draws: number) {
  if (values.length === 0) {
    return null
  }

  const sorted = values.toSorted((a, b) => b - a)
  const count = Math.min(draws, sorted.length)

  let expected = 0
  // 前面更大的值都没有被抽中的概率。
  let missed = 1

  for (let i = 0; i < sorted.length && missed > 0; i++) {
    const hit = count / (sorted.length - i)
    expected += missed * Math.min(hit, 1) * sorted[i]
    missed *= Math.max(1 - hit, 0)
  }

  return expected
}
