import modelPath from '@resources/ocr/pp-ocrv5-mobile-rec.onnx?asset&asarUnpack'
import charactersPath from '@resources/ocr/pp-ocrv5-mobile-rec.txt?asset&asarUnpack'
import type { RecognizedText, TextImage } from '@shared/shards/augment-recognition'
import { readFile } from 'node:fs/promises'
import type { Worker } from 'node:worker_threads'
import wasmPath from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?asset'

import createRecognizerWorker from './recognizer-worker?nodeWorker'

/** 模型占用较多内存，两轮选取之间释放。 */
const IDLE_TIMEOUT = 30_000

type WorkerReply = { texts: RecognizedText[] } | { error: string }

/** 在独立线程中运行识别模型，识别时加载，闲置后释放。 */
export class RecognizerExecutor {
  private _worker: Promise<Worker> | null = null
  private _queue: Promise<unknown> = Promise.resolve()
  private _idleTimer: NodeJS.Timeout | undefined

  recognize(images: TextImage[]): Promise<RecognizedText[]> {
    clearTimeout(this._idleTimer)

    const result = this._queue.then(() => this._run(images))
    const settled = result
      .catch(() => {})
      .then(() => {
        if (this._queue === settled) {
          this._idleTimer = setTimeout(() => void this.dispose(), IDLE_TIMEOUT)
        }
      })
    this._queue = settled

    return result
  }

  async dispose() {
    clearTimeout(this._idleTimer)
    const worker = this._worker
    this._worker = null
    await (await worker?.catch(() => null))?.terminate()
  }

  private async _run(images: TextImage[]) {
    this._worker ??= this._createWorker()
    const pending = this._worker

    try {
      const worker = await pending

      return await new Promise<RecognizedText[]>((resolve, reject) => {
        const settle = (action: () => void) => {
          worker.off('message', onMessage)
          worker.off('error', onError)
          worker.off('exit', onExit)
          action()
        }

        const onMessage = (reply: WorkerReply) =>
          settle(() => ('texts' in reply ? resolve(reply.texts) : reject(new Error(reply.error))))
        const onError = (error: Error) => settle(() => reject(error))
        const onExit = () => settle(() => reject(new Error('Recognizer worker exited')))

        worker.on('message', onMessage)
        worker.on('error', onError)
        worker.on('exit', onExit)
        worker.postMessage(images)
      })
    } catch (error) {
      // 下次识别时重新创建线程。
      if (this._worker === pending) {
        await this.dispose()
      }

      throw error
    }
  }

  private async _createWorker() {
    const [model, characters, wasm] = await Promise.all([
      readFile(modelPath),
      readFile(charactersPath, 'utf-8'),
      readFile(wasmPath)
    ])

    return createRecognizerWorker({ workerData: { model, characters, wasm } })
  }
}
