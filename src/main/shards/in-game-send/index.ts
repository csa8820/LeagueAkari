import { IAkariShardInitDispose, Shard, SharedGlobalShard } from '@shared/akari-shard'
import {
  normalizeInGameSendCustomTemplateItems,
  normalizeInGameSendQuickChatTemplates
} from '@shared/shards/in-game-send'
import { z } from 'zod'

import { AppCommonMain } from '../app-common'
import { GameClientMain } from '../game-client'
import { AkariIpcMain } from '../ipc'
import { KeyboardShortcutsMain } from '../keyboard-shortcuts'
import { LeagueClientMain } from '../league-client'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { MobxUtilsMain } from '../mobx-utils'
import { OngoingGameMain } from '../ongoing-game'
import { SettingFactoryMain } from '../setting-factory'
import { SetterSettingService } from '../setting-factory/setter-setting-service'
import { WindowManagerMain } from '../window-manager'
import {
  IN_GAME_SEND_ENTER_KEY_CODE,
  IN_GAME_SEND_ENTER_KEY_INTERNAL_DELAY,
  IN_GAME_SEND_MAIN_NAMESPACE,
  type InGameSendMainContext
} from './context'
import { InGameSendCustomTemplateController } from './custom-template-controller'
import { InGameSendCustomTemplateExecutor } from './custom-template-executor'
import { InGameSendIpcHandlers } from './ipc-handlers'
import { InGameSendPresetController } from './preset-controller'
import { InGameSendPresetSelectionController } from './preset-selection-controller'
import { InGameSendQuickChatController } from './quick-chat-controller'
import { InGameSendExecutor } from './send-executor'
import {
  inGameSendCustomTemplateItemsSchema,
  inGameSendJunglePresetOptionsSchema,
  inGameSendPremadePresetOptionsSchema,
  inGameSendRatingPresetOptionsSchema
} from './setting-schemas'
import { InGameSendSettings, InGameSendState } from './state'

/**
 * 用于在游戏中模拟发送的相关功能
 *  - 游戏内发送消息
 *  - 英雄选择阶段发送消息
 *  - 一些其他的发送场景
 *
 */
@Shard(InGameSendMain.id)
export class InGameSendMain implements IAkariShardInitDispose {
  static id = IN_GAME_SEND_MAIN_NAMESPACE

  static ENTER_KEY_CODE = IN_GAME_SEND_ENTER_KEY_CODE
  static ENTER_KEY_INTERNAL_DELAY = IN_GAME_SEND_ENTER_KEY_INTERNAL_DELAY

  public readonly settings = new InGameSendSettings()
  public readonly state = new InGameSendState()

  private readonly _logger: AkariLogger
  private readonly _settingService: SetterSettingService<InGameSendSettings>
  private readonly _context: InGameSendMainContext

  private readonly _sendExecutor: InGameSendExecutor
  private readonly _customTemplateExecutor: InGameSendCustomTemplateExecutor
  private readonly _customTemplateController: InGameSendCustomTemplateController
  private readonly _presetController: InGameSendPresetController
  private readonly _presetSelectionController: InGameSendPresetSelectionController
  private readonly _quickChatController: InGameSendQuickChatController
  private readonly _ipcHandlers: InGameSendIpcHandlers

  constructor(
    settingFactory: SettingFactoryMain,
    loggerFactory: LoggerFactoryMain,
    private readonly _mobxUtils: MobxUtilsMain,
    private readonly _ipc: AkariIpcMain,
    private readonly _keyboardShortcuts: KeyboardShortcutsMain,
    private readonly _ongoingGame: OngoingGameMain,
    private readonly _leagueClient: LeagueClientMain,
    private readonly _shared: SharedGlobalShard,
    private readonly _appCommon: AppCommonMain,
    private readonly _windowManager: WindowManagerMain
  ) {
    this._logger = loggerFactory.create(InGameSendMain.id)
    this._settingService = settingFactory.register(
      InGameSendMain.id,
      {
        sendInterval: {
          default: this.settings.sendInterval,
          schema: z.number(),
          transform: ({ value }) => Math.max(0, value)
        },
        cancelShortcut: {
          default: this.settings.cancelShortcut,
          schema: z.string().nullable()
        },
        ratingPresetOptions: {
          default: this.settings.ratingPresetOptions,
          schema: inGameSendRatingPresetOptionsSchema
        },
        junglePresetOptions: {
          default: this.settings.junglePresetOptions,
          schema: inGameSendJunglePresetOptionsSchema
        },
        premadePresetOptions: {
          default: this.settings.premadePresetOptions,
          schema: inGameSendPremadePresetOptionsSchema
        },
        customTemplateRiskNoticeShown: {
          default: this.settings.customTemplateRiskNoticeShown,
          schema: z.boolean()
        },
        customTemplateItems: {
          default: this.settings.customTemplateItems,
          schema: inGameSendCustomTemplateItemsSchema,
          transform: ({ value }) => normalizeInGameSendCustomTemplateItems(value)
        },
        quickChatShortcut: {
          default: this.settings.quickChatShortcut,
          schema: z.string()
        },
        quickChatTemplateId: {
          default: this.settings.quickChatTemplateId,
          schema: z.string()
        },
        quickChatTemplates: {
          default: this.settings.quickChatTemplates,
          schema: z.array(
            z.object({ id: z.string(), name: z.string(), phrases: z.array(z.string()) })
          ),
          transform: ({ value }) => normalizeInGameSendQuickChatTemplates(value)
        }
      },
      this.settings
    )

    this._context = {
      namespace: InGameSendMain.id,
      settings: this.settings,
      state: this.state,
      logger: this._logger,
      settingService: this._settingService,
      mobxUtils: this._mobxUtils,
      ipc: this._ipc,
      keyboardShortcuts: this._keyboardShortcuts,
      ongoingGame: this._ongoingGame,
      leagueClient: this._leagueClient,
      shared: this._shared,
      appCommon: this._appCommon,
      windowManager: this._windowManager,

      isGameClientForeground: () => {
        return GameClientMain.isGameClientForeground()
      }
    }

    this._sendExecutor = new InGameSendExecutor(this._context)
    this._customTemplateExecutor = new InGameSendCustomTemplateExecutor(this._context)
    this._customTemplateController = new InGameSendCustomTemplateController(
      this._context,
      this._customTemplateExecutor,
      this._sendExecutor
    )
    this._presetController = new InGameSendPresetController(this._context, this._sendExecutor)
    this._presetSelectionController = new InGameSendPresetSelectionController(this._context)
    this._quickChatController = new InGameSendQuickChatController(this._context, this._sendExecutor)
    this._ipcHandlers = new InGameSendIpcHandlers(
      this._context,
      this._sendExecutor,
      this._customTemplateController,
      this._presetController,
      this._presetSelectionController,
      this._quickChatController
    )
  }

  private async _setupState() {
    await this._settingService.applyToState()

    this._mobxUtils.propSync(InGameSendMain.id, 'settings', this.settings, [
      'sendInterval',
      'cancelShortcut',
      'ratingPresetOptions',
      'junglePresetOptions',
      'premadePresetOptions',
      'customTemplateRiskNoticeShown',
      'customTemplateItems',
      'quickChatShortcut',
      'quickChatTemplateId',
      'quickChatTemplates'
    ])

    this._mobxUtils.propSync(InGameSendMain.id, 'state', this.state, [
      'ratingPuuids',
      'junglePuuids',
      'premadeIndices',
      'customTemplateLastErrors',
      'quickChatPanel',
      'quickChatPendingSlots'
    ])
  }

  async onInit() {
    await this._setupState()

    this._sendExecutor.watchCancelShortcut()
    this._customTemplateController.start()
    this._presetController.start()
    this._presetSelectionController.start()
    this._quickChatController.start()
    this._ipcHandlers.register()
  }

  async onDispose() {
    this._quickChatController.dispose()
  }
}
