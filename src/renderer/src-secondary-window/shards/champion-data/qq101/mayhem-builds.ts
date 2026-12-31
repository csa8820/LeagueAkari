import {
  type MayhemItemInfo,
  completeMayhemBuild,
  pickMayhemBoots
} from '@shared/data-adapter/analysis/mayhem'

import type { MayhemView } from './types'

type ChampionSections = Extract<MayhemView, { kind: 'champion' }>['sections']

/** 将三件套补成完整的六件，最多人用的在前。胜率和选取率仍只属于三件套。 */
export function getMayhemBuilds(
  { combos, heroItems, summary }: ChampionSections,
  catalog: Readonly<Record<number, MayhemItemInfo | undefined>>
) {
  if (combos.status !== 'ready') {
    return []
  }

  const items = heroItems.status === 'ready' ? heroItems.data : []
  const baseWinRate = (summary.status === 'ready' && summary.data.at(0)?.winRate) || 0.5
  const boots = pickMayhemBoots(
    combos.data.boots.map(({ ids, games, winRate }) => ({ itemId: ids[0], games, winRate })),
    baseWinRate
  )

  return combos.data.core
    .toSorted((a, b) => b.pickRate - a.pickRate)
    .map(({ ids, pickRate, winRate }) => ({
      ...completeMayhemBuild({ core: ids, items, baseWinRate, catalog }),
      boots,
      pickRate,
      winRate
    }))
}

export type MayhemBuild = ReturnType<typeof getMayhemBuilds>[number]
