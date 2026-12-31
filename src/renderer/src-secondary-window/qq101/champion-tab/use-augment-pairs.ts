import { useInstance } from '@renderer-shared/shards'
import { ChampionDataRenderer } from '@secondary-window/shards/champion-data'
import {
  type MayhemAugmentPair,
  getPairCores,
  pickStrongPairs
} from '@shared/data-adapter/analysis/mayhem'
import { Qq101DataSource } from '@shared/data-sources/qq101'
import { onScopeDispose, shallowRef, watch } from 'vue'

export interface AugmentPairsQuery {
  patch: string
  championId: number
  baseWinRate: number
}

/** 加载英雄最强的海克斯搭配。加载中为 null，没有或加载失败时为空。 */
export function useAugmentPairs(query: () => AugmentPairsQuery | null) {
  const { mayhem } = new Qq101DataSource(useInstance(ChampionDataRenderer).api.qq101)
  const pairs = shallowRef<MayhemAugmentPair[] | null>(null)

  let controller: AbortController | null = null

  const load = async (
    { patch, championId, baseWinRate }: AugmentPairsQuery,
    signal: AbortSignal
  ) => {
    // 搭配不分轮次，不能使用页面上按轮次筛选过的统计。
    const stats = await mayhem.heroAugments(patch, championId, signal)
    const results = await Promise.allSettled(
      getPairCores(stats).map(async (id) =>
        (await mayhem.relatives(patch, id, signal, championId)).map(
          ({ augmentId, games, winRate }): MayhemAugmentPair => ({
            augmentIds: [id, augmentId],
            games,
            winRate
          })
        )
      )
    )

    return pickStrongPairs(
      results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])),
      stats,
      baseWinRate
    )
  }

  watch(
    query,
    async (value, previous) => {
      if (value && previous && JSON.stringify(value) === JSON.stringify(previous)) {
        return
      }

      controller?.abort()
      pairs.value = null

      if (!value) {
        return
      }

      controller = new AbortController()
      const { signal } = controller
      const result = await load(value, signal).catch(() => [])

      if (!signal.aborted) {
        pairs.value = result
      }
    },
    { immediate: true }
  )

  onScopeDispose(() => controller?.abort())

  return pairs
}
