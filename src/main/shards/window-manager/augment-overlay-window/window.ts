import icon from '@resources/LA_ICON.ico?asset&asarUnpack'
import type { AugmentOverlayLayout } from '@shared/shards/augment-recognition'
import { screen } from 'electron'
import _ from 'lodash'
import { z } from 'zod'

import { BaseAkariWindow } from '../base-akari-window'
import type { WindowManagerMainContext } from '../context'
import { AugmentOverlayWindowSettings, AugmentOverlayWindowState } from './state'

/**
 * 海克斯选取界面上方的推荐浮层，鼠标可穿透。只在对局中存在，由 augment-recognition 控制。
 * 窗口只覆盖卡片上方的一条，避免全屏透明窗口影响游戏帧率。
 */
export class AkariAugmentOverlayWindow extends BaseAkariWindow<
  AugmentOverlayWindowState,
  AugmentOverlayWindowSettings
> {
  static readonly NAMESPACE_SUFFIX = 'augment-overlay-window'
  static readonly HTML_ENTRY = 'augment-overlay-window.html'
  static readonly TITLE = 'Augment Overlay'
  static readonly BASE_WIDTH = 900
  static readonly HEIGHT = 64
  static readonly CARD_GAP = 6

  constructor(_context: WindowManagerMainContext) {
    const state = new AugmentOverlayWindowState()
    const settings = new AugmentOverlayWindowSettings()

    super(_context, AkariAugmentOverlayWindow.NAMESPACE_SUFFIX, state, settings, {
      baseWidth: AkariAugmentOverlayWindow.BASE_WIDTH,
      baseHeight: AkariAugmentOverlayWindow.HEIGHT,
      minWidth: 1,
      minHeight: 1,
      htmlEntry: AkariAugmentOverlayWindow.HTML_ENTRY,
      rememberPosition: false,
      rememberSize: false,
      settingSchema: {
        pinned: { default: settings.pinned, schema: z.boolean(), transform: () => true }
      },
      browserWindowOptions: {
        title: AkariAugmentOverlayWindow.TITLE,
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
        backgroundColor: '#00000000',
        // 隐藏时仍要按时查看游戏画面。
        webPreferences: { backgroundThrottling: false }
      }
    })
  }

  override createWindow() {
    super.createWindow()
    this._window?.setIgnoreMouseEvents(true)
  }

  /** 显示在主屏幕中卡片的正上方。 */
  present({ left, top, width }: AugmentOverlayLayout) {
    if (!this._window || this._window.isDestroyed()) {
      return
    }

    const { bounds: display } = screen.getPrimaryDisplay()
    const { HEIGHT, CARD_GAP } = AkariAugmentOverlayWindow
    const bounds = {
      x: display.x + Math.round(display.width * left),
      y: Math.max(display.y, display.y + Math.round(display.height * top) - HEIGHT - CARD_GAP),
      width: Math.round(display.width * width),
      height: HEIGHT
    }

    if (!_.isEqual(this._window.getBounds(), bounds)) {
      this._window.setBounds(bounds)
    }

    if (!this._window.isVisible()) {
      this.show(true)
      this._window.setAlwaysOnTop(true, 'screen-saver', 1)
    }
  }
}
