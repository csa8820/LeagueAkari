import { normalizeInGameSendQuickChatTemplates } from '@shared/shards/in-game-send'
import EventEmitter from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { InGameSendQuickChatController } from './quick-chat-controller'
import { InGameSendState } from './state'

const mocks = vi.hoisted(() => ({
  blockedKeys: [] as number[],
  canBlockKeys: true,
  pressedKeyCodes: new Set<number>()
}))

vi.mock('@main/native', () => ({
  NATIVE_SUPPORT: { nativeInput: { available: true } },
  setBlockedKeys: (keyCodes: number[]) => {
    if (mocks.canBlockKeys) {
      mocks.blockedKeys = keyCodes
    }
    return mocks.canBlockKeys
  },
  nativeInput: {
    instance: {
      getKeyStates: () =>
        [...mocks.pressedKeyCodes].map((vkCode) => ({ vkCode, pressed: true, scanCode: 0 }))
    }
  }
}))

function setup() {
  const state = new InGameSendState()
  const game = { foreground: true, phase: 'in-game' }
  const settings = {
    quickChatShortcut: 'Section',
    quickChatTemplateId: 'a',
    sendInterval: 65,
    quickChatTemplates: normalizeInGameSendQuickChatTemplates([
      { id: 'a', name: 'A', phrases: ['集合', '', '小心\n野区'] },
      { id: 'b', name: 'B', phrases: ['/all 你好'] }
    ])
  }
  const quickChatWindow = {
    state: { ready: true },
    createWindow: vi.fn(),
    showPanel: vi.fn(),
    hide: vi.fn()
  }
  const sendLines = vi.fn(async (_lines: string[]) => true)
  const events = new EventEmitter()
  let onShortcut: (details: { keyCodes: number[]; pressed: boolean }) => void = () => {}
  const context = {
    keyboardShortcuts: {
      events,
      register: (_target: string, _id: string, _type: string, cb: typeof onShortcut) => {
        onShortcut = cb
      },
      unregisterByTargetId: vi.fn()
    },
    mobxUtils: {
      reaction: (selector: () => any, effect: (value: any) => void, options?: any) => {
        if (options?.fireImmediately) {
          effect(selector())
        }
      }
    },
    settings,
    state,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    ongoingGame: {
      state: {
        get queryStage() {
          return { phase: game.phase }
        }
      }
    },
    windowManager: { quickChatWindow, state: { isManagerFinishedInit: true } },
    isGameClientForeground: async () => game.foreground
  } as any

  const controller = new InGameSendQuickChatController(context, { sendLines } as any)
  controller.start()

  return {
    controller,
    press: async () => {
      onShortcut({ keyCodes: [192], pressed: true })
      await vi.advanceTimersByTimeAsync(0)
    },
    release: () => onShortcut({ keyCodes: [192], pressed: false }),
    pressDigitThroughHook: (slot: number) => events.emit('shortcut', { keyCodes: [48 + slot] }),
    game,
    quickChatWindow,
    sendLines,
    settings,
    state
  }
}

describe('InGameSendQuickChatController', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mocks.blockedKeys = []
    mocks.canBlockKeys = true
    mocks.pressedKeyCodes.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps slot numbers and blocks the digit and shortcut keys while open', async () => {
    const { press, release, quickChatWindow, state } = setup()

    await press()

    expect(state.quickChatPanel?.items).toEqual([
      { slot: 1, text: '集合' },
      { slot: 3, text: '小心 野区' }
    ])
    expect(mocks.blockedKeys).toEqual([49, 50, 51, 52, 53, 54, 55, 192])
    expect(quickChatWindow.showPanel).toHaveBeenCalledWith(2)

    release()

    expect(state.quickChatPanel).toBeNull()
    expect(mocks.blockedKeys).toEqual([])
  })

  it('uses the selected template and falls back when it no longer exists', async () => {
    const { press, release, settings, state } = setup()

    settings.quickChatTemplateId = 'b'
    await press()
    expect(state.quickChatPanel).toEqual({
      templateName: 'B',
      items: [{ slot: 1, text: '/all 你好' }]
    })
    release()

    settings.quickChatTemplateId = 'deleted'
    await press()
    expect(state.quickChatPanel?.templateName).toBe('A')
  })

  it.each([
    { foreground: false, phase: 'in-game' },
    { foreground: true, phase: 'champ-select' }
  ])('never blocks keys outside the foreground game: %o', async (override) => {
    const { press, game, state } = setup()
    Object.assign(game, override)

    await press()
    expect(state.quickChatPanel).toBeNull()
    expect(mocks.blockedKeys).toEqual([])
  })

  it('sends consecutive selections in order while the panel stays open', async () => {
    const { press, pressDigitThroughHook, release, sendLines, state } = setup()
    let active = 0
    let maxActive = 0
    sendLines.mockImplementation(async () => {
      maxActive = Math.max(maxActive, ++active)
      await new Promise((resolve) => setTimeout(resolve, 100))
      active--
      return true
    })

    pressDigitThroughHook(1)
    await press()
    for (const slot of [1, 2, 3, 3]) {
      pressDigitThroughHook(slot)
    }
    await vi.advanceTimersByTimeAsync(20)

    expect(state.quickChatPendingSlots).toEqual([1, 3, 3])
    expect(state.quickChatPanel).not.toBeNull()

    // 松开快捷键后，已选择的消息仍会发完
    release()
    expect(state.quickChatPanel).toBeNull()
    expect(mocks.blockedKeys).toContain(49)
    await vi.advanceTimersByTimeAsync(1000)

    expect(sendLines.mock.calls.map(([lines]) => lines[0])).toEqual([
      '集合',
      '小心 野区',
      '小心 野区'
    ])
    expect(maxActive).toBe(1)
    expect(state.quickChatPendingSlots).toEqual([])
    expect(mocks.blockedKeys).toEqual([])
  })

  it('waits for digit keys to be released only when they cannot be blocked', async () => {
    const { press, pressDigitThroughHook, sendLines } = setup()
    mocks.pressedKeyCodes.add(49)

    await press()
    pressDigitThroughHook(1)
    await vi.advanceTimersByTimeAsync(0)
    expect(sendLines).toHaveBeenCalledTimes(1)

    mocks.canBlockKeys = false
    const fallback = setup()
    await fallback.press()
    fallback.pressDigitThroughHook(1)
    await vi.advanceTimersByTimeAsync(300)
    expect(fallback.sendLines).not.toHaveBeenCalled()

    mocks.pressedKeyCodes.clear()
    await vi.advanceTimersByTimeAsync(50)
    expect(fallback.sendLines).toHaveBeenCalledExactlyOnceWith(['集合'])
  })

  it('stays closed when the shortcut is released before the panel opens', async () => {
    const { controller, state } = setup()

    const opening = controller.setHeld(true)
    await controller.setHeld(false)
    await opening

    expect(state.quickChatPanel).toBeNull()
    expect(mocks.blockedKeys).toEqual([])
  })

  it('drops the remaining messages when sending fails or a key is stuck', async () => {
    const { controller, press, release, sendLines, state } = setup()

    sendLines.mockRejectedValueOnce(new Error('failed'))
    await press()
    controller.select(1)
    controller.select(3)
    await vi.advanceTimersByTimeAsync(300)
    expect(sendLines).toHaveBeenCalledTimes(1)
    expect(state.quickChatPendingSlots).toEqual([])

    release()
    expect(mocks.blockedKeys).toEqual([])

    sendLines.mockClear()
    mocks.canBlockKeys = false
    mocks.pressedKeyCodes.add(51)
    await press()
    controller.select(3)
    release()
    await vi.advanceTimersByTimeAsync(3000)

    expect(sendLines).not.toHaveBeenCalled()
    expect(state.quickChatPendingSlots).toEqual([])
    expect(mocks.blockedKeys).toEqual([])
  })

  it('releases the keys after leaving the game or timing out', async () => {
    const { press, game, state } = setup()

    await press()
    game.foreground = false
    await vi.advanceTimersByTimeAsync(
      InGameSendQuickChatController.FOREGROUND_CHECK_INTERVAL *
        InGameSendQuickChatController.FOREGROUND_MISS_LIMIT
    )
    expect(state.quickChatPanel).toBeNull()
    expect(mocks.blockedKeys).toEqual([])

    game.foreground = true
    await press()
    await vi.advanceTimersByTimeAsync(InGameSendQuickChatController.AUTO_CLOSE_DELAY)
    expect(state.quickChatPanel).toBeNull()
    expect(mocks.blockedKeys).toEqual([])
  })
})
