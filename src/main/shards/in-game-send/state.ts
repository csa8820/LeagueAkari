import {
  IN_GAME_SEND_QUICK_CHAT_DEFAULT_SHORTCUT,
  type InGameSendCustomTemplateItem,
  type InGameSendCustomTemplateLastError,
  type InGameSendJunglePresetOptions,
  type InGameSendPremadePresetOptions,
  type InGameSendQuickChatPanel,
  type InGameSendQuickChatTemplate,
  type InGameSendRatingPresetOptions,
  createDefaultInGameSendCustomTemplateItems,
  createDefaultInGameSendJunglePresetOptions,
  createDefaultInGameSendPremadePresetOptions,
  createDefaultInGameSendQuickChatTemplates,
  createDefaultInGameSendRatingPresetOptions
} from '@shared/shards/in-game-send'
import { makeAutoObservable, observableRef } from 'mobx'

export class InGameSendSettings {
  cancelShortcut: string | null = null
  sendInterval: number = 65
  ratingPresetOptions: InGameSendRatingPresetOptions = createDefaultInGameSendRatingPresetOptions()
  junglePresetOptions: InGameSendJunglePresetOptions = createDefaultInGameSendJunglePresetOptions()
  premadePresetOptions: InGameSendPremadePresetOptions =
    createDefaultInGameSendPremadePresetOptions()
  customTemplateRiskNoticeShown = false
  customTemplateItems: InGameSendCustomTemplateItem[] = createDefaultInGameSendCustomTemplateItems()
  quickChatShortcut: string = IN_GAME_SEND_QUICK_CHAT_DEFAULT_SHORTCUT
  quickChatTemplateId = 'normal'
  quickChatTemplates: InGameSendQuickChatTemplate[] = createDefaultInGameSendQuickChatTemplates()

  setCancelShortcut(shortcut: string | null) {
    this.cancelShortcut = shortcut
  }

  setSendInterval(interval: number) {
    this.sendInterval = interval
  }

  constructor() {
    makeAutoObservable(this, {
      ratingPresetOptions: observableRef,
      junglePresetOptions: observableRef,
      premadePresetOptions: observableRef,
      customTemplateItems: observableRef,
      quickChatTemplates: observableRef
    })
  }
}

export class InGameSendState {
  customTemplateLastErrors: Record<string, InGameSendCustomTemplateLastError> = {}

  /** 表现评分预设：选中的 puuid 列表 */
  ratingPuuids: string[] = []

  /** 打野偏好预设：选中的 puuid 列表 */
  junglePuuids: string[] = []

  /**
   * 组队状况预设：选中的预组队 index 列表 (1-based)
   * 对应 ongoing-game `mergedPremadeTeamMap` 的 value (前端字母 A/B/C... 是其 0-based 映射)
   */
  premadeIndices: number[] = []

  /** 游戏内喊话面板，null 代表未打开 */
  quickChatPanel: InGameSendQuickChatPanel | null = null

  /** 等待发送的喊话位，允许重复 */
  quickChatPendingSlots: number[] = []

  setRatingPuuids(puuids: string[]) {
    this.ratingPuuids = [...puuids]
  }

  setJunglePuuids(puuids: string[]) {
    this.junglePuuids = [...puuids]
  }

  setPremadeIndices(indices: number[]) {
    this.premadeIndices = [...indices]
  }

  setQuickChatPanel(panel: InGameSendQuickChatPanel | null) {
    this.quickChatPanel = panel
  }

  setQuickChatPendingSlots(slots: number[]) {
    this.quickChatPendingSlots = slots
  }

  clearPresetSelections() {
    this.ratingPuuids = []
    this.junglePuuids = []
    this.premadeIndices = []
  }

  setCustomTemplateLastError(id: string, error: InGameSendCustomTemplateLastError) {
    this.customTemplateLastErrors = {
      ...this.customTemplateLastErrors,
      [id]: error
    }
  }

  clearCustomTemplateLastError(id: string) {
    if (!(id in this.customTemplateLastErrors)) {
      return
    }

    const nextErrors = { ...this.customTemplateLastErrors }
    delete nextErrors[id]
    this.customTemplateLastErrors = nextErrors
  }

  constructor() {
    makeAutoObservable(this, {
      ratingPuuids: observableRef,
      junglePuuids: observableRef,
      premadeIndices: observableRef,
      customTemplateLastErrors: observableRef,
      quickChatPanel: observableRef,
      quickChatPendingSlots: observableRef
    })
  }
}
