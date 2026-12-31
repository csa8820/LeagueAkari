import type { ChampionDataMain } from '../champion-data'
import type { GameClientMain } from '../game-client'
import type { KeyboardShortcutsMain } from '../keyboard-shortcuts'
import type { LeagueClientMain } from '../league-client'
import type { AkariLogger } from '../logger-factory'
import type { MobxUtilsMain } from '../mobx-utils'
import type { SetterSettingService } from '../setting-factory/setter-setting-service'
import type { WindowManagerMain } from '../window-manager'
import type { AugmentRecognitionSettings, AugmentRecognitionState } from './state'

export const AUGMENT_RECOGNITION_MAIN_NAMESPACE = 'augment-recognition-main'

export const TOGGLE_SHORTCUT_TARGET_ID = `${AUGMENT_RECOGNITION_MAIN_NAMESPACE}/toggle`

/** 各地区客户端的游戏窗口标题一致。 */
export const GAME_WINDOW_TITLE = 'League of Legends (TM) Client'

export interface AugmentRecognitionMainContext {
  championData: ChampionDataMain
  gameClient: GameClientMain
  keyboardShortcuts: KeyboardShortcutsMain
  leagueClient: LeagueClientMain
  logger: AkariLogger
  mobxUtils: MobxUtilsMain
  windowManager: WindowManagerMain
  settings: AugmentRecognitionSettings
  settingService: SetterSettingService<AugmentRecognitionSettings>
  state: AugmentRecognitionState
}
