'use strict';
// ───────── 鼠标和手指 ─────────
// 菜单：画的时候登记“这一块能点”，点中就等于按了对应的键
// 打架：左手摇杆（推到底 = 跑），右手一圈按钮；攻击键往上划 = 挑空，往下划 = 扔 / 捡，技能键往上 / 往下划 = 另外两招
let TAPS = [];
function tapArea(x, y, w, h, f, hover) { TAPS.push({ x, y, w, h, f, hover }); }
const tapAt = (x, y) => { for (let i = TAPS.length - 1; i >= 0; i--) { const t = TAPS[i]; if (x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) return t; } return null; };
const coarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const byTouch = () => Input.ptr === 'touch';

// 纸面按钮
function uiBtn(x, y, w, h, s, f, o = {}) {
  if (f) tapArea(x - 3, y - 3, w + 6, h + 6, f, o.hover); const p = Pad.tap && Pad.tap.t, dn = f && p && p.x === x - 3 && p.y === y - 3 && p.w === w + 6, on = o.on || dn; // 手指一按就陷下去
  if (dn) { x += 1; y += 2; } else R(x + 2, y + 3, w, h, '#0c0618'); R(x, y, w, h, PA.k); R(x + 1, y + 1, w - 2, h - 2, o.off ? '#b9b09a' : on ? PA.y : '#fffdf6'); R(x + 1, y + h - 3, w - 2, 2, on ? '#d8b020' : '#d3c9ae');
  const z = o.z || 12; Tn(s, x + w / 2, y + (h - z) / 2 - 1, o.c || PA.k, { al: 'center', z });
}
const backBtn = (s = '返回') => uiBtn(8, 8, 46, 20, '‹ ' + s, () => menuDo({ a: 'ESC', code: 'Escape' }));

const PADCO = { A: '#ff6a82', J: '#3fd8c4', S: '#a98bff', X: '#ffcf3e', G: '#5ab0ff', T: '#ff7ac8', P: '#cbbfe0', D: '#cbbfe0', K: '#e6dcf4', R: '#ffcf3e' };
// 字母自己画：和键盘上的 J K L U I O 一致，2 格粗，放在半透明底上也看得清
const nTimes = (s, n) => Array(n).fill(s), PADLET = {
  A: ['...######', '...######', ...nTimes('.....##..', 5), '##...##..', '##...##..', '#######..', '.#####...'], J: ['##....##', '##...###', '##..###.', '##.###..', '#####...', '####....', '#####...', '##.###..', '##..###.', '##...###', '##....##'],
  S: [...nTimes('##......', 9), '########', '########'], X: [...nTimes('##....##', 9), '########', '.######.'], G: ['######', '######', ...nTimes('..##..', 7), '######', '######'], T: ['.######.', '########', ...nTimes('##....##', 7), '########', '.######.'], P: nTimes('##..##', 8),
};
const lite = (h, k) => '#' + hex(h).map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join('');
const PAD_PX = 2; // 手机按钮也是像素画：屏幕上 2 点 = 1 格
const Pad = {
  cv: null, c: null, W: 0, H: 0, u: 36, L: 0, R: 0, B: 0, stick: null, down: new Map(), queue: [], latch: 0, sk: {}, hitT: {}, oT: 0, key: '', shown: false, rot: false,
  init() {
    this.cv = document.getElementById('pad'); this.c = this.cv.getContext('2d'); const w = window;
    w.addEventListener('pointerdown', e => this.onDown(e)); w.addEventListener('pointermove', e => this.onMove(e)); w.addEventListener('pointerup', e => this.onUp(e, true)); w.addEventListener('pointercancel', e => this.onUp(e, false));
    w.addEventListener('blur', () => this.reset());
  },
  reset() { this.stick = null; this.down.clear(); this.queue.length = 0; },
  // 屏幕变了：重新摆按钮。避开刘海和底部横条
  layout(W, H, rot) {
    this.rot = rot; if (!this.cv) return; const q = getComputedStyle(document.getElementById('safe')), n = k => parseFloat(q[k]) || 0, [t, r, b, l] = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map(n);
    this.L = (rot ? t : l) / PAD_PX; this.R = (rot ? b : r) / PAD_PX; this.B = (rot ? l : b) / PAD_PX; this.W = Math.ceil(W / PAD_PX); this.H = Math.ceil(H / PAD_PX); this.cv.width = this.W; this.cv.height = this.H; this.cv.style.width = this.W * PAD_PX + 'px'; this.cv.style.height = this.H * PAD_PX + 'px'; this.u = clamp(this.H * .19, 26, 46); this.key = ''; this.sk = {};
  },
  on() { return byTouch() && UI.scr === 'game' && !!G && !UI.paused && !G.over && !G.result && !G.pick && !G.fade && !netStuck(); },
  btns() {
    const { u, W, H } = this, X = W - this.R, Y = H - this.B, s = meSlot(), end = G.phase === 'ending', o = [['A', X - .98 * u, Y - .92 * u, .62], ['J', X - 2.24 * u, Y - .6 * u, .45], ['S', X - 2.06 * u, Y - 1.72 * u, .46], ['G', X - .62 * u, Y - 2.14 * u, .45], ['X', X - 1.72 * u, Y - 2.84 * u, .42]];
    if (G.bond >= 100 || (G.teamReq && s && G.teamReq.i !== s.i) || end) o.push(['T', X - .62 * u, Y - 3.24 * u, .48]);
    const cw = parseFloat(cvs.style.width) / PAD_PX, ch = parseFloat(cvs.style.height) / PAD_PX, room = (W - cw) / 2 > u * .8 || (H - ch) / 2 > u * .8; o.push(['P', this.L + .5 * u, room ? .5 * u : (H - ch) / 2 + ch * .2, .32]); return o;
  },
  toPad(e) { const r = this.cv.getBoundingClientRect(); return this.rot ? [(e.clientY - r.top) / r.height * this.W, (r.right - e.clientX) / r.width * this.H] : [(e.clientX - r.left) / r.width * this.W, (e.clientY - r.top) / r.height * this.H]; },
  toView(e) { const r = cvs.getBoundingClientRect(); return this.rot ? [(e.clientY - r.top) / r.height * VW, (r.right - e.clientX) / r.width * VH] : [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH]; },
  onDown(e) {
    const p = e.pointerType === 'mouse' ? 'mouse' : 'touch', was = Input.ptr; Input.ptr = p; if (p === 'touch') { Input.pad = 0; if (was !== 'touch') resize(); } Snd.unlock();
    const t = tapAt(...this.toView(e)); if (t) { this.tap = { id: e.pointerId, t }; return; } if (p !== 'touch' || !this.on()) return;
    const [x, y] = this.toPad(e); let hit = null, best = 1e9; for (const [k, X, Y, r] of this.btns()) { const d = Math.hypot(x - X, y - Y); if (d < (r + .16) * this.u && d < best) { best = d; hit = k; } }
    if (hit === 'P') { menuDo({ a: 'ESC', code: 'Escape' }); return; }
    if (hit) { this.hitT[hit] = UI.t; const b = { k: hit, x, y, t: 0, used: 0, wait: hit === 'A' && this.armed() }; this.down.set(e.pointerId, b); if (b.wait) { /* 等一小下 */ } else if (hit === 'A') this.push(B.A, 0, 1); else if (hit !== 'S') this.latch |= B[hit]; if (navigator.vibrate) navigator.vibrate(8); return; }
    if (x < this.W * .46 && !this.stick) this.stick = { id: e.pointerId, ox: clamp(x, this.L + this.u * .9, this.W), oy: Math.min(y, this.H - this.B - this.u * .8), x, y };
  },
  onMove(e) {
    if (e.pointerType === 'mouse') { const t = tapAt(...this.toView(e)); cvs.style.cursor = t ? 'pointer' : 'default'; if (t && t.hover && Input.ptr !== 'touch') t.hover(); return; }
    const S0 = this.stick; if (S0 && S0.id === e.pointerId) { [S0.x, S0.y] = this.toPad(e); const d = Math.hypot(S0.x - S0.ox, S0.y - S0.oy), m = this.u * .95; if (d > m) { S0.ox += (S0.x - S0.ox) * (1 - m / d); S0.oy += (S0.y - S0.oy) * (1 - m / d); } return; }
    const b = this.down.get(e.pointerId); if (!b || b.used || (b.k !== 'A' && b.k !== 'S')) return; const y = this.toPad(e)[1] - b.y; if (Math.abs(y) > this.u * .32) { b.used = 1; b.wait = false; this.push(b.k === 'A' ? B.A : B.S, y < 0 ? B.U : B.D); }
  },
  onUp(e, ok) {
    if (e.pointerType !== 'mouse' && ok) { Shell.touched(); Snd.unlock(); }
    if (this.tap && this.tap.id === e.pointerId) { const o = this.tap.t, t = ok && tapAt(...this.toView(e)); this.tap = null; if (t && t.x === o.x && t.y === o.y && t.w === o.w) { t.f(); if (e.pointerType !== 'mouse') this.full(); } return; }
    if (this.stick && this.stick.id === e.pointerId) this.stick = null; const b = this.down.get(e.pointerId); if (b) { if (b.k === 'S' && !b.used && ok) this.push(B.S, 0); if (b.wait && !b.used && ok) this.push(B.A, 0, 1); this.down.delete(e.pointerId); }
  },
  // 排一次“按下”：先松一帧再按，方向多留一会儿，等上一招收住了也认得出是哪一招
  // 攻击往下划：左手推着摇杆也算单独的 ↓（扔 / 捡只认这个）
  push(m, dir, now) { const lone = m === B.A && dir === B.D ? B.L | B.R | RUNB : 0; if (!now) this.queue.push({ m: 0, dir: lone ? 0 : dir, n: 1, lone }); this.queue.push({ m, dir, n: 3, lone }, { m: 0, dir, n: 9, weak: 1 }); },
  armed() { const s = meSlot(), e = s && byId(s.eid); return !!(e && e.arm && e.y <= 0 && ARMS[e.arm.k].cls !== 'toss'); }, // 手里有能挥的东西
  // 每帧由 Input.poll 来取
  mask() {
    let m = this.latch, hold = 0; this.latch = 0; const S0 = this.stick; if (S0) { const x = (S0.x - S0.ox) / this.u, y = (S0.y - S0.oy) / this.u, d = Math.hypot(x, y); if (d > .22) { if (Math.abs(x) > d * .38) m |= x < 0 ? B.L : B.R; if (Math.abs(y) > d * .42) m |= y < 0 ? B.U : B.D; if (Math.abs(x) > .74) m |= RUNB; } }
    for (const b of this.down.values()) { b.t++; if (b.k === 'S' && !b.used && b.t > 6) { b.used = 1; this.push(B.S, 0); } if (b.wait && b.t > 4) { b.wait = false; this.push(B.A, 0, 1); } if (b.k === 'A' && !b.used && !b.wait) { m |= B.A; hold = 1; } if (b.k !== 'A' && b.k !== 'S') m |= B[b.k]; }
    while (this.queue.length > 1 && this.queue[0].weak) this.queue.shift(); const q = this.queue[0]; if (q) { m = (m & ~(B.U | B.D | (q.lone || 0) | (q.m || hold ? 0 : B.A))) | q.m | q.dir; if (--q.n <= 0) this.queue.shift(); } return m;
  },
  full() { this.awake(); const d = document, r = d.documentElement; if (this.fulled || d.fullscreenElement || !d.fullscreenEnabled || !coarse()) return; this.fulled = 1; r.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {}); },
  awake() { if (byTouch() && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); },
  // ── 画 ──
  // 一圈受光的边：上面亮、下面暗；v = 画到几成
  rim(c, x, y, r, v, col, a = 1) { const n = Math.ceil(r * 6.4), m = Math.round(n * v), C = [lite(col, .55), col, shade(col, .66)]; let q0 = -1; c.globalAlpha = a; for (let i = 0; i < m; i++) { const g = i / n * TAU - Math.PI / 2, s = Math.sin(g), q = s < -.45 ? 0 : s > .5 ? 2 : 1; if (q !== q0) { c.fillStyle = C[q]; q0 = q; } c.fillRect(Math.round(x + Math.cos(g) * r - 1), Math.round(y + s * r - 1), 2, 2); } c.globalAlpha = 1; },
  // 每种样子只画一次，存着反复贴
  art(k, r, st) {
    const id = k + r + st; if (this.sk[id]) return this.sk[id]; const cv = mkCv(r * 2 + 10, r * 2 + 10), c = cv.getContext('2d'), m = r + 5, col = PADCO[k], dn = st === 'dn', hot = st === 'hot', off = st === 'off', base = k === 'D', knob = k === 'K' || k === 'R', y = m + (dn ? 1 : 0), body = dn || knob ? .92 : hot ? .8 : base ? .3 : .46;
    if (!dn && !base) { c.globalAlpha = .34; pxOval(c, m, m + 3, r, r, '#05030a'); } c.globalAlpha = body; pxOval(c, m, y, r, r, '#120a20'); c.globalAlpha = dn ? .95 : hot ? .7 : knob ? .9 : base ? .16 : off ? .16 : .34; pxOval(c, m, y, r - 3, r - 3, shade(col, dn ? .8 : knob ? .72 : hot ? .6 : .5));
    // 下半边一层网点，上半边一弯反光：看着是鼓起来的
    const q = r - 4; for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const d = i * i + j * j; if (d > q * q) continue; const lo = j / q; if (lo > .1 && BAYER[(i & 3) + (j & 3) * 4] / 16 < (lo - .1) * .8) { c.globalAlpha = dn ? .2 : .34; c.fillStyle = '#0a0514'; c.fillRect(m + i, y + j, 1, 1); } const e = j - q * .42; if (!base && !dn && j < 0 && i * i + e * e > q * q * 1.02) { c.globalAlpha = knob ? .5 : off ? .12 : .3; c.fillStyle = lite(col, .6); c.fillRect(m + i, y + j, 1, 1); } }
    c.globalAlpha = 1; this.rim(c, m, y, r - 1, 1, off || (k === 'X' && !hot && !dn) || (k === 'S' && st === 'cd') ? '#5c4f7c' : col, base ? .5 : .95);
    if (base) { c.globalAlpha = .45; pxRing(c, m, m, r * .76, r * .76, 1, '#ffcf3e', 2); c.globalAlpha = 1; } // 里圈：推过这条线就是跑
    if (knob) { c.globalAlpha = .55; c.fillStyle = '#120a20'; for (let i = -1; i <= 1; i++) c.fillRect(m - 4, y + i * 3, 8, 1); c.globalAlpha = 1; }
    const L = PADLET[k]; if (L) { const z = k === 'A' && r > 19 ? 2 : 1, w = L[0].length * z, h = L.length * z, X = Math.round(m - w / 2), Y = Math.round(y - h / 2), put = (dx, dy, f) => L.forEach((s, j) => [...s].forEach((g, i) => { if (g === '#') { c.fillStyle = f(j / L.length); c.fillRect(X + i * z + dx, Y + j * z + dy, z, z); } }));
      if (!dn) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 2]]) put(dx, dy, () => '#120a20'); put(0, 0, u => dn ? '#1a1024' : off ? '#8f84ac' : u < .62 ? '#fffaf0' : lite(col, .62)); }
    return this.sk[id] = cv;
  },
  chev(c, x, y, up, col, a, big) { c.globalAlpha = a; c.fillStyle = col; const n = big ? 4 : 3; for (let i = 0; i < n; i++) { const Y = Math.round(y + (up ? i : -i)); c.fillRect(Math.round(x) - i - 1, Y, 2, 1); c.fillRect(Math.round(x) + i, Y, 2, 1); c.fillRect(Math.round(x) - i - 1, Y + (up ? 1 : -1), 2, 1); c.fillRect(Math.round(x) + i, Y + (up ? 1 : -1), 2, 1); } c.globalAlpha = 1; },
  draw() {
    if (!this.cv) return; const on = this.on(); if (!on) { if (this.shown) { this.c.clearRect(0, 0, this.W, this.H); this.shown = false; this.key = ''; this.stick = null; this.down.clear(); this.hitT = {}; } return; }
    const s = meSlot(), e = s && byId(s.eid), h = s && mainOf(s); if (!e || !h) return; const held = new Set([...this.down.values()].map(b => b.k)), S0 = this.stick, bs = this.btns(), hasO = bs.some(b => b[0] === 'T'); if (!hasO) this.oT = 0; else if (!this.oT) this.oT = UI.t;
    const info = k => { if (k === 'X') return s.home ? [1, 1, 1] : [clamp(h.ult / 100, 0, 1), h.ult >= 100, h.ult >= 100]; if (k === 'T') return [1, 1, 1]; if (k !== 'S') return [1, 1]; const id = e.d.skills.n, m = M[id]; if (!m) return [0, 0]; const cd = e.cds[id] || 0; return [cd > 0 ? 1 - clamp(cd / (m.cd || cd), 0, 1) : 1, cd <= 0 && (!e.d.player || h.mp >= (m.cost || 0))]; };
    const live = Object.values(this.hitT).some(t => UI.t >= t && UI.t - t < 11) || (hasO && UI.t - this.oT < 14), hotAny = bs.some(([k]) => info(k)[2]), key = bs.map(([k]) => { const [v, r] = info(k); return k + Math.round(v * 40) + +!!r + held.has(k); }).join() + (S0 ? [S0.x, S0.y, S0.ox, S0.oy].map(v => v | 0) : '') + (live ? UI.t : hotAny ? UI.t >> 2 : '') + this.W + (e.arm ? 'w' : ''); if (key === this.key) return; this.key = key; this.shown = true;
    const c = this.c, u = this.u, put = (cv, x, y, a = 1, k = 1) => { c.globalAlpha = a; const w = cv.width * k; c.drawImage(cv, Math.round(x - w / 2), Math.round(y - w / 2), w, w); c.globalAlpha = 1; }; c.clearRect(0, 0, this.W, this.H);
    // 摇杆
    const bx = S0 ? S0.ox : this.L + 1.5 * u, by = S0 ? S0.oy : this.H - this.B - 1.35 * u, R1 = Math.round(u * .95), kx = S0 ? S0.x : bx, ky = S0 ? S0.y : by, dx = kx - bx, dy = ky - by, d = Math.hypot(dx, dy), run = S0 && Math.abs(dx) > u * .74; put(this.art('D', R1, ''), bx, by, S0 ? 1 : .8);
    for (const [ax, ay] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const lit = d > u * .22 && (ax ? dx * ax > d * .38 : dy * ay > d * .42), q = R1 - 5; c.globalAlpha = lit ? 1 : .5; c.fillStyle = lit ? '#ffcf3e' : '#cbbfe0'; for (let i = 0; i < 4; i++) c.fillRect(Math.round(bx + ax * (q - i)) - (ay ? i : 0), Math.round(by + ay * (q - i)) - (ax ? i : 0), ay ? i * 2 + 1 : 1, ax ? i * 2 + 1 : 1); }
    if (run) { c.fillStyle = '#ffcf3e'; for (let i = 0; i < 5; i++) { c.globalAlpha = .75 - i * .12; const w = 9 - i, X = kx - Math.sign(dx) * (u * .5 + i * 3); c.fillRect(Math.round(X - (dx > 0 ? w : 0)), Math.round(ky - 8 + i * 4), w, 1); } } c.globalAlpha = 1; put(this.art(run ? 'R' : 'K', Math.round(u * .42), ''), kx, ky, S0 ? 1 : .72);
    // 按钮
    for (const [k, x, y, r0] of bs) {
      const r = Math.round(r0 * u), dn = held.has(k), [v, ok, hot] = info(k), t = UI.t - (this.hitT[k] ?? -99), col = PADCO[k], pop = k === 'T' ? EASE.b(clamp((UI.t - this.oT + 3) / 13, 0, 1)) : 1, Y = y + (dn ? 1 : 0);
      if (hot) { c.globalAlpha = .16 + .08 * Math.sin(UI.t * .16); pxOval(c, x, y, r + 5, r + 5, col); c.globalAlpha = 1; }
      put(this.art(k, r, dn ? 'dn' : hot ? 'hot' : k === 'S' && v < 1 ? 'cd' : ok || k === 'X' ? '' : 'off'), x, y, 1, pop); if ((k === 'X' && !hot) || (k === 'S' && v < 1)) this.rim(c, x, Y, r - 1, v, col);
      if (hot) for (let i = 0; i < 4; i++) { const g = UI.t * .05 + i * TAU / 4, X = Math.round(x + Math.cos(g) * (r + 3)), Z = Math.round(y + Math.sin(g) * (r + 3)), b = (UI.t >> 3) + i & 1; c.fillStyle = b ? '#ffffff' : lite(col, .5); c.fillRect(X, Z - 1 - b, 1, 3 + b * 2); c.fillRect(X - 1 - b, Z, 3 + b * 2, 1); }
      if (t >= 0 && t < 10) { c.globalAlpha = (1 - t / 10) * .8; pxRing(c, x, y, r + 1 + t * 1.1, r + 1 + t * 1.1, t < 4 ? 2 : 1, lite(col, .4)); c.globalAlpha = 1; }
      if (k === 'A' || k === 'S') { const a = dn ? 1 : ok ? .75 : .35, o = dn ? 7 : 5; this.chev(c, x, y - r - o, true, dn ? '#ffffff' : lite(col, .3), a, dn); if (k === 'S' || e.arm) this.chev(c, x, y + r + o - 1, false, dn ? '#ffffff' : lite(col, .3), a, dn); }
    }
  },
};
// 三选一：点哪张选哪张，点已经选中的那张 = 就它了
function tapPick(i) { const p = G.pick; if (!p || p.done || p.t < 24) return; const d = (i - p.sel + 3) % 3; Pad.push(d === 0 ? B.A : d === 1 ? B.R : B.L, 0); }

// 手机太吃力就把画面调粗一档，速度不变
const Qual = { max: 5, n: 0, late: 0, ms: 0, tick(gap, ms) { if (UI.scr !== 'game' || gap > 300) return; this.n++; this.ms += ms; if (gap > 21) this.late++; if (this.n < 90) return; if (this.late > 40 && this.ms / this.n > 8 && S > 2) { this.max = S - 1; resize(); } this.n = this.late = this.ms = 0; } };
