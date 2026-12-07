import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it, onTestFinished } from 'vitest'
import { readShellPreferences, ShellPreferenceStore } from '../src/shell-preferences.ts'

it('persists opt-out and voice choices without changing the state after an invalid save', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'companion-preferences-'))
  onTestFinished(() => rm(directory, { recursive: true, force: true }))
  const store = new ShellPreferenceStore(directory)
  expect(store.snapshot()).toEqual({ readAloud: true, voice: 'server' })
  store.save({ readAloud: false, voice: 'tide' })
  expect(new ShellPreferenceStore(directory).snapshot()).toEqual({ readAloud: false, voice: 'tide' })
  expect(() => readShellPreferences({ readAloud: true, voice: 'other' })).toThrow()
  expect(JSON.parse(await readFile(join(directory, 'shell-settings.json'), 'utf8'))).toEqual({ readAloud: false, voice: 'tide' })
  await writeFile(join(directory, 'shell-settings.json'), '{}')
  expect(() => new ShellPreferenceStore(directory)).toThrow()
})

it.each([['server'], ['tide'], null, 1, {}, true])('rejects a non-string voice loaded from JSON: %j', async voice => {
  const directory = await mkdtemp(join(tmpdir(), 'companion-invalid-voice-'))
  onTestFinished(() => rm(directory, { recursive: true, force: true }))
  const value = { readAloud: true, voice }
  expect(() => readShellPreferences(value)).toThrow('Invalid Companion preferences')
  await writeFile(join(directory, 'shell-settings.json'), JSON.stringify(value))
  expect(() => new ShellPreferenceStore(directory)).toThrow('Invalid Companion preferences')
})
