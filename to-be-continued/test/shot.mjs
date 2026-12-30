// 真浏览器截图。用法：node test/shot.mjs 输出目录 场景名...
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './browser.mjs';
import { scenes } from './scenes.mjs';
const out = process.argv[2], want = process.argv.slice(3); mkdirSync(out, { recursive: true });
const b = await launch(), shot = async n => { writeFileSync(join(out, n + '.png'), await b.shot()); };
for (const [n, f] of Object.entries(scenes)) if (want.length ? want.includes(n) : !['soak', 'keys'].includes(n)) { try { await f({ ...b, shot, n }); } catch (e) { b.errs.push(n + ': ' + e.message); } }
console.log(b.errs.length ? 'ERRORS:\n' + [...new Set(b.errs)].slice(0, 12).join('\n') : '浏览器里没有报错'); await b.close(); process.exit(b.errs.length ? 1 : 0);
