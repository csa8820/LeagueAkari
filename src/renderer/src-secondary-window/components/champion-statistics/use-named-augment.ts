import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'

/** 游戏数据中有几张名字留空的占位海克斯，玩家不会见到。未连接客户端时无从判断，视为正常。 */
export function useNamedAugment() {
  const { gameData } = useLeagueClientStore()

  return (augmentId: number) => gameData.augments[augmentId]?.nameTRA.trim() !== ''
}
