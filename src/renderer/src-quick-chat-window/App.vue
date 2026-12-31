<template>
  <SetupInAppScope />
  <QuickChatPanel
    v-if="igs.state.quickChatPanel"
    :panel="igs.state.quickChatPanel"
    :pending-slots="igs.state.quickChatPendingSlots"
    @select="(slot) => ig.selectQuickChat(slot)"
    @close="() => ig.closeQuickChat()"
  />
</template>

<script setup lang="ts">
import { useColorThemeAttr } from '@renderer-shared/composables/useColorThemeAttr'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { InGameSendRenderer } from '@renderer-shared/shards/in-game-send'
import { useInGameSendStore } from '@renderer-shared/shards/in-game-send/store'
import { SetupInAppScope } from '@renderer-shared/shards/setup-in-app-scope/setup-in-app-scope-component'

import QuickChatPanel from './QuickChatPanel.vue'

const as = useAppCommonStore()
const igs = useInGameSendStore()
const ig = useInstance(InGameSendRenderer)

useColorThemeAttr(() => as.resolvedTheme)
</script>
