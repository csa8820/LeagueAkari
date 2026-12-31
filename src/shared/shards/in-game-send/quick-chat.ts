export const IN_GAME_SEND_QUICK_CHAT_SHORTCUT_TARGET_ID = 'in-game-send-main/quick-chat'

/**
 * 数字键 1 左侧的 `~` 键 (VK_OEM_3)，便于按住的同时按 1-7。
 *
 * 空字符串代表用户主动清除。设置项的 null 会被移除并在重启后恢复默认值，因此不使用 null
 */
export const IN_GAME_SEND_QUICK_CHAT_DEFAULT_SHORTCUT = 'Section'

/** 喊话位数量，与数字键 1-7 一一对应 */
export const IN_GAME_SEND_QUICK_CHAT_SLOT_COUNT = 7
export const IN_GAME_SEND_QUICK_CHAT_PHRASE_MAX_LENGTH = 100

export const IN_GAME_SEND_QUICK_CHAT_TEMPLATE_NAME_MAX_LENGTH = 20
export const IN_GAME_SEND_QUICK_CHAT_TEMPLATE_MAX_COUNT = 20

export interface InGameSendQuickChatTemplate {
  id: string
  name: string
  /** 固定为 7 个，与数字键 1-7 一一对应 */
  phrases: string[]
}

export interface InGameSendQuickChatPanelItem {
  /** 1-based，即对应的数字键 */
  slot: number
  text: string
}

export interface InGameSendQuickChatPanel {
  templateName: string
  items: InGameSendQuickChatPanelItem[]
}

export function createDefaultInGameSendQuickChatTemplates(): InGameSendQuickChatTemplate[] {
  return [
    {
      id: 'normal',
      name: '普通',
      phrases: [
        '敌人消失了，注意安全',
        '集合，准备打团',
        '准备打小龙，来帮忙',
        '准备打大龙，来帮忙',
        '先撤退，不要打',
        '我的大招还没好，等一下',
        '打得漂亮！'
      ]
    },
    {
      id: 'global-taunt',
      name: '全局嘲讽',
      phrases: [
        '/all 热身结束了吗？',
        '/all 别急，慢慢来',
        '/all 你这波是来送温暖的吧',
        '/all 这就回家了？不多坐会儿？',
        '/all 泉水凉快吗？',
        '/all 感谢老板送来的金币',
        '/all 打得不错，下次别打了'
      ]
    }
  ]
}

/** 固定为 7 个单行文本，空字符串代表未设置 */
export function normalizeInGameSendQuickChatPhrases(phrases: string[]): string[] {
  return Array.from({ length: IN_GAME_SEND_QUICK_CHAT_SLOT_COUNT }, (_, index) =>
    (phrases[index] ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, IN_GAME_SEND_QUICK_CHAT_PHRASE_MAX_LENGTH)
  )
}

/** 至少保留一个模板，全部无效时恢复默认模板 */
export function normalizeInGameSendQuickChatTemplates(
  templates: InGameSendQuickChatTemplate[]
): InGameSendQuickChatTemplate[] {
  const seenIds = new Set<string>()
  const normalized: InGameSendQuickChatTemplate[] = []

  for (const { id, name, phrases } of templates) {
    if (!id || seenIds.has(id)) {
      continue
    }

    seenIds.add(id)
    normalized.push({
      id,
      name: name.trim().slice(0, IN_GAME_SEND_QUICK_CHAT_TEMPLATE_NAME_MAX_LENGTH),
      phrases: normalizeInGameSendQuickChatPhrases(phrases)
    })

    if (normalized.length >= IN_GAME_SEND_QUICK_CHAT_TEMPLATE_MAX_COUNT) {
      break
    }
  }

  return normalized.length > 0 ? normalized : createDefaultInGameSendQuickChatTemplates()
}

/** 选中的模板已被删除时，使用第一个模板 */
export function resolveInGameSendQuickChatTemplate(
  templates: InGameSendQuickChatTemplate[],
  templateId: string
) {
  return templates.find(({ id }) => id === templateId) ?? templates[0]
}
