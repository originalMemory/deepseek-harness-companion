import { EventEmitter } from 'node:events'
import { afterEach, expect, it, vi } from 'vitest'
import { BrowserWindow, ipcMain } from 'electron'
import { BackgroundSpeech } from '../src/background-speech.ts'
import { companionMessages } from '../src/locale.ts'
import { CompletionProtocol } from '../src/completion-protocol.ts'

const native = vi.hoisted(() => ({ show: vi.fn() }))
vi.mock('electron', () => ({
  ipcMain: new EventEmitter(),
  Notification: class extends EventEmitter { static isSupported() { return true }; show = native.show; close = vi.fn() },
  BrowserWindow: class extends EventEmitter {
    webContents = { mainFrame: { url: 'https://nas.example/' }, getURL: () => 'https://nas.example/', send: vi.fn() }
    isDestroyed = () => false
  },
}))
afterEach(() => { ipcMain.removeAllListeners(); vi.restoreAllMocks(); vi.clearAllMocks() })

it('sends only captured reply IDs, honors opt-out, rejects unrelated frames and removes its listener', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const window = new BrowserWindow(), messages = companionMessages('en')
  let enabled = true
  const speech = new BackgroundSpeech(window, 'https://nas.example', () => ({ readAloud: enabled, voice: 'tide' }), messages)
  const protocol = new CompletionProtocol('https://nas.example', notice => { speech.read(notice) })
  protocol.created('s', 'wss://nas.example/api/remote.mux')
  protocol.sent('s', JSON.stringify({ type: 'open', streamId: 'f', endpoint: 'session/follow', payload: { args: { request: { address: { kind: 'session', sessionId: 'source' } } } } }))
  const event = (type: string, data: unknown): void => { protocol.received('s', JSON.stringify({ type: 'item', streamId: 'f', value: { type: 'event', event: { type, data } } })) }
  const complete = (turn: number): void => {
    event('turn/start', { turn }); event('assistant/message', { turn, message: { id: `reply-${turn}`, content: [{ type: 'text', text: 'text'.repeat(300) }] } })
    event('turn/end', { turn, reason: { kind: 'completed' } })
  }
  complete(1); enabled = false; complete(2)
  expect(window.webContents.send).toHaveBeenCalledExactlyOnceWith('companion:read-aloud', { sessionId: 'source', messageId: 'reply-1', voice: 'tide' })
  const trusted = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
  ipcMain.emit('companion:speech-state', { ...trusted, senderFrame: { url: 'https://nas.example/' } }, 'failed')
  expect(native.show).not.toHaveBeenCalled()
  ipcMain.emit('companion:speech-state', trusted, 'failed')
  expect(native.show).toHaveBeenCalledOnce()
  speech.stop()
  expect(window.webContents.send).toHaveBeenLastCalledWith('companion:stop-reading')
  window.emit('closed')
  expect(ipcMain.listenerCount('companion:speech-state')).toBe(0)
})
