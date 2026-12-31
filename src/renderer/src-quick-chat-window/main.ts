import 'reflect-metadata'

import '@renderer-shared/assets/css/tailwind.css'

import '@renderer-shared/assets/css/base-styles.css'
import { i18next } from '@renderer-shared/i18n'
import I18nextVue from 'i18next-vue'
import { createPinia } from 'pinia'
import { createApp } from 'vue'

import App from './App.vue'
import './assets/css/styles.css'
import { manager } from './shards'

// 该窗口会在游戏中置顶，加载失败时不使用 alert 打断游戏
try {
  const app = createApp(App).use(createPinia()).use(I18nextVue, { i18next }).use(manager)
  await manager.setup()
  app.mount('#app')
} catch (error) {
  console.error('League Akari 无法正确加载：', error)
}
