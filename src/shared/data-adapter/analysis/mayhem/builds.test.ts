import { expect, it } from 'vitest'

import { type MayhemItemInfo, completeMayhemBuild, pickMayhemBoots } from '.'

const LAST_WHISPER = 3035
const item = (itemId: number, winRate: number, games = 100_000) => ({ itemId, winRate, games })

const physical = (...from: number[]): MayhemItemInfo => ({ from, categories: ['Damage'] })
const magic = (...from: number[]): MayhemItemInfo => ({ from, categories: ['SpellDamage'] })

it('orders the core and fills the remaining slots with compatible common items', () => {
  const catalog = {
    3031: physical(),
    3085: physical(),
    3036: physical(LAST_WHISPER),
    3033: physical(LAST_WHISPER),
    3089: magic(),
    3072: physical(),
    3046: physical(),
    3026: physical()
  }

  expect(
    completeMayhemBuild({
      core: [3036, 3031, 3085],
      baseWinRate: 0.5,
      catalog,
      items: [
        item(3033, 0.6),
        item(3089, 0.59),
        item(3026, 0.9, 500),
        item(3072, 0.55),
        item(3046, 0.54),
        item(3085, 0.53)
      ]
    })
  ).toEqual({ core: [3085, 3031, 3036], later: [3046, 3072] })
})

it('ignores rarely bought boots', () => {
  expect(
    pickMayhemBoots([item(3020, 0.51), item(3111, 0.52, 90_000), item(3006, 0.6, 5000)], 0.5)
  ).toBe(3111)
  expect(pickMayhemBoots([], 0.5)).toBeNull()
})
