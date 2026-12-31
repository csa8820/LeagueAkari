export const QUICK_CHAT_WINDOW_WIDTH = 320
export const QUICK_CHAT_HEADER_HEIGHT = 32
export const QUICK_CHAT_ROW_HEIGHT = 36
export const QUICK_CHAT_BODY_PADDING = 6

/** 透明区域同样会拦截点击，因此窗口高度必须与内容一致。没有条目时保留一行用于提示 */
export function getQuickChatWindowHeight(itemCount: number) {
  return (
    QUICK_CHAT_HEADER_HEIGHT +
    Math.max(itemCount, 1) * QUICK_CHAT_ROW_HEIGHT +
    QUICK_CHAT_BODY_PADDING * 2
  )
}
