/** Authenticated Remote speech playback independent of the visible conversation component. */

/** One complete reply, selected before notification preview truncation. */
export interface SpeechTarget { sessionId: string; messageId: string; voice: 'server' | 'stella' | 'tide' }
interface Plan { seq: number; voice: string; sampleRate: number; dispatchBelowMs: number; segments: { start: number; end: number }[] }

function planOf(value: unknown): Plan {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid reading plan')
  const plan = value as Plan
  if (!Number.isSafeInteger(plan.seq) || typeof plan.voice !== 'string' || !Number.isFinite(plan.sampleRate)
    || plan.sampleRate < 8000 || plan.sampleRate > 192000 || !Number.isFinite(plan.dispatchBelowMs) || plan.dispatchBelowMs < 0
    || !Array.isArray(plan.segments) || !plan.segments.every(segment => Number.isSafeInteger(segment.start)
      && Number.isSafeInteger(segment.end) && segment.start >= 0 && segment.end > segment.start)) throw new Error('Invalid reading plan')
  return plan
}

/** Serializes complete reply readings and owns every fetch, socket, timer and audio context. */
export class BackgroundReader {
  private readonly queue: SpeechTarget[] = []
  private task: Promise<void> | undefined
  private active: AbortController | undefined
  private disposed = false
  private sequence = 0
  constructor(private readonly base: string, private readonly changed: (state: 'idle' | 'speaking' | 'failed') => void) {}
  /** @param target - Captured source reply and voice preference. */
  read(target: SpeechTarget): void {
    if (this.disposed) return
    this.queue.push(target)
    this.start()
  }
  /** Cancel active synthesis and discard queued replies; no requests are retried. */
  stop(): void { this.queue.length = 0; this.active?.abort(); this.changed('idle') }
  /** Cancel playback permanently on page exit. */
  dispose(): void { this.disposed = true; this.stop() }
  private start(): void {
    if (this.task !== undefined) return
    this.task = this.drain().finally(() => {
      this.task = undefined
      if (this.queue.length > 0 && !this.disposed) this.start()
    })
  }
  private async drain(): Promise<void> {
    let failed = false
    while (this.queue.length > 0 && !this.disposed) {
      const target = this.queue.shift()!, controller = new AbortController()
      this.active = controller
      this.changed('speaking')
      try { await this.play(target, controller.signal) } catch (error) {
        if (!controller.signal.aborted) { console.warn('Companion read-aloud failed', error); this.queue.length = 0; failed = true; this.changed('failed') }
      } finally { this.active = undefined }
    }
    if (!this.disposed && !failed) this.changed('idle')
  }
  private async play(target: SpeechTarget, signal: AbortSignal): Promise<void> {
    const rpcId = `companion-speech-${++this.sequence}`, method = 'readAloud/plan'
    const response = await fetch(new URL(`api/${method}`, this.base), {
      method: 'POST', credentials: 'same-origin', redirect: 'error', signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId, method, payload: { args: { target: { sessionId: target.sessionId, messageId: target.messageId } } } }),
    })
    if (!response.ok) throw new Error(`Read-aloud unavailable (${response.status})`)
    const envelope = await response.json()
    if (envelope.type !== 'server-response' || envelope.rpcId !== rpcId || envelope.result?.ok !== true) throw new Error('Enable the server read-aloud plugin and check sign-in')
    const plan = planOf(envelope.result.value)
    if (plan.segments.length === 0) return
    signal.throwIfAborted()
    const context = new AudioContext(), sources = new Set<AudioBufferSourceNode>()
    let end = 0
    const socketUrl = new URL('api/remote.mux', this.base)
    socketUrl.protocol = socketUrl.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(socketUrl)
    const cancel = (): void => { socket.close(); for (const source of sources) source.stop(); void context.close() }
    signal.addEventListener('abort', cancel, { once: true })
    const pause = async (limit: number): Promise<void> => {
      while (end - context.currentTime > limit) {
        signal.throwIfAborted()
        await new Promise<void>(resolve => { setTimeout(resolve, 50) })
      }
      signal.throwIfAborted()
    }
    try {
      await new Promise<void>((resolve, reject) => {
        const abort = (): void => { reject(signal.reason) }
        const cleanup = (): void => { signal.removeEventListener('abort', abort); socket.onopen = null; socket.onerror = null; socket.onclose = null }
        socket.onopen = () => { cleanup(); resolve() }
        socket.onerror = socket.onclose = () => { cleanup(); reject(new Error('Speech connection unavailable')) }
        signal.addEventListener('abort', abort, { once: true })
        if (signal.aborted) { cleanup(); reject(signal.reason) }
      })
      await context.resume()
      for (const segment of plan.segments) {
        await pause(plan.dispatchBelowMs / 1000)
        await new Promise<void>((resolve, reject) => {
          const streamId = `companion-speech-${++this.sequence}`
          const cleanup = (): void => { socket.onmessage = null; socket.onclose = null; socket.onerror = null; signal.removeEventListener('abort', abort) }
          const fail = (error: unknown): void => { cleanup(); reject(error) }
          const abort = (): void => { fail(signal.reason) }
          socket.onclose = socket.onerror = () => { fail(new Error('Speech connection interrupted')) }
          socket.onmessage = event => {
            try {
              const frame = JSON.parse(String(event.data))
              if (frame.streamId !== streamId) return
              if (frame.type === 'error') throw new Error('Speech synthesis failed')
              if (frame.type === 'end') { cleanup(); resolve(); return }
              if (frame.type !== 'item' || typeof frame.value?.pcm !== 'string') throw new Error('Invalid speech frame')
              const bytes = Uint8Array.from(atob(frame.value.pcm), character => character.charCodeAt(0))
              if (bytes.length === 0 || bytes.length % 2 !== 0) throw new Error('Invalid PCM samples')
              const buffer = context.createBuffer(1, bytes.length / 2, plan.sampleRate), view = new DataView(bytes.buffer)
              const channel = buffer.getChannelData(0)
              for (let index = 0; index < channel.length; index++) channel[index] = view.getInt16(index * 2, true) / 32768
              const source = context.createBufferSource()
              source.buffer = buffer; source.connect(context.destination)
              const start = Math.max(end, context.currentTime + 0.03)
              end = start + buffer.duration; sources.add(source)
              source.onended = () => { sources.delete(source) }
              source.start(start)
            } catch (error) { fail(error) }
          }
          signal.addEventListener('abort', abort, { once: true })
          if (signal.aborted) { abort(); return }
          if (socket.readyState !== WebSocket.OPEN) { fail(new Error('Speech connection interrupted')); return }
          socket.send(JSON.stringify({ type: 'open', streamId, endpoint: 'readAloud/synthesize', payload: { args: { request: {
            sessionId: target.sessionId, messageId: target.messageId, seq: plan.seq,
            voice: target.voice === 'server' ? plan.voice : target.voice, ...segment,
          } } } }))
        })
      }
      await pause(0)
    } finally {
      signal.removeEventListener('abort', cancel)
      socket.close()
      for (const source of sources) source.stop()
      if (context.state !== 'closed') await context.close()
    }
  }
}
