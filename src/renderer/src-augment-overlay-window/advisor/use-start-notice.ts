import { useInstance } from '@renderer-shared/shards'
import { AugmentRecognitionRenderer } from '@renderer-shared/shards/augment-recognition'
import type { AugmentOverlayLayout, AugmentOverlayStatus } from '@shared/shards/augment-recognition'
import { type MaybeRefOrGetter, onScopeDispose, shallowRef, toValue, watch } from 'vue'

export type StartNotice = 'started' | 'windowed'

const NOTICE_LAYOUT: AugmentOverlayLayout = { left: 0.3, top: 0.2, width: 0.4 }
const NOTICE_DURATION = 3000
/** 从其他程序启动时，等回到游戏再提示。 */
const RETRY_INTERVAL = 1000

/** 启动后在游戏中提示一次，否则出现卡片之前无从得知是否生效。 */
export function useStartNotice(
  status: MaybeRefOrGetter<AugmentOverlayStatus>,
  /** 正在显示推荐时不再提示。 */
  busy: MaybeRefOrGetter<boolean>
) {
  const recognition = useInstance(AugmentRecognitionRenderer)
  const notice = shallowRef<StartNotice | null>(null)

  let timer = 0
  let done = false

  const finish = () => {
    window.clearTimeout(timer)
    done = true
    notice.value = null
  }

  const present = async () => {
    const shown = await recognition.presentOverlay(NOTICE_LAYOUT).catch(() => false)
    if (done) {
      return
    }

    timer = window.setTimeout(
      () => {
        if (!shown) {
          void present()
          return
        }

        finish()
        void recognition.hideOverlay()
      },
      shown ? NOTICE_DURATION : RETRY_INTERVAL
    )
  }

  watch(
    [() => toValue(status), () => toValue(busy)],
    ([value, isBusy]) => {
      if (done) {
        return
      }

      if (isBusy) {
        finish()
      } else if (!notice.value && ['waiting', 'watching', 'windowed'].includes(value)) {
        notice.value = value === 'windowed' ? 'windowed' : 'started'
        void present()
      }
    },
    { immediate: true }
  )

  onScopeDispose(finish)

  return notice
}
