import { useInstance } from '@renderer-shared/shards'
import { AkariProtocolRenderer } from '@renderer-shared/shards/akari-protocol'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  type MayhemAugmentResult,
  adviseMayhemAugments
} from '@shared/data-adapter/analysis/mayhem'
import { Qq101DataSource } from '@shared/data-sources/qq101'
import { Qq101HttpApiAxiosHelper } from '@shared/http-api-axios-helper/qq101'
import axios from 'axios'
import { computed, ref, watch } from 'vue'

import { trackHand } from './hand'
import { countUnlockedRounds } from './rounds'
import { useKeyedRequests } from './use-keyed-requests'
import { useMayhemLiveGame } from './use-live-game'

const LAST_ROUND = 4
/** 新版本刚发布时可能还没有数据。 */
const MAX_PATCHES = 3
const RETRY_INTERVAL = 15_000

const EMPTY_RESULT: MayhemAugmentResult = {
  ranking: [],
  reroll: { augmentIds: [], risky: false, improveChance: 0, targets: [] }
}

function useQq101DataSource() {
  const protocol = useInstance(AkariProtocolRenderer)
  const http = axios.create({ baseURL: 'akari://qq101', adapter: 'fetch' })
  protocol.installProxyRequestCancellation(http)

  return new Qq101DataSource(new Qq101HttpApiAxiosHelper(http))
}

/** 根据识别到的卡片给出推荐，并记录本局已经选过的海克斯。 */
export function useMayhemAdvisor() {
  const source = useQq101DataSource()
  const { mayhem } = source
  const client = useLeagueClientStore()

  const completedRounds = ref(0)
  const candidates = ref<number[]>([])
  const rerollable = ref<number[]>([])
  const picked = ref<number[]>([])
  const seen = ref<number[]>([])

  const session = computed(() => client.gameflow.session)
  const inGame = computed(
    () =>
      session.value?.gameData.queue.gameMode === 'KIWI' && client.gameflow.phase === 'InProgress'
  )

  const assignedChampionId = computed(() => {
    const { teamOne = [], teamTwo = [] } = session.value?.gameData ?? {}
    const own = [...teamOne, ...teamTwo].find(
      (player) => player.puuid === client.summoner.me?.puuid
    )

    return own?.championId ?? 0
  })

  const live = useMayhemLiveGame(inGame, assignedChampionId)
  const championId = computed(() => live.value?.championId ?? assignedChampionId.value)

  let lastPick: { augmentId: number; candidates: number[] } | null = null

  const unlockedRounds = computed(() => (live.value ? countUnlockedRounds(live.value.level) : null))
  const stage = computed(() => Math.min(completedRounds.value + 1, LAST_ROUND))

  /** 有待选的轮次时返回已开放的轮次数。加载画面读不到等级，此时不必等待。 */
  const pendingRound = computed(() =>
    unlockedRounds.value !== null && completedRounds.value < unlockedRounds.value
      ? unlockedRounds.value
      : null
  )

  // 对局中途启动时，之前的轮次多半已经选过。
  watch(unlockedRounds, (rounds, previous) => {
    if (rounds !== null && previous === null && completedRounds.value === 0) {
      completedRounds.value = Math.max(rounds - 1, 0)
    }
  })

  const resolvePatch = async (signal: AbortSignal) => {
    const patches = (await source.getPatches({ signal }))
      .map(({ name }) => name)
      .filter((name) => /^\d{1,2}\.\d{1,2}$/.test(name))

    for (const patch of patches.slice(0, MAX_PATCHES)) {
      if ((await mayhem.champions(patch, signal)).length > 0) {
        return patch
      }
    }

    throw new Error('No ARAM Mayhem statistics available')
  }

  const champion = useKeyedRequests(
    'champion',
    () => (championId.value > 0 ? [championId.value] : []),
    async (id, signal) => {
      const patch = await resolvePatch(signal)
      const [summary, overall, catalog] = await Promise.all([
        mayhem.summary('champion', patch, id, signal),
        mayhem.heroAugments(patch, id, signal),
        mayhem.augments(patch, signal, 'all')
      ])

      return {
        patch,
        championId: id,
        baseWinRate: summary.at(0)?.winRate ?? 0.5,
        overall,
        augmentIds: catalog.map((augment) => augment.id)
      }
    }
  )

  const data = computed(() => champion.get(championId.value))
  const scope = computed(() => data.value && `${data.value.patch}:${data.value.championId}`)

  const stages = useKeyedRequests(
    scope,
    () => [stage.value],
    (id, signal) => mayhem.heroAugments(data.value!.patch, data.value!.championId, signal, id)
  )

  const relatives = useKeyedRequests(
    scope,
    () => [...picked.value, ...candidates.value],
    (id, signal) => mayhem.relatives(data.value!.patch, id, signal, data.value!.championId)
  )

  const requests = [champion, stages, relatives]

  watch(
    () => requests.some((request) => request.failed.value),
    (failed, _, onCleanup) => {
      if (failed) {
        const timer = window.setInterval(
          () => requests.forEach((request) => request.retry()),
          RETRY_INTERVAL
        )
        onCleanup(() => window.clearInterval(timer))
      }
    }
  )

  const advice = computed(() => {
    if (!data.value || candidates.value.length === 0) {
      return EMPTY_RESULT
    }

    return adviseMayhemAugments({
      stage: stage.value,
      candidates: candidates.value,
      rerollable: rerollable.value,
      picked: picked.value,
      seen: seen.value,
      baseWinRate: data.value.baseWinRate,
      overall: data.value.overall,
      current: stages.get(stage.value) ?? [],
      pairs: [...picked.value, ...candidates.value].flatMap((id) =>
        (relatives.get(id) ?? []).map(({ augmentId, games, winRate }) => ({
          augmentIds: [id, augmentId] as [number, number],
          games,
          winRate
        }))
      )
    })
  })

  const finishRound = () => {
    candidates.value = []
    rerollable.value = []
    completedRounds.value = Math.min(completedRounds.value + 1, LAST_ROUND)
  }

  const applyRecognized = (ids: number[], canReroll: number[]) => {
    // 判定选定后同一组再次出现，说明只是暂时隐藏。
    if (lastPick && ids.some((id) => lastPick!.candidates.includes(id))) {
      const { augmentId } = lastPick
      picked.value = picked.value.filter((id) => id !== augmentId)
      completedRounds.value--
      lastPick = null
    }

    // 上一轮没能判定选了哪张就出现了全新的一组。
    if (candidates.value.length > 0 && !ids.some((id) => candidates.value.includes(id))) {
      finishRound()
    }

    candidates.value = [...trackHand(candidates.value, ids)]
    rerollable.value = canReroll
    seen.value = [...new Set([...seen.value, ...ids])]
  }

  const applyPicked = (id: number) => {
    lastPick = { augmentId: id, candidates: candidates.value }
    picked.value = [...picked.value, id]
    finishRound()
  }

  return {
    inGame,
    augmentIds: computed(() => data.value?.augmentIds ?? []),
    advice,
    pendingRound,
    applyRecognized,
    applyPicked
  }
}
