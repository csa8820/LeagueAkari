import { describe, expect, it } from 'vitest'

import {
  IN_GAME_SEND_CUSTOM_TEMPLATE_CODE_MAX_LENGTH,
  IN_GAME_SEND_CUSTOM_TEMPLATE_MAX_ITEMS,
  IN_GAME_SEND_CUSTOM_TEMPLATE_TITLE_MAX_LENGTH,
  createDefaultInGameSendJunglePresetOptions,
  createDefaultInGameSendPresetTargetShortcuts,
  createDefaultInGameSendRatingPresetOptions,
  normalizeInGameSendCustomTemplateItem,
  normalizeInGameSendCustomTemplateItems
} from '.'

describe('in-game-send preset options', () => {
  it('keeps separate preset defaults independent', () => {
    const ratingDefaults = createDefaultInGameSendRatingPresetOptions()
    const jungleDefaults = createDefaultInGameSendJunglePresetOptions()

    expect(ratingDefaults.targetShortcuts).not.toBe(jungleDefaults.targetShortcuts)
  })

  it('normalizes custom template limits and target shortcuts', () => {
    const item = normalizeInGameSendCustomTemplateItem({
      id: 'template-id',
      title: 't'.repeat(IN_GAME_SEND_CUSTOM_TEMPLATE_TITLE_MAX_LENGTH + 1),
      code: 'c'.repeat(IN_GAME_SEND_CUSTOM_TEMPLATE_CODE_MAX_LENGTH + 1),
      targetShortcuts: {
        friendly: '',
        enemy: 'Ctrl+E',
        all: null
      }
    })

    expect(item).toEqual({
      id: 'template-id',
      title: 't'.repeat(IN_GAME_SEND_CUSTOM_TEMPLATE_TITLE_MAX_LENGTH),
      code: 'c'.repeat(IN_GAME_SEND_CUSTOM_TEMPLATE_CODE_MAX_LENGTH),
      targetShortcuts: {
        friendly: null,
        enemy: 'Ctrl+E',
        all: null
      }
    })
  })

  it('normalizes custom template count and filters duplicate ids', () => {
    const items = normalizeInGameSendCustomTemplateItems([
      {
        id: '',
        title: '',
        code: '',
        targetShortcuts: createDefaultInGameSendPresetTargetShortcuts()
      },
      {
        id: 'template-0',
        title: 'first',
        code: '',
        targetShortcuts: createDefaultInGameSendPresetTargetShortcuts()
      },
      ...Array.from({ length: IN_GAME_SEND_CUSTOM_TEMPLATE_MAX_ITEMS + 1 }, (_, index) => ({
        id: `template-${index}`,
        title: '',
        code: '',
        targetShortcuts: createDefaultInGameSendPresetTargetShortcuts()
      }))
    ])

    expect(items).toHaveLength(IN_GAME_SEND_CUSTOM_TEMPLATE_MAX_ITEMS)
    expect(items[0]).toMatchObject({ id: 'template-0', title: 'first' })
    expect(items.at(-1)?.id).toBe(`template-${IN_GAME_SEND_CUSTOM_TEMPLATE_MAX_ITEMS - 1}`)
  })
})
