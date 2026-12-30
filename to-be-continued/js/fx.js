'use strict';
// ───────── 特效（只影响画面，不影响胜负）─────────
// 规矩：不靠半透明淡出。消失 = 变小、变碎、换更暗的颜色；光 = 几圈叠加的色阶
let FX = [], shakeV = 0, zoomFx = null, flashFx = null, invFx = 0, hurtFx = 0;
const FXOFF = { on: typeof document === 'undefined' };
function shake(n) { shakeV = Math.max(shakeV, n); }
function say(e, s, t) { if (!e) return; e.sayS = s; e.sayT = t || Math.max(80, 46 + s.length * 7); e.sayN = 0; }
const LIFE = { dust: 24, hit: 15, num: 46, text: 58, ring: 20, spark: 11, slash: 16, stroke: 40, portal: 20, ghost: 14, boom: 20, debris: 44, inkburst: 36, puff: 24, parry: 18, name: 62, script: 40, mote: 26, combo: 90 };
const DUSTC = { ink: ['#b9b2a6', '#7d7a80', '#45424e'], page: ['#ffffff', '#d9cdb0', '#a89878'], zero: ['#8a98ff', '#4a58c8', '#262f78'], arena: ['#c89ae0', '#7a4a9a', '#4a2a6a'], d: ['#f0dcc4', '#c49a90', '#8a6270'] };
const HITC = { punch: ['#ffffff', '#ffe49a', '#ff9a4a'], slash: ['#ffffff', '#ffe9c0', '#ff6a5a'], blunt: ['#ffffff', '#ffd27a', '#c86a3a'], ink: ['#ffffff', '#c8323c', '#17151f'], paper: ['#ffffff', '#f4ead6', '#b8a98a'], boom: ['#ffffff', '#ffe14d', '#ff7a3a'] };
function fx(k, o) {
  if (FXOFF.on) return;
  if (k === 'zoom') { zoomFx = { x: o.x, z: o.z, t: 46 }; return; }
  if (k === 'flash') { flashFx = { c: o.c, t: o.life, T: o.life }; return; }
  if (k === 'invert') { invFx = o.life || 4; return; }
  if (k === 'hurtflash') { hurtFx = 12; return; }
  if (k === 'name') FX = FX.filter(f => !(f.k === 'name' && f.e === o.e));
  if (k === 'num' && o.id && typeof o.v === 'number') { const q = FX.find(f => f.k === 'num' && f.id === o.id && f.t < 22 && f.c === o.c); if (q) { q.v += o.v; q.t = 1; q.pop = 5; q.x = o.x; q.y = Math.max(q.y, o.y); q.big = q.big || o.big || q.v >= 40; return; } } // 连着打同一个人：数字往上加
  const f = Object.assign({ k, t: 0, life: LIFE[k] || 20, y: 0, z: 40, sd: vr(1000) | 0 }, o), P = (n, g) => { f.p = Array.from({ length: Math.min(n, 60) }, (_, i) => g(i)); };
  if (k === 'ghost') { const e = o.e; f.look = e.d.look; f.pose = o.pose ? poseRef(o.pose, f.look) : (e.r && e.r.pose) || poseOf(e); if (o.rot) f.pose = Object.assign({}, f.pose, { rot: -o.rot % 360 }); f.face = o.face || e.face; f.e = null; }
  if (k === 'dust') P(o.n || 5, i => { const d = i % 2 ? 1 : -1; return { x: vr(-1, 1) * (o.w || 7), y: vr(3), vx: d * vr(.4, 2.2), vy: vr(.15, 1.1), r: vr(2.4, 5.4) }; });
  if (k === 'debris') P(o.n, () => ({ x: vr(-20, 20) * (o.n > 20 ? 6 : 1), y: vr(24), vx: vr(-3.8, 3.8), vy: vr(2, 7), r: 1 + (vr(4) | 0), c: ({ vend: ['#c22c40', '#ff8a80', '#26345a', '#ffcf3e'], bin: ['#3a7a58', '#6ab884', '#e8f0dc'], jar: ['#45424e', '#7d7a80', '#17151f'], box: ['#5b6cff', '#c8d0ff'] }[o.pk] || ['#8a5630', '#c08148', '#5a3a30', '#f0c080'])[vr(3) | 0], b: 0 }));
  if (k === 'inkburst') P(o.n, () => { const a = vr(TAU), s = vr(1, 5.8); return { x: 0, y: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.6, r: vr(1, 4.8), c: vr() < .5 ? '#c8323c' : vr() < .5 ? '#17151f' : ['#2f9e8f', '#f2a83b', '#4a6fd8'][vr(3) | 0] }; });
  if (k === 'puff') P(o.n, () => ({ x: vr(-10, 10), y: vr(-16, 16), vx: vr(-1.3, 1.3), vy: vr(-.2, 1.1), r: vr(3, 8) }));
  if (k === 'hit') { P(o.big ? 11 : 6, () => { const a = vr(-.8, .8), s = vr(2, o.big ? 7.5 : 5); return { x: 0, y: 0, vx: Math.cos(a) * s * (o.dir || 1), vy: Math.sin(a) * s + .6, l: vr(4, 9) }; }); f.a = vr(-.5, .5); }
  if (k === 'num') { f.vx = vr(-.4, .4); f.vy = 1.9; }
  FX.push(f); if (FX.length > 320) FX.splice(0, FX.length - 320);
}
function stepFx() {
  if (G && !G.pick) for (const e of G.ents) stepAnim(e);
  if (shakeV > 0) shakeV = Math.max(0, shakeV * .86 - .12); if (zoomFx && --zoomFx.t <= 0) zoomFx = null; if (flashFx && --flashFx.t <= 0) flashFx = null; if (invFx > 0) invFx--; if (hurtFx > 0) hurtFx--;
  for (const f of FX) {
    f.t++; if (f.pop > 0) f.pop--; if (f.k === 'num') { f.x += f.vx; f.y += f.vy; f.vy = Math.max(0, f.vy * .88); }
    if (f.p) for (const p of f.p) {
      p.x += p.vx; p.y += p.vy;
      if (f.k === 'debris') { p.vy -= .3; if (p.y < 0 && p.b < 2) { p.y = 0; p.vy = Math.abs(p.vy) * .4; p.vx *= .6; p.b++; } }
      else if (f.k === 'inkburst') { p.vy -= .28; if (f.y + p.y < 0) { p.y = -f.y; p.vx = p.vy = 0; p.fl = 1; } }
      else { p.vx *= f.k === 'hit' ? .84 : .9; p.vy *= .92; if (f.k === 'hit') p.vy -= .12; }
    }
  }
  FX = FX.filter(f => f.t < f.life);
}

// ── 像素画笔（在低分辨率画布上）──
const sx = x => Math.round(x - G.cam), sy = (z, y = 0) => Math.round(FY + z - y);
function pxLine(c, x0, y0, x1, y1, w0, w1, col) {
  c.fillStyle = col; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) { const u = i / n, w = Math.max(1, Math.round(lerp(w0, w1, u))); c.fillRect(Math.round(lerp(x0, x1, u) - w / 2), Math.round(lerp(y0, y1, u) - w / 2), w, w); }
}
function pxTaper(c, x, y, ang, len, w, col) {
  const dx = Math.sin(ang * RAD), dy = Math.cos(ang * RAD), n = Math.ceil(len); c.fillStyle = col;
  for (let i = 0; i <= n; i++) { const u = i / n, q = w * Math.sin(u * Math.PI); if (q < .4) continue; const s = Math.max(1, Math.round(q)); c.fillRect(Math.round(x + dx * (u - .5) * len - s / 2), Math.round(y + dy * (u - .5) * len - s / 2), s, s); }
}
function pxRing(c, x, y, rx, ry, w, col, gap = 0) {
  c.fillStyle = col; const n = Math.max(12, Math.ceil(rx * 3.4)); for (let i = 0; i < n; i++) { if (gap && i % gap === 0) continue; const a = i / n * TAU; c.fillRect(Math.round(x + Math.cos(a) * rx - w / 2), Math.round(y + Math.sin(a) * ry - w / 2), w, w); }
}
// 断开的环：k 从 0 到 1，缺口越来越大
function pxArcs(c, x, y, rx, ry, w, col, k, sd = 0) { c.fillStyle = col; const n = Math.max(16, Math.ceil(rx * 3.6)), m = 7; for (let i = 0; i < n; i++) { const s = i / n * m; if (s % 1 < k * (.6 + hash((s | 0) + sd) * .7)) continue; const a = i / n * TAU + sd; c.fillRect(Math.round(x + Math.cos(a) * rx - w / 2), Math.round(y + Math.sin(a) * ry - w / 2), w, w); } }
function pxOval(c, x, y, rx, ry, col) {
  c.fillStyle = col; x = Math.round(x); y = Math.round(y); for (let j = -Math.floor(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / ry) * (j / ry)))); if (w > 0) c.fillRect(x - w, y + j, w * 2, 1); }
}
const dovC = new Map(); // 网点椭圆：地上的危险圈、领域
function dithOval(c, x, y, rx, ry, col, k) { rx = Math.round(rx); ry = Math.round(ry); if (rx < 2 || ry < 1) return; const key = rx + '|' + ry + col + k; let q = dovC.get(key); if (!q) { if (dovC.size > 160) dovC.clear(); q = mkCv(rx * 2 + 2, ry * 2 + 2); const g = q.getContext('2d'); g.fillStyle = col; for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1 && k > bay(i + rx, j + ry)) g.fillRect(i + rx, j + ry, 1, 1); dovC.set(key, q); } c.drawImage(q, Math.round(x) - rx, Math.round(y) - ry); }
// 像素光：三圈色阶叠加
function glow(c, x, y, r, col, k = .16) { if (G.world.ink || G.worldId === 'page') return; c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; for (const q of [1, .66, .36]) pxOval(c, x, y, r * q, r * q, col); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
const fade = (f, k = .5) => { const u = f.t / f.life; return u < k ? 1 : 1 - (u - k) / (1 - k); };

function puffs(c, L, X, Y, u, pal) { const R0 = p => p.r * (u < .18 ? .5 + u * 2.8 : 1 - Math.pow((u - .18) / .82, 1.6)); for (const [i, dx, dy, m] of [[2, 1, 1, 1.14], [1, 0, 0, 1], [0, -1, -1.4, .6]]) for (const p of L) { const r = R0(p) * m; if (r > .8) pxOval(c, X + p.x + dx, Y - p.y + dy, r, r * .82, pal[i]); } }
function drawGroundFx(c) {
  for (const f of FX) if (f.k === 'portal') { const u = f.t / f.life, k = u < .25 ? u * 4 : u > .7 ? (1 - u) / .3 : 1; portalDraw(c, sx(f.x), sy(f.z, f.y), f.rx * k, f.ry * (.4 + .6 * k), f.c, f.t); }
  for (const f of FX) if (f.k === 'ring') { const u = f.t / f.life, e = 1 - Math.pow(1 - u, 2.4), r = f.r * e, X = sx(f.x), Y = sy(f.z, f.y), w = Math.max(1, Math.round((f.r > 60 ? 5 : 3) * (1 - u))), k = clamp(u * 1.3 - .3, 0, 1); pxArcs(c, X, Y + 1, r, r * .42, w + 1, '#2a1636', k, f.sd); pxArcs(c, X, Y, r, r * .42, w, u < .3 ? '#ffffff' : f.c, k, f.sd); if (f.r > 60 && u < .7) pxArcs(c, X, Y, r * .76, r * .32, 1, f.c, u, f.sd + 3); }
}
function portalDraw(c, x, y, rx, ry, col, t) {
  if (rx < 1 || ry < 1) return; glow(c, x, y, Math.max(rx, ry) * 1.35, col, .1); pxOval(c, x, y, rx + 3, ry + 3, '#1a1022'); pxOval(c, x, y, rx + 2, ry + 2, col); pxOval(c, x, y, rx, ry, '#120a26'); pxOval(c, x, y, rx * .72, ry * .72, '#24124a'); pxOval(c, x, y, rx * .4, ry * .4, '#0a0516');
  for (let i = 0; i < 4; i++) { const a = t * .22 + i * TAU / 4; for (let q = 0; q < 7; q++) { const k = .24 + q * .11; c.fillStyle = q > 4 ? '#ffffff' : col; c.fillRect(Math.round(x + Math.cos(a + q * .34) * rx * k), Math.round(y + Math.sin(a + q * .34) * ry * k), q > 3 ? 2 : 1, 1); } }
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + t * .13, k = 1.1 + ((t * .035 + i * .37) % 1) * .5; c.fillStyle = i % 2 ? '#ffffff' : col; c.fillRect(Math.round(x + Math.cos(a) * rx * k), Math.round(y + Math.sin(a) * ry * k), 2, 2); }
  for (let i = 0; i < 9; i++) { const a = -2.3 + i * .12; c.fillStyle = '#ffffff'; c.fillRect(Math.round(x + Math.cos(a) * (rx + 1)), Math.round(y + Math.sin(a) * (ry + 1)), 1, 1); }
}
// 毛笔的一笔：起笔重、中段有飞白、收笔散开
function brush(c, x, y, len, ang, w, col, u, sd, bend = 1) {
  const go = clamp(u * 3.4, 0, 1), die = clamp((u - .5) * 2, 0, 1), n = Math.ceil(len), ca = Math.cos(ang * RAD), sa = Math.sin(ang * RAD); c.fillStyle = col;
  for (let i = 0; i < n * go; i++) { const t = i / n, s = Math.sin(t * TAU) * len * .11 * bend, px = (t - .5) * len, X = x + px * ca - s * sa, Y = y + px * sa + s * ca, W = w * (.35 + .75 * Math.pow(Math.sin(Math.min(1, t * 1.15 + .06) * Math.PI), .6)) * (1 - die * .55), dry = clamp((t - .42) * 1.5, 0, .72) + die * .8;
    for (let q = -W; q <= W; q++) { if (hash(Math.round(q) * 7.3 + sd) + hash((i >> 3) + Math.round(q) * 3 + sd) * .35 < dry) continue; c.fillRect(Math.round(X - q * sa), Math.round(Y + q * ca), 1, 1); } }
}
function drawFx(c) {
  const D = DUSTC[G.world.id] || DUSTC.d;
  for (const f of FX) {
    const X = sx(f.x), Y = sy(f.z, f.y), u = f.t / f.life; if (X < -420 || X > VW + 420) continue;
    switch (f.k) {
      case 'dust': puffs(c, f.p, X, Y, u, D); break;
      case 'puff': puffs(c, f.p, X, Y, u, f.c === '#1b1826' ? ['#7d7a80', '#45424e', '#17151f'] : ['#ffffff', shade(f.c === '#ffffff' ? '#e8dcf0' : f.c, .9), shade(f.c === '#ffffff' ? '#a898b8' : f.c, .6)]); break;
      case 'debris': for (const p of f.p) { const s = u > .75 ? Math.max(1, p.r - 1) : p.r; if (u > .86 && f.t % 2) continue; c.fillStyle = '#1a1022'; c.fillRect(Math.round(X + p.x), Math.round(Y - Math.max(0, p.y)) + 1, s + 1, s); c.fillStyle = p.c; c.fillRect(Math.round(X + p.x), Math.round(Y - Math.max(0, p.y)), s, s); } break;
      case 'inkburst': for (const p of f.p) { const r = p.fl ? p.r * (1.5 - u * .7) : p.r * (1 - u * .45); if (p.fl) pxOval(c, X + p.x, Y - p.y, r * 1.5, Math.max(1, r * .45), p.c); else { pxLine(c, X + p.x, Y - p.y, X + p.x - p.vx * 1.8, Y - p.y + p.vy * 1.8, r * 1.7, 1, p.c); pxOval(c, X + p.x, Y - p.y, r, r, p.c); } } break;
      case 'mote': { c.fillStyle = u < .6 ? f.c : shade(f.c, .6); const s = u < .5 ? 2 : 1; c.fillRect(X + Math.round(Math.sin(f.t * .4 + f.x) * 9), Y - f.t * 2, s, s); break; }
      case 'hit': {
        const [w, a, b] = HITC[f.hk] || HITC.punch, B2 = f.big ? 1.6 : 1; if (f.t < 5 && f.big) glow(c, X, Y, 40, a, .16);
        if (f.t < 5) { // 一：白十字
          const l = ([15, 25, 19, 9][f.t - 1] || 6) * B2, d = f.a + (f.hk === 'slash' ? .6 : 0), Q = [[d, 1, 6], [d + Math.PI / 2, .66, 5], [d + Math.PI / 4, .4, 3], [d - Math.PI / 4, .4, 3]];
          for (const [q, m, wd] of Q) pxTaper(c, X, Y, q / RAD + 90, l * 2 * m + 5, wd * B2 + 3, b); for (const [q, m, wd] of Q) pxTaper(c, X, Y, q / RAD + 90, l * 2 * m, wd * B2, w);
        } else if (f.t < 11) { const k = (f.t - 5) / 6, r = (9 + k * 15) * B2; pxArcs(c, X, Y, r, r * .92, k < .4 ? 3 : 2, k < .35 ? w : a, .25 + k * .7, f.sd); } // 二：断环
        for (const p of f.p) { const l = p.l * (1 - u) * B2; if (l < 1) continue; const m = Math.hypot(p.vx, p.vy) || 1; pxLine(c, X + p.x, Y - p.y, X + p.x - p.vx / m * l, Y - p.y + p.vy / m * l, u < .5 ? 2 : 1, 1, u < .3 ? w : u < .65 ? a : b); } break; // 三：碎片
      }
      case 'parry': { glow(c, X, Y, 60 * (1 - u), '#fff27a', .2); const r = 8 + (1 - Math.pow(1 - u, 3)) * 46; pxArcs(c, X, Y, r, r, u < .3 ? 5 : 3, u < .3 ? '#ffffff' : '#fff27a', u * .9, f.sd); if (f.t < 9) for (let i = 0; i < 8; i++) { const l = (i % 2 ? 22 : 46) * (1 - f.t / 11); pxTaper(c, X + Math.cos(i * .785) * l * .6, Y + Math.sin(i * .785) * l * .6, 90 - i * 45, l, i % 2 ? 3 : 6, i % 2 ? '#fff27a' : '#ffffff'); } break; }
      case 'spark': for (let i = 0; i < 6; i++) { const a = i * 1.05 + f.sd, r = 4 + u * 15, l = 7 * (1 - u); pxLine(c, X + Math.cos(a) * r, Y + Math.sin(a) * r, X + Math.cos(a) * (r + l), Y + Math.sin(a) * (r + l), 2, 1, u < .4 ? '#ffffff' : f.c); } break;
      case 'slash': { const w = (f.w || 4) * (f.t < 3 ? 1.5 : 1 - u), l = f.len * Math.min(1, .4 + f.t * .3); if (w < .5) break; pxTaper(c, X, Y, f.ang, l, w + 3, f.c); pxTaper(c, X, Y, f.ang, l * .92, w, '#ffffff'); break; }
      case 'stroke': brush(c, X, Y, f.len, f.ang, f.w || 9, f.c, u, f.sd, f.bend); break;
      case 'ghost': { const s = getSprite(f.look, f.pose, { tint: u < .5 ? f.tint : shade(f.tint || '#ffffff', .6) }); if (u < .55 || f.t % 2) blitSprite(c, s, X, Y, f.face, .8); break; }
      case 'boom': { const r = f.r * (1 - Math.pow(1 - u, 3)); if (f.t < 7) glow(c, X, Y, f.r * 1.3, f.c, .18); if (f.t < 4) pxOval(c, X, Y, r + 8, r + 8, '#ffffff'); else { const L = f.q || (f.q = Array.from({ length: 11 }, (_, i) => ({ x: Math.cos(i * .57 + f.sd) * .72, y: Math.sin(i * .57 + f.sd) * .66, r: .26 + hash(i + f.sd) * .2 }))); for (const [m, q] of [[1.1, shade(f.c, .45)], [.86, f.c], [.44, '#fff6d8']]) for (const p of L) { const s = p.r * f.r * m * (1 - u * u); if (s > 1) pxOval(c, X + p.x * r, Y + p.y * r, s, s, q); } } pxArcs(c, X, Y, r * 1.2, r * 1.2, 2, '#ffffff', u, f.sd); break; }
      case 'script': for (let i = 0; i < 6; i++) { if (u > .8 && (f.t + i) % 2) continue; const a = i * 1.05 + f.t * .1, r = 10 + f.t; drawPaper(c, X + Math.cos(a) * r, Y + Math.sin(a) * r * .6 - f.t * .5, f.t * .3 + i); } break;
      default: if (ARMFX[f.k]) ARMFX[f.k](c, f, X, Y, u);
    }
    c.globalAlpha = 1;
  }
}
function drawPaper(c, x, y, r) { const w = Math.max(2, Math.round(Math.abs(Math.cos(r)) * 11)); x = Math.round(x - w / 2); y = Math.round(y - 7); c.fillStyle = '#4a3a2a'; c.fillRect(x - 1, y - 1, w + 2, 16); c.fillStyle = '#fbf5e0'; c.fillRect(x, y, w, 14); c.fillStyle = '#9a8f78'; if (w > 5) for (let i = 2; i < 12; i += 3) c.fillRect(x + 2, y + i, w - 4, 1); }

// ── 弹道 ──
function drawProjGround(c, p) {
  const X = sx(p.x), Y = sy(p.z), left = p.ttl - p.t; if (p.k === 'arm' || p.k === 'puddle') { armGround(c, p, X, Y); return; }
  if (p.k === 'clock') { const r = 96 * Math.min(1, p.t / 10) * (left < 14 ? left / 14 : 1), ry = r / 1.7; dithOval(c, X, Y, r, ry, '#ffcf3e', .22); pxRing(c, X, Y, r, ry, 2, '#ffcf3e'); pxRing(c, X, Y, r * .86, ry * .86, 1, '#fff6d0', 4); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pxLine(c, X + Math.cos(a) * r * .88, Y + Math.sin(a) * ry * .88, X + Math.cos(a) * r * .74, Y + Math.sin(a) * ry * .74, i % 3 ? 1 : 3, 1, '#fff6d0'); } const a = p.t * .012, b = p.t * .05; pxLine(c, X, Y, X + Math.cos(a) * r * .5, Y + Math.sin(a) * ry * .5, 4, 2, '#8a5a1a'); pxLine(c, X, Y - 1, X + Math.cos(a) * r * .5, Y - 1 + Math.sin(a) * ry * .5, 3, 2, '#ffffff'); pxLine(c, X, Y, X + Math.cos(b) * r * .74, Y + Math.sin(b) * ry * .74, 2, 1, '#ffffff'); }
  if (p.k === 'rift') { const k = Math.min(1, p.t / 8) * (left < 8 ? left / 8 : 1); for (let i = 0; i < 22; i++) { const u = (p.t * .028 + i * .13) % 1, a = i * 2.4 + p.t * .05 + u * 2.4, r = 156 * (1 - u); if (r < 40) continue; pxLine(c, X + Math.cos(a) * r, Y + Math.sin(a) * r * .5, X + Math.cos(a - .16) * (r + 9), Y + Math.sin(a - .16) * (r + 9) * .5, u > .5 ? 2 : 1, 1, i % 3 ? '#27e0d0' : '#c07bff'); } portalDraw(c, X, Y, 46 * k, 18 * k, '#27e0d0', p.t); }
  if (p.k === 'pfist') { const k = p.t < 6 ? p.t / 6 : p.t > 24 ? (30 - p.t) / 6 : 1; portalDraw(c, X, Y, 26 * k, 10 * k, '#c07bff', p.t); }
  if (p.k === 'house' && !p.landed && p.t > 40) { const k = clamp((p.t - 40) / 50, .15, 1); dithOval(c, p.t < 58 ? X : X + p.face * 40, sy(44), 150 * k, 44 * k, '#1a1022', .6); }
  if (p.k === 'drop' && !p.done && p.t < p.wait + 60) { const k = clamp(p.t / p.wait, 0, 1), q = p.team ? '#e8344a' : '#ffcf3e'; dithOval(c, X, Y, Math.round(p.r * k / 3) * 3, Math.round(p.r * .5 * k / 2) * 2, q, .42); pxArcs(c, X, Y, p.r, p.r * .5, 2, p.t % 8 < 4 && k > .7 ? '#ffffff' : q, .3, p.t * .02); }
  if (p.k === 'wave') { const w = left < 8 ? 2 : 5; pxRing(c, X, Y + 1, p.r + 1, p.r / 2 + 1, w, '#1a1022'); pxRing(c, X, Y - 2, p.r, p.r / 2, w, p.c === INK || p.c === '#15121e' ? '#45424e' : p.c); pxRing(c, X, Y - 4, p.r, p.r / 2, 1, '#ffffff', 3); }
}
function drawProj(c, p) {
  const X = sx(p.x), Y = sy(p.z, p.y), F = p.face; if (p.k === 'arm') { drawArmProj(c, p, X, Y); return; }
  switch (p.k) {
    case 'pfist': { const h = p.t < 7 ? 0 : p.t < 11 ? (p.t - 7) * 15 : p.t < 20 ? 58 : Math.max(0, 58 - (p.t - 20) * 9); if (h > 2) { const y = Y - h; pxLine(c, X, Y - 2, X, y, 14, 15, '#1a1022'); pxLine(c, X, Y - 2, X, y, 11, 12, '#4a2ba0'); pxLine(c, X - 3, Y - 2, X - 3, y, 4, 5, '#8a62f0'); pxLine(c, X, y + 6, X, y + 9, 15, 15, '#27e0d0'); pxOval(c, X, y - 6, 15, 14, '#1a1022'); pxOval(c, X, y - 6, 13, 12, '#17a49c'); pxOval(c, X - 2, y - 8, 11, 9, '#27e0d0'); c.fillStyle = '#0c6a66'; for (const i of [-7, -1, 5]) c.fillRect(X + i, y - 17, 2, 10); c.fillStyle = '#c8fff8'; c.fillRect(X - 9, y - 15, 5, 2); c.fillRect(X - 3, y - 16, 4, 2); if (p.t < 13) for (let i = -2; i <= 2; i++) pxTaper(c, X + i * 14, y - 20 + Math.abs(i) * 7, 180 - i * 22, 20, 3, '#ffffff'); } break; }
    case 'train': {
      const s = propSprite('train'), top = FY - 78; for (let i = 0; i < 14; i++) { const l = 90 + hash(i + p.id) * 180, x = X - F * (300 + hash(i * 3 + (p.t >> 1)) * 260); c.fillStyle = i % 3 ? '#8fd0ff' : '#ffffff'; c.fillRect(Math.round(F > 0 ? x - l : x), top + 8 + i * 9, Math.round(l), i % 4 ? 1 : 2); }
      c.save(); c.translate(X, 0); if (F < 0) c.scale(-1, 1); if (!G.world.ink) { c.globalCompositeOperation = 'lighter'; for (const [w, h, a] of [[250, 58, .1], [180, 38, .14], [110, 22, .2]]) { c.globalAlpha = a; c.fillStyle = '#ffe9a0'; for (let i = 0; i < w; i += 2) { const q = Math.round(6 + h * i / w); c.fillRect(280 + i, top + 82 - (q >> 1) + (i * .12 | 0), 2, q); } } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      c.drawImage(s, -280, top); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffcf3e' : '#ffffff'; c.fillRect(-270 + (i * 73 + p.t * 31) % 540, top + 126 - (hash(i + p.t) * 9 | 0), 3, 2); } c.restore(); break;
    }
    case 'house': { const s = propSprite('house'); if (!p.landed) c.drawImage(s, X - 125, Y - 176); else if (p.ttl - p.t > 6) { const q = clamp((34 - (p.ttl - p.t)) / 28, 0, 1), h = Math.round(168 * (1 - q)); if (h > 2) c.drawImage(s, 0, 0, 250, h, X - 125, Y - h + 4, 250, h); } break; }
    case 'prop': { const s = propSprite(p.look), k = (Math.floor(p.t * F / 4) % 4 + 4) % 4; c.save(); c.translate(X, Math.round(Y - s.height / 2)); c.rotate(k * Math.PI / 2); c.drawImage(s, -(s.width >> 1), -(s.height >> 1)); c.restore(); for (let i = 1; i < 4; i++) pxLine(c, X - F * (20 + i * 9), Y - 8 - i * 9, X - F * (38 + i * 14), Y - 8 - i * 9, 2, 1, '#ffffff'); break; }
    case 'inkwave': { const k = clamp(p.t / 5, .4, 1); for (const [q, w, o] of [['#17151f', 13, 0], ['#c8323c', 9, 2], ['#ffffff', 3, 5]]) for (let j = 0; j < 42; j++) { const a = lerp(-1.35, 1.35, j / 41), th = w * Math.pow(Math.max(0, Math.cos(a * 1.12)), .8); if (th < .6 || (q === '#17151f' && hash(j + (p.t >> 1)) < .12)) continue; c.fillStyle = q; c.fillRect(Math.round(X + (Math.cos(a) * 24 * k - th + o - 4) * F - (F < 0 ? th : 0)), Math.round(Y - 26 + Math.sin(a) * 34 * k), Math.max(1, Math.round(th)), 2); } for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#17151f' : '#c8323c'; c.fillRect(Math.round(X - F * (14 + hash(i + p.t) * 26)), Math.round(Y - 50 + hash(i * 3 + p.t) * 48), 3, 2); } break; }
    case 'script': for (let i = 3; i > 0; i--) { c.fillStyle = i > 1 ? '#a8801e' : '#f2c02e'; c.fillRect(X - F * (8 + i * 7), Y - 1 + Math.round(Math.sin(p.t * .5 + i) * 5), 4 - i, 4 - i); } drawPaper(c, X, Y, p.t * .35); break;
    case 'chalk': { const w = p.big ? 11 : 8; c.fillStyle = '#ffffff'; for (let i = 1; i < 4; i++) c.fillRect(X - F * (w / 2 + i * 6) | 0, Y - 2 + (i % 2) * 2, 5 - i, 1); c.fillStyle = '#2a1a30'; c.fillRect(X - (w >> 1) - 1, Y - 4, w + 2, 7); c.fillStyle = '#ffffff'; c.fillRect(X - (w >> 1), Y - 3, w, 5); c.fillStyle = p.big ? '#ff9aa4' : '#c8d0e8'; c.fillRect(X - (w >> 1), Y, w, 2); break; }
    case 'arrow': pxLine(c, X - 15 * F, Y, X + 11 * F, Y, 3, 3, '#17151f'); pxLine(c, X - 14 * F, Y, X + 10 * F, Y, 1, 1, '#c8a868'); pxLine(c, X + 8 * F, Y, X + 16 * F, Y, 6, 1, '#17151f'); pxLine(c, X + 9 * F, Y, X + 14 * F, Y, 3, 1, '#e8eef4'); c.fillStyle = '#d8354a'; c.fillRect(X - 16 * F - 1, Y - 3, 5, 2); c.fillRect(X - 16 * F - 1, Y + 1, 5, 2); break;
    case 'echo': if (p.h) { const o = byId(p.owner), L = o && LOOK[o.d.look] ? o.d.look : 'ling'; if (p.ttl - p.t > 30 || p.t % 2) { blitSprite(c, getSprite(L, poseOf(p.h), { tint: '#8a5a1a' }), X - 3 * F, Y, F, .8); blitSprite(c, getSprite(L, poseOf(p.h), { tint: '#ffcf3e' }), X, Y, F, .75); } } break;
    case 'runner': { const q = walkPose((p.walk || 0) * .24, true, p.look); blitSprite(c, getSprite(p.look, q, { tint: '#8a5a1a' }), X - 10 * F, Y, F, .7); blitSprite(c, getSprite(p.look, q, { tint: p.t % 4 < 2 ? '#ffcf3e' : '#27e0d0' }), X, Y, F, .9); break; }
    case 'decoy': blitSprite(c, getSprite(p.look, POSE.win, { tint: p.t % 6 < 3 && p.t > 14 ? '#ffffff' : '' }), X, Y, F, 1); break;
    case 'drop': if (p.t >= p.wait || p.look === 'arrow') {
      const y = Math.min(Y, sy(p.z)), L = String(p.look || '');
      if (L === 'arrow') { pxLine(c, X, y - 20, X, y, 3, 3, '#17151f'); pxLine(c, X, y - 19, X, y - 4, 1, 1, '#c8a868'); pxLine(c, X, y - 5, X, y + 2, 6, 1, '#17151f'); }
      else if (L === 'ink' || L === 'inkbig') { const b = L === 'inkbig' ? 2.6 : 1; if (p.done) break; pxLine(c, X, y - 20 * b, X, y - 40 * b, 9 * b, 1, '#17151f'); pxOval(c, X, y - 12 * b, 10 * b, 12 * b, '#17151f'); pxOval(c, X - 3 * b, y - 15 * b, 4 * b, 4 * b, '#45424e'); c.fillStyle = '#ffffff'; c.fillRect(Math.round(X - 5 * b), Math.round(y - 18 * b), Math.ceil(2 * b), Math.ceil(2 * b)); }
      else if (L === 'desk') { if (!p.done) { const s = propSprite('desk'); c.drawImage(s, X - (s.width >> 1), y - s.height); pxLine(c, X - 14, y - 44, X - 14, y - 74, 2, 1, '#ffffff'); pxLine(c, X + 12, y - 44, X + 12, y - 66, 2, 1, '#ffffff'); } }
      else if (L === 'chalk') { c.fillStyle = '#2a1a30'; c.fillRect(X - 3, y - 13, 7, 13); c.fillStyle = '#ffffff'; c.fillRect(X - 2, y - 12, 5, 11); c.fillRect(X, y - 30, 1, 14); }
      else if (!(p.done && p.ttl - p.t < 8 && p.t % 2)) bigText(c, '完', X, y - 44 + (p.done ? 3 : 0), 48);
    } break;
  }
}
// 立体字：场景里的大字
function bigText(c, s, x, y, z) { for (let i = 5; i > 0; i--) btxt(c, s, x + i, y + i, i > 4 ? '#0a0812' : '#3b4a8c', 'center', z); for (const [i, j] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) btxt(c, s, x + i, y + j, '#ffffff', 'center', z); btxt(c, s, x, y, '#15121e', 'center', z); }
function drawItem(c, it) {
  const X = sx(it.x), G0 = sy(it.z), Y = sy(it.z, it.y) - (it.y <= 0 ? Math.round(Math.sin(it.t * .1) * 1.5 + 3) : 0), r = pen(c); if (it.t > 1050 && it.t % 10 < 4) return; pxOval(c, X, G0, 10, 3, 'rgba(26,12,38,.5)');
  if (it.k === 'noodle') { r(X - 12, Y - 17, 24, 17, '#1a1022'); r(X - 11, Y - 16, 22, 15, '#e8453a'); r(X - 11, Y - 16, 5, 15, '#ff8a6a'); r(X + 8, Y - 16, 3, 15, '#a8283a'); r(X - 11, Y - 11, 22, 5, '#fff2d0'); btxt(c, '面', X + .5, Y - 15, '#1a1022'); r(X - 12, Y - 20, 24, 4, '#1a1022'); r(X - 10, Y - 19, 20, 2, '#ffcf3e'); r(X + 3, Y - 30, 2, 11, '#1a1022'); r(X + 7, Y - 29, 2, 10, '#1a1022'); r(X + 3, Y - 30, 1, 10, '#d8a060'); r(X + 7, Y - 29, 1, 9, '#d8a060'); if (it.t % 40 < 30) for (let i = 0; i < 3; i++) r(X - 6 + i * 5 + Math.sin(it.t * .12 + i) * 2, Y - 26 - (it.t * .3 + i * 4) % 9, 1, 3, '#fff6e8'); }
  else { r(X - 7, Y - 23, 14, 23, '#1a1022'); r(X - 6, Y - 21, 12, 20, '#2f7fd8'); r(X - 6, Y - 21, 3, 20, '#8fd0ff'); r(X + 4, Y - 21, 2, 20, '#1a4a94'); r(X - 6, Y - 14, 12, 6, '#ffffff'); r(X - 2, Y - 13, 4, 4, '#e8344a'); r(X - 5, Y - 22, 10, 2, '#d8e4f0'); r(X - 1, Y - 24, 4, 2, '#d8e4f0'); }
}
let hurtCv = null;
function drawHurt(c) { if (hurtFx <= 0) return; if (!hurtCv) { hurtCv = mkCv(VW, VH); const g = hurtCv.getContext('2d'); g.fillStyle = '#e8344a'; for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) { const d = Math.max(Math.abs(x / VW - .5) * 2, Math.abs(y / VH - .5) * 2); if ((d - .84) * 4.4 > bay(x, y)) g.fillRect(x, y, 1, 1); } } if (hurtFx > 6 || hurtFx % 2) c.drawImage(hurtCv, 0, 0); }
// 时停：背后浮出一面停住的大钟
function drawBigClock(c) { const r = 104, x = 320, y = 118; pxRing(c, x, y, r, r, 5, '#c8d0f0'); pxRing(c, x, y, r - 9, r - 9, 1, '#8a94c8'); for (let i = 0; i < 60; i++) { const a = i * 6 * RAD, l = i % 5 ? 5 : 15; pxLine(c, x + Math.sin(a) * (r - 13), y - Math.cos(a) * (r - 13), x + Math.sin(a) * (r - 13 - l), y - Math.cos(a) * (r - 13 - l), i % 5 ? 1 : 4, i % 5 ? 1 : 3, '#e8ecff'); } const j = G.tstop < 50 ? Math.sin(G.tick * 1.7) * 2.4 : 0; for (const [a, l, w] of [[-52 + j, 52, 7], [38 + j, 80, 5], [97 + j * 2, 86, 2]]) pxLine(c, x, y, x + Math.sin(a * RAD) * l, y - Math.cos(a * RAD) * l, w, 2, w > 2 ? '#ffffff' : '#ff6a5a'); pxOval(c, x, y, 6, 6, '#ffffff'); }
