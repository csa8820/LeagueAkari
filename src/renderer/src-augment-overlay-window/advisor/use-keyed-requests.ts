import { formatError } from '@shared/utils/errors'
import {
  type MaybeRefOrGetter,
  computed,
  onScopeDispose,
  shallowReactive,
  toValue,
  watch
} from 'vue'

type Entry<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string }

/** 按 ID 逐个加载并保留结果。scope 变化时取消请求并清空，scope 为 null 时不加载。 */
export function useKeyedRequests<T>(
  scope: MaybeRefOrGetter<string | null>,
  ids: MaybeRefOrGetter<readonly number[]>,
  load: (id: number, signal: AbortSignal) => Promise<T>
) {
  const entries = shallowReactive(new Map<number, Entry<T>>())
  let controller = new AbortController()

  const request = async (id: number) => {
    const { signal } = controller
    entries.set(id, { status: 'loading' })

    try {
      const data = await load(id, signal)
      if (!signal.aborted) {
        entries.set(id, { status: 'ready', data })
      }
    } catch (error) {
      if (!signal.aborted) {
        entries.set(id, { status: 'error', message: formatError(error) })
      }
    }
  }

  const reset = () => {
    controller.abort()
    controller = new AbortController()
    entries.clear()
  }

  const requestMissing = () => {
    if (toValue(scope) === null) {
      return
    }

    for (const id of toValue(ids)) {
      if (!entries.has(id)) {
        void request(id)
      }
    }
  }

  watch(
    [() => toValue(scope), () => toValue(ids).join()],
    ([nextScope], [previousScope]) => {
      if (nextScope !== previousScope) {
        reset()
      }

      requestMissing()
    },
    { immediate: true }
  )

  onScopeDispose(() => controller.abort())

  const active = computed(() => toValue(ids).map((id) => entries.get(id)))

  return {
    get: (id: number) => {
      const entry = entries.get(id)
      return entry?.status === 'ready' ? entry.data : null
    },

    loading: computed(() => active.value.some((entry) => entry?.status === 'loading')),
    failed: computed(() => active.value.some((entry) => entry?.status === 'error')),

    retry: () => {
      for (const id of toValue(ids)) {
        if (entries.get(id)?.status === 'error') {
          void request(id)
        }
      }
    }
  }
}
