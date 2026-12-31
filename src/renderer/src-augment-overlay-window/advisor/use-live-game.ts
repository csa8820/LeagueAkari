import { useInstance } from '@renderer-shared/shards'
import { GameClientRenderer } from '@renderer-shared/shards/game-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import type { PlayerList } from '@shared/types/game-client'
import { riotId } from '@shared/utils/name'
import { useTimeoutPoll } from '@vueuse/core'
import { type MaybeRefOrGetter, computed, shallowRef, toValue, watch } from 'vue'

import { readMayhemLiveGame } from './live-game'

const POLL_INTERVAL = 2000

export function useMayhemLiveGame(
  enabled: MaybeRefOrGetter<boolean>,
  championId: MaybeRefOrGetter<number>
) {
  const client = useLeagueClientStore()
  const gameClient = useInstance(GameClientRenderer)
  const players = shallowRef<PlayerList[] | null>(null)

  const poll = useTimeoutPoll(
    async () => {
      const next = await gameClient.getLivePlayers()

      // 短暂读取失败时保留上一次结果，离开对局时统一清空。
      if (next && toValue(enabled)) {
        players.value = next
      }
    },
    POLL_INTERVAL,
    { immediate: false, immediateCallback: true }
  )

  watch(
    () => toValue(enabled),
    (active) => {
      if (active) {
        poll.resume()
      } else {
        poll.pause()
        players.value = null
      }
    },
    { immediate: true }
  )

  return computed(() =>
    players.value
      ? readMayhemLiveGame(
          players.value,
          { riotId: riotId(client.summoner.me), championId: toValue(championId) },
          client.gameData.champions
        )
      : null
  )
}
