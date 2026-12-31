/** 游戏画面中可能出现海克斯名称的区域，按整个画面的比例表示，左右对称。 */
export const AUGMENT_TITLE_REGION = { left: 0.1, top: 0.25, width: 0.8, height: 0.45 }

export interface PixelImage {
  /** RGBA */
  pixels: Uint8Array
  width: number
  height: number
}

/** AUGMENT_TITLE_REGION 对应的画面 */
export type AugmentRecognitionFrame = PixelImage

export interface TextBox {
  x: number
  y: number
  width: number
  height: number
}

/** 单行文字及其四周的少量背景 */
export interface TextImage extends PixelImage {
  /** 文字在图片中的位置 */
  box: TextBox
}

export interface RecognizedText {
  text: string

  /** 0 - 1 */
  confidence: number
}

export type GameCaptureKind = 'window' | 'screen'

/** 浮层位置，按整个画面的比例表示。top 为卡片上沿，浮层在其上方。 */
export interface AugmentOverlayLayout {
  left: number
  top: number
  width: number
}

/**
 * - idle：不在海克斯大乱斗对局中
 * - waiting：没有待选的轮次
 * - watching：等待选取界面出现
 * - showing：正在显示推荐
 * - searching：找不到游戏窗口
 * - failed：读取不到游戏画面
 * - windowed：窗口模式下无法对齐卡片
 */
export type AugmentOverlayStatus =
  'idle' | 'waiting' | 'watching' | 'showing' | 'searching' | 'failed' | 'windowed'
