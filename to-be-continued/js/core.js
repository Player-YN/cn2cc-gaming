'use strict';
// ───────── 基础常量 / 工具 / 输入 ─────────
const VW = 640, VH = 360;      // 低分辨率世界画布
const FY = 232, ZMAX = 88;     // 地面最远处的屏幕 y；纵深范围 0..ZMAX
const CH = 1.24, HEAD = 90;      // 人物整体放大倍率；头顶文字的高度
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sgn = v => v < 0 ? -1 : 1;
// 战斗逻辑里只许用这两个：各家浏览器自带的 hypot / sin 末位会差一点点，联机时两边就算岔了
const hyp = (a, b) => Math.sqrt(a * a + b * b);
function dsin(x) { x -= TAU * Math.floor(x / TAU + .5); if (x > Math.PI / 2) x = Math.PI - x; else if (x < -Math.PI / 2) x = -Math.PI - x; const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110))))); }
const vr = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a); // 只给画面用的随机

let G = null; // 当前一局的全部状态

// 逻辑用随机：同一个种子 + 同样的按键 = 同样的结果（以后做联机靠它）
function rnd() {
  G.seed = (G.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(G.seed ^ (G.seed >>> 15), 1 | G.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + rnd() * (b - a);
const pick = arr => arr[Math.floor(rnd() * arr.length)];

const B = { L: 1, R: 2, U: 4, D: 8, A: 16, J: 32, S: 64, X: 128, G: 256, T: 512 };

const RUNB = 8192; // 触屏摇杆推到底 = 直接跑，不用双击

const KEY1 = {
  KeyA: B.L, KeyD: B.R, KeyW: B.U, KeyS: B.D,
  KeyJ: B.A, KeyK: B.J, Space: B.J, KeyL: B.S, KeyU: B.X, KeyI: B.G, KeyO: B.T,
};
const KEY2 = {
  ArrowLeft: B.L, ArrowRight: B.R, ArrowUp: B.U, ArrowDown: B.D,
  Numpad1: B.A, Numpad2: B.J, Numpad3: B.S, Numpad4: B.X, Numpad5: B.G, Numpad6: B.T,
  Comma: B.A, Period: B.J, Slash: B.S, Semicolon: B.X, Quote: B.G, ShiftRight: B.T,
};

const Input = {
  pad: 0, ptr: '', held: new Set(), latched: new Set(), own: {}, padPrev: 0, menu: [],
  init() {
    addEventListener('keydown', e => {
      if (e.repeat) { if (KEY1[e.code] || KEY2[e.code]) e.preventDefault(); return; }
      this.pad = 0; if (this.ptr === 'touch') { this.ptr = ''; resize(); } this.ptr = ''; this.held.add(e.code); this.latched.add(e.code); this.menu.push(e.code);
      if (/^(Arrow|Space|Tab|Numpad|Slash|Quote|Escape|Enter)/.test(e.code) && !e.ctrlKey) e.preventDefault();
      Snd.unlock();
    });
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => { this.held.clear(); this.latched.clear(); });
  },
  keyMask(map) {
    let m = 0;
    for (const k in map) if (this.held.has(k) || this.latched.has(k)) m |= map[k];
    return m;
  },
  padMask(p) {
    if (!p) return 0;
    let m = 0; const b = i => p.buttons[i] && p.buttons[i].pressed;
    if (p.axes[0] < -.4 || b(14)) m |= B.L; if (p.axes[0] > .4 || b(15)) m |= B.R;
    if (p.axes[1] < -.4 || b(12)) m |= B.U; if (p.axes[1] > .4 || b(13)) m |= B.D;
    if (b(2)) m |= B.A; if (b(0)) m |= B.J; if (b(3)) m |= B.S; if (b(1) || b(7)) m |= B.G;
    if (b(5)) m |= B.X; if (b(4)) m |= B.T;
    return m;
  },
  // 返回 [P1, P2] 的按键位；humans = 1 时两套键位和所有手柄都归 P1
  poll(humans) {
    const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? [...navigator.getGamepads()].filter(Boolean) : [];
    let a = this.keyMask(KEY1) | (typeof Pad === 'undefined' ? 0 : Pad.mask()), b = this.keyMask(KEY2);
    if (humans < 2) { a |= b; b = 0; pads.forEach(p => { const q = this.padMask(p); if (q) { this.pad = 1; this.ptr = ''; } a |= q; }); } 
    else pads.forEach(p => { if (this.own[p.index] === undefined) this.own[p.index] = Object.values(this.own).includes(1) ? 0 : 1; if (this.own[p.index]) b |= this.padMask(p); else a |= this.padMask(p); });
    this.latched.clear();
    return [a, b];
  },
  // 菜单用：取出本帧新按下的动作
  menuEvents() {
    const out = [];
    const map = {
      ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D',
      Enter: 'OK', KeyJ: 'OK', Space: 'OK', Numpad1: 'OK', NumpadEnter: 'OK', Escape: 'ESC', KeyK: 'ESC', Tab: 'TAB', KeyM: 'M',
    };
    for (const c of this.menu) out.push({ a: map[c] || '', code: c });
    this.menu.length = 0;
    const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? [...navigator.getGamepads()].filter(Boolean) : [];
    let m = 0;
    pads.forEach(p => { m |= this.padMask(p); if (p.buttons[9] && p.buttons[9].pressed) m |= 1024; });
    const nw = m & ~this.padPrev; this.padPrev = m;
    if (nw & B.L) out.push({ a: 'L' }); if (nw & B.R) out.push({ a: 'R' }); if (nw & B.U) out.push({ a: 'U' }); if (nw & B.D) out.push({ a: 'D' });
    if (nw & (B.J | B.A)) out.push({ a: 'OK' }); if (nw & B.G) out.push({ a: 'ESC' }); if (nw & 1024) out.push({ a: 'START' });
    return out;
  },
};

// 控制器：把按键位变成“带缓冲的指令”
function newCtl() { return { now: 0, prev: 0, buf: {}, tapB: 0, tapT: -99, run: 0 }; }
function ctlFeed(c, mask) {
  c.prev = c.now; c.now = mask;
  const nw = mask & ~c.prev;
  for (const k in B) if (nw & B[k]) c.buf[B[k]] = G.tick;
  if (nw & B.D) c.dT = G.tick; if (nw & B.A) c.aD = (mask & (B.D | B.L | B.R)) === B.D ? G.tick - (c.dT || 0) : -1; // 按攻击那一刻，单独按着 ↓ 多久了（扔 / 捡用）
  if (nw & (B.L | B.R)) {
    const d = nw & (B.L | B.R);
    if (c.tapB === d && G.tick - c.tapT < 16) c.run = d === B.L ? -1 : 1;
    c.tapB = d; c.tapT = G.tick;
  }
  if (mask & RUNB && (mask & 3) % 3) c.run = mask & B.L ? -1 : 1;
  if (c.run && !(mask & (c.run < 0 ? B.L : B.R))) { const o = mask & (c.run < 0 ? B.R : B.L); if (o) { c.run = -c.run; c.off = 0; } else if ((c.off = (c.off || 0) + 1) > 7) { c.run = 0; c.off = 0; } } else c.off = 0;
}
function take(c, bit, win = 11) {
  if (c.buf[bit] !== undefined && G.tick - c.buf[bit] <= win) { delete c.buf[bit]; return true; }
  return false;
}
const isDown = (c, bit) => !!(c.now & bit);

// 存档（解锁、纪录）
const Save = {
  d: { bian: false, clear: false, best: 0, endless: 0, trueEnd: false, mute: false, tut: false, fifth: '', room: '', roomT: 0 },
  load() { try { const o = JSON.parse(localStorage.getItem('tbc-demo') || '{}'); for (const k in this.d) if (typeof o[k] === typeof this.d[k] && !Number.isNaN(o[k])) this.d[k] = o[k]; } catch (e) { /* 首次运行 */ } },
  put(o) { Object.assign(this.d, o); try { localStorage.setItem('tbc-demo', JSON.stringify(this.d)); } catch (e) { /* 隐私模式 */ } },
};
