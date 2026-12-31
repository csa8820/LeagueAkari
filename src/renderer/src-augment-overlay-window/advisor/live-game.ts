import type { PlayerList } from '@shared/types/game-client'
import type { ChampionSimple } from '@shared/types/league-client/game-data'

const RAW_CHAMPION_NAME_PREFIX = 'game_character_displayname_'

export interface MayhemLiveGame {
  championId: number
  level: number
}

/** 从对局玩家列表中读取自己的英雄和等级。 */
export function readMayhemLiveGame(
  players: readonly PlayerList[],
  self: { riotId: string; championId: number },
  champions: Readonly<Record<number, ChampionSimple>>
): MayhemLiveGame | null {
  const byAlias = new Map(
    Object.values(champions).map((champion) => [champion.alias.toLowerCase(), champion.id])
  )

  const getChampionId = (player: PlayerList) =>
    byAlias.get(player.rawChampionName.replace(RAW_CHAMPION_NAME_PREFIX, '').toLowerCase())

  // 大乱斗允许双方出现相同英雄，只有找不到 Riot ID 时才按英雄匹配。
  const own =
    players.find((player) => player.riotId === self.riotId) ??
    players.find((player) => getChampionId(player) === self.championId)

  return own ? { championId: getChampionId(own) ?? self.championId, level: own.level } : null
}
