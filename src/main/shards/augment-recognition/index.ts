import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import type { GameCaptureKind, TextImage } from '@shared/shards/augment-recognition'
import { desktopCapturer, screen } from 'electron'
import { z } from 'zod'

import { ChampionDataMain } from '../champion-data'
import { GameClientMain } from '../game-client'
import { AkariIpcMain } from '../ipc'
import { KeyboardShortcutsMain } from '../keyboard-shortcuts'
import { LeagueClientMain } from '../league-client'
import { LoggerFactoryMain } from '../logger-factory'
import { MobxUtilsMain } from '../mobx-utils'
import { SettingFactoryMain } from '../setting-factory'
import { SetterSettingService } from '../setting-factory/setter-setting-service'
import { WindowManagerMain } from '../window-manager'
import {
  AUGMENT_RECOGNITION_MAIN_NAMESPACE,
  type AugmentRecognitionMainContext,
  GAME_WINDOW_TITLE
} from './context'
import { AugmentRecognitionIpcHandlers } from './ipc-handlers'
import { AugmentOverlayController } from './overlay-controller'
import { RecognizerExecutor } from './recognizer-executor'
import { AugmentRecognitionShortcutController } from './shortcut-controller'
import { AugmentRecognitionSettings, AugmentRecognitionState } from './state'

/** 从游戏画面识别海克斯名称，并在卡片上方显示推荐。画面只在本机处理，不会保存。 */
@Shard(AugmentRecognitionMain.id)
export class AugmentRecognitionMain implements IAkariShardInitDispose {
  static id = AUGMENT_RECOGNITION_MAIN_NAMESPACE

  public readonly settings = new AugmentRecognitionSettings()
  public readonly state = new AugmentRecognitionState()

  private readonly _settingService: SetterSettingService<AugmentRecognitionSettings>
  private readonly _ipcHandlers: AugmentRecognitionIpcHandlers
  private readonly _overlayController: AugmentOverlayController
  private readonly _shortcutController: AugmentRecognitionShortcutController
  private readonly _recognizer = new RecognizerExecutor()

  constructor(
    _ipc: AkariIpcMain,
    _settingFactory: SettingFactoryMain,
    private readonly _mobxUtils: MobxUtilsMain,
    leagueClient: LeagueClientMain,
    gameClient: GameClientMain,
    championData: ChampionDataMain,
    windowManager: WindowManagerMain,
    keyboardShortcuts: KeyboardShortcutsMain,
    loggerFactory: LoggerFactoryMain
  ) {
    this._settingService = _settingFactory.register(
      AugmentRecognitionMain.id,
      {
        enabled: { default: this.settings.enabled, schema: z.boolean() },
        toggleShortcut: { default: this.settings.toggleShortcut, schema: z.string().nullable() }
      },
      this.settings
    )
    const context: AugmentRecognitionMainContext = {
      championData,
      gameClient,
      keyboardShortcuts,
      leagueClient,
      logger: loggerFactory.create(AugmentRecognitionMain.id),
      mobxUtils: this._mobxUtils,
      windowManager,
      settings: this.settings,
      settingService: this._settingService,
      state: this.state
    }

    this._overlayController = new AugmentOverlayController(context)
    this._shortcutController = new AugmentRecognitionShortcutController(context)
    this._ipcHandlers = new AugmentRecognitionIpcHandlers(_ipc, this, this._overlayController)
  }

  async onInit() {
    await this._settingService.applyToState()
    this._mobxUtils.propSync(AugmentRecognitionMain.id, 'settings', this.settings, [
      'enabled',
      'toggleShortcut'
    ])
    this._mobxUtils.propSync(AugmentRecognitionMain.id, 'state', this.state, ['overlayStatus'])
    this._mobxUtils.reaction(
      () => this.settings.enabled,
      (enabled) => {
        if (!enabled) {
          void this._recognizer.dispose()
        }
      }
    )
    this._ipcHandlers.register()
    this._overlayController.watch()
    this._shortcutController.watch()
  }

  async onDispose() {
    await this._recognizer.dispose()
  }

  /** 找不到游戏窗口时返回 null。 */
  async getCaptureSourceId(kind: GameCaptureKind) {
    if (process.platform !== 'win32') {
      return null
    }

    const sources = await desktopCapturer.getSources({
      types: [kind],
      thumbnailSize: { width: 0, height: 0 }
    })

    const source =
      kind === 'window'
        ? sources.find(({ name }) => name === GAME_WINDOW_TITLE)
        : (sources.find(({ display_id }) => display_id === String(screen.getPrimaryDisplay().id)) ??
          sources.at(0))

    return source?.id ?? null
  }

  recognize(images: TextImage[]) {
    return this._recognizer.recognize(images)
  }

  /** 鼠标在主屏幕中的相对位置，不在主屏幕时返回 null。 */
  getCursorPosition() {
    const { x, y } = screen.getCursorScreenPoint()
    const { bounds } = screen.getPrimaryDisplay()
    const position = { x: (x - bounds.x) / bounds.width, y: (y - bounds.y) / bounds.height }

    return position.x >= 0 && position.x < 1 && position.y >= 0 && position.y < 1 ? position : null
  }
}
