import type { TextImage } from '@shared/shards/augment-recognition'
import { parentPort, workerData } from 'node:worker_threads'

import { TextRecognizer, type TextRecognizerAssets } from './text-recognizer'

const recognizer = TextRecognizer.create(workerData as TextRecognizerAssets)

parentPort!.on('message', async (images: TextImage[]) => {
  try {
    const texts = await (await recognizer).recognize(images)
    parentPort!.postMessage({ texts })
  } catch (error) {
    parentPort!.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
})

recognizer.catch(() => {})
