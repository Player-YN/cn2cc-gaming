// 启动无头 Chrome 并返回操作句柄（shot.mjs / film.mjs 共用）
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const sleep = t => new Promise(r => setTimeout(r, t));
export async function launch(root) { for (let k = 0; ; k++) { try { return await launchOnce(root); } catch (e) { if (k >= 3) throw e; } } }
async function launchOnce(root = join(dirname(fileURLToPath(import.meta.url)), '..')) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe', prof = mkdtempSync(join(tmpdir(), 'tbc-')), port = 9400 + Math.floor(Math.random() * 3000), web = /^https?:/.test(root), url = web ? root : pathToFileURL(join(root, 'index.html')).href;
  const p = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--window-size=1280,720', '--hide-scrollbars', '--mute-audio', '--no-first-run', ...(process.env.TBC_PROXY === 'none' ? ['--no-proxy-server'] : process.env.TBC_PROXY ? ['--proxy-server=' + process.env.TBC_PROXY] : []), url], { stdio: 'ignore' });
  let ws, id = 0; const wait = new Map(), errs = [];
  const close = async () => { try { ws?.close(); } catch { /* 忽略 */ } p.kill(); await sleep(500); try { rmSync(prof, { recursive: true, force: true }); } catch { /* 浏览器还占着 */ } };
  let tab; for (let i = 0; i < 80 && !tab; i++) { await sleep(100); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page' && t.url.startsWith(web ? 'http' : 'file')); } catch { /* 还没启动 */ } }
  if (!tab) { await close(); throw new Error('Chrome 没有启动成功'); }
  ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const ev = async s => { const r = await send('Runtime.evaluate', { expression: s, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) errs.push((r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text) + ' <- ' + s.slice(0, 90)); return r.result.result?.value; };
  for (let i = 0; i < 100 && !(await ev('document.readyState === "complete" && typeof UI !== "undefined" && !document.getElementById("load")')); i++) await sleep(100);
  await ev('window.__test = 1');
  const key = (code, down = true) => send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code });
  const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64');
  return { ev, key, shot, sleep, errs, close, send };
}
