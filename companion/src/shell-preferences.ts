/** Device-local notification playback preferences; server credentials stay in the browser session. */
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'

/** Voice selection and whether successful background replies are read aloud. */
export interface ShellPreferences { readAloud: boolean; voice: 'server' | 'stella' | 'tide' }

/** Parse persisted preferences and form submissions before applying them.
 * @param value - JSON or form values.
 * @returns Valid preferences.
 */
export function readShellPreferences(value: unknown): ShellPreferences {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid Companion preferences')
  const data = value as Record<string, unknown>
  if (typeof data.readAloud !== 'boolean' || typeof data.voice !== 'string' || !['server', 'stella', 'tide'].includes(data.voice)) throw new Error('Invalid Companion preferences')
  return { readAloud: data.readAloud, voice: data.voice as ShellPreferences['voice'] }
}

/** Own saved playback choices; a failed write keeps the previous values. */
export class ShellPreferenceStore {
  private value: ShellPreferences
  constructor(private readonly directory: string) {
    try { this.value = readShellPreferences(JSON.parse(readFileSync(join(directory, 'shell-settings.json'), 'utf8'))) } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      this.value = { readAloud: true, voice: 'server' }
    }
  }
  /** @returns A copy of the current choices. */
  snapshot(): ShellPreferences { return { ...this.value } }
  /** @param value - Choices to validate and save. */
  save(value: ShellPreferences): void {
    const next = readShellPreferences(value), path = join(this.directory, 'shell-settings.json')
    writeFileSync(`${path}.tmp`, `${JSON.stringify(next)}\n`, { mode: 0o600 })
    renameSync(`${path}.tmp`, path)
    this.value = next
  }
}
