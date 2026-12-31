import type { MayhemRarity } from '@shared/data-adapter/qq101/mayhem'

import type { AugmentTier } from './tiers'

export type MayhemAugmentRarity = Exclude<MayhemRarity, 'all'>

/** 某英雄携带单个海克斯的统计。胜率与 lift 均为比例值，winRate - lift 是该口径的基准胜率。 */
export interface MayhemAugmentStat {
  augmentId: number
  rarity: MayhemAugmentRarity | null
  games: number
  winRate: number
  lift: number
  /** 在同一份统计中的名次，数值越小越好。 */
  rank: number
  /** 来源给出的 S 到 D 评级。 */
  grade: string
}

/** 某英雄同时携带两个海克斯的统计，两个 ID 不分先后。 */
export interface MayhemAugmentPair {
  augmentIds: [number, number]
  games: number
  winRate: number
}

export interface MayhemAugmentAdvice {
  augmentId: number
  /** 相对平均水平的对数几率总增量，不是预测胜率。 */
  total: number
  /** 该英雄没有这张海克斯的统计时为 null。 */
  tier: AugmentTier | null
}

export interface MayhemRerollAdvice {
  /** 应当重随的卡。空数组表示直接选择首选。 */
  augmentIds: number[]
  /** 手中最好的卡也要放弃。false 时首选始终保留，重随没有损失。 */
  risky: boolean
  /** 重随后出现比当前首选更好的卡的概率。 */
  improveChance: number
  /** 可能随到的更优选择，从好到差。 */
  targets: number[]
}

export interface MayhemAugmentResult {
  ranking: MayhemAugmentAdvice[]
  reroll: MayhemRerollAdvice
}

export interface MayhemAugmentQuery {
  /** 当前是第几轮，从 1 开始。 */
  stage: number
  candidates: readonly number[]
  /** 候选中仍可重随的卡，每张只能重随一次。 */
  rerollable: readonly number[]
  picked: readonly number[]
  /** 之前出现过的卡，本局不会再次出现。 */
  seen: readonly number[]
  baseWinRate: number
  /** 全部轮次汇总的统计。 */
  overall: readonly MayhemAugmentStat[]
  /** 仅当前轮次的统计。 */
  current: readonly MayhemAugmentStat[]
  pairs: readonly MayhemAugmentPair[]
}
