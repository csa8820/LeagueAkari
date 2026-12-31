import type { AugmentOverlayStatus } from '@shared/shards/augment-recognition'
import { makeAutoObservable } from 'mobx'

export class AugmentRecognitionSettings {
  enabled = false

  toggleShortcut: string | null = null

  constructor() {
    makeAutoObservable(this)
  }

  setEnabled(value: boolean) {
    this.enabled = value
  }

  setToggleShortcut(value: string | null) {
    this.toggleShortcut = value
  }
}

export class AugmentRecognitionState {
  overlayStatus: AugmentOverlayStatus = 'idle'

  constructor() {
    makeAutoObservable(this)
  }

  setOverlayStatus(value: AugmentOverlayStatus) {
    this.overlayStatus = value
  }
}
