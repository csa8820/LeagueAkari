<template>
  <NTooltip class="max-w-72!">
    <template #trigger>
      <span class="inline-flex flex-none!">
        <NButton
          size="small"
          :type="active ? 'primary' : 'default'"
          :secondary="!active"
          :disabled="!supported"
          @click="recognition.setEnabled(!enabled)"
        >
          <template #icon><Hexagon /></template>
          {{ t(active ? 'stop' : 'start') }}
        </NButton>
      </span>
    </template>
    <div v-if="active" role="status">{{ t(`status.${store.state.overlayStatus}`) }}</div>
    <div v-else>{{ t(supported ? 'description' : 'unsupported') }}</div>
    <div v-if="supported" class="mt-1 opacity-70">
      {{ shortcut ? t('shortcut', { shortcut }) : t('shortcutUnset') }}
    </div>
  </NTooltip>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AugmentRecognitionRenderer } from '@renderer-shared/shards/augment-recognition'
import { useAugmentRecognitionStore } from '@renderer-shared/shards/augment-recognition/store'
import { Hexagon } from '@vicons/tabler'
import { useTranslation } from 'i18next-vue'
import { NButton, NTooltip } from 'naive-ui'
import { computed } from 'vue'

const { t } = useTranslation('renderer', { keyPrefix: 'augmentOverlay' })
const app = useAppCommonStore()
const store = useAugmentRecognitionStore()
const recognition = useInstance(AugmentRecognitionRenderer)

const supported = computed(() => app.platform === 'win32')
const enabled = computed(() => store.settings.enabled)
const shortcut = computed(() => store.settings.toggleShortcut?.replaceAll('+', ' + '))
const active = computed(() => supported.value && enabled.value)
</script>
