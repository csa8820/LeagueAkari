import type { Rectangle } from 'electron'
import { makeAutoObservable, observableRef } from 'mobx'

export class QuickChatWindowSettings {
  pinned: boolean = true

  opacity: number = 1

  constructor() {
    makeAutoObservable(this)
  }
}

export class QuickChatWindowState {
  status: 'normal' | 'maximized' | 'minimized' = 'normal'

  focus: 'focused' | 'blurred' = 'blurred'

  ready: boolean = false

  show: boolean = false

  trackedBounds: Rectangle | null = null

  constructor() {
    makeAutoObservable(this, {
      trackedBounds: observableRef
    })
  }
}
