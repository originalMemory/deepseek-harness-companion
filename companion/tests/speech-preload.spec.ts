import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ipcRenderer } from 'electron'
import type { SpeechTarget } from '../src/speech-client.ts'
import { installBackgroundReader } from '../preload/speech.ts'

const native = vi.hoisted(() => ({ readers: [] as {
  read: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn>
}[] }))
vi.mock('electron', () => ({ ipcRenderer: Object.assign(new EventEmitter(), { send: vi.fn() }) }))
vi.mock('../src/speech-client.ts', () => ({ BackgroundReader: class {
  read = vi.fn()
  stop = vi.fn()
  dispose = vi.fn()
  constructor() { native.readers.push(this) }
} }))
const target: SpeechTarget = { sessionId: 'source', messageId: 'reply', voice: 'server' }
beforeEach(() => {
  native.readers.length = 0
  vi.stubGlobal('document', Object.assign(new EventTarget(), { baseURI: 'https://nas.example/remote/' }))
  vi.stubGlobal('location', { origin: 'https://nas.example' })
  vi.stubGlobal('window', new EventTarget())
  installBackgroundReader()
})
afterEach(() => {
  window.dispatchEvent(new Event('pagehide'))
  ipcRenderer.removeAllListeners()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('starts background speech without requiring any Web playback hooks', () => {
  const pageEvents = vi.spyOn(document, 'dispatchEvent')
  ipcRenderer.emit('companion:read-aloud', {}, target)
  expect(native.readers[0]!.read).toHaveBeenCalledExactlyOnceWith(target)
  expect(pageEvents).not.toHaveBeenCalled()
})

it('stops only the shell reader and releases its IPC handlers when the document leaves', () => {
  const reader = native.readers[0]!, pageEvents = vi.spyOn(document, 'dispatchEvent')
  ipcRenderer.emit('companion:read-aloud', {}, target)
  ipcRenderer.emit('companion:stop-reading')
  expect(reader.stop).toHaveBeenCalledOnce()
  expect(pageEvents).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('pagehide'))
  expect(reader.dispose).toHaveBeenCalledOnce()
  expect(ipcRenderer.listenerCount('companion:read-aloud')).toBe(0)
  expect(ipcRenderer.listenerCount('companion:stop-reading')).toBe(0)
})
