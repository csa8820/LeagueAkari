import type { PlayerList } from '@shared/types/game-client'
import type { ChampionSimple } from '@shared/types/league-client/game-data'
import { describe, expect, it } from 'vitest'

import { readMayhemLiveGame } from './live-game'

const champions = {
  157: { id: 157, alias: 'Yasuo' },
  54: { id: 54, alias: 'Malphite' }
} as unknown as Record<number, ChampionSimple>

function player(riotId: string, alias: string, level: number) {
  return { riotId, level, rawChampionName: `game_character_displayname_${alias}` } as PlayerList
}

describe('mayhem live game', () => {
  it('uses the Riot ID to tell mirrored champions apart', () => {
    const players = [player('Enemy#1', 'Yasuo', 5), player('Me#1', 'Yasuo', 3)]

    expect(readMayhemLiveGame(players, { riotId: 'Me#1', championId: 157 }, champions)).toEqual({
      championId: 157,
      level: 3
    })
  })

  it('prefers the champion in game and falls back to matching by champion', () => {
    const players = [player('Me#1', 'Malphite', 4), player('', 'Yasuo', 3)]

    expect(
      readMayhemLiveGame(players, { riotId: 'Me#1', championId: 157 }, champions)
    ).toMatchObject({ championId: 54 })
    expect(
      readMayhemLiveGame(players, { riotId: 'Other#1', championId: 157 }, champions)
    ).toMatchObject({ level: 3 })
    expect(readMayhemLiveGame(players, { riotId: 'Other#1', championId: 1 }, champions)).toBeNull()
  })
})
