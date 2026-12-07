/** Real Electron settings and background speech against an isolated authenticated loopback fixture. */
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'

const require = createRequire(new URL('../../package.json', import.meta.url))
const { WebSocketServer } = require('ws')
const directory = fileURLToPath(new URL('..', import.meta.url))
const root = await mkdtemp(join(tmpdir(), 'companion-settings-check-'))
const artifacts = process.env.COMPANION_SETTINGS_ARTIFACT_DIR ?? '/tmp/dsh-companion-settings-preview'
await mkdir(artifacts, { recursive: true })
const records = [], follows = new Set()
const fullText = '这是一条超过通知预览长度的完整回复。'.repeat(70)
const server = createServer(async (request, response) => {
  if (request.url === '/api/readAloud/plan') {
    assert.match(request.headers.cookie ?? '', /fixture-session=authenticated/)
    let body = ''; for await (const chunk of request) body += chunk
    const value = JSON.parse(body); records.push({ type: 'plan', target: value.payload.args.target })
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({ type: 'server-response', rpcId: value.rpcId, result: { ok: true, value: {
      seq: 3, voice: 'stella', sampleRate: 24000, dispatchBelowMs: 15000,
      segments: [{ start: 0, end: 900 }, { start: 900, end: fullText.length }],
    } } }))
  } else if (request.url === '/fire') {
    for (const socket of follows) for (const [type, data] of [
      ['turn/start', { turn: 2 }],
      ['assistant/message', { turn: 2, message: { id: 'full-final-reply', content: [{ type: 'text', text: fullText }] } }],
      ['turn/end', { turn: 2, reason: { kind: 'completed' } }],
    ]) socket.send(JSON.stringify({ type: 'item', streamId: 'follow', value: { type: 'event', event: { type, data } } }))
    response.end('ok')
  } else if (request.url === '/records') {
    response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(records))
  } else {
    response.setHeader('set-cookie', 'fixture-session=authenticated; HttpOnly; SameSite=Strict; Path=/')
    response.setHeader('content-type', 'text/html')
    response.end(`<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"><div contenteditable data-composer-input>retained draft</div></div><script>
const socket=new WebSocket(location.origin.replace('http','ws')+'/api/remote.mux');
socket.onopen=()=>socket.send(JSON.stringify({type:'open',streamId:'follow',endpoint:'session/follow',payload:{args:{request:{address:{kind:'session',sessionId:'source-session'}}}}}));
socket.onmessage=()=>{window.followReady=true};
</script></body></html>`)
  }
})
const mux = new WebSocketServer({ server, path: '/api/remote.mux' })
mux.on('connection', (socket, request) => {
  assert.match(request.headers.cookie ?? '', /fixture-session=authenticated/)
  socket.on('message', data => {
    const value = JSON.parse(String(data))
    if (value.endpoint === 'session/follow') {
      follows.add(socket)
      socket.send(JSON.stringify({ type: 'item', streamId: 'follow', value: { type: 'snapshot', projections: { values: { turnBoundary: { lastTurn: 1, openTurnStartSeq: null } } } } }))
    } else if (value.endpoint === 'readAloud/synthesize') {
      records.push({ type: 'synthesize', request: value.payload.args.request })
      socket.send(JSON.stringify({ type: 'item', streamId: value.streamId, value: { pcm: Buffer.alloc(480).toString('base64') } }))
      socket.send(JSON.stringify({ type: 'end', streamId: value.streamId }))
    }
  })
  socket.on('close', () => follows.delete(socket))
})
let child
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const moduleUrl = name => pathToFileURL(join(directory, 'lib', name)).href
  await writeFile(join(root, 'package.json'), JSON.stringify({ type: 'module', main: 'main.mjs' }))
  await writeFile(join(root, 'main.mjs'), `
import assert from 'node:assert/strict';
import {app,BrowserWindow,dialog,ipcMain,nativeTheme,Notification} from 'electron';
import {mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {openRemoteWindow} from ${JSON.stringify(moduleUrl('connection-window.js'))};
import {companionMessages} from ${JSON.stringify(moduleUrl('locale.js'))};
app.setPath('userData',${JSON.stringify(join(root, 'profile'))});
app.commandLine.appendSwitch('force-color-profile','srgb');
const errors=[];dialog.showErrorBox=(title,message)=>errors.push({title,message});
const wait=async(predicate)=>{const deadline=Date.now()+10000;while(!await predicate()){
 if(Date.now()>deadline)throw new Error('Settings state timed out '+JSON.stringify(errors));await new Promise(resolve=>setTimeout(resolve,25))}};
app.whenReady().then(async()=>{
 await mkdir(app.getPath('userData'),{recursive:true});
 await writeFile(join(app.getPath('userData'),'shell-settings.json'),JSON.stringify({readAloud:true,voice:'tide'}));
 let gui,toasts=0;const states=[],preloadErrors=[];
 ipcMain.on('companion:speech-state',(_event,state)=>states.push(state));
 Notification.prototype.show=function(){toasts++};
 const closed=openRemoteWindow(${JSON.stringify(origin)},companionMessages('zh-CN'),window=>{
  gui=window;window.webContents.setAudioMuted(true);
  window.webContents.on('preload-error',(_event,_path,error)=>preloadErrors.push(String(error)));
 },{available:false,setRunning(){},setFocused(){},markUnread(){},setSettingsAction(){}},undefined,app.getPath('userData'));
 try{
 await wait(()=>gui.webContents.getURL()===${JSON.stringify(origin+'/')}&&gui.webContents.executeJavaScript('window.followReady===true'));
 gui.hide();await fetch(${JSON.stringify(origin+'/fire')});
 await wait(()=>states.includes('speaking')&&states.at(-1)==='idle');
 assert.equal(toasts,1);assert.ok(!states.includes('failed'));
 const records=await (await fetch(${JSON.stringify(origin+'/records')})).json();
 assert.equal(records[0].target.messageId,'full-final-reply');
 assert.equal(records.filter(item=>item.type==='synthesize').length,2);
 assert.ok(records.filter(item=>item.type==='synthesize').every(item=>item.request.voice==='tide'));
 assert.ok(records.at(-1).request.end>240);
 gui.show();gui.focus();gui.webContents.focus();
 gui.webContents.sendInputEvent({type:'keyDown',keyCode:',',modifiers:[process.platform==='darwin'?'meta':'control']});
 gui.webContents.sendInputEvent({type:'keyUp',keyCode:',',modifiers:[process.platform==='darwin'?'meta':'control']});
 await wait(()=>BrowserWindow.getAllWindows().some(window=>window!==gui&&window.getTitle()==='设置'));
 const settings=BrowserWindow.getAllWindows().find(window=>window!==gui&&window.getTitle()==='设置');
 await wait(()=>!settings.webContents.isLoading()&&settings.isVisible());
 assert.equal(settings.webContents.getLastWebPreferences().nodeIntegration,false);
 assert.equal(await settings.webContents.executeJavaScript('document.querySelector("[role=tablist]").ariaOrientation'),'vertical');
 assert.equal(await settings.webContents.executeJavaScript('document.querySelectorAll("[role=tab]").length'),4);
 const presentation=await settings.webContents.executeJavaScript('({tabs:Array.from(document.querySelectorAll("[role=tab]"),item=>item.textContent),speechTitle:document.querySelector("#panel-speech h2").textContent,automaticReading:document.querySelector("label[for=readAloud]>span").textContent,voices:Array.from(document.querySelector("#voice").options,item=>item.textContent),speechActions:Array.from(document.querySelectorAll("#panel-speech footer button"),item=>item.textContent)})');
 assert.deepEqual(presentation,JSON.parse(await readFile(${JSON.stringify(join(directory,'tests/expected/settings-zh-CN.json'))},'utf8')));

 const choose=async(tab)=>{await settings.webContents.executeJavaScript('document.getElementById("tab-'+tab+'").click()')};
 const shot=async(name)=>{
  await settings.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  await writeFile(join(${JSON.stringify(artifacts)},name),(await settings.webContents.capturePage()).toPNG());
 };
 nativeTheme.themeSource='light';await choose('speech');await shot('speech-light.png');
 await settings.webContents.executeJavaScript('document.getElementById("tab-speech").focus()');
 settings.webContents.sendInputEvent({type:'keyDown',keyCode:'Right'});
 await wait(()=>settings.webContents.executeJavaScript('document.getElementById("tab-wallpaper").ariaSelected==="true"'));
 await shot('background-light.png');
 await choose('speech');
 await settings.webContents.executeJavaScript('document.querySelector("#readAloud").checked=false;document.querySelector("#voice").value="stella"');
 const submitSpeech=async(action)=>{
  const loaded=new Promise(resolve=>settings.webContents.once('did-finish-load',resolve));
  await settings.webContents.executeJavaScript('document.querySelector("#panel-speech button[value='+action+']").click()');await loaded;
 };
 await submitSpeech('save');
 assert.deepEqual(JSON.parse(await readFile(join(app.getPath('userData'),'shell-settings.json'),'utf8')),{readAloud:false,voice:'stella'});
 assert.equal(await settings.webContents.executeJavaScript('document.querySelector("[role=status]").textContent'),'配置已保存。');
 await settings.webContents.executeJavaScript('document.querySelector("#readAloud").checked=true;document.querySelector("#voice").value="tide"');
 await submitSpeech('stop');
 assert.equal(await settings.webContents.executeJavaScript('document.querySelector("#readAloud").checked'),true);
 assert.deepEqual(JSON.parse(await readFile(join(app.getPath('userData'),'shell-settings.json'),'utf8')),{readAloud:false,voice:'stella'});
 await mkdir(join(app.getPath('userData'),'shell-settings.json.tmp'));
 await submitSpeech('save');
 assert.ok(await settings.webContents.executeJavaScript('document.querySelector("[role=alert]").textContent.includes("权限")'));
 assert.deepEqual(JSON.parse(await readFile(join(app.getPath('userData'),'shell-settings.json'),'utf8')),{readAloud:false,voice:'stella'});
 await shot('save-error-light.png');
 await rm(join(app.getPath('userData'),'shell-settings.json.tmp'),{recursive:true});

 nativeTheme.themeSource='dark';await choose('pet');
 await wait(()=>settings.webContents.executeJavaScript('matchMedia("(prefers-color-scheme: dark)").matches'));
 await shot('pet-dark.png');
 await choose('speech');await settings.webContents.executeJavaScript('document.getElementById("voice").focus()');
 settings.setSize(480,660);await shot('speech-narrow-dark.png');
 assert.equal(await settings.webContents.executeJavaScript('document.activeElement.id'),'voice');
 assert.equal(await settings.webContents.executeJavaScript('document.documentElement.scrollWidth<=innerWidth'),true);
 assert.equal(await settings.webContents.executeJavaScript('document.querySelector("[role=tablist]").ariaOrientation'),'horizontal');
 await choose('wallpaper');settings.setSize(480,480);
 await settings.webContents.executeJavaScript('document.querySelector("main").scrollTop=document.querySelector("main").scrollHeight');
 await shot('background-narrow-dark.png');
 assert.equal(await settings.webContents.executeJavaScript('document.querySelector("#panel-wallpaper footer").getBoundingClientRect().bottom<=innerHeight'),true);
 assert.deepEqual(preloadErrors,[]);assert.deepEqual(errors,[]);
 settings.close();await wait(()=>settings.isDestroyed());
 assert.equal(await gui.webContents.executeJavaScript('document.querySelector("[data-composer-input]").textContent'),'retained draft');
 console.log('PASS: authenticated full-reply synthesis, sequential segments, background notification, native shortcut, four tabs, keyboard navigation, saved choices, light/dark/narrow layouts, no preload errors.');
 }catch(error){console.log('Diagnostics',JSON.stringify({states,toasts,preloadErrors,errors,records:await(await fetch(${JSON.stringify(origin+'/records')})).json()}));throw error}finally{gui.destroy();await closed;app.quit()}
}).catch(error=>{console.error(error);app.exit(1)});
`)
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE
  child = spawn(createRequire(new URL('../package.json', import.meta.url))('electron'), [root], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''; child.stdout.on('data', data => { output += data }); child.stderr.on('data', data => { output += data })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error(output || 'Settings check timed out')) }, 45000)
    child.once('error', error => { clearTimeout(timer); reject(error) })
    child.once('close', code => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error(output)) })
  })
  console.log(output.split('\n').filter(line => line.startsWith('PASS:')).join('\n'))
  console.log(`Screenshots: ${artifacts}`)
} finally {
  if (child?.pid !== undefined && child.exitCode === null && child.signalCode === null) {
    const closed = new Promise(resolve => child.once('close', resolve)); child.kill(); await closed
  }
  for (const socket of mux.clients) socket.terminate()
  await new Promise(resolve => mux.close(resolve)); await new Promise(resolve => server.close(resolve))
  await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
}
