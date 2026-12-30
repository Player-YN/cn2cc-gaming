'use strict';
// ───────── 联机 ─────────
// 两台电脑各跑一份一模一样的游戏，互相只传“这一帧按了什么键”。
// 公共线路只用来互相找到对方；找到以后两台电脑直接连。直连不通时，才让按键也走公共线路。
// 上半部分（打包、对时）不碰浏览器，能在 Node 里测；下半部分才是真的连线。

// ── 整局打包 / 还原：朋友刚进来、掉线回来、两边对不上时用 ──
function packG() {
  const o = Object.assign({}, G, { map: 0, world: 0 });
  o.ents = G.ents.map(e => { const q = Object.assign({}, e); delete q.r; delete q.d; if (q.hist) q.hist = q.hist.map(h => { const n = Object.assign({}, h); delete n.d; return n; }); return q; });
  o.props = G.props.map(p => Object.assign({}, p, { d: 0 }));
  o.projs = G.projs.map(p => p.h ? Object.assign({}, p, { h: undefined }) : p);
  if (G.team) o.team = Object.assign({}, G.team, { tech: Object.keys(TEAM).find(k => TEAM[k] === G.team.tech) });
  return JSON.stringify(o);
}
function unpackG(s) {
  const o = JSON.parse(s), old = G && G.map; o.world = WORLDS[o.worldId];
  for (const e of o.ents) { e.d = DEF[e.def]; if (e.hist) for (const h of e.hist) h.d = DEF[h.def]; const q = old && old.get && old.get(e.id); if (q && q.def === e.def && q.r) e.r = q.r; }
  o.map = new Map(o.ents.map(e => [e.id, e])); for (const p of o.props) p.d = PROPD[p.k]; if (o.team) o.team.tech = TEAM[o.team.tech];
  G = o; return G;
}
// 这一刻的“指纹”：两边隔一会儿对一次
function hashG() {
  let h = G.seed | 0; const m = v => { h = Math.imul(h ^ Math.round(v), 16777619); h ^= h >>> 13; };
  for (const e of G.ents) { m(e.id); m(e.x * 512); m(e.y * 512); m(e.z * 512); m(e.hp * 512); m(e.mt); m(e.st.charCodeAt(0) * 64 + e.st.length); m(e.team); }
  for (const q of G.arms) { m(q.id); m(q.x * 512); m(q.y * 512); m(q.n); } for (const e of G.ents) if (e.arm) m(e.arm.n * 64 + e.id);
  m(G.projs.length); m(G.time); m(G.wave); m(G.sec); m(G.combo); m(G.bond * 64); m(G.kills); return h >>> 0;
}
// 两边的规则必须一字不差：直接拿战斗代码本身算出版本号，不用人去记得改
function simVer() {
  let h = 2166136261; const eat = s => { s = s.replace(/\r/g, ''); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); };
  const fn = (k, v) => typeof v === 'function' ? String(v) : v;
  for (const f of [newGame, spawn, summon, nearest, clampX, startMove, trySkill, tryUlt, ctlAct, updEnt, land, ctlFree, updMove, overlap, hitArea, hurt, bumpCombo, kill, loot, updKO, domino, throwHeld, detonate, tryConvert, convert, possess, updProj, tryTeam, startTeam, updTeam, hitProp, updProps, narrate, tick, resume, separate, foeAI, thiefAI, walkTo, aiAfter, botMask, loadWorld, endlessWave, startWave, runQueue, updIntro, updStage, updEvents, updNpc, updTut, openPick, updPick, choosePick, beginEnding, updEnding, rescue, retry, rnd, ctlFeed, take, dsin, packG, netFrame, ...ARMSIM.fn]) eat(String(f));
  for (const o of [M, DEF, WORLDS, UPG, TEAM, PK, PROPD, DIFF, ...ARMSIM.tb]) eat(JSON.stringify(o, fn)); return (h >>> 0).toString(36);
}

// ── 对时：保证两边每一帧用的是同一份按键 ──
// D = 我的按键晚几帧才生效。网络越快，D 越小，手感越跟手
const CMD = { PAUSE: 1024, RESUME: 2048, RETRY: 4096 }, KMASK = 1023 | RUNB, FMS = 1000 / 60;
class Lock {
  constructor(o) {
    Object.assign(this, { me: o.me, f: o.frame || 0, ep: o.epoch || 1, now: o.now, base: o.base || 0, rtt: o.rtt || 60, jit: 6, D: 2, extra: 0, extraT: 0, lowT: 0, inp: [new Map(), new Map()], ack: 0, adv: 0, hisAdv: 0, skew: 0, mine: new Map(), theirs: new Map(), bad: 0, stalls: 0, hisStalls: 0, hisT: 0, hisAt: 0, heard: 0, last: [0, 0], onBad: o.onBad || (() => {}) });
    this.top = [this.f - 1, this.f - 1]; this.ack = this.f - 1; this.D = this.need(); for (let i = 0; i < this.D; i++) this.put(this.me, this.f + i, 0);
  }
  need() { return clamp(Math.ceil((this.rtt / 2 + this.jit * 1.6) / FMS) + 1 + this.base + this.extra, 2, 26); }
  put(i, f, m) { if (f !== this.top[i] + 1) return; this.inp[i].set(f, m); this.top[i] = f; }
  ready() { return this.top[1 - this.me] >= this.f; }
  // 记下我这一帧按了什么。返回 false = 这一帧不用记（延迟刚调低），按键留到下一帧
  sample(m) { const w = this.f + this.D, i = this.me; if (this.top[i] >= w) return false; while (this.top[i] < w - 1) this.put(i, this.top[i] + 1, m & KMASK); this.put(i, w, m); return true; }
  take() { const f = this.f++, r = [this.inp[0].get(f), this.inp[1].get(f)]; this.inp[1 - this.me].delete(f); return r; }
  // 每 30 帧记一次指纹
  mark(h) { const f = this.f; this.last = [f, h]; this.mine.set(f, h); this.mine.delete(f - 1200); this.cmp(f); }
  cmp(f) { const a = this.mine.get(f), b = this.theirs.get(f); if (a === undefined || b === undefined) return; this.theirs.delete(f); if (a !== b) { this.bad++; this.onBad(f); } }
  tune() {
    const t = this.now(), n = this.need(); if (this.extra > 0 && t - this.extraT > 15000) { this.extra--; this.extraT = t; }
    if (n > this.D) { this.D++; this.lowT = t; } else if (n < this.D) { if (t - this.lowT > (this.D - n > 1 ? 300 : 2500)) { this.D--; this.lowT = t; } } else this.lowT = t;
  }
  // 我跑在前面就稍微慢一点等他，两边始终并排
  pace() { return this.skew > .6 ? 1 - Math.min(.12, this.skew * .03) : 1; }
  pack() {
    const i = this.me, a = this.ack + 1, n = clamp(this.top[i] - this.ack, 0, 90), b = new ArrayBuffer(44 + n * 2), d = new DataView(b), t = Math.round(this.now()) >>> 0;
    d.setUint8(0, 1); d.setUint8(1, this.ep); d.setInt32(2, this.top[1 - i]); d.setInt32(6, this.f); d.setInt32(10, a); d.setUint8(14, n); d.setInt16(15, clamp(Math.round(this.adv * 16), -9999, 9999)); d.setUint32(17, t); d.setUint32(21, this.hisT); d.setUint16(25, this.hisT ? clamp(t - this.hisAt, 0, 65535) : 0); d.setInt32(27, this.last[0]); d.setUint32(31, this.last[1]); d.setUint32(35, this.stalls);
    for (let k = 0; k < n; k++) d.setUint16(44 + k * 2, this.inp[i].get(a + k) || 0); return new Uint8Array(b);
  }
  recv(u) {
    const d = new DataView(u.buffer, u.byteOffset, u.byteLength); if (d.getUint8(0) !== 1 || d.getUint8(1) !== this.ep) return false; const i = 1 - this.me, t = this.now(), pf = d.getInt32(6), a = d.getInt32(10), n = d.getUint8(14); this.heard++;
    const ack = d.getInt32(2); if (ack > this.ack) { for (let f = this.ack + 1; f <= ack; f++) if (f < this.f) this.inp[this.me].delete(f); this.ack = Math.min(ack, this.top[this.me]); }
    for (let k = 0; k < n; k++) if (a + k === this.top[i] + 1) this.put(i, a + k, d.getUint16(44 + k * 2));
    const ts = d.getUint32(17), ec = d.getUint32(21); if (ts > this.hisT) { this.hisT = ts; this.hisAt = Math.round(t) >>> 0; }
    if (ec) { const r = clamp(t - ec - d.getUint16(25), 0, 4000), q = Math.abs(r - this.rtt); this.rtt += (r - this.rtt) * (this.heard < 20 ? .25 : .06); this.jit += (q - this.jit) * .06; }
    const est = pf + this.rtt / 2 / FMS, adv = this.f - est; this.adv += (adv - this.adv) * .1; this.hisAdv = d.getInt16(15) / 16; this.skew = (this.adv - this.hisAdv) / 2;
    const st = d.getUint32(35); if (st > this.hisStalls + 2) { this.extra = Math.min(6, this.extra + 1); this.extraT = t; this.hisStalls = st; }
    const hf = d.getInt32(27); if (hf && hf > (this.hf || 0)) { this.hf = hf; this.theirs.set(hf, d.getUint32(31)); this.cmp(hf); } return true;
  }
}

// 两边都执行的一帧。暂停、重来也是“按键”，所以两边永远同时暂停
function netFrame(ms) {
  const c = ms[0] | ms[1], k = [ms[0] & KMASK, ms[1] & KMASK];
  if (c & CMD.PAUSE && !G.paused && !G.over && !G.result) { G.paused = 1; G.pausedBy = ms[0] & CMD.PAUSE ? 0 : 1; }
  if (c & CMD.RETRY && (G.over || G.paused)) { G.pick = null; G.cine = null; if (G.phase === 'tut') endTut(); else retry(); G.paused = 0; }
  if (c & CMD.RESUME && G.paused) G.paused = 0; else if (G.paused) return;
  if (c & (CMD.RESUME | CMD.RETRY)) G.slots.forEach((s, i) => { s.ctl.now = s.ctl.prev = k[i]; s.ctl.buf = {}; });
  tick(k);
}

// ═════════ 下面是真的连线（只在浏览器里用）═════════
// 公共配对线路：谁都能用，不用注册。内容全部用房间号加密
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://mqtt-dashboard.com:8884/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
// 自己的配对服务。网页版连自己所在的网址；下载版连 SITE（没填就只用公共线路）
const SITE = 'https://games.cn2cc.com';
const roomUrl = () => { const o = /^https?:$/.test(location.protocol) ? location.origin : SITE; return o ? o.replace(/^http/, 'ws') + '/api/room/' : ''; };
const STUN = ['stun:stun.miwifi.com:3478', 'stun:stun.chat.bilibili.com:3478', 'stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'];
const nowMs = () => performance.now(), rid = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;
const mqStr = s => { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function mqPk(h, ...parts) { let n = parts.reduce((a, p) => a + p.length, 0); const l = []; let q = n; do { let d = q % 128; q = Math.floor(q / 128); if (q) d |= 128; l.push(d); } while (q); const u = new Uint8Array(1 + l.length + n); u[0] = h; u.set(l, 1); let o = 1 + l.length; for (const p of parts) { u.set(p, o); o += p.length; } return u; }
class Mq {
  constructor(url, topic, cb) { Object.assign(this, { url, topic, cb, open: false, dead: false, wait: 1000, heard: 0 }); this.go(); }
  go() {
    if (this.dead) return; let ws, buf = new Uint8Array(0), beat; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.again(); return; } this.ws = ws; ws.binaryType = 'arraybuffer';
    const slow = setTimeout(() => { if (!this.open) ws.close(); }, 9000);
    ws.onopen = () => ws.send(mqPk(0x10, mqStr('MQTT'), [4, 2, 0, 60], mqStr('t' + rid().toString(36) + rid().toString(36))));
    ws.onmessage = e => {
      const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b;
      for (;;) {
        if (buf.length < 2) return; let n = 0, m = 1, i = 1, c; do { if (i >= buf.length) return; c = buf[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (buf.length < i + n) return; const k = buf[0] >> 4, p = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (k === 2) { if (p[1]) { this.dead = true; ws.close(); return; } ws.send(mqPk(0x82, [0, 1], mqStr(this.topic), [0])); }
        else if (k === 9) { this.open = true; this.wait = 1000; beat = setInterval(() => { if (ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 25000); if (this.onopen) this.onopen(); }
        else if (k === 3) { this.heard = nowMs(); this.cb(p.slice(2 + (p[0] << 8 | p[1])), this); }
      }
    };
    ws.onclose = () => { clearTimeout(slow); clearInterval(beat); this.open = false; this.again(); }; ws.onerror = () => {};
  }
  again() { if (this.dead) return; setTimeout(() => this.go(), this.wait); this.wait = Math.min(15000, this.wait * 2); }
  pub(u) { if (this.open && this.ws.readyState === 1) this.ws.send(mqPk(0x30, mqStr(this.topic), u)); }
  close() { this.dead = true; this.open = false; try { this.ws.close(); } catch (e) { /* 已经关了 */ } }
}

class Cf { // 和 Mq 用法一样的另一条线路
  constructor(url, cb) { Object.assign(this, { url, cb, open: false, dead: false, wait: 800, heard: 0, own: 1 }); this.go(); }
  go() {
    if (this.dead) return; let ws; try { ws = new WebSocket(this.url); } catch (e) { this.again(); return; } this.ws = ws; ws.binaryType = 'arraybuffer'; const slow = setTimeout(() => { if (!this.open) ws.close(); }, 9000);
    ws.onopen = () => { clearTimeout(slow); this.open = true; this.wait = 800; if (this.onopen) this.onopen(); }; ws.onmessage = e => { if (typeof e.data !== 'string') { this.heard = nowMs(); this.cb(new Uint8Array(e.data), this); } };
    ws.onclose = () => { clearTimeout(slow); this.open = false; this.again(); }; ws.onerror = () => {};
  }
  again() { if (this.dead) return; setTimeout(() => this.go(), this.wait); this.wait = Math.min(15000, this.wait * 2); }
  pub(u) { if (this.open && this.ws.readyState === 1) this.ws.send(u); }
  close() { this.dead = true; this.open = false; try { this.ws.close(); } catch (e) { /* 已经关了 */ } }
}

const Net = {
  st: 'off', code: '', me: 0, host: false, id: 0, peer: 0, lock: null, ep: 0, rtt: 0, note: '', noteT: 0, mine: null, his: null, last: 0, acc: 0, cmd: 0, wait: 0, fix: 0, mqs: [], log: [],
  say(s) { this.log.push(`${(nowMs() / 1000).toFixed(1)} ${s}`); if (this.log.length > 60) this.log.shift(); },
  tell(s) { this.note = s; this.noteT = nowMs(); },
  alive(ms = 5000) { return !!this.peer && nowMs() - this.last < ms; },
  p2p() { return !!(this.dcI && this.dcI.readyState === 'open' && this.dcC.readyState === 'open' && nowMs() - this.dcAt < 2600); },
  relayOk() { return this.mqs.some(m => m.open); },
  // ── 开房 / 进房 ──
  async start(code, host) {
    this.stop(); const run = this.run = rid(); Object.assign(this, { st: host ? 'opening' : 'finding', code, host, id: rid(), peer: 0, his: null, note: '', t0: nowMs(), hiT: 0, hbT: 0, lbT: 0, tries: 0, ep: 0, bye: 0, fix: 0, seq: 0, seen: new Set(), q1: Promise.resolve(), q2: Promise.resolve(), got: null, hb: null, away: 0, data: null, rtt: 0, ver: simVer() }); Save.put({ room: code, roomT: Date.now() });
    this.mine = { char: UI.p1, ready: 0, tut: Save.d.tut, bian: Save.d.bian, mode: 'story', diff: 1 };
    if (!globalThis.crypto || !crypto.subtle) { this.st = 'err'; this.tell('这个网址不能联机，要用 https 开头的网址打开'); return; }
    const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('to-be-continued/room/1'), iterations: 150000 }, raw, 384)); if (this.run !== run) return;
    this.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.run !== run) return; const topic = 'tbc1/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('');
    const cb = (b, q) => this.onRelay(b, q), own = roomUrl(); this.mqs = [...(own ? [new Cf(own + topic, cb)] : []), ...(this.onlyOwn ? [] : RELAYS.map(u => new Mq(u, topic, cb)))]; this.mqs.forEach(m => { m.onopen = () => { if (this.st === 'opening') this.st = 'wait'; this.hiT = 0; }; });
    this.timer = setInterval(() => this.beat(), 200); this.say(host ? '开房' : '找房间');
  },
  stop() { this.run = 0; clearInterval(this.timer); for (const m of this.mqs) m.close(); this.mqs = []; this.closeRtc(); Object.assign(this, { st: 'off', lock: null, peer: 0, his: null, host: false, G: null }); },
  leave() { if (this.st === 'off') return; if (this.peer) { this.ctl({ t: 'bye' }); this.sig({ t: 'bye', to: this.peer }); } const m = this.mqs, pc = this.pc; this.mqs = []; this.pc = null; this.stop(); setTimeout(() => { m.forEach(q => q.close()); if (pc) pc.close(); }, 400); },
  // ── 公共线路：加密收发 ──
  relay(kind, bytes, all) {
    if (!this.key) return; const head = new Uint8Array(9), d = new DataView(head.buffer); d.setUint8(0, kind); d.setUint32(1, this.id); d.setUint32(5, ++this.seq); const pl = new Uint8Array(9 + bytes.length); pl.set(head); pl.set(bytes, 9); const run = this.run;
    this.q1 = this.q1.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, pl)); if (this.run !== run && !all) return; const u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12); const on = this.mqs.filter(m => m.open), best = on.slice().sort((a, b) => b.heard + (b.own ? 3000 : 0) - a.heard - (a.own ? 3000 : 0))[0]; for (const m of all ? on : best ? [best] : []) m.pub(u); }).catch(() => {});
  },
  onRelay(b, q) {
    const run = this.run; this.q2 = this.q2.then(async () => {
      let p; try { p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12))); } catch (e) { return; } if (this.run !== run) return;
      const d = new DataView(p.buffer), k = d.getUint8(0), from = d.getUint32(1), id = from + ':' + d.getUint32(5); if (from === this.id || this.seen.has(id)) return; this.seen.add(id); if (this.seen.size > 4000) this.seen = new Set([...this.seen].slice(2000)); q.heard = nowMs(); const body = p.slice(9);
      if (k === 0) this.onSig(JSON.parse(new TextDecoder().decode(body)), from); else if (from === this.peer) { this.last = nowMs(); if (k === 1) this.onPkt(body); else this.onCtl(JSON.parse(new TextDecoder().decode(body))); }
    }).catch(e => this.say('收包出错 ' + e.message));
  },
  sig(o) { this.relay(0, new TextEncoder().encode(JSON.stringify(o)), true); },
  ctl(o) { const s = JSON.stringify(o); if (this.p2p()) { try { this.dcC.send(s); return; } catch (e) { /* 改走公共线路 */ } } this.relay(2, new TextEncoder().encode(s)); },
  pkt(u) { if (this.p2p()) { try { if (this.dcI.bufferedAmount < 60000) this.dcI.send(u); return; } catch (e) { /* 改走公共线路 */ } } const t = nowMs(); if (t - (this.pktT || 0) < 48) return; this.pktT = t; this.relay(1, u); },
  // ── 互相找到对方 ──
  onSig(o, from) {
    if (o.to && o.to !== this.id) return;
    if (o.t === 'hi') {
      if (!this.host) { if (this.st === 'lost' && !this.alive(3000)) this.host = true; else return; } if (o.v !== this.ver) { this.sig({ t: 'ver', to: from }); this.tell('有人想进来，但他的游戏和你的不是同一个版本'); return; }
      if (this.peer && this.peer !== from && this.alive(3000)) { this.sig({ t: 'full', to: from }); return; }
      const fresh = this.peer !== from; this.sig({ t: 'ok', to: from }); this.last = nowMs(); if (fresh) { this.peer = from; this.his = null; this.tries = 0; this.say('有人进来了'); this.rtc(true); this.joined(); } else if (!this.p2p() && nowMs() - this.rtcT > 9000 && this.tries < 4) this.rtc(true); return;
    }
    if (o.t === 'ok') { if (this.host || (this.peer && this.peer !== from && this.alive(3000))) return; const fresh = this.peer !== from; this.peer = from; this.last = nowMs(); if (fresh) { this.tries = 0; this.say('找到房间'); this.joined(); } return; }
    if (o.t === 'full') { if (!this.peer && nowMs() - this.t0 > 6500) { this.st = 'err'; this.tell('这个房间已经有两个人了'); } return; }
    if (o.t === 'ver') { if (!this.peer) { this.st = 'err'; this.tell('你们的游戏版本不一样。让朋友把他那份游戏重新发给你'); } return; }
    if (from !== this.peer) return; this.last = nowMs(); if (o.t === 'bye') { this.gone(true); return; } this.onRtc(o);
  },
  joined() { // 对方到了
    this.bye = 0; this.away = 0; this.note = ''; if (typeof UI === 'undefined') return;
    if (this.host && UI.scr === 'game' && G && !G.result && G.slots.length === 2) { this.begin(); return; } if (UI.scr === 'game' && G && !this.host) { this.st = 'back'; return; }
    this.st = 'room'; this.mine.ready = 0; UI.scr = 'net'; UI.step = 'room'; UI.t = 0; snd('unlock');
  },
  // ── 直连 ──
  closeRtc() { const pc = this.pc; this.pc = this.dcI = this.dcC = null; this.dcAt = 0; if (pc) { pc.onicecandidate = pc.ondatachannel = pc.onconnectionstatechange = null; try { pc.close(); } catch (e) { /* 已经关了 */ } } },
  rtc(offer, n) {
    this.closeRtc(); if (typeof RTCPeerConnection === 'undefined' || this.noP2p) return; this.rtcT = nowMs(); this.tries++; this.rn = n || rid(); const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: STUN }] }); this.ice = []; const rn = this.rn;
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.sig({ t: 'ice', to: this.peer, n: rn, c: e.candidate.toJSON() }); }; pc.onconnectionstatechange = () => { if (this.pc === pc) this.say('直连 ' + pc.connectionState); };
    const use = dc => { dc.binaryType = 'arraybuffer'; if (dc.label === 'i') this.dcI = dc; else this.dcC = dc; dc.onopen = () => { this.dcAt = nowMs(); this.say('通道打开 ' + dc.label); }; dc.onmessage = e => { if (this.pc !== pc) return; this.dcAt = this.last = nowMs(); if (typeof e.data === 'string') this.onCtl(JSON.parse(e.data)); else this.onPkt(new Uint8Array(e.data)); }; };
    if (offer) { use(pc.createDataChannel('c')); use(pc.createDataChannel('i', { ordered: false, maxRetransmits: 0 })); pc.createOffer().then(d => pc.setLocalDescription(d)).then(() => { if (this.pc === pc) this.sig({ t: 'offer', to: this.peer, n: rn, d: pc.localDescription.sdp }); }).catch(e => this.say('直连出错 ' + e.message)); } else pc.ondatachannel = e => use(e.channel);
  },
  onRtc(o) {
    if (o.t === 'offer') { this.rtc(false, o.n); const pc = this.pc; if (!pc) return; pc.setRemoteDescription({ type: 'offer', sdp: o.d }).then(() => this.addIce()).then(() => pc.createAnswer()).then(d => pc.setLocalDescription(d)).then(() => { if (this.pc === pc) this.sig({ t: 'answer', to: this.peer, n: o.n, d: pc.localDescription.sdp }); }).catch(e => this.say('直连出错 ' + e.message)); return; }
    if (o.n !== this.rn || !this.pc) { if (o.t === 'ice') (this.early = this.early || []).push(o); return; }
    if (o.t === 'answer') this.pc.setRemoteDescription({ type: 'answer', sdp: o.d }).then(() => this.addIce()).catch(e => this.say('直连出错 ' + e.message)); if (o.t === 'ice') { this.ice.push(o.c); this.addIce(); }
  },
  async addIce() { const pc = this.pc; if (!pc || !pc.remoteDescription) return; for (const o of this.early || []) if (o.n === this.rn) this.ice.push(o.c); this.early = []; for (const c of this.ice.splice(0)) try { await pc.addIceCandidate(c); } catch (e) { /* 这条路不通，还有别的 */ } },
  // ── 每 0.2 秒：报平安、找人、发现掉线 ──
  beat() {
    const t = nowMs(); if (this.st === 'off' || this.st === 'err') return;
    if (!this.host && (!this.peer || !this.alive(4000) || (!this.p2p() && !this.noP2p && t - (this.rtcT || 0) > 10000 && this.tries < 4)) && t - this.hiT > 1600) { this.hiT = t; this.sig({ t: 'hi', v: this.ver }); }
    if (!this.peer) { if (!this.relayOk() && t - this.t0 > 9000) this.tell('连不上网络，检查一下能不能上网。正在重试……'); else if (this.st === 'finding' && this.relayOk() && t - this.t0 > 7000) this.tell('还没找到这个房间。号码对吗？朋友的房间还开着吗？'); return; }
    if (t - this.hbT > 900) { this.hbT = t; this.ctl({ t: 'hb', s: Math.round(t), h: document.hidden ? 1 : 0, host: this.host ? 1 : 0, st: this.st }); }
    if ((this.st === 'room' || this.st === 'play' || this.st === 'back') && t - this.lbT > 600) this.lobby();
    if (this.st === 'play' && !this.alive(5000)) this.gone(false); else if (this.st === 'lost' && this.lock && this.alive(1500)) { this.st = 'play'; this.say('又连上了'); }
    if (this.st === 'solo' && this.host && this.alive(1500) && !this.bye && !this.away && this.hb && t - this.hb.at < 1500) this.begin(); if (this.st === 'room' && !this.alive(9000)) this.gone(false);
    if (this.st === 'play' && this.lock && this.host && !this.lock.heard && this.data && t - this.stT > 2600) this.sendState();
  },
  lobby() { this.lbT = nowMs(); this.ctl(Object.assign({ t: 'lb', at: this.st }, this.mine)); },
  gone(bye) {
    this.say(bye ? '对方离开' : '失去联系'); if (bye) { this.bye = 1; this.peer = 0; this.closeRtc(); }
    if (this.st === 'play' || this.st === 'lost' || this.st === 'back') { if (G && G.result) return; this.st = 'lost'; this.lostT = nowMs(); UI.lsel = UI.lt = 0; return; } if (this.st === 'solo') return;
    this.peer = 0; this.his = null; if (this.host) { this.st = 'wait'; UI.step = 'open'; this.tell(bye ? '朋友出去了，房间还开着' : '和朋友断开了，等他再进来'); } else if (bye) { this.st = 'err'; UI.step = 'join'; this.tell('朋友把房间关了'); } else { this.st = 'finding'; UI.step = 'join'; this.t0 = nowMs(); }
  },
  onCtl(o) {
    if (o.t === 'hb') { this.away = o.h ? 1 : 0; this.hb = { at: nowMs(), st: o.st }; this.ctl({ t: 'hr', s: o.s }); if (o.host && this.host && o.st === 'solo' && this.st === 'solo' && this.peer < this.id) this.host = false; return; } if (o.t === 'hr') { const r = nowMs() - o.s, v = this.p2p(); if (v !== this.rttVia) { this.rttVia = v; this.rtt = 0; return; } this.rtt = this.rtt ? this.rtt + (r - this.rtt) * .3 : r; return; }
    if (o.t === 'lb') { const n = (v, m) => Number.isInteger(v) && v >= 0 && v < m ? v : 0; this.his = { at: String(o.at), char: n(o.char, ROSTER.length), ready: o.ready ? 1 : 0, tut: !!o.tut, bian: !!o.bian, mode: o.mode === 'endless' ? 'endless' : 'story', diff: n(o.diff, 3) }; return; } if (o.t === 'bye') { this.gone(true); return; }
    if (o.t === 'st') { if (o.ep === this.ep && this.lock) return; if (!this.got || this.got.ep !== o.ep) this.got = { ep: o.ep, a: [], k: 0 }; const g = this.got; if (g.a[o.i] === undefined) { g.a[o.i] = o.s; g.k++; } if (g.k === o.n) { this.got = null; this.ep = o.ep; this.me = o.me; this.host = false; unpackG(g.a.join('')); this.enter(); } }
  },
  onPkt(u) { if (this.lock) this.lock.recv(u); },
  // ── 开打 ──
  begin() { // 把眼前这一局完整交给对方，两边从同一帧开始
    if (!this.lock) { const f = G.slots.findIndex(s => s.human); this.me = f < 0 ? 0 : f; } for (const s of G.slots) { s.human = true; s.lead = true; s.ctl.buf = {}; } this.ep = this.ep % 250 + 1; if (UI.paused) { G.paused = 1; G.pausedBy = this.me; } this.data = packG(); this.sendState(); this.enter(); this.say('开打 第 ' + this.ep + ' 次同步');
  },
  sendState() { this.stT = nowMs(); const z = 12000, n = Math.ceil(this.data.length / z); for (let i = 0; i < n; i++) this.ctl({ t: 'st', ep: this.ep, me: 1 - this.me, i, n, s: this.data.slice(i * z, i * z + z) }); },
  enter() { this.lock = new Lock({ me: this.me, frame: 0, epoch: this.ep, now: nowMs, rtt: this.rtt || 80, base: this.p2p() ? 0 : 3, onBad: f => { this.say('两边对不上 第 ' + f + ' 帧'); this.fix++; if (this.host && nowMs() - this.stT > 3000) this.fixUp = 1; } }); this.st = 'play'; this.acc = this.cmd = this.wait = 0; this.bye = 0; FX = []; Snd.music(G.world.music); UI.scr = 'game'; UI.paused = !!G.paused; },
  // 打完了：我这边先到结尾，也要把最后几下按键送到，不然朋友会卡在最后一秒
  linger() { if (UI.t % 6 === 0) this.pkt(this.lock.pack()); },
  toRoom() { if (!this.peer || !this.lock) { goTitle(); return; } this.lock = null; this.data = null; this.st = 'room'; this.mine.ready = 0; this.mine.tut = Save.d.tut; this.mine.bian = Save.d.bian; G = null; UI.scr = 'net'; UI.step = 'room'; UI.t = 0; Snd.music('title'); this.lobby(); },
  // 朋友回不来：让电脑替他打。房间一直开着，他随时能再进来
  takeOver() { if (!G) return; this.lock = null; this.host = true; this.st = 'solo'; G.slots.forEach((s, i) => { if (i !== this.me) { s.human = false; s.lead = false; s.ctl.buf = {}; } }); G.paused = 0; UI.paused = false; G.narr = { t: 150, T: 150, s: '（他先歇会儿，这段我来写。）' }; },
  step() { // 替代单机时的“走一帧”
    const L = this.lock; this.acc |= Input.poll(1)[0]; if (this.fixUp && this.p2pOrRelay()) { this.fixUp = 0; this.begin(); return; }
    if (!L.ready()) { if (++this.wait === 2) L.stalls++; if (this.wait % 3 === 0) this.pkt(L.pack()); return; } this.wait = 0; L.base = this.p2p() ? 0 : 3; if (L.f % 20 === 0) L.tune();
    if (L.sample(this.acc | this.cmd)) this.acc = this.cmd = 0; const ms = L.take(); netFrame(ms); if (L.f % 30 === 0) L.mark(hashG()); this.pkt(L.pack()); if (G.paused && !UI.paused) UI.psel = 0; UI.paused = !!G.paused; if (!G.paused && !G.pick) stepFx();
  },
  p2pOrRelay() { return this.p2p() || this.relayOk(); },
};
// 屏幕上“我”是哪一位
const meSlot = () => { const hs = G.slots.filter(s => s.human); return Net.lock ? G.slots[Net.me] : hs[0] || G.slots[0]; };
