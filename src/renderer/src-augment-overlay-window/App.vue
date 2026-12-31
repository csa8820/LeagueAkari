<template>
  <SetupInAppScope />
  <AkariResourceProvider :value="resources">
    <AugmentOverlay />
  </AkariResourceProvider>
</template>

<script setup lang="ts">
import { useColorThemeAttr } from '@renderer-shared/composables/useColorThemeAttr'
import {
  AkariResourceProvider,
  createAkariResourceProvider
} from '@renderer-shared/providers/akari-resource'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { SetupInAppScope } from '@renderer-shared/shards/setup-in-app-scope/setup-in-app-scope-component'

import AugmentOverlay from './AugmentOverlay.vue'

const app = useAppCommonStore()
const resources = createAkariResourceProvider()

// 选取界面本身是深色，浮层不跟随浅色主题。
useColorThemeAttr(() => ({ themeId: app.resolvedTheme.themeId, colorTheme: 'dark' }))
</script>
