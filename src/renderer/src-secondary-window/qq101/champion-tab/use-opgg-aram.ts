import { useInstance } from '@renderer-shared/shards'
import { ChampionDataRenderer } from '@secondary-window/shards/champion-data'
import type { Qq101Section } from '@secondary-window/shards/champion-data/qq101/types'
import { useChampionDataStore } from '@secondary-window/shards/champion-data/store'
import type { OpggAramChampionDetails } from '@shared/types/opgg'
import { formatError } from '@shared/utils/errors'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'

/** 个位数场次没有参考价值，但至少保留最常见的一种。 */
const MIN_GAMES = 10
const MAX_ROWS = 4

/** 最多人用的在前。小样本的胜率不可靠，不参与排序。 */
export function pickCommonRows<T extends { play: number }>(rows: readonly T[]) {
  return rows
    .toSorted((a, b) => b.play - a.play)
    .filter(({ play }, index) => index === 0 || play >= MIN_GAMES)
    .slice(0, MAX_ROWS)
}

/** 加载 OP.GG 极地大乱斗的英雄数据，补充 101 没有的加点和出门装。championId 为 null 时不请求。 */
export function useOpggAram(championId: () => number | null) {
  const store = useChampionDataStore()
  const { opgg } = useInstance(ChampionDataRenderer).api

  const available = computed(() => store.sourceStates.opgg.canRequest)
  const section = shallowRef<Qq101Section<OpggAramChampionDetails>>({ status: 'loading' })

  let controller: AbortController | null = null

  const load = async () => {
    controller?.abort()

    const id = championId()
    if (id === null || !available.value) {
      return
    }

    controller = new AbortController()
    const { signal } = controller
    section.value = { status: 'loading' }

    try {
      const { data } = await opgg.getAramChampion('global', id, { tier: 'all', signal })
      if (!signal.aborted) {
        section.value = { status: 'ready', data: data.data }
      }
    } catch (error) {
      if (!signal.aborted) {
        section.value = { status: 'error', message: formatError(error) }
      }
    }
  }

  watch([championId, available], () => void load(), { immediate: true })

  onScopeDispose(() => controller?.abort())

  return { available, section, load }
}
