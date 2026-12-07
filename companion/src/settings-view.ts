/** Standalone local settings use the Web settings rail, typography, rows and theme materials. */
import { createHash } from 'node:crypto'
import type { WallpaperSettings } from './wallpaper-settings.ts'
import type { ShellPreferences } from './shell-preferences.ts'
import type { SettingsCopy } from './settings-copy.ts'

/** Device-local settings categories, in navigation order. */
export type SettingsTab = 'general' | 'speech' | 'wallpaper' | 'pet'
/** Snapshot read by the local page; no credentials or filesystem capabilities enter the renderer. */
export interface SettingsSnapshot {
  server: string; version: string; preferences: ShellPreferences; wallpaper: WallpaperSettings
  pet: { enabled: boolean; scale: number }
}
/** Exact navigation target intercepted by the owner; never fetched from the network. */
export const settingsTarget = 'https://dsh-companion.invalid/settings'
const escape = (value: string | number): string => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function pageInteraction(): void {
  const narrow = matchMedia('(max-width:620px)')
  const orientation = (): void => { document.querySelector('[role=tablist]')?.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical') }
  orientation(); narrow.addEventListener('change', orientation)
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role=tab]'))
  const select = (tab: HTMLButtonElement): void => {
    for (const item of tabs) { item.ariaSelected = String(item === tab); item.tabIndex = item === tab ? 0 : -1 }
    for (const panel of document.querySelectorAll<HTMLElement>('[role=tabpanel]')) panel.hidden = panel.id !== tab.getAttribute('aria-controls')
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => { select(tab) })
    tab.addEventListener('keydown', event => {
      let next: number
      switch (event.key) {
        case 'ArrowDown': case 'ArrowRight': next = (index + 1) % tabs.length; break
        case 'ArrowUp': case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break
        case 'Home': next = 0; break
        case 'End': next = tabs.length - 1; break
        default: return
      }
      event.preventDefault(); const target = tabs[next]!; select(target); target.focus()
    })
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); window.close() }
  })
  document.addEventListener('submit', event => {
    const form = event.target
    if (form instanceof HTMLFormElement && form.checkValidity()) {
      const submitter = event.submitter
      if (submitter instanceof HTMLButtonElement) {
        const action = document.createElement('input'); action.type = 'hidden'; action.name = 'action'; action.value = submitter.value; form.append(action)
      }
      for (const button of document.querySelectorAll<HTMLButtonElement>('button')) button.disabled = true
    }
  })
}

/** Render the complete local settings document, including keyboard-operated tabs.
 * @param value - Current saved settings or a directory-selection draft.
 * @param copy - Localized labels.
 * @param tab - Initially active category.
 * @param status - Result of the last action; empty on first open.
 * @param failed - Whether the status is an error.
 * @returns CSP-restricted HTML with no remote scripts or resources.
 */
export function settingsDocument(value: SettingsSnapshot, copy: SettingsCopy, tab: SettingsTab, status = '', failed = false): string {
  const script = `(${pageInteraction.toString()})()`, hash = createHash('sha256').update(script).digest('base64')
  const check = (name: string, checked: boolean, label: string, hint = ''): string => `<label class="row" for="${name}"><span>${escape(label)}${hint ? `<small>${escape(hint)}</small>` : ''}</span><input id="${name}" name="${name}" type="checkbox" role="switch"${checked ? ' checked' : ''}></label>`
  const row = (label: string, control: string, id?: string): string => `<div class="row">${id ? `<label for="${id}">` : '<span>'}${escape(label)}${id ? '</label>' : '</span>'}<div class="control">${control}</div></div>`
  const number = (key: keyof WallpaperSettings, label: string, min: number, max: number, unit: string): string => row(label, `<input id="${key}" name="${key}" type="number" min="${min}" max="${max}" required value="${escape(String(value.wallpaper[key]))}"><span>${escape(unit)}</span>`, key)
  const button = (action: string, label: string, primary = false): string => `<button name="action" value="${action}"${primary ? ' class="primary"' : ''}>${escape(label)}</button>`
  const form = (category: SettingsTab, content: string, actions: string): string => `<form action="${settingsTarget}" method="get"><input type="hidden" name="tab" value="${category}"><button name="action" value="save" hidden aria-hidden="true" tabindex="-1"></button>${content}<footer>${actions}</footer></form>`
  const options = (selected: string, items: [string, string][]): string => items.map(([key, label]) => `<option value="${key}"${key === selected ? ' selected' : ''}>${escape(label)}</option>`).join('')
  const panels: Record<SettingsTab, string> = {
    general: `<p>${escape(copy.generalDescription)}</p><div class="group">${row(copy.server, `<span class="address" title="${escape(value.server)}">${escape(value.server)}</span>`)}</div>${form('general', '', button('change', copy.change))}<h3>${escape(copy.shortcuts)}</h3><div class="group">${row(copy.openSettings, '<kbd>⌘ / Ctrl + ,</kbd>')}${row(copy.toggleWindow, '<kbd>Ctrl + Shift + E</kbd>')}</div><p class="version">${escape(copy.version)} ${escape(value.version)}</p>`,
    speech: `<p>${escape(copy.speechDescription)}</p>${form('speech', `<div class="group">${check('readAloud', value.preferences.readAloud, copy.readAloud)}${row(copy.voice, `<select id="voice" name="voice">${options(value.preferences.voice, [['server', copy.serverVoice], ['stella', copy.stella], ['tide', copy.tide]])}</select>`, 'voice')}</div><p class="hint">${escape(copy.readHint)}</p>`, button('stop', copy.stop) + button('save', copy.save, true))}`,
    wallpaper: `<p>${escape(copy.wallpaperDescription)}</p>${form('wallpaper', `<div class="group">${row(copy.folder, `<input id="dir" class="folder" name="dir" readonly value="${escape(value.wallpaper.dir)}" placeholder="${escape(copy.emptyFolder)}">${button('choose', copy.choose)}`, 'dir')}${check('enabled', value.wallpaper.enabled, copy.enabled)}${check('recursive', value.wallpaper.recursive, copy.recursive)}${row(copy.order, `<select id="order" name="order">${options(value.wallpaper.order, [['random', copy.random], ['sequence', copy.sequence]])}</select>`, 'order')}${number('intervalMin', copy.interval, 1, 1440, copy.minutes)}${number('dim', copy.dim, 0, 90, '%')}${number('whiten', copy.whiten, 0, 90, '%')}${number('blur', copy.blur, 0, 40, 'px')}${number('transitionMs', copy.transition, 0, 5000, 'ms')}</div>`, button('next', copy.next) + button('rescan', copy.rescan) + button('save', copy.save, true))}`,
    pet: `<p>${escape(copy.petDescription)}</p>${form('pet', `<div class="group">${check('petEnabled', value.pet.enabled, copy.showPet)}${row(copy.scale, `<input id="scale" name="scale" type="number" min="50" max="150" step="10" required value="${Math.round(value.pet.scale * 100)}"><span>%</span>`, 'scale')}</div><p class="hint">${escape(copy.petHint)}</p>`, button('resetPosition', copy.resetPosition) + button('resetSize', copy.resetSize) + button('save', copy.save, true))}`,
  }
  const tabs: SettingsTab[] = ['general', 'speech', 'wallpaper', 'pet']
  return `<!doctype html><html lang="${copy.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; form-action ${settingsTarget}"><title>${escape(copy.title)}</title><style>
:root{color-scheme:light dark;font:14px/22px -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;--bg:#fff;--rail:#f5f5f5;--text:#0f1115;--muted:#73757a;--line:rgb(0 0 0 / 8%);--hover:rgb(0 0 0 / 5%);--selected:rgb(0 0 0 / 7%);--accent:#4176e6;--card:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#262626;--rail:#212121;--text:#f5f5f5;--muted:#aaa;--line:rgb(255 255 255 / 10%);--hover:rgb(255 255 255 / 5%);--selected:rgb(255 255 255 / 8%);--card:#2b2b2b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text)}.shell{height:100vh;display:grid;grid-template-columns:212px minmax(0,1fr)}aside{background:var(--rail);padding:28px 16px;overflow:auto}aside h1{margin:0 12px 24px;font-size:18px;line-height:26px;font-weight:500}nav{display:flex;flex-direction:column;gap:4px}nav button{height:40px;padding:0 12px;text-align:left;border:0;border-radius:10px;background:transparent;white-space:normal}nav button[aria-selected=true]{background:var(--selected);font-weight:500}main{overflow:auto;padding:28px 32px 24px}section[hidden]{display:none}h2{font-size:18px;line-height:26px;font-weight:500;margin:0 0 8px}h3{font-size:14px;font-weight:500;margin:28px 0 12px}p{color:var(--muted);margin:0 0 20px;overflow-wrap:anywhere}.group{margin-top:24px}.row{display:flex;align-items:center;justify-content:space-between;gap:24px;min-height:60px;padding:14px 0;border-bottom:.5px solid var(--line)}.row:last-child{border-bottom:0}.row>label,.row>span{min-width:0}.row small{display:block;color:var(--muted);font-size:12px;line-height:18px}.control{display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:0;color:var(--muted)}button,input,select{font:inherit;color:var(--text)}button,select,input:not([type=checkbox]){min-height:32px;border:.5px solid var(--line);border-radius:8px;padding:4px 10px;background:var(--card)}button{cursor:pointer;flex-shrink:0}button:disabled{cursor:wait;opacity:.5}button.primary{background:var(--accent);border-color:transparent;color:#fff}input[type=number]{width:84px}input.folder{width:150px;min-width:0;font-size:12px}input[role=switch]{appearance:none;width:32px;height:20px;flex:0 0 32px;border:0;border-radius:999px;corner-shape:round;background:#b3b3b3;margin:0;position:relative;cursor:pointer}input[role=switch]::after{content:'';position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;corner-shape:round;background:#fff;box-shadow:0 1px 3px #0002}input[role=switch]:checked{background:var(--accent)}input[role=switch]:checked::after{left:14px}select{max-width:230px}.address{max-width:280px;overflow-wrap:anywhere;font-size:12px}.hint{font-size:12px;line-height:20px;margin:12px 0 0}.playback,.version{font-size:12px;margin-top:24px}footer{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:24px}kbd{font:12px/20px inherit;white-space:nowrap}.status{margin-top:18px;min-height:22px;font-size:12px}.status.error{color:#d34a4a}:is(button,input,select):focus-visible{outline:2px solid var(--accent);outline-offset:2px}@media(hover:hover){button:hover{background:var(--hover)}button.primary:hover{filter:brightness(.95);background:var(--accent)}}@media(max-width:620px){.shell{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}aside{padding:16px 16px 8px}aside h1{margin:0 8px 12px}nav{flex-direction:row;overflow:auto;gap:4px}nav button{padding:0 12px;white-space:nowrap}main{padding:20px 24px}.row{gap:16px;flex-wrap:wrap}.control{margin-left:auto}.address{max-width:260px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
</style></head><body><div class="shell"><aside><h1>${escape(copy.title)}</h1><nav role="tablist" aria-label="${escape(copy.title)}">${tabs.map(key => `<button id="tab-${key}" type="button" role="tab" aria-controls="panel-${key}" aria-selected="${key === tab}" tabindex="${key === tab ? 0 : -1}">${escape(copy[key])}</button>`).join('')}</nav></aside><main>${tabs.map(key => `<section id="panel-${key}" role="tabpanel" aria-labelledby="tab-${key}"${key !== tab ? ' hidden' : ''}><h2>${escape(copy[key])}</h2>${panels[key]}${key === tab ? `<div class="status${failed ? ' error' : ''}" role="${failed ? 'alert' : 'status'}">${escape(status)}</div>` : ''}</section>`).join('')}</main></div><script>${script}</script></body></html>`
}
