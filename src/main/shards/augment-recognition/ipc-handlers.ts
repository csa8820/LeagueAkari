import type {
  AugmentOverlayLayout,
  AugmentOverlayStatus,
  GameCaptureKind,
  TextImage
} from '@shared/shards/augment-recognition'

import type { AkariIpcMain } from '../ipc'
import { AUGMENT_RECOGNITION_MAIN_NAMESPACE as NAMESPACE } from './context'
import type { AugmentRecognitionMain } from './index'
import type { AugmentOverlayController } from './overlay-controller'

export class AugmentRecognitionIpcHandlers {
  constructor(
    private readonly _ipc: AkariIpcMain,
    private readonly _recognition: AugmentRecognitionMain,
    private readonly _overlay: AugmentOverlayController
  ) {}

  register() {
    this._ipc.onCall(NAMESPACE, 'getCaptureSourceId', (_, kind: GameCaptureKind) =>
      this._recognition.getCaptureSourceId(kind)
    )

    this._ipc.onCall(NAMESPACE, 'recognize', (_, images: TextImage[]) =>
      this._recognition.recognize(images)
    )

    this._ipc.onCall(NAMESPACE, 'getCursorPosition', () => this._recognition.getCursorPosition())

    this._ipc.onCall(NAMESPACE, 'presentOverlay', (_, layout: AugmentOverlayLayout) =>
      this._overlay.present(layout)
    )

    this._ipc.onCall(NAMESPACE, 'hideOverlay', () => this._overlay.hide())

    this._ipc.onCall(NAMESPACE, 'setOverlayStatus', (_, status: AugmentOverlayStatus) =>
      this._recognition.state.setOverlayStatus(status)
    )
  }
}
