import { useInstance } from '@renderer-shared/shards'
import { AugmentRecognitionRenderer } from '@renderer-shared/shards/augment-recognition'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import type {
  AugmentOverlayStatus,
  AugmentRecognitionFrame,
  GameCaptureKind,
  TextBox
} from '@shared/shards/augment-recognition'
import { findTitleRows } from '@shared/shards/augment-recognition/title-rows'
import { formatError } from '@shared/utils/errors'
import { type MaybeRefOrGetter, onScopeDispose, shallowRef, toValue, watch } from 'vue'

import { type AugmentName, type AugmentTitleMatch, matchAugmentTitles } from './augment-titles'
import { GameCapture } from './game-capture'
import {
  type CursorPosition,
  cropText,
  findCard,
  getCardLayout,
  getRerollButtons,
  isRerollAvailable,
  isSameTitle
} from './title-tracker'

const VISIBLE_INTERVAL = 400
/** 等待第二次确认或判断界面是否消失。 */
const CONFIRM_INTERVAL = 200
const SEARCH_INTERVAL = 600
const MAX_SEARCH_INTERVAL = 1500
/** 长时间没有出现选取界面时放慢，减少对游戏的影响。 */
const SLOW_SEARCH_INTERVAL = 2500
const RETRY_INTERVAL = 3000
/** 没有待选的轮次时不捕获画面，只检查轮次变化。 */
const IDLE_INTERVAL = 1000

/** 选取界面可能很久以后才打开，超过该时间只放慢，不停止。 */
const SLOW_SEARCH_AFTER = 180_000
/** 选定后继续观察一段时间，界面再次出现说明只是被隐藏。 */
const SETTLE_DURATION = 60_000
const FAST_SETTLE_DURATION = 10_000

const MAX_BLACK_FRAMES = 3
const MAX_MISSES = 2
const CURSOR_INTERVAL = 100
/** 点击可能早于最后一次看到卡片。 */
const CURSOR_LEAD = 300

/** 游戏设置中的窗口模式，此时无法换算卡片和鼠标的位置。 */
const WINDOWED_MODE = 1

interface VisibleHand {
  match: AugmentTitleMatch
  row: TextBox[]
  frame: AugmentRecognitionFrame
  lastSeen: number
  missedAt: number | null
  misses: number
  /** 连续两次看到相同的名称后才通知调用方。 */
  reported: boolean
}

/** 轮到选取海克斯时查看游戏画面，通知出现的海克斯和最终选定的一个。 */
export function useAugmentRecognition(options: {
  available: MaybeRefOrGetter<boolean>
  /** 等待选取时为已开放的轮次数，变化时重新开始等待。没有待选的轮次时为 null。 */
  round: MaybeRefOrGetter<number | null>
  names: MaybeRefOrGetter<readonly AugmentName[]>
  /** rerollable 为其中仍可重随的海克斯。 */
  onRecognized: (augmentIds: number[], rerollable: number[]) => void
  onPicked: (augmentId: number) => void
}) {
  const recognition = useInstance(AugmentRecognitionRenderer)
  const client = useInstance(LeagueClientRenderer)
  const logger = useInstance(LoggerRenderer)

  const status = shallowRef<AugmentOverlayStatus>('idle')
  /** 当前可见的卡片，从左到右，没有认出时为 null。 */
  const visibleHand = shallowRef<{ cards: (number | null)[] } | null>(null)

  let capture: GameCapture | null = null

  let kind: GameCaptureKind = 'window'
  let blackFrames = 0

  let hand: VisibleHand | null = null
  let round: number | null = null
  let searchedSince = 0
  let settleUntil = 0
  let searchInterval = SEARCH_INTERVAL

  let cursorTimer = 0
  let cursors: (CursorPosition & { at: number })[] = []

  const hideOverlay = () => {
    if (visibleHand.value) {
      visibleHand.value = null
      void recognition.hideOverlay()
    }
  }

  const setHand = (next: VisibleHand | null) => {
    hand = next

    if (!next) {
      window.clearInterval(cursorTimer)
      cursorTimer = 0
      cursors = []
      hideOverlay()
    } else if (cursorTimer === 0) {
      cursorTimer = window.setInterval(async () => {
        const at = performance.now()
        const position = await recognition.getCursorPosition().catch(() => null)

        if (position && hand) {
          const since = hand.lastSeen - CURSOR_LEAD
          cursors = [...cursors.filter((item) => item.at >= since), { ...position, at }]
        }
      }, CURSOR_INTERVAL)
    }
  }

  const closeCapture = () => {
    capture?.close()
    capture = null
    setHand(null)
  }

  const openCapture = async (signal: AbortSignal) => {
    const sourceId = await recognition.getCaptureSourceId(kind)
    if (!sourceId || signal.aborted) {
      return null
    }

    const opened = await GameCapture.open(kind, sourceId)
    if (signal.aborted) {
      opened.close()
      return null
    }

    capture = opened
    // 提前加载识别模型，减少出现卡片后的等待。
    void recognition.recognize([]).catch(() => {})
    return opened
  }

  const seeHand = (
    next: Pick<VisibleHand, 'match' | 'row' | 'frame'>,
    buttonColors: number[][]
  ) => {
    const reported = hand?.match.augmentIds.join() === next.match.augmentIds.join()
    setHand({ ...next, lastSeen: performance.now(), missedAt: null, misses: 0, reported })

    if (reported) {
      const { augmentIds, cards } = next.match
      const rerollable = cards.filter(
        (id, index) => id !== null && isRerollAvailable(buttonColors[index])
      ) as number[]

      options.onRecognized(augmentIds, rerollable)
      visibleHand.value = { cards: next.match.cards }
      status.value = 'showing'
      // 每次都重新提交，切换到其他程序时由主进程隐藏。
      void recognition.presentOverlay(getCardLayout(next.row, next.frame))
    }
  }

  /** 界面消失时鼠标所在的卡片就是选定的海克斯。隐藏界面的按钮不在卡片上。 */
  const loseHand = (current: VisibleHand) => {
    current.missedAt ??= performance.now()
    current.misses++
    hideOverlay()

    if (current.misses < MAX_MISSES) {
      return
    }

    const cards = cursors
      .filter(({ at }) => at <= current.missedAt!)
      .map((position) => findCard(current.row, current.frame, position))
    const card = cards.findLast((index) => index !== null)
    const augmentId = card === undefined || card === null ? null : current.match.cards[card]

    setHand(null)
    searchedSince = performance.now()

    status.value = 'watching'

    if (current.reported && augmentId !== null) {
      settleUntil = performance.now() + SETTLE_DURATION
      options.onPicked(augmentId)
    }
  }

  const findHand = async (frame: AugmentRecognitionFrame) => {
    const rows = findTitleRows(frame)

    const same =
      hand &&
      rows.find(
        (row) =>
          row.length === hand!.row.length &&
          row.every((box, index) =>
            isSameTitle({ frame: hand!.frame, box: hand!.row[index] }, frame, box)
          )
      )
    if (hand && same) {
      return { match: hand.match, row: hand.row, frame: hand.frame }
    }

    for (const row of rows) {
      const texts = await recognition.recognize(row.map((box) => cropText(frame, box)))
      const match = matchAugmentTitles(texts, toValue(options.names))

      if (match) {
        return { match, row, frame }
      }
    }

    return null
  }

  /** 返回距离下次查看的时间。 */
  const inspect = async (signal: AbortSignal) => {
    const now = performance.now()
    const nextRound = toValue(options.round)

    if (nextRound !== round) {
      round = nextRound
      searchedSince = now
      searchInterval = SEARCH_INTERVAL
      kind = 'window'
      blackFrames = 0
    }

    if (round === null && !hand && now >= settleUntil) {
      closeCapture()
      status.value = 'waiting'
      return IDLE_INTERVAL
    }

    if (capture?.ended) {
      closeCapture()
    }

    const current = capture ?? (await openCapture(signal))
    if (!current) {
      status.value = 'searching'
      return RETRY_INTERVAL
    }

    const frame = await current.grabTitleRegion()
    if (!frame) {
      blackFrames++

      // 部分环境捕获不到游戏窗口，改为捕获整个屏幕。
      if (blackFrames >= MAX_BLACK_FRAMES && kind === 'window') {
        kind = 'screen'
        blackFrames = 0
        closeCapture()
      } else if (blackFrames >= MAX_BLACK_FRAMES) {
        status.value = 'failed'
        return RETRY_INTERVAL
      }

      return SEARCH_INTERVAL
    }

    blackFrames = 0
    const found = await findHand(frame)
    if (signal.aborted) {
      return IDLE_INTERVAL
    }

    if (found) {
      const colors = await current.sampleColors(getRerollButtons(found.row, found.frame))
      if (signal.aborted) {
        return IDLE_INTERVAL
      }

      seeHand(found, colors)
      searchInterval = SEARCH_INTERVAL
      return hand?.reported ? VISIBLE_INTERVAL : CONFIRM_INTERVAL
    }

    if (hand) {
      loseHand(hand)
      return CONFIRM_INTERVAL
    }

    status.value = 'watching'

    const slowAfter = round === null ? FAST_SETTLE_DURATION : SLOW_SEARCH_AFTER
    if (now - searchedSince >= slowAfter) {
      return SLOW_SEARCH_INTERVAL
    }

    // 战斗画面可能反复触发文字识别，逐渐拉长间隔。
    searchInterval = Math.min(searchInterval * 1.25, MAX_SEARCH_INTERVAL)
    return searchInterval
  }

  const run = async (signal: AbortSignal) => {
    const windowed = await client.httpClient
      .get('/lol-game-settings/v1/game-settings')
      .then(({ data }) => data?.General?.WindowMode === WINDOWED_MODE)
      .catch(() => false)

    if (windowed) {
      if (!signal.aborted) {
        status.value = 'windowed'
      }

      return
    }

    while (!signal.aborted) {
      let delay = RETRY_INTERVAL

      try {
        delay = await inspect(signal)
      } catch (error) {
        if (!signal.aborted) {
          logger.warn('augment-overlay', 'Augment recognition failed', formatError(error))
          closeCapture()
          status.value = 'failed'
        }
      }

      await new Promise((resolve) => window.setTimeout(resolve, delay))
    }
  }

  let controller: AbortController | null = null

  const stop = () => {
    controller?.abort()
    controller = null
    closeCapture()

    kind = 'window'
    blackFrames = 0
    round = null
    settleUntil = 0
    status.value = 'idle'
  }

  watch(
    () => toValue(options.available),
    (value) => {
      stop()

      if (value) {
        controller = new AbortController()
        void run(controller.signal)
      }
    },
    { immediate: true }
  )

  onScopeDispose(stop)

  return { hand: visibleHand, status }
}
