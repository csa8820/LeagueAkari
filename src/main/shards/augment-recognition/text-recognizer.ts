import type { RecognizedText, TextImage } from '@shared/shards/augment-recognition'
import * as ort from 'onnxruntime-web/wasm'

const INPUT_HEIGHT = 48
const INPUT_WIDTH_STEP = 8
const PADDING = 0.15

export interface TextRecognizerAssets {
  model: Uint8Array
  characters: string
  wasm: Uint8Array
}

export class TextRecognizer {
  private constructor(
    private readonly _session: ort.InferenceSession,
    private readonly _characters: string[]
  ) {}

  static async create({ model, characters, wasm }: TextRecognizerAssets) {
    ort.env.wasm.wasmBinary = wasm
    ort.env.wasm.numThreads = 1
    ort.env.logLevel = 'error'

    const session = await ort.InferenceSession.create(model, { logSeverityLevel: 3 })

    // CTC 约定 0 为空白，字表之后追加空格。
    return new TextRecognizer(session, ['', ...characters.split('\n'), ' '])
  }

  async recognize(images: readonly TextImage[]) {
    const texts: RecognizedText[] = []

    for (const image of images) {
      texts.push(await this._recognizeImage(image))
    }

    return texts
  }

  private async _recognizeImage(image: TextImage) {
    const { data, width } = toInput(image)
    const output = await this._session.run({
      [this._session.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, INPUT_HEIGHT, width])
    })
    const { data: scores, dims } = output[this._session.outputNames[0]]

    return this._decode(scores as Float32Array, dims[1], dims[2])
  }

  private _decode(scores: Float32Array, steps: number, classes: number) {
    let text = ''
    let total = 0
    let count = 0
    let previous = 0

    for (let step = 0; step < steps; step++) {
      let best = 0
      for (let index = 1; index < classes; index++) {
        if (scores[step * classes + index] > scores[step * classes + best]) {
          best = index
        }
      }

      if (best !== 0 && best !== previous) {
        text += this._characters[best] ?? ''
        total += scores[step * classes + best]
        count++
      }

      previous = best
    }

    return { text: text.trim(), confidence: count > 0 ? total / count : 0 }
  }
}

/** 裁出文字并双线性缩放到模型要求的高度，通道顺序为 BGR，取值 -1 到 1。 */
function toInput({ pixels, width, height, box }: TextImage) {
  const padding = box.height * PADDING
  const left = box.x - padding
  const top = box.y - padding
  const scale = (box.height + padding * 2) / INPUT_HEIGHT

  const contentWidth = Math.round((box.width + padding * 2) / scale)
  const inputWidth = Math.ceil(contentWidth / INPUT_WIDTH_STEP) * INPUT_WIDTH_STEP
  const plane = INPUT_HEIGHT * inputWidth
  const data = new Float32Array(plane * 3)

  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)

  for (let y = 0; y < INPUT_HEIGHT; y++) {
    const sourceY = clamp(top + (y + 0.5) * scale - 0.5, height - 1)
    const y0 = Math.floor(sourceY)
    const y1 = Math.min(y0 + 1, height - 1)
    const fy = sourceY - y0

    for (let x = 0; x < inputWidth; x++) {
      const sourceX = clamp(left + (x + 0.5) * scale - 0.5, width - 1)
      const x0 = Math.floor(sourceX)
      const x1 = Math.min(x0 + 1, width - 1)
      const fx = sourceX - x0

      for (let channel = 0; channel < 3; channel++) {
        const at = (px: number, py: number) => pixels[(py * width + px) * 4 + 2 - channel]
        const upper = at(x0, y0) * (1 - fx) + at(x1, y0) * fx
        const lower = at(x0, y1) * (1 - fx) + at(x1, y1) * fx

        data[channel * plane + y * inputWidth + x] = (upper * (1 - fy) + lower * fy) / 127.5 - 1
      }
    }
  }

  return { data, width: inputWidth }
}
