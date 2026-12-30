// 画桌面图标：一页稿纸，上面一个大红逗号。用法：node site/icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../to-be-continued/test/browser.mjs';
const dir = join(dirname(fileURLToPath(import.meta.url)), 'icons'); mkdirSync(dir, { recursive: true }); const b = await launch();
const draw = n => b.ev(`(() => { // 先画 32×32 的像素图，再整数倍放大，边角不糊
  const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d'), r = (x, y, w, h, q) => { k.fillStyle = q; k.fillRect(x, y, w, h); };
  r(0, 0, 32, 32, '#2a1240'); r(0, 0, 32, 11, '#4a1f5e'); r(0, 18, 32, 14, '#1b0c2c'); r(6, 7, 22, 21, '#0c0618'); r(4, 5, 22, 21, '#1a1722'); r(5, 6, 20, 19, '#f7f4ea'); for (const y of [10, 14, 18, 22]) r(5, y, 20, 1, '#e0d6bc'); r(8, 6, 1, 19, '#e8b0a8');
  const px = ['..kkkk...', '.krrrrk..', 'krwrrrrk.', 'krrrrrrk.', 'krrrrrrk.', '.krrrrrk.', '..kkrrrk.', '...krrk..', '..krrk...', '.krrk....', '.kkk.....'], q = { k: '#1a1722', r: '#e8344a', w: '#ff9aa4' };
  px.forEach((s, j) => [...s].forEach((h, i) => { if (q[h]) r(12 + i, 10 + j, 1, 1, q[h]); }));
  const o = document.createElement('canvas'); o.width = o.height = ${n}; const g = o.getContext('2d'); g.imageSmoothingEnabled = false; const z = Math.ceil(${n} / 32); g.drawImage(c, Math.round((${n} - z * 32) / 2), Math.round((${n} - z * 32) / 2), z * 32, z * 32); return o.toDataURL('image/png').split(',')[1]; })()`);
for (const n of [512, 192, 180]) writeFileSync(join(dir, `icon-${n}.png`), Buffer.from(await draw(n), 'base64')); console.log(b.errs.length ? b.errs.join('\n') : '图标画好了'); await b.close(); process.exit(b.errs.length ? 1 : 0);
