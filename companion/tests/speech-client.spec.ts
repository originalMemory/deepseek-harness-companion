import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import { BackgroundReader } from '../src/speech-client.ts'

const sockets: SpeechSocket[] = []
const contexts: SpeechContext[] = []
let hold = false
let closeBetweenSegments = false
const requests: { endpoint: string; payload: { args: { request: Record<string, unknown> } } }[] = []
class SpeechSocket {
  static OPEN = 1
  readyState = 1
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  close = vi.fn(() => { this.onclose?.() })
  constructor(readonly url: URL) { sockets.push(this); queueMicrotask(() => { this.onopen?.() }) }
  send(value: string): void {
    const request = JSON.parse(value)
    requests.push(request)
    if (hold) return
    queueMicrotask(() => {
      this.onmessage?.({ data: JSON.stringify({ type: 'item', streamId: request.streamId, value: { pcm: 'AAA=' } }) })
      this.onmessage?.({ data: JSON.stringify({ type: 'end', streamId: request.streamId }) })
      if (closeBetweenSegments) this.readyState = 3
    })
  }
}
class SpeechContext {
  state = 'running'
  private readonly began = Date.now()
  get currentTime() { return (Date.now() - this.began) / 1000 }
  destination = {}
  resume = async () => {}
  close = vi.fn(async () => { this.state = 'closed' })
  constructor() { contexts.push(this) }
  createBuffer(_channels: number, count: number, rate: number) { return { duration: count / rate, getChannelData: () => new Float32Array(count) } }
  createBufferSource() { return { buffer: undefined, connect: () => {}, start: () => {}, stop: () => {}, onended: null } }
}
const plan = { seq: 7, sampleRate: 24000, dispatchBelowMs: 15000, voice: 'stella', segments: [{ start: 0, end: 900 }, { start: 900, end: 1800 }] }
const fetchPlan = vi.fn(async (_url: URL, options: RequestInit) => {
  const request = JSON.parse(String(options.body))
  return Response.json({ type: 'server-response', rpcId: request.rpcId, result: { ok: true, value: plan } })
})
beforeEach(() => {
  hold = false; closeBetweenSegments = false; sockets.length = 0; contexts.length = 0; requests.length = 0
  fetchPlan.mockClear()
  vi.stubGlobal('crypto', undefined)
  vi.stubGlobal('fetch', fetchPlan); vi.stubGlobal('WebSocket', SpeechSocket); vi.stubGlobal('AudioContext', SpeechContext)
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('plans the captured full reply and reads every segment with the selected voice and proxy prefix', async () => {
  const changed = vi.fn(), reader = new BackgroundReader('https://nas.example/remote/', changed)
  onTestFinished(() => { reader.dispose() })
  reader.read({ sessionId: 'source-session', messageId: 'full-reply-id', voice: 'tide' })
  await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith('idle'))
  const [url, options] = fetchPlan.mock.calls[0]!
  expect(String(url)).toBe('https://nas.example/remote/api/readAloud/plan')
  expect(options.credentials).toBe('same-origin')
  expect(JSON.parse(String(options.body)).payload.args.target).toEqual({ sessionId: 'source-session', messageId: 'full-reply-id' })
  expect(sockets[0]!.url.href).toBe('wss://nas.example/remote/api/remote.mux')
  expect(requests.map(item => item.payload.args.request)).toEqual(plan.segments.map(segment => ({
    sessionId: 'source-session', messageId: 'full-reply-id', seq: 7, voice: 'tide', ...segment,
  })))
  expect(contexts[0]!.close).toHaveBeenCalledOnce()
  expect(sockets[0]!.close).toHaveBeenCalledOnce()
})

it('stops synthesis and drops queued replies without announcing an error or making more paid requests', async () => {
  hold = true
  const changed = vi.fn(), reader = new BackgroundReader('https://nas.example/', changed)
  onTestFinished(() => { reader.dispose() })
  reader.read({ sessionId: 'a', messageId: 'one', voice: 'server' })
  reader.read({ sessionId: 'b', messageId: 'two', voice: 'server' })
  await vi.waitFor(() => expect(requests).toHaveLength(1))
  reader.stop()
  await vi.waitFor(() => expect(contexts[0]!.close).toHaveBeenCalled())
  expect(fetchPlan).toHaveBeenCalledOnce()
  expect(changed).not.toHaveBeenCalledWith('failed')
  expect(requests[0]!.payload.args.request.voice).toBe('stella')
})

it('reports a connection lost between segments instead of leaving the reading queue stuck', async () => {
  closeBetweenSegments = true
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const changed = vi.fn(), reader = new BackgroundReader('https://nas.example/', changed)
  onTestFinished(() => { reader.dispose() })
  reader.read({ sessionId: 'a', messageId: 'one', voice: 'server' })
  await vi.waitFor(() => expect(changed).toHaveBeenCalledWith('failed'))
  expect(requests).toHaveLength(1)
  expect(contexts[0]!.close).toHaveBeenCalledOnce()
})

it('reports unavailable server synthesis without retries and cancels a plan request on disposal', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
  const changed = vi.fn(), reader = new BackgroundReader('https://nas.example/', changed)
  onTestFinished(() => { reader.dispose() })
  reader.read({ sessionId: 'a', messageId: 'one', voice: 'server' })
  await vi.waitFor(() => expect(changed).toHaveBeenCalledWith('failed'))
  expect(sockets).toHaveLength(0)
  const cancelled = vi.fn()
  vi.stubGlobal('fetch', (_url: URL, options: RequestInit) => new Promise((_resolve, reject) => {
    options.signal!.addEventListener('abort', () => { cancelled(); reject(options.signal!.reason) }, { once: true })
  }))
  reader.read({ sessionId: 'a', messageId: 'two', voice: 'server' })
  reader.dispose()
  await vi.waitFor(() => expect(cancelled).toHaveBeenCalledOnce())
})
