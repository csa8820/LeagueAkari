import {
  AUGMENT_TITLE_REGION,
  type AugmentRecognitionFrame,
  type GameCaptureKind
} from '@shared/shards/augment-recognition'

import type { ScreenRegion } from './title-tracker'

const MAX_FRAME_RATE = 2
/** 由系统在捕获时缩小画面，避免逐帧处理原始分辨率。 */
const MAX_WIDTH = 3840
const MAX_HEIGHT = 1080
const GRAB_TIMEOUT = 3000
const BLACK_LEVEL = 8
const BLACK_SAMPLE_STEP = 32
const SAMPLE_SIZE = 16

/** 捕获游戏窗口或屏幕，按需取出单帧。 */
export class GameCapture {
  private readonly _imageCapture: ImageCapture

  private constructor(
    readonly kind: GameCaptureKind,
    private readonly _track: MediaStreamTrack
  ) {
    this._imageCapture = new ImageCapture(_track)
  }

  static async open(kind: GameCaptureKind, sourceId: string) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        // Electron 沿用 Chromium 的旧版约束来指定桌面来源，标准类型中没有声明。
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sourceId,
          maxWidth: MAX_WIDTH,
          maxHeight: MAX_HEIGHT,
          maxFrameRate: MAX_FRAME_RATE
        }
      } as MediaTrackConstraints
    })

    return new GameCapture(kind, stream.getVideoTracks()[0])
  }

  get ended() {
    return this._track.readyState === 'ended'
  }

  close() {
    this._track.stop()
  }

  /** 返回海克斯名称区域。画面全黑时返回 null，常见于独占全屏。 */
  async grabTitleRegion(): Promise<AugmentRecognitionFrame | null> {
    const context = await this._drawTitleRegion()
    const { width, height } = context.canvas
    const { data } = context.getImageData(0, 0, width, height)

    if (isBlack(data)) {
      return null
    }

    return { pixels: new Uint8Array(data.buffer), width, height }
  }

  /** 各区域的平均颜色，依次为红、绿、蓝。 */
  async sampleColors(regions: readonly ScreenRegion[]) {
    const bitmap = await this._grabFrame()

    try {
      const context = new OffscreenCanvas(SAMPLE_SIZE, SAMPLE_SIZE).getContext('2d', {
        willReadFrequently: true
      })!

      return regions.map(({ left, top, width, height }) => {
        context.drawImage(
          bitmap,
          bitmap.width * left,
          bitmap.height * top,
          bitmap.width * width,
          bitmap.height * height,
          0,
          0,
          SAMPLE_SIZE,
          SAMPLE_SIZE
        )
        const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)

        return [0, 1, 2].map((channel) => {
          let sum = 0
          for (let offset = channel; offset < data.length; offset += 4) {
            sum += data[offset]
          }

          return sum / (SAMPLE_SIZE * SAMPLE_SIZE)
        })
      })
    } finally {
      bitmap.close()
    }
  }

  private async _drawTitleRegion() {
    const region = AUGMENT_TITLE_REGION
    const bitmap = await this._grabFrame()

    try {
      const scale = Math.min(1, MAX_HEIGHT / bitmap.height)
      const width = Math.round(bitmap.width * region.width * scale)
      const height = Math.round(bitmap.height * region.height * scale)
      const context = new OffscreenCanvas(width, height).getContext('2d', {
        willReadFrequently: true
      })!

      context.drawImage(
        bitmap,
        bitmap.width * region.left,
        bitmap.height * region.top,
        bitmap.width * region.width,
        bitmap.height * region.height,
        0,
        0,
        width,
        height
      )

      return context
    } finally {
      bitmap.close()
    }
  }

  private async _grabFrame() {
    let timer = 0

    try {
      return await Promise.race([
        this._imageCapture.grabFrame(),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(
            () => reject(new Error('Timed out waiting for a game frame')),
            GRAB_TIMEOUT
          )
        })
      ])
    } finally {
      window.clearTimeout(timer)
    }
  }
}

function isBlack(data: Uint8ClampedArray) {
  for (let offset = 0; offset < data.length; offset += BLACK_SAMPLE_STEP) {
    if (Math.max(data[offset], data[offset + 1], data[offset + 2]) >= BLACK_LEVEL) {
      return false
    }
  }

  return true
}
