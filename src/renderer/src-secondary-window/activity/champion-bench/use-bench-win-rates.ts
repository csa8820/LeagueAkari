import { useInstance } from '@renderer-shared/shards'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { ChampionDataRenderer } from '@secondary-window/shards/champion-data'
import { Qq101ChampionDataLoader } from '@secondary-window/shards/champion-data/qq101/data-loader'
import { useChampionDataStore } from '@secondary-window/shards/champion-data/store'
import { Qq101DataSource } from '@shared/data-sources/qq101'
import { formatError } from '@shared/utils/errors'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'

const RETRY_INTERVAL = 5000

const BENCH_MODES = { KIWI: 'aram_mayhem', ARAM: 'aram' } as const

/** 当前模式下各英雄的胜率，来自 QQ101。加载中为空，没有该模式的数据时为 null。 */
export function useBenchWinRates() {
  const lcs = useLeagueClientStore()
  const store = useChampionDataStore()
  const logger = useInstance(LoggerRenderer)
  const source = new Qq101DataSource(useInstance(ChampionDataRenderer).api.qq101)
  const loader = new Qq101ChampionDataLoader(source)

  const winRates = shallowRef<ReadonlyMap<number, number> | null>(null)

  const mode = computed(() => {
    if (!lcs.champSelect.session?.benchEnabled || !store.sourceStates.qq101.canRequest) {
      return null
    }

    const gameMode = lcs.gameflow.session?.gameData.queue.gameMode
    return gameMode === 'KIWI' || gameMode === 'ARAM' ? BENCH_MODES[gameMode] : null
  })

  const load = async (target: NonNullable<typeof mode.value>, signal: AbortSignal) => {
    if (target === 'aram_mayhem') {
      const { patch } = await loader.resolveMayhemPatch(signal)
      const champions = await source.mayhem.champions(patch, signal)

      return new Map(champions.map(({ id, winRate }) => [id, winRate]))
    }

    const overview = await loader.loadOverview(
      { mode: target, patch: null, position: 'all', tier: 0 },
      signal
    )

    return new Map(
      overview.mode === 'aram'
        ? overview.data.champions.map(({ championId, winRate }) => [championId, winRate])
        : []
    )
  }

  let controller: AbortController | null = null
  let retryTimer = 0

  const cancel = () => {
    controller?.abort()
    window.clearTimeout(retryTimer)
  }

  const refresh = async (target: NonNullable<typeof mode.value>) => {
    controller = new AbortController()
    const { signal } = controller

    try {
      const result = await load(target, signal)
      if (!signal.aborted) {
        winRates.value = result.size ? result : null
      }
    } catch (error) {
      if (!signal.aborted) {
        logger.warn('champion-bench', 'Failed to load champion win rates', formatError(error))
        retryTimer = window.setTimeout(() => void refresh(target), RETRY_INTERVAL)
      }
    }
  }

  watch(
    mode,
    (target) => {
      cancel()
      winRates.value = target && new Map()

      if (target) {
        void refresh(target)
      }
    },
    { immediate: true }
  )

  onScopeDispose(cancel)

  return winRates
}
