import { NATIVE_SUPPORT } from '@main/native'
import type { AugmentOverlayLayout } from '@shared/shards/augment-recognition'
import { getChampionDataSourceStates } from '@shared/shards/champion-data/source-preferences'
import { compareShallow } from 'mobx'

import type { AugmentRecognitionMainContext } from './context'

/** 浮层窗口负责识别与推荐，只在海克斯大乱斗对局中存在。 */
export class AugmentOverlayController {
  constructor(private readonly _context: AugmentRecognitionMainContext) {}

  watch() {
    const { mobxUtils, state, windowManager } = this._context

    mobxUtils.reaction(
      () => [windowManager.state.isManagerFinishedInit, this._shouldRun()],
      ([finishedInit, shouldRun]) => {
        if (!finishedInit) {
          return
        }

        if (shouldRun) {
          windowManager.augmentOverlayWindow.createWindow()
        } else {
          windowManager.augmentOverlayWindow.close(true)
          state.setOverlayStatus('idle')
        }
      },
      { fireImmediately: true, equals: compareShallow }
    )
  }

  /** 切换到其他程序时不显示。返回是否已显示。 */
  async present(layout: AugmentOverlayLayout) {
    const { gameClient, windowManager } = this._context
    const isForeground =
      !NATIVE_SUPPORT.isProcessForeground.available ||
      (await gameClient.isGameClientForegroundCached())

    if (isForeground) {
      windowManager.augmentOverlayWindow.present(layout)
    } else {
      this.hide()
    }

    return isForeground
  }

  hide() {
    this._context.windowManager.augmentOverlayWindow.hide()
  }

  private _shouldRun() {
    const { championData, leagueClient, settings } = this._context
    const session = leagueClient.data.gameflow.session

    return (
      settings.enabled &&
      session !== null &&
      session.gameData.queue.gameMode === 'KIWI' &&
      (session.phase === 'InProgress' || session.phase === 'Reconnect') &&
      getChampionDataSourceStates(championData.settings.sourcePreferences, championData.state).qq101
        .canRequest
    )
  }
}
