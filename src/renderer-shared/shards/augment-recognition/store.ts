import type { AugmentOverlayStatus } from '@shared/shards/augment-recognition'
import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'

export const useAugmentRecognitionStore = defineStore('shard:augment-recognition-renderer', () => {
  const settings = shallowReactive({
    enabled: false,
    toggleShortcut: null as string | null
  })

  const state = shallowReactive({
    overlayStatus: 'idle' as AugmentOverlayStatus
  })

  return {
    settings,
    state
  }
})
