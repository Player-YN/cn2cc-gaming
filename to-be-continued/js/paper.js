'use strict';
// ───────── 稿纸层：教学卡、对白、作者批注、Boss 登场、过关章、翻页 ─────────
// 规矩：整个故事写在一本稿纸上。纸片 = 1 像素墨边 + 实心投影；红笔是编辑，墨笔是作者，铅笔是旁注
const PA = { p: '#f7f4ea', p2: '#e6dfca', g: '#e8e1cd', m: '#e8b0a8', k: '#1a1722', r: '#e8344a', d: '#8a8478', y: '#ffe14d', b: '#2b4c9b' };
const snapS = v => Math.round(v * S) / S, u01 = v => clamp(v, 0, 1);
const textW = (s, z = 12) => { mx.font = `${z}px ${FONT}`; return Math.ceil(mx.measureText(s).width); };
// 纸上的字：没有描边
const Tn = (s, x, y, c = PA.k, o = {}) => T(s, x, y, Object.assign({ ol: null, c }, o));

function sheet(x, y, w, h, o = {}) {
  const a = o.a ?? 1; if (a <= 0) return; x = snapS(x); y = snapS(y); mx.globalAlpha = .42 * a; R(x + 3, y + 3, w, h, '#0c0618'); mx.globalAlpha = a; R(x, y, w, h, PA.k); R(x + 1, y + 1, w - 2, h - 2, o.c || PA.p);
  if (o.ln) for (let j = o.ln; j < h - 3; j += o.ln) R(x + 1, y + j, w - 2, 1, o.lc || PA.g); if (o.mg) { R(x + o.mg, y + 1, 1, h - 2, PA.m); R(x + o.mg + 2, y + 1, 1, h - 2, PA.m); }
  R(x + 1, y + h - 2, w - 2, 1, o.c2 || PA.p2); R(x + w - 2, y + 1, 1, h - 2, o.c2 || PA.p2);
  if (o.ear) for (let i = 0; i < 9; i++) { R(x + w - 9 + i, y + h - 1 - i, 9 - i, 1, '#0c0618'); R(x + w - 9, y + h - 9 + i, Math.max(0, 8 - i), 1, '#d3c9ae'); R(x + w - 9 + 8 - i, y + h - 9 + i, 1, 1, PA.k); }
  mx.globalAlpha = 1;
}
// 撕下来的一条纸：左右毛边
function tornStrip(x, y, w, h, sd = 1, a = 1, c = PA.p) {
  const L = j => (hash(j * 3.1 + sd) * 5 | 0) + (j % 6 ? 0 : 2), Q = j => (hash(j * 5.7 + sd * 3) * 5 | 0) + (j % 8 ? 0 : 2); mx.globalAlpha = a * .4; for (let j = 0; j < h; j += 2) R(x + L(j) + 3, y + j + 3, w - L(j) - Q(j), 2, '#0c0618'); mx.globalAlpha = a;
  for (let j = 0; j < h; j += 2) { R(x + L(j) - 1, y + j, w - L(j) - Q(j) + 2, 2, '#b9ae93'); R(x + L(j), y + j, w - L(j) - Q(j), 2, c); } R(x + L(0), y, w - L(0) - Q(0), 1, PA.k); R(x + L(h - 2), y + h - 1, w - L(h - 2) - Q(h - 2), 1, PA.k); mx.globalAlpha = 1;
}
// 手写的一笔：起笔重、收笔轻、不完全直。u 画到哪了
function scrib(x0, y0, x1, y1, w, c, u = 1, sd = 1, bow = 1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), m = Math.floor(n * u01(u)); mx.fillStyle = c;
  for (let i = 0; i <= m; i++) { const t = i / n, q = Math.max(1, Math.round(w * (t < .12 ? .6 + t * 3.4 : t > .8 ? 1 - (t - .8) * 3.4 : 1))), b = Math.sin(t * Math.PI) * bow + Math.sin(t * 11 + sd * 5) * .7; mx.fillRect(Math.round(lerp(x0, x1, t)), Math.round(lerp(y0, y1, t) + b - q / 2), 1, q); if (Math.abs(y1 - y0) > Math.abs(x1 - x0)) mx.fillRect(Math.round(lerp(x0, x1, t) - q / 2), Math.round(lerp(y0, y1, t) + b), q, 1); }
}
// 手画的一个圈：多绕一点，接不严
function loopy(x, y, rx, ry, w, c, u = 1, sd = 1) { const n = Math.ceil((rx + ry) * 3.8), m = n * u01(u); mx.fillStyle = c; for (let i = 0; i < m; i++) { const t = i / n, a = -2 + t * 6.9, k = 1 + (t - .5) * .14 + Math.sin(a * 2 + sd) * .03; mx.fillRect(Math.round(x + Math.cos(a) * rx * k - w / 2), Math.round(y + Math.sin(a) * ry * k - w / 2), w, w); } }
function pencil(x, y, c = PA.y) { x = Math.round(x); y = Math.round(y); for (let i = 0; i < 16; i++) { const q = i < 3 ? 1 : i < 5 ? 3 : 5; R(x + i - 1, y - i - (q >> 1) - 1, q + 2, q + 2, PA.k); } for (let i = 0; i < 16; i++) { const q = i < 3 ? 1 : i < 5 ? 3 : 5; R(x + i, y - i - (q >> 1), q, q, i < 2 ? PA.k : i < 5 ? '#f0cfa0' : i > 13 ? '#e88a98' : c); } }
// 印章：朱文方框，字一个个刻在里面。t 是落下后的帧数
function seal(s, cx, cy, z, t, o = {}) {
  if (t < 0) return; const k = t < 5 ? 2.1 - t * .24 : t < 8 ? .96 + (t - 5) * .013 : 1, c = o.c || PA.r, w = s.length * z + 14, h = z + 12; mx.save(); mx.translate(snapS(cx), snapS(cy)); mx.scale(k, k); const a = t < 5 ? .35 + t * .13 : 1; mx.globalAlpha = a;
  const f = (x, y, W, H) => R(x, y, W, H, c), X = -Math.round(w / 2), Y = -Math.round(h / 2); f(X + 2, Y, w - 4, 3); f(X + 2, Y + h - 3, w - 4, 3); f(X, Y + 2, 3, h - 4); f(X + w - 3, Y + 2, 3, h - 4); T(s, 0, Y + 6 - z * .02, { z, al: 'center', c, ol: null, a });
  if (t >= 5 && o.bg !== 0) { mx.fillStyle = o.bg || PA.p; for (let i = 0; i < w * h / 70; i++) { const p = hash(i * 3.3 + s.length), q = hash(i * 7.1 + 2); mx.fillRect(Math.round(X + p * w), Math.round(Y + q * h), 1 + (i % 3 === 0), 1); } } mx.restore(); mx.globalAlpha = 1;
  if (t >= 5 && t < 12) for (let i = 0; i < 12; i++) { const g = i / 12 * TAU + .3, d = (t - 4) * 5; R(Math.round(cx + Math.cos(g) * (w * .55 + d)), Math.round(cy + Math.sin(g) * (h * .55 + d * .7)), 3 - (t > 8), 3 - (t > 8), c); }
}

// ── 键帽：按下去真的会陷 ──
const PADKEY = { J: 'X', K: 'A', L: 'Y', U: 'RB', I: 'B', O: 'LB' }, KBDKEY = { '↑': 'W', '↓': 'S' }, KEYBIT = { J: B.A, K: B.J, L: B.S, U: B.X, I: B.G, O: B.T, '↑': B.U, '↓': B.D }, KEYCAP = { J: '攻击', K: '跳', L: '技能', U: '大招', I: '格挡', O: '合体', '↑': '上', '↓': '下' };
KEYBIT['J↑'] = B.A; KEYBIT['L↕'] = B.S;
KEYCAP['J↑'] = '往上划'; KEYCAP['L↕'] = '上下划';
const keyName = k => byTouch() ? k.replace('↕', '↑↓') : Input.pad ? PADKEY[k] || k : KBDKEY[k] || k, pressTx = () => byTouch() ? '点' : '按';
const TUTT = [{ k: ['J', 'J', 'J', 'J'], s: '连着点，打满一套' }, { k: ['J↑'], s: '按住 J 往上划，把他挑上天' }, { k: ['J↑', '→', 'K', '→', 'J', 'J'], s: '挑飞以后点 K 跳起来，接着打' }, { k: ['I'], s: '他身上亮白边就是要出手，这时候点 I' }, { k: ['L', '→', 'L↕'], s: '点一下是一招，往上划、往下划又是两招' }, { k: ['O'], s: '默契满了，点 O 和搭档放个大的' }];
function keycap(x, y, s, on, hot) { const w = Math.max(20, textW(s) + 11), d = on ? 3 : 0; x = Math.round(x); y = Math.round(y); R(x + 1, y + 3, w - 2, 19, PA.k); R(x, y + 4, w, 17, PA.k); R(x + 1, y + 16, w - 2, 5, '#b3a88c'); R(x + 1, y + d, w - 2, 18, PA.k); R(x, y + d + 1, w, 16, PA.k); R(x + 1, y + d + 1, w - 2, 16, on ? PA.y : hot ? '#fff3b0' : '#fffdf6'); R(x + 2, y + d + 2, w - 4, 1, '#ffffff'); R(x + 1, y + d + 16, w - 2, 1, on ? '#d8b020' : '#ddd3b8'); Tn(s, x + w / 2 + .5, y + d + 3, PA.k, { al: 'center' }); return w; }

// ── 对白：平时是剧本纸，打架时只占一行 ──
const TK = { k: 0, q: null, who: '', pop: 0 };
const SPEAKER = w => { const d = DEF[w]; return d ? { look: d.look, name: w === 'stick' ? '未命名' : d.name, c: d.player ? d.c : PA.r, own: !!d.player } : { look: 'passer', name: '路人', c: PA.d, own: false }; };
const facePose = (look, face) => LOOK[look].ball ? mkP({ face }) : Object.assign({}, poseRef('guard', look), { face });
function drawTalk() {
  const q = G.talk[0], show = q && q.t > 0 && !G.pick && !G.fade; if (show && q !== TK.q) { TK.pop = 7; TK.who = q.w; TK.q = q; } TK.k = clamp(TK.k + (show ? .14 : -.16), 0, 1); if (TK.pop > 0) TK.pop--; if (!TK.q || TK.k <= 0) { TK.q = show ? q : null; return; }
  const Q = TK.q, P = SPEAKER(Q.w), n = Math.min(Q.s.length, Q.t >> 1), typing = n < Q.s.length, k = EASE.o(TK.k), mouth = typing && (Q.t >> 3) % 2 ? 2 : 0, off = P.own && !Q.party, tag = P.name + (off ? '（画外音）' : '');
  if (G.phase === 'fight' || G.phase === 'tut' || G.phase === 'ending') { const s = Q.s.slice(0, n), nw = textW(tag), w = nw + textW(Q.s) + 58, x = Math.round(320 - w / 2), y = (G.phase === 'ending' ? 332 : 311) + (1 - k) * 40; tornStrip(x, y, w, 24, 4); mx.save(); mx.beginPath(); mx.rect(x + 6, y - 8, 28, 31); mx.clip(); portrait(P.look, x + 6, y - 8, 28, 31, 1, 1, facePose(P.look, mouth), { cy: .62 }); mx.restore(); Tn(tag, x + 38, y + 6, P.own ? shade(P.c, .62) : P.c); Tn(s, x + 46 + nw, y + 6); return; }
  const lf = P.own && Q.party, x = 92, w = 456, h = 54, y = 300 + (1 - k) * 90, px = lf ? x + 10 : x + w - 90, pop = TK.pop > 4 ? 3 : TK.pop > 0 ? -2 : 0; sheet(x, y, w, h, { ln: 18, ear: lf });
  // 头像：从纸后面探出来，背后刷一笔自己的颜色
  mx.save(); mx.beginPath(); mx.rect(px - 6, y - 46, 92, 46 + h - 1); mx.clip(); for (let i = 0; i < 9; i++) { const a = hash(i + 3) * 10, b = hash(i * 3 + 1) * 12; mx.globalAlpha = off ? .3 : .85; R(px + a - 3, y - 12 + i * 7, 84 - a - b + 4, 6, P.own ? P.c : '#c9bfa4'); } mx.globalAlpha = 1; portrait(P.look, px - 6, y - 46 + pop, 92, 46 + h, 2, lf ? 1 : -1, facePose(P.look, mouth), { cy: .46 }); mx.restore();
  const tx = lf ? x + 100 : x + 16, tw = textW(tag) + 12; R(tx - 6, y - 9, tw, 17, PA.k); R(tx - 5, y - 8, tw - 2, 15, P.own ? P.c : P.c === PA.r ? PA.r : '#d8d0ba'); Tn(tag, tx, y - 7, P.own || P.c !== PA.r ? PA.k : '#ffffff');
  wrap(Q.s, 27).forEach((l, i) => { const m = clamp(n - i * 27, 0, l.length); if (m > 0) Tn(l.slice(0, m), tx, y + 14 + i * 18); });
  const hx = lf ? x + w - 70 : x + w - 160; if (typing || Q.t < Q.s.length * 2 + 20) { Tn(`${keyName('J')} 快进`, hx, y + h - 16, PA.d); } else if (UI.t % 24 < 16) for (let i = 0; i < 5; i++) R(hx + 34 + i, y + h - 13 + i, 9 - i * 2, 1, PA.r);
  if (lf) { const e = players().find(v => v.def === Q.w); if (e && !(e.sayT > 0)) { const X = Math.round(vx_(e.x - G.cam)), Y = Math.round(vy_(FY + e.z - e.y - e.d.h) - 26 + Math.sin(UI.t * .16) * 2); for (let i = 0; i < 7; i++) R(X - 7 + i, Y + i, 15 - i * 2, 1, PA.k); for (let i = 0; i < 5; i++) R(X - 5 + i, Y + 1 + i, 11 - i * 2, 1, P.c); } }
}

// ── 作者批注：一条纸从中间展开，铅笔跟着字走 ──
function drawNarr() {
  const N = G.narr; if (!N) return; const el = N.T - N.t, out = u01(N.t / 12), L = N.s.split('　'), z = L[0].length <= 18 ? 24 : 12, w0 = textW(L[0], z), w = w0 + 64, h = (L[1] ? 58 : 42), o = EASE.o(u01(el / 9)), y = (G.T ? 132 : 82) - (1 - out) * 20, W = w * o, c = N.red ? PA.r : PA.b;
  tornStrip(Math.round(320 - W / 2), y, Math.round(W), h, 7, out); if (o < 1) return; const x = 320 - w0 / 2, n = clamp((el - 8) * .5, 0, L[0].length), s = L[0].slice(0, Math.floor(n)); Tn(s, x, y + 9 + (z < 24 ? 5 : 0), c, { z, a: out });
  const done = n >= L[0].length, tx = x + textW(s, z); if (!done) pencil(tx + 2, y + 30 + Math.sin(el * .9) * 3); else { const e2 = el - 8 - L[0].length * 2; if (out === 1) scrib(x, y + 35, x + w0, y + 34, 2, c, e2 / 12, 3, 1); if (L[1] && e2 > 6) Tn(L[1], 320, y + 40, PA.k, { al: 'center', a: out }); }
}

// ── 教学卡：左边是描红格，练会一步就描黑一个字 ──
const TUTCH = ['打', '挑', '追', '挡', '招', '合'], TUTN = [T_ => [T_.hits, 4], T_ => [T_.launch, 1], T_ => [T_.air, 3], T_ => T_.parry ? [1, 1] : [T_.block, 3], T_ => [T_.skill, 1], T_ => [T_.team, 1]];
function drawTut() {
  const Q = G.T, q = Q && TUT[Q.i]; if (!q || G.phase !== 'tut' || G.cine || G.team) return; const okd = Q.ok > 0 ? 40 - Q.ok : -1, inn = EASE.b(u01((Q.t + 1) / 12)), out = okd > 30 ? (okd - 30) / 10 : 0, x = 150, w = 340, h = 76, y = 46 - (okd < 0 && Q.t < 12 ? (1 - inn) * 90 : 0) - out * out * 130, me = meSlot(), now = me ? me.ctl.now : 0, qk = byTouch() ? TUTT[Q.i] : q;
  sheet(x, y, w, h, { ear: 1 }); const [v0, m] = TUTN[Q.i](Q), v = okd >= 0 ? m : Math.min(m, v0 || 0);
  // 描红格
  const gx = x + 9, gy = y + 8; R(gx, gy, 44, 44, PA.r); R(gx + 1, gy + 1, 42, 42, '#fffaf0'); for (let i = 3; i < 42; i += 4) { R(gx + i, gy + 21, 2, 1, '#f0b8b4'); R(gx + 21, gy + i, 1, 2, '#f0b8b4'); } Tn(TUTCH[Q.i], gx + 22.5, gy + 4, '#f3b4b0', { z: 36, al: 'center' });
  const f = v / m; Q.fl = Q.fi === Q.i ? lerp(Q.fl, f, .2) : 0; Q.fi = Q.i; if (Q.fl > .02) { mx.save(); mx.beginPath(); mx.rect(gx, gy, 44 * Q.fl + 1, 44); mx.clip(); Tn(TUTCH[Q.i], gx + 22.5, gy + 4, PA.k, { z: 36, al: 'center' }); mx.restore(); }
  for (let i = 0; i < 6; i++) { R(gx + 1 + i * 7, y + 60, 6, 6, i <= Q.i ? PA.k : '#cfc6ae'); R(gx + 2 + i * 7, y + 61, 4, 4, i < Q.i || (i === Q.i && okd >= 0) ? PA.r : i === Q.i ? PA.y : PA.p); }
  // 键帽：没人按的时候自己演示一遍顺序
  const caps = qk.k.filter(k => KEYBIT[k]).length, beat = Math.floor(Q.t / 16) % (caps + 3); let X = x + 68, ci = 0; const tut = G.ents.find(e => e.tut && !e.dead), tele = tut && Q.i === 3 && !!teleOf(tut);
  for (const [qi, k] of qk.k.entries()) { if (!KEYBIT[k]) { if (k === '+') { R(X + 3, y + 16, 7, 1, PA.d); R(X + 6, y + 13, 1, 7, PA.d); X += 14; } else { R(X + 2, y + 16, 9, 1, PA.d); R(X + 8, y + 14, 1, 5, PA.d); R(X + 9, y + 15, 1, 3, PA.d); X += 14; } continue; } const press = now & KEYBIT[k], w1 = keycap(X, y + 7, keyName(k), press || tele, okd < 0 && beat === ci); if (k !== Q.pk) Q.px = X; Q.pk = k; if (qk.k[qi + 1] !== k) { Tn(KEYCAP[k], (Q.px + X + w1) / 2, y + 30, PA.d, { al: 'center' }); Q.pk = ''; } X += w1 + 2; ci++; }
  const solo = Q.i === 5 && G.slots.length < 2, s = solo ? '没有搭档？那就让作者替你写一笔' : qk.s.replace('↑ 或 ↓', `${keyName('↑')} 或 ${keyName('↓')}`); Tn(s, x + 68, y + 47);
  // 右边：还差几下；过了就盖章
  if (okd < 0) { Tn(`${v}`, x + w - 40, y + 8, v ? PA.r : PA.k, { z: 24, al: 'right' }); Tn(`/${m}`, x + w - 38, y + 18, PA.d); if (Q.i === 3) Tn(Q.parry ? '' : '格挡 3 次，或弹反 1 次', x + 96, y + 12, PA.d); } else seal('过', x + w - 34, y + 26, 24, okd);
  Tn(byTouch() ? '点暂停可以跳过' : 'Esc 可以跳过', x + w - 14, y + h - 14, '#b9b09a', { al: 'right' });
  if (tut && okd < 0 && !G.intro) { const TX = Math.round(vx_(tut.x - G.cam)), TY = Math.round(vy_(FY + tut.z - tut.y - tut.d.h)); if (tele) { const b = UI.t % 6 < 3 ? 1 : 0; keycap(TX - 10, TY - 40 + b, keyName('I'), b); T('就是现在！', TX, TY - 56, { al: 'center', c: PA.y }); } else if (!(tut.sayT > 0)) T('陪练', TX, TY - 18, { al: 'center', c: '#ffe9c8' }); }
}

// ── Boss 登场：黑边合上、镜头推过去、撕开的稿纸上一个字一个字砸出名字 ──
const BCARD = {
  dean: { hd: '教导处 · 通报批评', seal: '留校', c: PA.r }, gen: { hd: '第四章 · 未完稿', seal: '缺笔', c: '#5a5468', q: ['我的披风……', '还差一笔。'] },
  stick: { hd: '新建文本文档 (7)', seal: '打回', c: '#5b6cff', nm: ['未命名_最终版_', '真的最终版2'] }, period: { hd: '正文到此结束', seal: '完', c: PA.k, q: ['故事到这里', '就可以了。'] },
};
function introCam() { const I = G.intro; if (!I) return null; const e = byId(I.id); if (!e) return null; const u = EASE.s(u01((I.t - 34) / 18)) * EASE.s(u01((I.T - I.t) / 12)); if (u <= 0) return null; const z0 = Math.round(1.7 * S) / S, hit = I.t >= 58 && I.t < 66 ? (66 - I.t) * .012 : 0, z = 1 + (z0 - 1) * u + hit; return { z, zx: clamp(sx(e.x), 0, VW), zy: 262 }; }
function introLines(c) { // 集中线：画在世界里，跟着镜头一起放大
  const I = G.intro; if (!I || I.t < 40 || I.t > I.T - 10) return; const e = byId(I.id); if (!e) return; const X = sx(e.x), Y = sy(e.z, 46), dk = G.world.wire || G.worldId === 'arena' || G.worldId === 'school', sd = (I.t >> 2) * 7, n = I.t < 58 ? (I.t - 40) * 2 : 38;
  for (let i = 0; i < n; i++) { const a = (i + hash(i * 3 + sd) * .8) / n * TAU, r0 = 74 + hash(i * 5 + sd) * 34, r1 = 330, w = 2 + hash(i + sd) * 5; pxLine(c, X + Math.cos(a) * r1, Y + Math.sin(a) * r1 * .8, X + Math.cos(a) * r0, Y + Math.sin(a) * r0 * .8, w, 1, dk ? (i % 4 ? '#fff6e0' : (BCARD[e.def] || BCARD.dean).c) : '#1a1722'); }
}
function drawIntro() {
  const I = G.intro; if (!I) return; const e = byId(I.id); if (!e) return; const C = BCARD[e.def] || BCARD.dean, t = I.t, out = u01((I.T - t) / 11), bar = 32 * EASE.o(u01(t / 14)) * EASE.o(out); R(0, 0, VW, bar, '#0a0612'); R(0, VH - bar, VW, bar, '#0a0612');
  if (t < 55) return; const u = EASE.o(u01((t - 55) / 9)) * EASE.s(out), W = 352, X0 = -W * (1 - u) - 14 * (1 - u), edge = y => Math.round(X0 + W - y * .16 + hash((y >> 2) * 1.7) * 6 + (y % 20 < 4 ? 4 : 0)); // 斜着撕开的纸
  for (let y = 0; y < VH; y += 4) { const x = edge(y); mx.globalAlpha = .4; R(0, y, Math.max(0, x + 8), 4, '#0c0618'); mx.globalAlpha = 1; R(0, y, Math.max(0, x + 1), 4, '#b3a88c'); R(0, y, Math.max(0, x - 2), 4, '#fffef8'); R(0, y, Math.max(0, x - 6), 4, PA.p); }
  for (let y = 24; y < VH; y += 24) R(0, y, Math.max(0, edge(y) - 8), 1, PA.g); R(X0 + 22, 0, 1, VH, PA.m); R(X0 + 24, 0, 1, VH, PA.m);
  const x = X0 + 36, a = t - 58; if (a < 0) return; Tn(C.hd, x, 58, PA.d); scrib(x, 73, x + textW(C.hd), 73, 1, PA.d, a / 10, 2, .4); Tn(e.d.title, x, 80, C.c === PA.k ? PA.k : C.c, { z: 24 });
  const L = C.nm || [e.d.name], z = C.nm ? 36 : 72; let i = 0, wd = 0; L.forEach((s, j) => { let X = x - 4; for (const ch of s) { const b = a - 3 - i * (C.nm ? 2 : 6), cw = textW(ch, z); if (b >= 0) { const k = b < 5 ? 1.8 - b * .16 : 1, sh = b >= 5 && b < 8 ? 2 : 0; mx.save(); mx.translate(X + cw / 2, 116 + j * 38 + z / 2); mx.scale(k, k); T(ch, 0, -z / 2 + sh, { z, al: 'center', c: PA.k, ol: null, a: b < 5 ? .3 + b * .14 : 1 }); mx.restore(); } X += cw; i++; } wd = Math.max(wd, X - x); });
  const e1 = a - 5 - i * (C.nm ? 2 : 6), ye = C.nm ? 198 : 200; if (e1 > 0) { scrib(x - 4, ye, x + wd, ye - 5, 5, C.c === PA.k ? PA.r : C.c, e1 / 9, 4, 2); if (e1 > 5) scrib(x + wd - 6, ye + 1, x + 26, ye + 5, 3, C.c === PA.k ? PA.r : C.c, (e1 - 5) / 9, 6, 1); }
  const qs = C.q || [e.d.quote], n = Math.floor((e1 - 4) / 2); let left = n; qs.forEach((s, j) => { if (left <= 0) return; const big = (s.length + 2) * 24 < 300; const txt = (j ? '　' : '“') + s.slice(0, left) + (left >= s.length && j === qs.length - 1 ? '”' : ''); Tn(txt, x - 6, 222 + j * 28, PA.k, { z: big ? 24 : 12 }); left -= s.length; });
  seal(C.seal, X0 + 226 - C.seal.length * 12, 304, 36, I.T > 100 ? t - 100 : -1); if (t > 66 && t < I.T - 12) T(`${keyName('J')} 跳过`, VW - 14, VH - 22, { al: 'right', c: '#b8aed0' });
}

// ── 过关章：盖个“完。”，然后有人把它改掉 ──
function hand(s, x, y, z, u, c = PA.k) { if (u <= 0) return; const w = textW(s, z); mx.save(); mx.beginPath(); mx.rect(x - 2, y - 4, (w + 4) * u01(u), z + 12); mx.clip(); Tn(s, x, y, c, { z }); mx.restore(); if (u < 1) pencil(x + w * u, y + z * .8 + Math.sin(u * 30) * 5); }
function drawStamp() {
  const t = G.stampT || (G.phase === 'leave' ? 400 : 0); if (!t || G.worldId === 'page') return; const W = G.world, y = 70 - (1 - EASE.b(u01(t / 12))) * 190, sh = t > 13 && t < 20 ? (t % 2 ? 2 : -2) : 0, cy = y + 74 + sh;
  mx.globalAlpha = .34 * u01(t / 12); R(0, 0, VW, VH, '#0c0618'); mx.globalAlpha = 1; sheet(106, y + sh, 436, 128, { ln: 16, mg: 14, ear: 1 }); Tn(`${W.no}　《${W.name.replace('。', '')}》`, 136, y + 13 + sh, PA.k); Tn(`连击 ${G.maxCombo}　击败 ${G.kills}`, 524, y + 13 + sh, PA.d, { al: 'right' });
  seal('完。', 320, cy, 48, t - 11); if (t < 58) return;
  scrib(330, cy + 22, 374, cy + 2, 4, PA.k, (t - 58) / 6, 2, 0); scrib(334, cy + 2, 370, cy + 24, 4, PA.k, (t - 63) / 6, 5, 0); hand('待续，', 392, cy - 24, 48, (t - 74) / 26); hand('未', 204, cy - 24, 48, (t - 104) / 12);
  if (t > 118) { scrib(243, cy + 37, 253, cy + 26, 3, PA.k, 1, 1, 0); scrib(253, cy + 26, 261, cy + 37, 3, PA.k, 1, 1, 0); }
}

// ── 点名：红笔把你圈起来 ──
function drawRoll() {
  const r = G.rollcall; if (!r) return; const v = byId(r.id); if (!v || !alive(v)) return; const X = vx_(v.x - G.cam), Y = vy_(FY + v.z), u = u01((230 - r.t) / 16), on = r.t < 190, mv = on && (v.moving || Math.abs(v.vx) > .6 || Math.abs(v.vz) > .6 || v.y > 1); loopy(X, Y, 27, 11, mv ? 4 : 3, PA.r, u, 2);
  const s = on ? (mv ? '谁让你动的！' : '别动！') : `点名：${v.d.name}`, w = textW(s) + 18, y = Math.max(78, vy_(FY + v.z - v.y - v.d.h * (v.sc || 1)) - 42), x = Math.round(clamp(X - w / 2, 4, VW - w - 4)) + (mv ? (UI.t % 4 < 2 ? 1 : -1) : 0); tornStrip(x, y, w, 20, 9, 1, mv ? '#ffd9d4' : PA.p); Tn(s, x + w / 2, y + 4, PA.r, { al: 'center' }); if (on) { R(x + 6, y + 21, w - 12, 4, PA.k); R(x + 7, y + 22, (w - 14) * r.t / 190, 2, PA.r); }
}
// ── 守住：倒计时 ──
function drawHold() { if (!(G.hold > 0) || G.phase !== 'fight' || G.banner) return; const s = Math.ceil(G.hold / 60), T0 = (G.world.secs[G.sec].waves[G.wave] || {}).hold || 1500, hot = s <= 5; tornStrip(242, 46, 156, 34, 5); Tn('守住这里', 254, 53); T(s, 386, 50, { z: 24, al: 'right', ol: null, c: hot && UI.t % 20 < 10 ? PA.k : PA.r }); R(254, 70, 96, 5, PA.k); R(255, 71, 94 * G.hold / T0, 3, hot ? PA.r : PA.y); }

// ── 结局：名字被改掉，然后只剩两个选择 ──
function drawEnding() {
  if (G.phase !== 'ending' || G.result) return; const E = G.end, v = byId(E.id), b = 26 * EASE.o(u01(E.t / 40)); R(0, 0, VW, b, '#0a0612'); R(0, VH - b, VW, b, '#0a0612'); if (!v) return; const X = vx_(v.x - G.cam), Y = vy_(FY + v.z);
  if (E.t > 60 && E.kind !== 'normal') { const u = E.name ? E.t - 446 : -1, w = u > 0 ? 58 + EASE.o(u01(u / 10)) * 58 : 58, x = Math.round(clamp(X - w / 2, 8, VW - w - 8)), y = Math.round(vy_(FY + v.z - v.d.h) - (E.ty = lerp(E.ty || 44, v.sayT > 0 ? 74 : 44, .2))); tornStrip(x, y, w, 32, 3); Tn('句号', x + 6, y + 4, u > 14 ? PA.d : PA.k, { z: 24 }); if (u > 0) { scrib(x + 3, y + 18, x + 56, y + 14, 3, PA.r, u / 9, 2, 1); hand('丸子', x + 62, y + 4, 24, (u - 14) / 24, PA.r); } }
  if (E.kind || E.t < END_AT) return; const k = EASE.b(u01((E.t - END_AT) / 14)), near = G.slots.some(s => { const e = byId(s.eid); return s.human && e && Math.abs(e.x - v.x) < 90 && Math.abs(e.z - v.z) < 40; }), y = 282 + (1 - k) * 90;
  if (!near) { const e = players()[0], d = e && e.x < v.x; tornStrip(236, y + 8, 168, 28, 6); Tn(d ? '走到他旁边　→' : '←　走到他旁边', 320, y + 16, PA.k, { al: 'center' }); return; }
  sheet(112, y, 200, 44, { ln: 15 }); const p = E.hold / 45; keycap(128, y + 11, keyName('J'), E.hold > 0); if (E.hold > 0) loopy(138, y + 21, 18, 17, 3, PA.r, p, 1); Tn('补一刀', 166, y + 10, PA.k, { z: 24 }); Tn('长按', 250, y + 22, PA.d); if (p > .15) scrib(164, y + 24, 240, y + 22, 4, PA.r, p, 3, 1);
  sheet(328, y, 200, 44, { ln: 15 }); const o = p > .1 ? .35 : 1; keycap(344, y + 11, keyName('O'), 0, UI.t % 70 < 35); Tn('伸出手', 382, y + 10, PA.b, { z: 24, a: o }); Tn('（？）', 462, y + 22, PA.d, { a: o });
}

// ── 三选一：编辑部的便签 ──
const UPC = { atk: ['进攻', '#ffcfc6', '#e8344a'], live: ['保命', '#cdebc6', '#2f8f57'], fun: ['花样', '#ffe88a', '#a86a00'] };
function drawPick() {
  const p = G.pick; if (!p) return; const k = u01(p.t / 14); mx.globalAlpha = .62 * k; R(0, 0, VW, VH, '#0c0618'); mx.globalAlpha = 1; const hy = 34 - (1 - EASE.o(k)) * 60; tornStrip(188, hy, 264, 38, 2); Tn('给这个故事加点设定', 320, hy + 7, PA.k, { z: 24, al: 'center' }); scrib(212, hy + 33, 430, hy + 32, 2, PA.r, (p.t - 8) / 14, 2, 1);
  p.opts.forEach((id, i) => {
    tapArea(60 + i * 178, 95, 162, 173, () => tapPick(i)); const U = UPG[id], [cn, bg, ink] = UPC[U[2]] || UPC.fun, on = i === p.sel, d = p.done, u = EASE.b(u01((p.t - 3 - i * 4) / 14)), drop = d && !on ? Math.pow(d / 14, 2) * 200 : 0, x = 60 + i * 178, y = 104 + (1 - u) * 260 - (on ? 9 : 0) + drop, W = 162, H = 164; if (y > VH) return;
    if (on) { mx.globalAlpha = .35; R(x + 6, y + 9, W, H, '#0c0618'); mx.globalAlpha = 1; } sheet(x, y, W, H, { c: bg, c2: shade(bg, .84) }); R(x + 1, y + 1, W - 2, 16, shade(bg, .92)); mx.globalAlpha = .75; R(x + 58, y - 7, 46, 14, '#f4ecd0'); mx.globalAlpha = 1; for (let j = 0; j < 14; j += 4) { R(x + 57, y - 7 + j, 1, 2, '#f4ecd0'); R(x + 104, y - 5 + j, 1, 2, '#f4ecd0'); }
    Tn(U[0][0], x + W - 6, y + 82, shade(bg, .9), { z: 72, al: 'right' }); R(x + 10, y + 24, 32, 16, ink); Tn(cn, x + 26, y + 25, '#ffffff', { al: 'center' }); const n = has(id); Tn(n ? `第 ${n + 1} 层` : '新的', x + W - 12, y + 25, n ? ink : PA.d, { al: 'right' }); Tn(U[0], x + 11, y + 48, PA.k, { z: 24 });
    if (on) { const q = u01((p.t - (p.mv || 0)) / 8); scrib(x + 10, y + 77, x + 14 + U[0].length * 24, y + 75, 4, PA.r, q, i + 2, 1); } wrap(U[1], 11).forEach((l, j) => Tn(l, x + 12, y + 90 + j * 17)); if (on && d) seal('采用', x + 112, y + 138, 24, d - 1, { bg: bg });
  });
  const jy = 300 + (1 - k) * 40; if (!p.done && p.t > 24 && byTouch()) T('点一张看看，再点一下就写它', 320, jy + 6, { al: 'center', c: PA.y }); else if (!p.done && p.t > 24) { T('← →　换一张', 250, jy + 6, { al: 'center', c: '#d8cfe8' }); keycap(338, jy, keyName('J'), 0, UI.t % 40 < 20); T('就写这个', 366, jy + 6, { c: PA.y }); }
}

// ── 换世界 = 翻一页。160 帧：0～34 新的一页盖上来，130 起翻走 ──
function pageEdge(fx0, side) { // side 1：纸在右边（盖上来）；-1：纸在左边（翻走）
  for (let y = 0; y < VH; y += 4) { const x = Math.round(fx0(y)); if (side > 0) { mx.globalAlpha = .16; R(x - 26, y, 26, 4, '#0c0618'); R(x - 12, y, 12, 4, '#0c0618'); mx.globalAlpha = 1; R(x, y, VW - x, 4, PA.p); [['#fffef8', 0, 7], ['#efe8d4', 7, 7], ['#d8ceb4', 14, 5], ['#efe8d4', 19, 6]].forEach(([c, a, w]) => R(x + a, y, w, 4, c)); R(x, y, 1, 4, PA.k); if (y % 24 === 0) R(x + 25, y, VW - x, 1, PA.g); } else { mx.globalAlpha = .16; R(x, y, 26, 4, '#0c0618'); R(x, y, 12, 4, '#0c0618'); mx.globalAlpha = 1;[['#efe8d4', 25, 6], ['#d8ceb4', 19, 5], ['#efe8d4', 14, 7], ['#fffef8', 7, 7]].forEach(([c, a, w]) => R(x - a, y, w, 4, c)); R(x - 1, y, 1, 4, PA.k); } }
}
function drawFade() {
  const f = G.fade; if (!f) return; const t = f.t;
  if (t < 34) { const u = EASE.s(u01(t / 31)); pageEdge(y => lerp(VW + 34, -120, u) + y / VH * 80, 1); return; }
  const o = u01((t - 128) / 30), u = EASE.s(o), ex = y => lerp(VW + 90, -40, u) - y / VH * 80, W = WORLDS[f.to], a = t - 34; mx.save(); mx.beginPath(); mx.moveTo(0, 0); mx.lineTo(ex(0), 0); mx.lineTo(ex(VH), VH); mx.lineTo(0, VH); mx.closePath(); mx.clip();
  R(0, 0, VW, VH, PA.p); for (let y = 24; y < VH; y += 24) R(0, y, VW, 1, PA.g); R(30, 0, 1, VH, PA.m); R(33, 0, 1, VH, PA.m); for (let i = 0; i < 3; i++) { mx.globalAlpha = .9; pxOval(mx, 16, 60 + i * 120, 6, 6, '#cfc5ab'); pxOval(mx, 16, 61 + i * 120, 5, 5, '#2a2238'); mx.globalAlpha = 1; }
  const px = 58, py = 62 + (1 - EASE.o(u01(a / 10))) * 30, pw = 252, ph = 158; sheet(px, py, pw, ph, { c: '#fffdf6' }); mx.drawImage(wcv, 168, 66, pw - 16, ph - 34, px + 8, py + 8, pw - 16, ph - 34); R(px + 8, py + 8, pw - 16, 1, PA.k); R(px + 8, py + ph - 27, pw - 16, 1, PA.k); Tn(W.id === 'zero' ? '（照片没洗出来）' : W.no + ' 取景', px + 12, py + ph - 19, PA.d); mx.globalAlpha = .7; R(px + 96, py - 8, 60, 16, '#ffe9a0'); mx.globalAlpha = 1; // 贴在稿纸上的照片
  const x = 338; Tn(W.no, x, 74, PA.r, { a: u01((a - 4) / 6) }); if (a > 6) loopy(x + textW(W.no) / 2, 81, textW(W.no) / 2 + 9, 11, 2, PA.r, (a - 6) / 12, 3); [...W.name].forEach((ch, i) => { const b = a - 8 - i * 4; if (b >= 0) { const k = b < 5 ? 1.6 - b * .12 : 1; mx.save(); mx.translate(x + 26 + i * 52, 126); mx.scale(k, k); T(ch, 0, -24, { z: 48, al: 'center', ol: null, c: PA.k }); mx.restore(); } });
  scrib(x, 156, x + Math.min(270, W.name.length * 52), 154, 3, PA.r, (a - 26) / 10, 2, 1); wrap(W.rule, 22).forEach((l, i) => Tn(l.slice(0, Math.max(0, a - 26 - i * 22)), x, 172 + i * 20, PA.k));
  const gx = 40 + a * 5; scrib(40, 330, 610, 330, 2, PA.k, (gx + 20) / 570, 8, 0); G.slots.forEach((s, i) => { const X = gx - 20 - i * 58, l = DEF[s.char].look; if (X > 44) { pxOval(mx, X, 331, 13, 3, '#d8ceb4'); bigSprite(l, walkPose(X / STRIDE.run, true, l), X, 330, 1); } }); // 他们从这一页跑到下一页
  mx.restore(); if (o > 0) pageEdge(ex, -1);
}

// ── 解锁：新角色入职 ──
function drawUnlock() {
  const u = G.unlock; if (!u) return; const e = 300 - u.t, k = EASE.o(u01(e / 14)) * EASE.s(u01(u.t / 16)), x = 84 - (1 - k) * 600, y = 104; sheet(x, y, 472, 134, { ln: 22, ear: 1 }); mx.save(); mx.beginPath(); mx.rect(x + 10, y - 22, 136, 155); mx.clip(); R(x + 14, y + 10, 124, 123, DEF.bian.c); for (let i = 0; i < 124; i += 8) for (let j = 0; j < 124; j += 8) if ((i + j) % 16) R(x + 14 + i, y + 10 + j, 2, 2, '#fff2b0'); portrait('bian', x + 10, y - 22, 136, 155, 3, 1, facePose('bian', 2), { cy: .5 }); mx.restore();
  Tn('稀有角色', x + 162, y + 13, PA.r); Tn('阿编', x + 160, y + 28, PA.k, { z: 48 }); scrib(x + 158, y + 80, x + 262, y + 78, 4, DEF.bian.c, (e - 16) / 10, 3, 1); u.sub.split(/(?<=。)(?!”)/).forEach((l, i) => Tn(l.slice(0, Math.max(0, e - 20 - i * 12)), x + 162, y + 85 + i * 15)); if (e > 60) Tn('自己几乎不会打架，但能把敌人改成自己人。', x + 162, y + 117, PA.d); seal('入职', x + 420, y + 42, 36, e - 60);
}
// 屏幕中间的短句：第几话、守住、放学铃
function drawShout() { const b = G.banner; if (!b || !b.small) return; const e = b.T - b.t, k = EASE.o(u01(e / 7)), out = u01(b.t / 9), w = (textW(b.name, 36) + 70) * k; if (out <= 0) return; tornStrip(Math.round(320 - w / 2), 112 - (1 - out) * 14, Math.round(w), 50, 11, out); if (k > .9) { Tn(b.name, 320, 118 - (1 - out) * 14, PA.k, { z: 36, al: 'center', a: out }); if (out === 1) scrib(320 - w / 2 + 34, 157, 320 + w / 2 - 34, 155, 3, PA.r, (e - 6) / 10, 3, 1); } }
