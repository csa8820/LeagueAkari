import { NATIVE_SUPPORT, nativeInput, setBlockedKeys } from '@main/native'
import {
  IN_GAME_SEND_QUICK_CHAT_SHORTCUT_TARGET_ID,
  IN_GAME_SEND_QUICK_CHAT_SLOT_COUNT,
  resolveInGameSendQuickChatTemplate
} from '@shared/shards/in-game-send'
import type { ShortcutDetails } from '@shared/shards/keyboard-shortcut'
import { sleep } from '@shared/utils/sleep'
import { compareShallow } from 'mobx'

import type { InGameSendMainContext } from './context'
import type { InGameSendExecutor } from './send-executor'

const DIGIT_ZERO_KEY_CODE = 48
const DIGIT_KEY_CODES = Array.from(
  { length: IN_GAME_SEND_QUICK_CHAT_SLOT_COUNT },
  (_, index) => DIGIT_ZERO_KEY_CODE + index + 1
)

interface QueuedMessage {
  slot: number
  line: string
}

/**
 * 游戏内喊话面板：按住快捷键呼出，按数字键或点击发送。
 *
 * 面板打开或仍在发送时，数字键和快捷键不会传递给游戏，否则会触发装备栏，
 * 或在聊天框打开期间混入正在发送的内容。结束后必须立即解除拦截。
 */
export class InGameSendQuickChatController {
  static readonly AUTO_CLOSE_DELAY = 8000
  static readonly FOREGROUND_CHECK_INTERVAL = 500
  /** 连续多次检测不到游戏在前台才关闭，避免单次误判 */
  static readonly FOREGROUND_MISS_LIMIT = 2
  static readonly MAX_QUEUE_LENGTH = 10
  static readonly KEY_RELEASE_TIMEOUT = 2000
  static readonly KEY_RELEASE_CHECK_INTERVAL = 15

  private _isBlockingKeys = false
  private _shortcutKeyCode: number | null = null
  /** 队首为正在发送的消息 */
  private _queue: QueuedMessage[] = []

  private _autoCloseTimer: NodeJS.Timeout | null = null
  private _foregroundTimer: NodeJS.Timeout | null = null
  private _isHeld = false
  private _isOpening = false
  private _isSending = false

  constructor(
    private readonly _context: InGameSendMainContext,
    private readonly _sendExecutor: InGameSendExecutor
  ) {}

  start() {
    const { keyboardShortcuts, mobxUtils, ongoingGame, settings, windowManager } = this._context

    keyboardShortcuts.events.on('shortcut', this._handleShortcut)

    mobxUtils.reaction(
      () => settings.quickChatShortcut,
      (shortcut) => this._syncShortcut(shortcut),
      { fireImmediately: true }
    )

    mobxUtils.reaction(
      () => [settings.quickChatShortcut !== '', windowManager.state.isManagerFinishedInit],
      ([enabled, finishedInit]) => {
        if (!finishedInit) {
          return
        }

        if (enabled && NATIVE_SUPPORT.nativeInput.available) {
          windowManager.quickChatWindow.createWindow()
        } else {
          this.close()
          windowManager.quickChatWindow.close(true)
        }
      },
      { fireImmediately: true, equals: compareShallow, delay: 500 }
    )

    mobxUtils.reaction(
      () => ongoingGame.state.queryStage.phase,
      (phase) => {
        if (phase !== 'in-game') {
          this.close()
        }
      }
    )
  }

  /** 按住快捷键时显示，松开时关闭 */
  async setHeld(held: boolean) {
    this._isHeld = held

    if (held) {
      await this.open()
    } else {
      this.close()
    }
  }

  async open() {
    const { logger, ongoingGame, settings, state, windowManager } = this._context

    if (this._isOpening || state.quickChatPanel) {
      return false
    }

    this._isOpening = true
    try {
      if (!(await this._isGameForeground())) {
        logger.info('Quick chat ignored: game client is not foreground')
        return false
      }

      // 前台检测完成前已经松开快捷键
      if (!this._isHeld) {
        return false
      }

      // 等待前台检测期间，对局可能已经结束或窗口尚未就绪
      if (
        ongoingGame.state.queryStage.phase !== 'in-game' ||
        !windowManager.quickChatWindow.state.ready
      ) {
        logger.info('Quick chat ignored: not ready', {
          phase: ongoingGame.state.queryStage.phase,
          windowReady: windowManager.quickChatWindow.state.ready
        })
        return false
      }

      this._blockKeys()

      const template = resolveInGameSendQuickChatTemplate(
        settings.quickChatTemplates,
        settings.quickChatTemplateId
      )
      const items = template.phrases
        .map((text, index) => ({ slot: index + 1, text }))
        .filter(({ text }) => text.length > 0)

      state.setQuickChatPanel({ templateName: template.name, items })
      windowManager.quickChatWindow.showPanel(items.length)
      this._startTimers()
      logger.info('Quick chat opened', { blockingKeys: this._isBlockingKeys })

      return true
    } catch (error) {
      logger.warn('Failed to open quick chat panel', error)
      this.close()
      return false
    } finally {
      this._isOpening = false
    }
  }

  close() {
    this._hidePanel()

    // 队列中的消息仍会发完，期间需要保持拦截，由发送流程自行解除
    if (!this._isSending) {
      this._unblockKeys()
    }
  }

  /**
   * 加入发送队列。面板保持打开，因此按住快捷键时可以连续选择，重复的条目也会依次发送
   *
   * @returns 是否已加入队列
   */
  select(slot: number) {
    const { logger, state } = this._context
    const item = state.quickChatPanel?.items.find((item) => item.slot === slot)

    if (!item) {
      return false
    }

    if (this._queue.length >= InGameSendQuickChatController.MAX_QUEUE_LENGTH) {
      logger.info('Quick chat ignored: queue is full', { slot })
      return false
    }

    logger.info('Quick chat selected', { slot })
    this._queue.push({ slot, line: item.text })
    this._syncPendingSlots()
    this._restartAutoCloseTimer()
    void this._drainQueue()

    return true
  }

  dispose() {
    this._context.keyboardShortcuts.events.off('shortcut', this._handleShortcut)
    this._queue = []
    this._hidePanel()
    this._unblockKeys()
  }

  private readonly _handleShortcut = ({ keyCodes }: ShortcutDetails) => {
    if (!this._context.state.quickChatPanel) {
      return
    }

    // 快捷键本身可能包含修饰键，只关心最后按下的按键
    this.select((keyCodes.at(-1) ?? 0) - DIGIT_ZERO_KEY_CODE)
  }

  private async _drainQueue() {
    if (this._isSending) {
      return
    }

    const { logger, settings, state } = this._context

    this._isSending = true
    try {
      while (this._queue.length > 0) {
        // 无法拦截时，按住的数字键会被输入到聊天框，因此松开后才发送
        if (!this._isBlockingKeys && !(await this._waitForDigitKeysReleased())) {
          logger.warn('Quick chat cancelled because a digit key is still pressed')
          break
        }

        const message = this._queue[0]
        if (!message) {
          break
        }

        // 发送失败或被取消时，剩余的消息也不再发送
        const sent = await this._sendExecutor.sendLines([message.line])
        logger.info('Quick chat finished', { slot: message.slot, sent })
        if (!sent) {
          break
        }

        this._queue.shift()
        this._syncPendingSlots()

        if (this._queue.length > 0) {
          await sleep(settings.sendInterval)
        }
      }
    } catch (error) {
      logger.warn('Failed to send quick chat', error)
    } finally {
      this._queue = []
      this._isSending = false
      this._syncPendingSlots()

      if (!state.quickChatPanel) {
        this._unblockKeys()
      }
    }
  }

  private _syncPendingSlots() {
    this._context.state.setQuickChatPendingSlots(this._queue.map(({ slot }) => slot))
  }

  private _syncShortcut(shortcut: string) {
    const { keyboardShortcuts, logger, settingService } = this._context

    if (!shortcut) {
      keyboardShortcuts.unregisterByTargetId(IN_GAME_SEND_QUICK_CHAT_SHORTCUT_TARGET_ID)
      return
    }

    try {
      keyboardShortcuts.register(
        IN_GAME_SEND_QUICK_CHAT_SHORTCUT_TARGET_ID,
        shortcut,
        'stateful',
        ({ keyCodes, pressed }) => {
          this._shortcutKeyCode = keyCodes.at(-1) ?? null
          void this.setHeld(pressed)
        }
      )
    } catch (error) {
      logger.warn('Failed to register quick chat shortcut', error)
      void settingService.set('quickChatShortcut', '').catch((setError) => {
        logger.error('Clear quick chat shortcut setting failed', setError)
      })
    }
  }

  private async _isGameForeground() {
    try {
      return await this._context.isGameClientForeground()
    } catch (error) {
      this._context.logger.warn('Failed to check game client foreground state', error)
      return false
    }
  }

  private _blockKeys() {
    const keyCodes = [...DIGIT_KEY_CODES]
    if (this._shortcutKeyCode !== null) {
      keyCodes.push(this._shortcutKeyCode)
    }

    this._isBlockingKeys = setBlockedKeys(keyCodes)
  }

  private _unblockKeys() {
    if (this._isBlockingKeys) {
      setBlockedKeys([])
      this._isBlockingKeys = false
    }
  }

  private _hidePanel() {
    this._stopTimers()

    if (this._context.state.quickChatPanel) {
      this._context.state.setQuickChatPanel(null)
      this._context.windowManager.quickChatWindow.hide()
    }
  }

  private _startTimers() {
    this._stopTimers()

    this._restartAutoCloseTimer()

    // 切出游戏后不能继续占用数字键
    let misses = 0
    this._foregroundTimer = setInterval(async () => {
      const panel = this._context.state.quickChatPanel
      const foreground = await this._isGameForeground()

      if (this._context.state.quickChatPanel !== panel) {
        return
      }

      misses = foreground ? 0 : misses + 1
      if (misses >= InGameSendQuickChatController.FOREGROUND_MISS_LIMIT) {
        this._context.logger.info('Quick chat closed: game client is not foreground')
        this.close()
      }
    }, InGameSendQuickChatController.FOREGROUND_CHECK_INTERVAL)
  }

  private _restartAutoCloseTimer() {
    if (this._autoCloseTimer) {
      clearTimeout(this._autoCloseTimer)
    }

    this._autoCloseTimer = setTimeout(
      () => this.close(),
      InGameSendQuickChatController.AUTO_CLOSE_DELAY
    )
  }

  private _stopTimers() {
    if (this._autoCloseTimer) {
      clearTimeout(this._autoCloseTimer)
      this._autoCloseTimer = null
    }

    if (this._foregroundTimer) {
      clearInterval(this._foregroundTimer)
      this._foregroundTimer = null
    }
  }

  private async _waitForDigitKeysReleased() {
    const { KEY_RELEASE_CHECK_INTERVAL, KEY_RELEASE_TIMEOUT } = InGameSendQuickChatController
    const keyCodes = new Set(DIGIT_KEY_CODES)

    for (let waited = 0; waited <= KEY_RELEASE_TIMEOUT; waited += KEY_RELEASE_CHECK_INTERVAL) {
      const isPressed = nativeInput.instance
        .getKeyStates()
        .some(({ vkCode, pressed }) => pressed && keyCodes.has(vkCode))

      if (!isPressed) {
        return true
      }

      await sleep(KEY_RELEASE_CHECK_INTERVAL)
    }

    return false
  }
}
