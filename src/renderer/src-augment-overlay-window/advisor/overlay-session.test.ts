import type { AugmentOverlayStatus } from '@shared/shards/augment-recognition'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

const mocks = vi.hoisted(() => ({
  rows: [] as unknown[][],
  recognition: {
    getCaptureSourceId: vi.fn(async () => 'window:1'),
    getCursorPosition: vi.fn(async () => null),
    recognize: vi.fn(async (images: unknown[]) =>
      images.map((_, index) => ({ text: ['回归基本功', '虚幻武器'][index], confidence: 1 }))
    ),
    presentOverlay: vi.fn(async () => true),
    hideOverlay: vi.fn(async () => {})
  }
}))

vi.mock('@renderer-shared/shards', () => ({
  useInstance: () => ({
    ...mocks.recognition,
    httpClient: { get: async () => ({ data: {} }) },
    warn: vi.fn()
  })
}))
vi.mock('@renderer-shared/shards/augment-recognition', () => ({
  AugmentRecognitionRenderer: class {}
}))
vi.mock('@renderer-shared/shards/league-client', () => ({ LeagueClientRenderer: class {} }))
vi.mock('@renderer-shared/shards/logger', () => ({ LoggerRenderer: class {} }))
vi.mock('@shared/shards/augment-recognition/title-rows', () => ({
  findTitleRows: () => mocks.rows,
  isTextPixel: () => false
}))
vi.mock('./game-capture', () => ({
  GameCapture: {
    open: async () => ({
      ended: false,
      close: () => {},
      grabTitleRegion: async () => ({
        pixels: new Uint8Array(400 * 100 * 4),
        width: 400,
        height: 100
      }),
      sampleColors: async (regions: unknown[]) => regions.map(() => [80, 60, 40])
    })
  }
}))

const { useAugmentRecognition } = await import('./use-augment-recognition')
const { useStartNotice } = await import('./use-start-notice')

const HAND = [
  { x: 50, y: 40, width: 60, height: 10 },
  { x: 290, y: 40, width: 60, height: 10 }
]

describe('augment overlay session', () => {
  let scope = effectScope()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    scope = effectScope()
    mocks.rows = []
    mocks.recognition.presentOverlay.mockReset().mockResolvedValue(true)
  })

  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('still recognizes augments that are opened long after the round unlocks', async () => {
    const onRecognized = vi.fn()

    scope.run(() =>
      useAugmentRecognition({
        available: true,
        round: 1,
        names: [
          { id: 1, name: '回归基本功' },
          { id: 2, name: '虚幻武器' }
        ],
        onRecognized,
        onPicked: vi.fn()
      })
    )

    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(onRecognized).not.toHaveBeenCalled()

    mocks.rows = [HAND]
    await vi.advanceTimersByTimeAsync(5000)
    expect(onRecognized).toHaveBeenCalledWith([1, 2], [1, 2])
    expect(mocks.recognition.presentOverlay).toHaveBeenCalled()
  })

  it('announces the start once, waiting until the game is in front', async () => {
    const status = ref<AugmentOverlayStatus>('idle')
    const notice = scope.run(() => useStartNotice(status, false))!
    mocks.recognition.presentOverlay.mockResolvedValue(false)

    status.value = 'watching'
    await nextTick()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(notice.value).toBe('started')

    mocks.recognition.presentOverlay.mockResolvedValue(true)
    await vi.advanceTimersByTimeAsync(5000)
    expect(notice.value).toBeNull()

    status.value = 'waiting'
    await nextTick()
    expect(notice.value).toBeNull()
  })
})
