// 把整个游戏装进一个 HTML 文件：发给朋友，双击（电脑）或用浏览器打开（安卓）就能玩，不用解压。
// 用法：先 node site/build.mjs，再 node site/single.mjs [输出文件]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), dir = join(here, 'public', 'tbc'), out = process.argv[2] || join(here, '..', '未完待续.html');
const pick = re => { const n = readdirSync(dir).filter(f => re.test(f)); if (n.length !== 1) throw new Error('先跑 node site/build.mjs'); return n[0]; }, b64 = f => readFileSync(join(dir, f)).toString('base64');
const js = pick(/^game\.\w+\.js$/), font = pick(/^pixel-zh\.\w+\.woff2$/), code = readFileSync(join(dir, js), 'utf8');
if (/<\/script/i.test(code)) throw new Error('代码里有 </script，不能直接塞进网页'); // 会把网页截断
let h = readFileSync(join(dir, 'index.html'), 'utf8');
h = h.replace(/<link rel="(?:manifest|preload|apple-touch-icon)"[^>]*>\n?/g, '').replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="data:image/png;base64,${b64('icon-192.png')}">`)
  .replace(/<script>if \('serviceWorker'[\s\S]*?<\/script>\n?/, '').replace(/url\(pixel-zh\.\w+\.woff2\)/, () => `url(data:font/woff2;base64,${b64(font)})`)
  .replace(`<script src="${js}"></script>`, () => `<script>\n${code}\n</script>`)
  .replace('</title>', () => `</title>\n<!-- 游戏代码 MIT 许可：\n${readFileSync(join(dir, 'LICENSE.txt'), 'utf8').replace(/--/g, '—')}\n字体 Fusion Pixel（只保留了用到的字）按 OFL 许可：\n${readFileSync(join(dir, 'pixel-font-OFL.txt'), 'utf8').replace(/--/g, '—')}\n-->`);
if (/(?:src|href)="(?!data:|https?:)[^"]+"/.test(h.replace(code, ''))) throw new Error('还有没装进来的文件');
writeFileSync(out, h); console.log(`一个文件：${out} ${(h.length / 1024).toFixed(0)}KB`);
