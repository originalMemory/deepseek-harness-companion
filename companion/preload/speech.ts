/** Playback commands travel only from the window owner into its isolated preload. */
import { ipcRenderer } from 'electron'
import { BackgroundReader, type SpeechTarget } from '../src/speech-client.ts'

/** Install background reply playback for this document; page exit cancels its queue. */
export function installBackgroundReader(): void {
  const base = new URL(document.baseURI)
  if (base.origin !== location.origin) { ipcRenderer.send('companion:speech-state', 'failed'); return }
  const reader = new BackgroundReader(base.href, state => { ipcRenderer.send('companion:speech-state', state) })
  const read = (_event: Electron.IpcRendererEvent, target: SpeechTarget): void => { reader.read(target) }
  const stop = (): void => { reader.stop() }
  ipcRenderer.on('companion:read-aloud', read)
  ipcRenderer.on('companion:stop-reading', stop)
  window.addEventListener('pagehide', () => {
    reader.dispose()
    ipcRenderer.removeListener('companion:read-aloud', read)
    ipcRenderer.removeListener('companion:stop-reading', stop)
  }, { once: true })
}
