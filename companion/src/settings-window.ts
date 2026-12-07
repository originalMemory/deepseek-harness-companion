/** One device-local settings window; form actions are handled by its owning main process. */
import { app, BrowserWindow, dialog } from 'electron'
import { loadWindowBounds, rememberWindowBounds } from './window-state.ts'
import { settingsCopy } from './settings-copy.ts'
import { settingsDocument, settingsTarget, type SettingsSnapshot, type SettingsTab } from './settings-view.ts'
import { readWallpaperSettings, type WallpaperSettings } from './wallpaper-settings.ts'
import { readShellPreferences, type ShellPreferences } from './shell-preferences.ts'
import type { CompanionMessages } from './locale.ts'

/** Settings actions act on their existing owners; false reports a rejected or failed save. */
export interface SettingsActions {
  snapshot(): SettingsSnapshot
  preferences(value: ShellPreferences): void
  wallpaper(value: WallpaperSettings, next: boolean): Promise<boolean>
  pet(enabled: boolean, scale: number): boolean
  resetPetPosition(): void
  stopReading(): void
  changeServer(): void
}

/** Open the local settings page without giving it filesystem, credential or server APIs.
 * @param parent - Remote window owning this page's lifetime.
 * @param actions - Existing preference and feature owners.
 * @param messages - OS-localized window failure messages.
 * @param initialTab - Category selected when first opened.
 * @returns The local settings window.
 */
export function openSettingsWindow(parent: BrowserWindow, actions: SettingsActions, messages: CompanionMessages, initialTab: SettingsTab = 'general'): BrowserWindow {
  const copy = settingsCopy(messages.language), directory = app.getPath('userData'), file = 'settings-window-state.json'
  const bounds = loadWindowBounds(directory, messages, file)
  const window = new BrowserWindow({ parent, width: 824, height: 720, ...bounds, minWidth: 480, minHeight: 480, show: false,
    title: copy.title, autoHideMenuBar: true,
    webPreferences: { partition: 'companion-local-settings', nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true },
  })
  rememberWindowBounds(window, directory, messages, file)
  window.setMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  let page = '', busy = false
  const render = async (tab: SettingsTab, status = '', failed = false, draft?: Partial<SettingsSnapshot>): Promise<void> => {
    const snapshot = actions.snapshot()
    if (draft !== undefined) Object.assign(snapshot, draft)
    page = `data:text/html;charset=utf-8,${encodeURIComponent(settingsDocument(snapshot, copy, tab, status, failed))}`
    try { await window.loadURL(page) } catch (error) {
      if (!window.isDestroyed()) throw error
    }
  }
  window.webContents.on('will-navigate', (event, url) => {
    event.preventDefault()
    if (busy || window.webContents.getURL() !== page) return
    const request = new URL(url)
    if (request.origin + request.pathname !== settingsTarget) return
    const params = request.searchParams, tab = params.get('tab'), action = params.get('action')
    if (tab !== 'general' && tab !== 'speech' && tab !== 'wallpaper' && tab !== 'pet') return
    if (!['save', 'choose', 'next', 'rescan', 'stop', 'resetPosition', 'resetSize', 'change'].includes(action ?? '')) return
    busy = true
    void (async () => {
      let saved = true, draft: Partial<SettingsSnapshot> | undefined
      if (tab === 'wallpaper') {
        const value = readWallpaperSettings({ dir: params.get('dir'), enabled: params.has('enabled'), recursive: params.has('recursive'),
          order: params.get('order'), intervalMin: Number(params.get('intervalMin')), dim: Number(params.get('dim')),
          whiten: Number(params.get('whiten')), blur: Number(params.get('blur')), transitionMs: Number(params.get('transitionMs')) })
        if (action === 'choose') {
          const result = await dialog.showOpenDialog(window, { title: copy.folderTitle, properties: ['openDirectory'] })
          if (!result.canceled && result.filePaths[0] !== undefined) { value.dir = result.filePaths[0]; value.enabled = true }
          draft = { wallpaper: value }
        } else if (action === 'save' || action === 'next' || action === 'rescan') saved = await actions.wallpaper(value, action === 'next')
        else throw new Error('Unsupported background action')
      } else if (tab === 'speech' && action === 'stop') {
        actions.stopReading()
        draft = { preferences: readShellPreferences({ readAloud: params.has('readAloud'), voice: params.get('voice') }) }
      }
      else if (tab === 'speech' && action === 'save') actions.preferences(readShellPreferences({ readAloud: params.has('readAloud'), voice: params.get('voice') }))
      else if (tab === 'pet') {
        const scale = action === 'resetSize' ? 1 : Number(params.get('scale')) / 100
        if (!Number.isFinite(scale) || scale < 0.5 || scale > 1.5) throw new Error('Invalid character scale')
        if (action === 'resetPosition') { actions.resetPetPosition(); draft = { pet: { enabled: params.has('petEnabled'), scale } } }
        else if (action === 'save' || action === 'resetSize') saved = actions.pet(params.has('petEnabled'), scale)
        else throw new Error('Unsupported pet action')
      } else if (tab === 'general' && action === 'change') { window.close(); actions.changeServer(); return }
      else throw new Error('Unsupported settings action')
      if (!window.isDestroyed()) await render(tab, action === 'stop' ? copy.stopped : draft !== undefined ? '' : saved ? copy.saved : copy.failed, !saved, draft)
    })().catch(async (error: unknown) => {
      console.warn('Companion settings action failed', error)
      if (window.isDestroyed()) return
      try { await render(tab, copy.failed, true) } catch (renderError) {
        console.warn('Companion settings page unavailable', renderError)
        if (!window.isDestroyed()) { dialog.showErrorBox(copy.title, copy.failed); window.destroy() }
      }
    }).finally(() => { busy = false })
  })
  const close = (): void => { if (!window.isDestroyed()) window.destroy() }
  parent.once('closed', close)
  window.once('closed', () => { parent.off('closed', close) })
  window.once('ready-to-show', () => { if (!window.isDestroyed()) window.show() })
  void render(initialTab).catch(() => { if (!window.isDestroyed()) { dialog.showErrorBox(copy.title, copy.failed); window.destroy() } })
  return window
}
