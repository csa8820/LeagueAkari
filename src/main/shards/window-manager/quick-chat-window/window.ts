import icon from '@resources/LA_ICON.ico?asset&asarUnpack'
import {
  QUICK_CHAT_WINDOW_WIDTH,
  getQuickChatWindowHeight
} from '@shared/shards/window-manager/quick-chat-window'
import { screen } from 'electron'
import { z } from 'zod'

import { BaseAkariWindow } from '../base-akari-window'
import type { WindowManagerMainContext } from '../context'
import { QuickChatWindowSettings, QuickChatWindowState } from './state'

/**
 * 游戏内喊话面板窗口。不获取焦点，显示时机与内容由 in-game-send 控制。
 */
export class AkariQuickChatWindow extends BaseAkariWindow<
  QuickChatWindowState,
  QuickChatWindowSettings
> {
  static readonly NAMESPACE_SUFFIX = 'quick-chat-window'
  static readonly HTML_ENTRY = 'quick-chat-window.html'
  static readonly TITLE = 'Quick Chat'
  static readonly SCREEN_MARGIN = 24

  constructor(_context: WindowManagerMainContext) {
    const state = new QuickChatWindowState()
    const settings = new QuickChatWindowSettings()
    const minHeight = getQuickChatWindowHeight(0)

    super(_context, AkariQuickChatWindow.NAMESPACE_SUFFIX, state, settings, {
      baseWidth: QUICK_CHAT_WINDOW_WIDTH,
      baseHeight: minHeight,
      minWidth: QUICK_CHAT_WINDOW_WIDTH,
      minHeight,
      htmlEntry: AkariQuickChatWindow.HTML_ENTRY,
      rememberPosition: true,
      rememberSize: false,
      repositionWindowIfInvisible: true,
      settingSchema: {
        pinned: { default: settings.pinned, schema: z.boolean(), transform: () => true }
      },
      browserWindowOptions: {
        title: AkariQuickChatWindow.TITLE,
        icon,
        show: false,
        frame: false,
        resizable: false,
        focusable: false,
        alwaysOnTop: true,
        maximizable: false,
        minimizable: false,
        fullscreenable: false,
        transparent: true,
        skipTaskbar: true,
        roundedCorners: false,
        hasShadow: false,
        autoHideMenuBar: true,
        backgroundColor: '#00000000'
      }
    })
  }

  override createWindow() {
    const isNew = !this._window || this._window.isDestroyed()
    super.createWindow()

    // 首次使用时默认靠左，避免遮挡屏幕中央；之后沿用用户拖动后的位置
    if (isNew && !this.state.trackedBounds) {
      const { x, y, height } = screen.getPrimaryDisplay().workArea
      this._window?.setPosition(
        x + AkariQuickChatWindow.SCREEN_MARGIN,
        y + Math.round(height * 0.3)
      )
    }
  }

  showPanel(itemCount: number) {
    if (!this._window || this._window.isDestroyed()) {
      return
    }

    this._window.setSize(QUICK_CHAT_WINDOW_WIDTH, getQuickChatWindowHeight(itemCount))
    this.repositionWindowIfInvisible()
    this.show(true)
    this._window.setAlwaysOnTop(true, 'screen-saver', 1)
  }
}
