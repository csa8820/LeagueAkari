import { PRIOR_GAMES, getDeviation, logit } from './statistics'
import type { MayhemAugmentPair, MayhemAugmentStat } from './types'

function observedEffect(stat: MayhemAugmentStat) {
  return logit(stat.winRate) - logit(stat.winRate - stat.lift)
}

function shrunkEffect(stat: MayhemAugmentStat, prior: number, priorGames: number) {
  const expected = logit(stat.winRate - stat.lift) + prior

  return prior + getDeviation(stat.winRate, stat.games, expected, priorGames)
}

/** 单个海克斯对胜负的影响，以对数几率表示。 */
export class AugmentEffects {
  private readonly _overall = new Map<number, number>()
  private readonly _prior: number

  constructor(overall: readonly MayhemAugmentStat[]) {
    // 普通海克斯略低于基准，以均值为先验可以避免缺少数据的海克斯反而占优。
    const reliable = overall.filter((stat) => stat.games >= PRIOR_GAMES.augment)
    this._prior =
      reliable.length === 0
        ? 0
        : reliable.reduce((sum, stat) => sum + observedEffect(stat), 0) / reliable.length

    for (const stat of overall) {
      this._overall.set(stat.augmentId, shrunkEffect(stat, this._prior, PRIOR_GAMES.augment))
    }
  }

  overall(augmentId: number) {
    return this._overall.get(augmentId) ?? this._prior
  }

  /** 轮次样本不足时回退到全轮次结果。 */
  atStage(augmentId: number, stat: MayhemAugmentStat | undefined) {
    const overall = this.overall(augmentId)

    return stat ? shrunkEffect(stat, overall, PRIOR_GAMES.stage) : overall
  }
}

/** 两个海克斯同时出现时，超出各自影响之和的部分。 */
export class AugmentSynergies {
  private readonly _values = new Map<string, number>()

  constructor(pairs: readonly MayhemAugmentPair[], effects: AugmentEffects, baseWinRate: number) {
    for (const { augmentIds, games, winRate } of pairs) {
      const [first, second] = augmentIds
      const expected = logit(baseWinRate) + effects.overall(first) + effects.overall(second)

      this._values.set(
        this._key(first, second),
        getDeviation(winRate, games, expected, PRIOR_GAMES.augmentPair)
      )
    }
  }

  get(first: number, second: number) {
    return this._values.get(this._key(first, second)) ?? 0
  }

  private _key(first: number, second: number) {
    return first < second ? `${first}:${second}` : `${second}:${first}`
  }
}
