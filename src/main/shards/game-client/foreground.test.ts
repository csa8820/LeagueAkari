import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GameClientMain } from './index'

const native = vi.hoisted(() => ({
  pids: [] as number[],
  foreground: 0,
  getPidsByName: vi.fn(async () => native.pids)
}))

vi.mock('@main/native', () => ({
  NATIVE_SUPPORT: { isProcessForeground: { available: true } },
  getPidsByName: native.getPidsByName,
  isProcessForeground: (pid: number) => pid === native.foreground,
  // 已退出的进程仍有句柄未释放时，系统依然允许打开。
  isProcessRunning: () => true,
  terminateProcess: vi.fn()
}))
vi.mock('../client-installation', () => ({ ClientInstallationMain: class {} }))
vi.mock('../ipc', () => ({ AkariIpcMain: class {} }))
vi.mock('../keyboard-shortcuts', () => ({ KeyboardShortcutsMain: class {} }))
vi.mock('../league-client', () => ({ LeagueClientMain: class {} }))
vi.mock('../logger-factory', () => ({ LoggerFactoryMain: class {} }))
vi.mock('../mobx-utils', () => ({ MobxUtilsMain: class {} }))
vi.mock('../setting-factory', () => ({ SettingFactoryMain: class {} }))
vi.mock('./settings-file-controller', () => ({ GameClientSettingsFileController: class {} }))

function createClient() {
  return Object.assign(Object.create(GameClientMain.prototype), {
    _gameClientCachedRunningPids: []
  }) as GameClientMain
}

describe('game client foreground detection', () => {
  beforeEach(() => {
    native.getPidsByName.mockClear()
  })

  it('follows the new game process when the previous one still looks alive', async () => {
    const client = createClient()

    native.pids = [100]
    native.foreground = 100
    await expect(client.isGameClientForegroundCached()).resolves.toBe(true)

    native.pids = [200]
    native.foreground = 200
    await expect(client.isGameClientForegroundCached()).resolves.toBe(true)

    native.foreground = 999
    await expect(client.isGameClientForegroundCached()).resolves.toBe(false)
  })

  it('does not enumerate processes again while the known game is in front', async () => {
    const client = createClient()

    native.pids = [100]
    native.foreground = 100
    await client.isGameClientForegroundCached()
    await client.isGameClientForegroundCached()

    expect(native.getPidsByName).toHaveBeenCalledTimes(1)
  })
})
