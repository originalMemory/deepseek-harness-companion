/** Window-owned playback bridge; the selected-origin preload performs authenticated synthesis. */
import { ipcMain, Notification, type BrowserWindow } from 'electron'
import type { CompletionNotice } from './completion-protocol.ts'
import type { ShellPreferences } from './shell-preferences.ts'
import type { CompanionMessages } from './locale.ts'
import { COMPANION_NAME } from './identity.ts'

/** Starts background readings without coupling notification delivery to synthesis success. */
export class BackgroundSpeech {
  private disposed = false
  private reported = false
  private readonly failures = new Set<Notification>()
  constructor(private readonly window: BrowserWindow, private readonly origin: string,
    private readonly preferences: () => ShellPreferences, private readonly messages: CompanionMessages) {
    ipcMain.on('companion:speech-state', this.received)
    window.once('closed', () => { this.dispose() })
  }
  /** @param notice - Deduplicated successful background completion with the full reply's ID. */
  read(notice: CompletionNotice): void {
    if (this.disposed || !this.preferences().readAloud || notice.messageId === undefined) return
    if (new URL(this.window.webContents.getURL()).origin !== this.origin) return
    this.window.webContents.send('companion:read-aloud', {
      sessionId: notice.sessionId, messageId: notice.messageId, voice: this.preferences().voice,
    })
  }
  /** Stop active and queued speech, including a synthesis request in flight. */
  stop(): void {
    if (!this.disposed && !this.window.isDestroyed()) this.window.webContents.send('companion:stop-reading')
  }
  /** Remove the IPC listener; page destruction releases its playback resources. */
  dispose(): void {
    this.disposed = true
    ipcMain.removeListener('companion:speech-state', this.received)
    for (const notice of this.failures) { notice.removeAllListeners(); notice.close() }
    this.failures.clear()
  }
  private readonly received = (event: Electron.IpcMainEvent, state: unknown): void => {
    if (this.disposed || event.sender !== this.window.webContents || event.senderFrame !== this.window.webContents.mainFrame
      || event.senderFrame === null || new URL(event.senderFrame.url).origin !== this.origin
      || !['idle', 'speaking', 'failed'].includes(String(state))) return
    if (state === 'idle') this.reported = false
    if (state === 'failed' && !this.reported) {
      this.reported = true
      const message = this.messages.speechFailed
      console.warn(message)
      if (!Notification.isSupported()) return
      try {
        const notice = new Notification({ title: COMPANION_NAME, body: message })
        const release = (): void => { this.failures.delete(notice); notice.removeAllListeners() }
        this.failures.add(notice)
        notice.once('close', release)
        notice.once('failed', release)
        notice.show()
      } catch (error) { console.warn(message, error) }
    }
  }
}
