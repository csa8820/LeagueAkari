import { Dep, IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import type {
  AugmentOverlayLayout,
  AugmentOverlayStatus,
  GameCaptureKind,
  RecognizedText,
  TextImage
} from '@shared/shards/augment-recognition'

import { AkariIpcRenderer } from '../ipc'
import { PiniaMobxUtilsRenderer } from '../pinia-mobx-utils'
import { SettingUtilsRenderer } from '../setting-utils'
import { useAugmentRecognitionStore } from './store'

const MAIN_SHARD_NAMESPACE = 'augment-recognition-main'

@Shard(AugmentRecognitionRenderer.id)
export class AugmentRecognitionRenderer implements IAkariShardInitDispose {
  static id = 'augment-recognition-renderer'
  static readonly TOGGLE_SHORTCUT_TARGET_ID = `${MAIN_SHARD_NAMESPACE}/toggle`

  constructor(
    @Dep(AkariIpcRenderer) private readonly _ipc: AkariIpcRenderer,
    @Dep(PiniaMobxUtilsRenderer) private readonly _piniaMobxUtils: PiniaMobxUtilsRenderer,
    @Dep(SettingUtilsRenderer) private readonly _settingUtils: SettingUtilsRenderer
  ) {}

  async onInit() {
    const store = useAugmentRecognitionStore()

    await this._piniaMobxUtils.sync(MAIN_SHARD_NAMESPACE, 'settings', store.settings)
    await this._piniaMobxUtils.sync(MAIN_SHARD_NAMESPACE, 'state', store.state)
  }

  setEnabled(value: boolean) {
    return this._settingUtils.set(MAIN_SHARD_NAMESPACE, 'enabled', value)
  }

  setToggleShortcut(value: string | null) {
    return this._settingUtils.set(MAIN_SHARD_NAMESPACE, 'toggleShortcut', value)
  }

  getCaptureSourceId(kind: GameCaptureKind): Promise<string | null> {
    return this._ipc.call(MAIN_SHARD_NAMESPACE, 'getCaptureSourceId', kind)
  }

  recognize(images: TextImage[]): Promise<RecognizedText[]> {
    return this._ipc.call(MAIN_SHARD_NAMESPACE, 'recognize', images)
  }

  getCursorPosition(): Promise<{ x: number; y: number } | null> {
    return this._ipc.call(MAIN_SHARD_NAMESPACE, 'getCursorPosition')
  }

  /** 游戏不在前台时不显示，返回 false。 */
  presentOverlay(layout: AugmentOverlayLayout): Promise<boolean> {
    return this._ipc.call(MAIN_SHARD_NAMESPACE, 'presentOverlay', layout)
  }

  hideOverlay(): Promise<void> {
    return this._ipc.call(MAIN_SHARD_NAMESPACE, 'hideOverlay')
  }

  setOverlayStatus(status: AugmentOverlayStatus): Promise<void> {
    return this._ipc.call(MAIN_SHARD_NAMESPACE, 'setOverlayStatus', status)
  }
}
