// 把游戏打包成网站：所有代码并成一个文件（少跑很多趟，手机打开快），文件名带指纹（能放心让手机存起来）。
// 用法：node site/build.mjs
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), game = join(here, '..', 'to-be-continued'), pub = join(here, 'public'), out = join(pub, 'tbc'), tag = b => createHash('sha256').update(b).digest('hex').slice(0, 10);
rmSync(pub, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); // public 整个都是这个脚本生成的

let html = readFileSync(join(game, 'index.html'), 'utf8'); const names = [...html.matchAll(/<script src="(js\/\w+\.js)"><\/script>/g)].map(m => m[1]);
const js = names.map(n => `// ═══ ${n} ═══\n` + readFileSync(join(game, n), 'utf8').replace(/\r/g, '')).join('\n;\n'), jsN = `game.${tag(js)}.js`; writeFileSync(join(out, jsN), js);
// 字体只留游戏里出现过的字（936KB → 几十 KB）。大陆直连很慢，这一步决定朋友等几秒还是几分钟。需要 python 和 fonttools、brotli
// 代码不能压缩：联机的版本号是用代码原文算的，压了就和下载版对不上
function smallFont() {
  const src = join(game, 'assets', 'pixel-zh.woff2'), tmp = mkdtempSync(join(tmpdir(), 'tbcf-')), txt = join(tmp, 'c.txt'), to = join(tmp, 'f.woff2');
  const used = new Set((js + html).replace(/\\u([0-9a-f]{4})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)))); for (let i = 32; i < 127; i++) used.add(String.fromCharCode(i));
  writeFileSync(txt, [...used].filter(c => c >= ' ').join('')); const run = a => { const r = spawnSync('python', ['-I', ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('字体精简失败：' + (r.stderr || r.error)); return r.stdout.trim(); };
  run(['-m', 'fontTools.subset', src, `--text-file=${txt}`, '--flavor=woff2', `--output-file=${to}`, '--layout-features=*', '--notdef-outline']);
  const lost = run(['-c', 'import sys;from fontTools.ttLib import TTFont as T;a,b=[T(p).getBestCmap() for p in sys.argv[1:3]];print(len([c for c in open(sys.argv[3],encoding="utf8").read() if ord(c) in a and ord(c) not in b]))', src, to, txt]); if (lost !== '0') throw new Error(`字体精简后少了 ${lost} 个字`);
  const f = readFileSync(to); rmSync(tmp, { recursive: true, force: true }); return f;
}
const font = smallFont(), ftN =`pixel-zh.${tag(font)}.woff2`; writeFileSync(join(out, ftN), font);
for (const [a, b] of [['LICENSE', 'LICENSE.txt'], ['assets/pixel-font-OFL.txt', 'pixel-font-OFL.txt']]) copyFileSync(join(game, a), join(out, b));
const icons = ['icon-512.png', 'icon-192.png', 'icon-180.png'].filter(n => existsSync(join(here, 'icons', n))); for (const n of icons) copyFileSync(join(here, 'icons', n), join(out, n));

const desc = '横版像素格斗。电脑和手机能一起玩，一个号码就能联机。';
writeFileSync(join(out, 'app.webmanifest'), JSON.stringify({ name: '未完待续，', short_name: '未完待续，', description: desc, start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#07040d', theme_color: '#07040d', lang: 'zh-CN', icons: icons.filter(n => !n.includes('180')).map(n => ({ src: n, sizes: n.match(/\d+/)[0] + 'x' + n.match(/\d+/)[0], type: 'image/png', purpose: 'any' })) }));
html = html.replace(/(?:<script src="js\/\w+\.js"><\/script>\s*)+/, `<script src="${jsN}"></script>\n`).replace('assets/pixel-zh.woff2', ftN)
  .replace('</title>', `</title>\n<meta name="description" content="${desc}">\n<meta property="og:title" content="未完待续，">\n<meta property="og:description" content="${desc}">\n<link rel="manifest" href="app.webmanifest">\n${icons.includes('icon-180.png') ? '<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="icon" href="icon-192.png">\n' : ''}<link rel="preload" href="${ftN}" as="font" type="font/woff2" crossorigin>`);
// 离线缓存：第二次打开不用再下载；断网也能一个人玩。有新版本时，联网打开就是新的
html = html.replace('</body>', `<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>\n</body>`);
const files = ['./', jsN, ftN, 'app.webmanifest', ...icons], ver = 'tbc-' + tag(html + files.join());
writeFileSync(join(out, 'sw.js'), `const V = '${ver}', FILES = ${JSON.stringify(files)};
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tbc-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { // 网页本身：先问网上有没有新的，3 秒没回音就用存着的
    e.respondWith(Promise.race([fetch(e.request), new Promise((_, no) => setTimeout(no, 3000))]).catch(() => caches.match('./').then(r => r || fetch(e.request)))); return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
`);
if (/src="js\/|assets\//.test(html)) throw new Error('网页里还有没换掉的路径'); writeFileSync(join(out, 'index.html'), html);

// 根目录先直接进游戏；以后做游戏大厅，换成大厅页面就行，游戏的网址不变
writeFileSync(join(pub, '_redirects'), '/ /tbc/ 302\n');
writeFileSync(join(pub, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Robots-Tag: noindex\n/tbc/${jsN}\n  Cache-Control: public, max-age=31536000, immutable\n/tbc/${ftN}\n  Cache-Control: public, max-age=31536000, immutable\n`);
console.log(`打包好了：${names.length} 个代码文件 → ${jsN}（${(js.length / 1024).toFixed(0)}KB），字体 ${(font.length / 1024).toFixed(0)}KB，图标 ${icons.length} 个`);
