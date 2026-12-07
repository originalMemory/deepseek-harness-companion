/** Isolated caption UI; exposes no Node or Harness Host API to remote documents. */
import { ipcRenderer } from 'electron'
import { installBackgroundReader } from './speech.ts'
import { installWallpaperPresentation } from './wallpaper.ts'
import { syncWindowFullscreen } from '../../apps/desktop/src/preload-platform.ts'
import { syncWindowsAppearance } from '../../apps/desktop/src/preload-windows.ts'
import { DRAG_MARK, INTERACTIVE_SELECTOR, RECALL_MARK, isDraggableAt } from '../../packages/client/web/src/window-drag/regions.ts'
import { installWindowDragRecall } from '../../packages/client/web/src/window-drag/recall.ts'

const conversationDragRow = `header[${DRAG_MARK}] > [data-conversation-header-leading] + div`

if (process.isMainFrame && ['http:', 'https:'].includes(location.protocol)) {
  // Synchronous state is available before the remote plugin's first script executes.
  let avatarHost = process.argv.includes('--companion-avatar-host')
    && ipcRenderer.sendSync('companion:avatar-host') === 'desktop' ? 'desktop' : 'web'
  const markHost = (): void => {
    if (document.documentElement !== null) document.documentElement.dataset.companionAvatarHost = avatarHost
  }
  const hostObserver = new MutationObserver(() => {
    if (document.documentElement !== null) { markHost(); hostObserver.disconnect() }
  })
  if (document.documentElement === null) hostObserver.observe(document, { childList: true })
  else markHost()
  const hostChanged = (_event: Electron.IpcRendererEvent, host: unknown): void => {
    if (host !== 'desktop' && host !== 'web') return
    avatarHost = host
    markHost()
    window.postMessage({ source: 'dsh-companion:electron', version: 1, type: 'host', host }, location.origin)
  }
  ipcRenderer.on('companion:avatar-host-changed', hostChanged)
  window.addEventListener('pagehide', () => {
    hostObserver.disconnect()
    ipcRenderer.removeListener('companion:avatar-host-changed', hostChanged)
  }, { once: true })
  installWallpaperPresentation()
  const startSpeech = (): void => { installBackgroundReader() }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', startSpeech, { once: true })
  else startSpeech()
  // data-platform opts into the official native keyboard bridge, which this remote client does not expose.
  const mark = (): void => {
    document.documentElement.dataset.companionPlatform = process.platform
    if (process.platform === 'win32') {
      const drag = document.createElement('div')
      drag.dataset.companionCaptionDrag = ''
      drag.setAttribute('aria-hidden', 'true')
      document.body.prepend(drag)
      window.addEventListener('pagehide', () => { drag.remove() }, { once: true })
    }
    if (process.platform === 'darwin' || process.platform === 'win32') {
      const style = document.createElement('style')
      style.textContent = `
        html[data-companion-platform='win32'] [data-companion-caption-drag] {
          position: fixed; top: env(titlebar-area-y, 0px); left: env(titlebar-area-x, 0px);
          width: env(titlebar-area-width, 100%);
          height: env(titlebar-area-height, var(--dsh-windows-titlebar-height, 40px));
          pointer-events: none; -webkit-app-region: drag;
        }
        html[data-companion-platform='darwin'] ${conversationDragRow} {
          -webkit-app-region: drag;
        }
        html[data-companion-platform='darwin'] [${RECALL_MARK}],
        html[data-companion-platform] body > :not(#root):not([aria-hidden='true']),
        html[data-companion-platform] :is(${INTERACTIVE_SELECTOR}) { -webkit-app-region: no-drag; }
      `
      document.head.append(style)
    }
    if (process.platform === 'darwin') {
      const stop = installWindowDragRecall({ document, platform: process.platform, rowSelector: conversationDragRow })
      window.addEventListener('pagehide', stop, { once: true })
    }
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mark, { once: true })
  else mark()
  syncWindowFullscreen()
  syncWindowsAppearance(false)
  if (process.platform === 'darwin') window.addEventListener('contextmenu', (event) => {
    const regions = Array.from(document.querySelectorAll('*')).flatMap(element => {
      const style = getComputedStyle(element)
      const region = style.getPropertyValue('-webkit-app-region')
      if ((region !== 'drag' && region !== 'no-drag') || style.visibility !== 'visible' || element.getClientRects().length === 0) return []
      const rect = element.getBoundingClientRect()
      return [{ x: rect.x, y: rect.y, width: rect.width, height: rect.height, draggable: region === 'drag' }]
    })
    if (!isDraggableAt(regions, event.clientX, event.clientY)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    ipcRenderer.send('companion:context-menu', event.clientX, event.clientY)
  }, true)
  ipcRenderer.on('companion:focus-composer', () => {
    const input = document.querySelector<HTMLElement>('[data-composer-input]')
    if (input !== null && input.getClientRects().length > 0 && input.isContentEditable) {
      input.focus({ preventScroll: true })
    }
  })
}
