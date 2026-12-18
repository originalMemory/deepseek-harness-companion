import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent, type MenuItemConstructorOptions } from 'electron'
import { companionMessages } from '../src/locale.ts'
import { hideCompanionWindow, installWindowChrome, remoteWindowChrome } from '../src/window-chrome.ts'

const native = vi.hoisted(() => ({
  handlers: new Map<string, (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown>(),
  items: [] as MenuItemConstructorOptions[],
}))
vi.mock('electron', () => ({
  app: Object.assign(new EventEmitter(), { isActive: vi.fn(() => true), hide: vi.fn(), show: vi.fn() }),
  nativeTheme: { shouldUseDarkColors: false },
  ipcMain: Object.assign(new EventEmitter(), {
    handle: (name: string, handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown) => { native.handlers.set(name, handler) },
    removeHandler: (name: string) => { native.handlers.delete(name) },
  }),
  Menu: {
    setApplicationMenu: vi.fn(),
    buildFromTemplate: (items: MenuItemConstructorOptions[]) => {
      native.items = items
      return { popup: ({ callback }: { callback?: () => void }) => { callback?.() } }
    },
  },
  BrowserWindow: class extends EventEmitter {
    webContents = Object.assign(new EventEmitter(), {
      mainFrame: { url: 'https://nas.example.com/remote/' }, getZoomFactor: () => 1,
      send: vi.fn(), sendInputEvent: vi.fn(),
    })
    isDestroyed = () => false
    isFullScreen = () => false
    isFocused = () => true
    blur = vi.fn()
    hide = vi.fn()
    setFullScreen = vi.fn()
    setTitleBarOverlay = vi.fn()
  },
}))
beforeEach(() => { vi.mocked(app.isActive).mockReturnValue(true) })
afterEach(() => { ipcMain.removeAllListeners(); app.removeAllListeners(); native.handlers.clear(); vi.restoreAllMocks(); vi.clearAllMocks() })

it.each(['meta', 'control'] as const)('opens unified settings on %s+comma and removes the keyboard listener on close', modifier => {
  const window = new BrowserWindow(), settings = vi.fn()
  installWindowChrome(window, 'https://nas.example.com', companionMessages('en'), vi.fn(), settings)
  const event = { preventDefault: vi.fn() }
  window.webContents.emit('before-input-event', event, { type: 'keyDown', key: ',', [modifier]: true })
  expect(settings).toHaveBeenCalledOnce()
  expect(event.preventDefault).toHaveBeenCalledOnce()
  window.webContents.emit('before-input-event', event, { type: 'keyDown', key: ',', [modifier]: true, isAutoRepeat: true })
  window.webContents.emit('before-input-event', event, { type: 'keyDown', key: ',', [modifier]: true, alt: true })
  expect(settings).toHaveBeenCalledOnce()
  const contents = window.webContents
  Object.defineProperty(window, 'webContents', { get() { throw new TypeError('Object has been destroyed') } })
  window.emit('closed')
  expect(contents.listenerCount('before-input-event')).toBe(0)
  expect(ipcMain.listenerCount('companion:avatar-host')).toBe(0)
})

it('uses the official native caption geometry and rejects unowned frames before opening menus', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  try {
    expect(remoteWindowChrome()).toMatchObject({ titleBarStyle: 'hidden', titleBarOverlay: { height: 40 } })
    const window = new BrowserWindow()
    const change = vi.fn()
    const wallpaper = vi.fn()
    installWindowChrome(window, 'https://nas.example.com', companionMessages('en'), change, wallpaper)
    const nativeEvent = { preventDefault: vi.fn() }
    window.emit('system-context-menu', nativeEvent)
    expect(nativeEvent.preventDefault).toHaveBeenCalledOnce()
    expect(window.webContents.listenerCount('context-menu')).toBe(0)
    await new Promise<void>(resolve => { setImmediate(resolve) })
    expect(native.items.slice(0, 2).map(item => item.label)).toEqual(['Change server…', 'Settings…'])
    ;(native.items[1]!.click as () => void)()
    expect(wallpaper).toHaveBeenCalledOnce()
    const handler = native.handlers.get('dsh-desktop:windows-menu')!
    const event = { sender: window.webContents, senderFrame: window.webContents.mainFrame } as IpcMainInvokeEvent
    const unchanged = native.items
    ipcMain.emit('companion:context-menu', { ...event, sender: {} }, 5, 5)
    ipcMain.emit('companion:context-menu', event, NaN, 5)
    expect(native.items).toBe(unchanged)
    ipcMain.emit('companion:context-menu', event, 5, 5)
    expect(native.items).toBe(unchanged)
    for (const invalid of [
      { ...event, senderFrame: { url: 'https://nas.example.com/' } },
      { ...event, sender: {} },
    ]) expect(() => handler(invalid as IpcMainInvokeEvent, 'application', 0, 40)).toThrow('rejected')
    expect(() => handler(event, 'application', NaN, 40)).toThrow('rejected')
    expect(() => handler(event, 'application', -1, 40)).toThrow('rejected')
    const frameUrl = vi.spyOn(window.webContents.mainFrame, 'url', 'get').mockReturnValue('https://attacker.example.com/')
    expect(() => handler(event, 'application', 0, 40)).toThrow('rejected')
    frameUrl.mockReturnValue('https://nas.example.com/')
    await handler(event, 'application', 0, 40)
    const action = native.items[0]!.click as () => void
    action()
    expect(change).toHaveBeenCalledOnce()
    ipcMain.emit('dsh-desktop:windows-appearance', event, 'en', 'rgba(249, 250, 251, 1)', '#0f1115')
    expect(window.setTitleBarOverlay).toHaveBeenCalledOnce()
    ipcMain.emit('dsh-desktop:windows-appearance', event, 'en', 'invalid', '#0f1115')
    expect(window.setTitleBarOverlay).toHaveBeenCalledOnce()
    window.emit('closed')
    expect(native.handlers.size).toBe(0)
    expect(ipcMain.listenerCount('dsh-desktop:windows-appearance')).toBe(0)
    expect(ipcMain.listenerCount('companion:context-menu')).toBe(0)
  } finally { vi.restoreAllMocks() }
})


it('uses the embedded macOS caption geometry', () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin')
  try {
    const chrome = remoteWindowChrome()
    expect(chrome.titleBarStyle).toBe('hiddenInset')
    expect(chrome.trafficLightPosition).toEqual({ x: 16, y: 18 })
    expect(chrome.titleBarOverlay).toBeUndefined()
  } finally { vi.restoreAllMocks() }
})


it('returns macOS application focus and restores other windows only after deactivation', () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin')
  const window = new BrowserWindow()
  hideCompanionWindow(window)
  expect(window.hide).toHaveBeenCalledOnce()
  expect(app.hide).toHaveBeenCalledOnce()
  expect(app.show).not.toHaveBeenCalled()
  app.emit('did-resign-active', {})
  expect(app.show).toHaveBeenCalledOnce()
  expect(window.hide).toHaveBeenCalledTimes(2)
  expect(vi.mocked(app.show).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(window.hide).mock.invocationCallOrder[1]!)
  expect(app.listenerCount('did-resign-active')).toBe(0)
  expect(vi.mocked(window.hide).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(app.hide).mock.invocationCallOrder[0]!)
})

it('does not hide or unhide the application when macOS focus already belongs elsewhere', () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin')
  vi.spyOn(app, 'isActive').mockReturnValue(false)
  hideCompanionWindow(new BrowserWindow())
  expect(app.hide).not.toHaveBeenCalled()
  expect(app.listenerCount('did-resign-active')).toBe(0)
})

it('hides only the window on Linux', () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('linux')
  const window = new BrowserWindow()
  hideCompanionWindow(window)
  expect(window.hide).toHaveBeenCalledOnce()
  expect(window.blur).not.toHaveBeenCalled()
  expect(app.hide).not.toHaveBeenCalled()
})

it.each([false, true])('waits for macOS fullscreen exit before hiding; destroyed=%s', destroyed => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin')
  const window = new BrowserWindow()
  vi.spyOn(window, 'isFullScreen').mockReturnValue(true)
  hideCompanionWindow(window)
  expect(window.setFullScreen).toHaveBeenCalledExactlyOnceWith(false)
  expect(window.hide).not.toHaveBeenCalled()
  expect(app.hide).not.toHaveBeenCalled()
  vi.spyOn(window, 'isDestroyed').mockReturnValue(destroyed)
  window.emit('leave-full-screen')
  expect(window.hide).toHaveBeenCalledTimes(destroyed ? 0 : 1)
  expect(app.hide).toHaveBeenCalledTimes(destroyed ? 0 : 1)
})


it.each([false, true])('yields Windows focus before hiding; fullscreen=%s', fullscreen => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  const window = new BrowserWindow()
  vi.spyOn(window, 'isFullScreen').mockReturnValue(fullscreen)
  hideCompanionWindow(window)
  expect(window.blur).toHaveBeenCalledOnce()
  expect(window.hide).toHaveBeenCalledOnce()
  expect(vi.mocked(window.blur).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(window.hide).mock.invocationCallOrder[0]!)
  expect(window.setFullScreen).not.toHaveBeenCalled()
  expect(app.hide).not.toHaveBeenCalled()
  expect(app.show).not.toHaveBeenCalled()
})

it('hides an unfocused Windows window without changing application focus', () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  const window = new BrowserWindow()
  vi.spyOn(window, 'isFocused').mockReturnValue(false)
  hideCompanionWindow(window)
  expect(window.hide).toHaveBeenCalledOnce()
  expect(window.blur).not.toHaveBeenCalled()
  expect(app.hide).not.toHaveBeenCalled()
})


it('does not access a macOS window destroyed before application deactivation', () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin')
  const window = new BrowserWindow()
  hideCompanionWindow(window)
  vi.spyOn(window, 'isDestroyed').mockReturnValue(true)
  app.emit('did-resign-active', {})
  expect(app.show).toHaveBeenCalledOnce()
  expect(window.hide).toHaveBeenCalledOnce()
  expect(app.listenerCount('did-resign-active')).toBe(0)
})
