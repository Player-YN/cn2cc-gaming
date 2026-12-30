'use strict';
// ───────── 战斗核心（不碰画布，可以脱离浏览器跑测试）─────────
const GRAV = .46;
const DIFF = { 0: { n: '轻松', dmg: .6, hp: .8, tok: 2 }, 1: { n: '正常', dmg: 1.25, hp: 1, tok: 3 }, 2: { n: '离谱', dmg: 1.6, hp: 1.35, tok: 5 } };
const COST = [1, 2, 4, 4], CAP = 5, CONV = [.38, .27, .2, .12];

function newGame(o) {
  G = {
    seed: o.seed || 1, seed0: o.seed || 1, knowBian: o.knowBian ?? 0, tut: o.tut || 0, talk: [], props: [], edge: 0, rollcall: null, deaths: 0, tick: 0, mode: o.mode || 'story', diff: o.diff ?? 1, nid: 1, ents: [], map: new Map(), projs: [], items: [], stains: [],
    slots: [], up: {}, cam: 0, lock: null, combo: 0, comboT: 0, maxCombo: 0, bond: 0, kills: 0, recruits: 0, teams: 0, time: 0, picks: [],
    slowmo: 0, tstop: 0, cine: null, pick: null, team: null, over: 0, result: null, banner: null, wall: 0, phase: 'walk', worldId: '', sec: 0, wave: 0, queue: [], fade: null, eraseFx: 0, inkT: 0, ending: 0, warm: 0,
  };
  o.players.forEach((p, i) => { G.slots.push({ i, human: !p.bot, lead: !p.bot || !!p.lead, char: p.char, ctl: newCtl(), eid: 0, home: 0, possT: 0, erased: null, bot: { tgt: 0, sk: 60, roll: 0, seq: 0 } }); });
  loadWorld(o.world || (o.mode === 'endless' ? 'arena' : o.mode === 'gym' ? 'gym' : 'school'));
  return G;
}
const byId = id => G.map.get(id);
const has = k => G.up[k] || 0;
const mainOf = s => byId(s.home || s.eid);
const players = () => G.slots.map(mainOf).filter(Boolean);

function spawn(def, team, x, z, o = {}) {
  const d = DEF[def]; let hp = d.hp;
  if (d.player) hp += has('heart') * 35;
  else if (!d.dummy) hp *= DIFF[G.diff].hp * (G.slots.length > 1 ? 1.15 : .85) * (o.hpk || 1);
  const e = Object.assign({
    id: G.nid++, def, d, team, x, z, y: 0, vx: 0, vy: 0, vz: 0, face: team ? -1 : 1, hp, maxhp: hp, mp: 70, ult: 0,
    st: 'free', t: 0, mv: null, mt: 0, hs: {}, ci: -1, aci: 0, jumps: 0, cds: {}, inv: 0, stop: 0, slow: 0, sacc: 0, jug: 0, poise: d.poise || 0, broken: 0, marks: 0, markT: 0,
    sc: 1, slot: -1, flash: 0, dead: false, hold: null, held: 0, ai: { wait: 40 + rnd() * 50, tgt: 0, side: rnd() < .5 ? -1 : 1, oz: rr(-26, 26) }, seq: 0, walk: 0, buff: 0, hide: 0, stored: 0, wt: d.weight,
  }, o);
  G.ents.push(e); G.map.set(e.id, e); return e;
}
function summon(by, def, x, z) {
  if (G.ents.filter(v => v.team === by.team && !v.dead).length > 11) return null;
  const e = spawn(def, by.team, x, z, { owner: by.team === 0 ? (by.owner || by.id) : 0, temp: by.team === 0 ? 900 : 0, inv: 16 });
  clampX(e); fx('puff', { x: e.x, z: e.z, y: 24, c: '#ffffff', n: 10 }); return e;
}

const alive = e => !!e && !e.dead && e.hp > 0 && e.st !== 'ko' && e.st !== 'dead';
const foes = e => G.ents.filter(v => v.team !== e.team && alive(v) && v.st !== 'beg');
const minionsOf = team => G.ents.filter(v => v.team === team && !v.d.player && alive(v));
const onScreen = v => v.x > G.cam - 20 && v.x < G.cam + VW + 20;
function nearest(e, max, o = {}) {
  let b = null, bd = max;
  for (const v of foes(e)) {
    if (v.inv > 60 || !onScreen(v)) continue;
    const dx = (v.x - e.x) * e.face; if (o.front && dx < -10) continue; if (o.dz && Math.abs(v.z - e.z) > o.dz) continue;
    const q = Math.abs(v.x - e.x) + Math.abs(v.z - e.z) * 1.4 - (v.y > 14 ? 30 : 0); if (q < bd) { bd = q; b = v; }
  }
  return b;
}
const aimZ = (e, sp) => { const v = nearest(e, 900, { front: 1 }); if (!v) return 0; const t = Math.max(12, Math.abs(v.x - e.x) / sp); return clamp((v.z - e.z) / t, -1.3, 1.3); };
function clampX(e) {
  const k = e.team === 0 ? G.edge : G.edge * .8, a = Math.max(8, G.cam + 12 + k), b = Math.min(G.world.len - 8, G.cam + VW - 12 - k);
  e.x = clamp(e.x, a, b); e.z = clamp(e.z, 2, ZMAX - 2);
}
function proj(k, o) { const p = Object.assign({ k, id: G.nid++, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, ttl: 60, hs: {}, face: 1 }, o); G.projs.push(p); return p; }

// ── 出招 ──
function startMove(e, id, fast) {
  if (e.hp <= 0 && e.d.player) return; // 已经倒下的人不能再出招（铁柱落地砸 Boss 被反震打死时，会卡在 0 血站着）
  const m = M[id]; e.st = 'move'; e.mv = id; e.mt = 0; e.t = 0; e.hs = {}; e.nth = 0; e.seq++; e.wind = 0; e.airb = e.y > 0;
  if (!m.air && e.y <= 0) e.vx = 0;
  if (e.team === 1 && e.slot < 0) { // 敌人出手：不管用谁的招，起手都慢放到看得清
    const pl = /^(lie|man|zhu|ling)/.test(id), a = m.hit[0] ? m.hit[0].a : (m.ev.find(v => v[0] > 5) || [40])[0], need = fast ? 16 : e.d.tier >= 2 ? 22 : 24;
    if (m.tele || pl) snd('tele'); if ((m.tele || pl) && a < need) { e.wind = need - a; e.wr = e.wind / Math.max(1, a - 2); e.wq = e.wr; }
  }
  if (e.slot >= 0 && m.tele && m.hit[0]) e.mt = Math.max(0, m.hit[0].a - 7); // 玩家附身时去掉预警前摇
  if (e.slot >= 0 && m.tele && !m.hit[0] && m.ev.length) e.mt = Math.max(0, m.ev[m.ev.length - 1][0] - 9);
}
const canOf = (e, m) => e.slot >= 0 && m.tele && m.hit[0] ? m.hit[m.hit.length - 1].b + 5 : m.can;
function trySkill(e, k) {
  const id = e.d.skills[k]; if (!id) return false;
  const m = M[id], s = G.slots[e.slot], free = G.mode === 'gym';
  if (e.y > 2 && !m.airOk && !m.air) return false;
  if (e.y > 2 && (id === 'zhuUp')) return false;
  if (s && s.erased && s.erased.k === k) { tip(e, '这个键被擦掉了！', '#ff8080'); snd('no'); return false; }
  if (e.cds[id] > 0 && !(id === 'lingUp' && e.save)) { if (!free || id === 'lingDn') { tip(e, '还没冷却', '#9aa3c0'); snd('no'); return false; } }
  const cost = m.cost || 0;
  if (!free && e.d.player && e.mp < cost) { tip(e, '灵感不够', '#7fb2ff'); snd('no'); return false; }
  if (e.d.player) e.mp -= free ? 0 : cost;
  e.cds[id] = free ? 10 : (m.cd || (e.d.player ? 0 : 90));
  startMove(e, id); if (s) { if (s.human) tutEv('skill'); s.use = s.use || {}; s.use[k] = (s.use[k] || 0) + 1; }
  if (m.name) fx('name', { e: e.id, s: m.name, c: e.d.c || '#fff' });
  return true;
}
function tryUlt(e) {
  const id = e.d.skills.x; if (!id) return false;
  if (e.ult < 100) { tip(e, '大招还没满', '#9aa3c0'); snd('no'); return false; }
  if (G.tstop > 0) { tip(e, '时间已经停了', '#ffcf3e'); snd('no'); return false; }
  e.ult = G.mode === 'gym' ? 100 : 0; e.ultLock = G.tick + ({ lingX: 330, zhuX: 190, lieX: 175, manX: 150 }[id] || 120); startMove(e, id);
  G.cine = { t: 48, T: 48, a: e.id, name: M[id].name }; snd('ult'); return true;
}
function tip(e, s, c) { if (e.tipT > G.tick) return; e.tipT = G.tick + 26; const sl = G.slots[e.slot]; if (sl && !sl.human) return; fx('text', { x: e.x, y: HEAD, z: e.z, s, c, small: 1 }); }

function ctlAct(e, c, ctx) {
  const s = G.slots[e.slot], d = e.d, air = e.y > 1;
  const L = isDown(c, B.L), R = isDown(c, B.R), U = isDown(c, B.U), D = isDown(c, B.D);
  if (ctx !== 'air' || air) if (L !== R && ctx !== 'free') e.wantFace = R ? 1 : -1;
  const turn = () => { if (L !== R) e.face = R ? 1 : -1; };
  if (e.hold) {
    if (take(c, B.A) || take(c, B.S)) { turn(); startMove(e, 'zhuT'); return true; }
    if (!air && take(c, B.J)) { turn(); startMove(e, 'zhuPile'); return true; }
    return false;
  }
  if (G.phase === 'ending') { for (const b of [B.A, B.S, B.X]) delete c.buf[b]; } else if (take(c, B.T)) { if (tryTeam(s)) return true; }
  if (take(c, B.X)) {
    if (s.home) { endPossess(s); return true; }
    if (!air && tryUlt(e)) return true;
  }
  if (take(c, B.S)) { const k = U ? 'u' : D ? 'd' : 'n'; turn(); if (trySkill(e, k)) return true; }
  if (!air && c.buf[B.G] !== undefined && (L || R || U || D) && take(c, B.G)) {
    turn(); e.rolls = G.tick - (e.rollT || -99) < 46 ? (e.rolls || 0) + 1 : 1; e.rollT = G.tick; e.st = 'roll'; e.t = 0; e.mv = null; e.inv = e.rolls > 2 ? 7 : 17; e.vx = (R ? 1 : L ? -1 : 0) * 5.4; e.vz = (D ? 1 : U ? -1 : 0) * 2.6; if (!e.vx && !e.vz) e.vx = e.face * 5; snd('roll'); fx('dust', { x: e.x, z: e.z, n: 4 });
    if (has('decoy')) proj('decoy', { x: e.x, z: e.z, face: e.face, look: d.look, team: e.team, owner: e.id, ttl: 34 });
    return true;
  }
  if (take(c, B.J)) {
    if (!air) { e.st = 'air'; e.mv = null; e.t = 0; e.vy = 8.1; e.y = .1; e.aci = 0; e.jumps = 1; e.vx = (R ? 1 : L ? -1 : 0) * (c.run ? d.run || 3 : (d.spd || 1.5) * 1.25); snd('jump'); return true; }
    if (has('djump') && e.jumps < 2) { e.st = 'air'; e.mv = null; e.vy = 7; e.jumps = 2; e.aci = 0; e.inv = Math.max(e.inv, 12); hitArea(e, e.x, e.z, 40, 20, { dmg: 10, kx: 1, ky: 5, st: 20, fx: 'boom', stop: 3 }, { top: 130 }); e.vx = (R ? 1 : L ? -1 : 0) * 2.6; snd('jump'); fx('ring', { x: e.x, z: e.z, y: e.y, r: 18, c: '#ffffff' }); return true; }
  }
  if (take(c, B.A)) {
    turn(); if (armKey(e, c, ctx, air)) return true;
    if (air) {
      if (!d.air) return false;
      if (D && d.slam) { if (e.aci < 90) { e.aci = 99; startMove(e, d.slam); return true; } return false; }
      if (e.aci >= d.air.length) return false;
      startMove(e, d.air[e.aci++]); return true;
    }
    if (c.run && d.dash && ctx === 'free') { startMove(e, d.dash); c.run = 0; e.ci = -1; return true; }
    if (U && d.launch) { startMove(e, d.launch); e.ci = -1; return true; }
    const n = ctx === 'move' && e.mv === d.chain[e.ci] ? (e.ci + 1) % d.chain.length : ctx === 'free' && G.tick - (e.ciT || -99) < 18 ? (e.ciK + 1) % d.chain.length : 0;
    e.ci = n; startMove(e, d.chain[n]); return true;
  }
  return false;
}

// ── 状态更新 ──
function updEnt(e) {
  if (e.flash > 0) e.flash--;
  if (e.hide > 0) e.hide--;
  if (e.stop > 0) { e.stop--; return; }
  if (e.st === 'script') return;
  if (e.team === 1 && G.tstop > 0) return;
  if (e.slow > 0) { e.slow--; e.sacc += .34; if (e.sacc < 1) return; e.sacc -= 1; }
  if (e.riposte > 0) e.riposte--; if (e.inv > 0) e.inv--; if (e.broken > 0) e.broken--; if (e.buff > 0) e.buff--;
  if (e.markT > 0 && --e.markT === 0) e.marks = 0;
  for (const k in e.cds) if (e.cds[k] > 0) e.cds[k]--;
  if (e.save && --e.save.t <= 0) { e.save = null; tip(e, '存档过期了', '#ffcf3e'); }
  if (e.contract && e.team === 0 && --e.contract <= 0 && !e.dead && e.slot < 0) { say(e, pick(['合同到期，我杀青了！', '盒饭结一下，走了！'])); kill(e, null, true); }
  if (e.temp && --e.temp <= 0 && !e.dead && e.slot < 0) { say(e, '我杀青啦！'); kill(e, null, true); }
  if (e.d.player) { e.mp = Math.min(100, e.mp + .075 * (1 + has('mana') * .8)); if (G.mode === 'gym') { e.mp = 100; e.ult = 100; G.bond = 100; } }
  if (e.extra > 0) { e.extra--; e.sc = .62; if (!e.extra) e.sc = 1; }
  if (e.buff > 0 && e.team === 0 && !e.d.player && G.tick % 9 === 0) fx('mote', { x: e.x, y: 10, z: e.z, c: '#f2c02e' });
  e.t++;
  const s = e.slot >= 0 ? G.slots[e.slot] : null, c = s && s.ctl;
  switch (e.st) {
    case 'free':
      if (e.away) { e.vx = 0; break; }
      if (c) ctlFree(e, c); else foeAI(e);
      break;
    case 'air': {
      if (c) { const L = isDown(c, B.L), R = isDown(c, B.R); e.vx = clamp(e.vx + (R - L) * .28, -4.4, 4.4); e.z = clamp(e.z + (isDown(c, B.D) - isDown(c, B.U)) * 1.1, 2, ZMAX - 2); if (L !== R) e.face = R ? 1 : -1; ctlAct(e, c, 'air'); }
      break;
    }
    case 'move': updMove(e, c); break;
    case 'roll': e.vx *= .95; e.vz *= .93; if (e.t >= (e.rolls > 2 ? 30 : 19)) { e.st = 'free'; e.vx = e.vz = 0; } break;
    case 'block':
      e.vx *= .8;
      if (!c || !isDown(c, B.G)) { if (e.t > (c ? 8 : 34)) e.st = 'free'; }
      if (c && (c.buf[B.S] || c.buf[B.X] || c.buf[B.J] || (isDown(c, B.L) || isDown(c, B.R) || isDown(c, B.U) || isDown(c, B.D)) && c.buf[B.G] === G.tick)) ctlAct(e, c, 'move');
      break;
    case 'hurt': e.vx *= .86; if (e.t >= e.hst) { e.st = 'free'; e.jug = 0; } break;
    case 'fly': domino(e); break;
    case 'thrown': domino(e, true); break;
    case 'down': e.vx *= .8; if (e.t >= (e.slot >= 0 ? 16 : 22)) { e.st = 'up'; e.t = 0; e.inv = e.slot >= 0 ? 46 : 16; } break;
    case 'up': if (e.t >= 15) { e.st = 'free'; e.jug = 0; e.otg = 0; e.dunk = 0; } break;
    case 'held': {
      const h = byId(e.held);
      if (!h || !h.hold || h.hold.eid !== e.id || e.t > 260) { if (h && h.hold && h.hold.eid === e.id) h.hold = null; e.held = 0; e.st = 'fly'; e.vy = 3; break; }
      e.x = h.x + h.face * 3; e.z = h.z + .1; e.y = h.y + 74; e.vx = e.vy = 0; e.face = h.face; return;
    }
    case 'beg': e.vx = 0; e.y = 0; break;
    case 'ko': e.vx *= .8; updKO(e); break;
    case 'dead': e.vx *= .85; if (e.t > 46) e.gone = true; break;
  }
  // 物理
  if (e.gone) return;
  const m = e.st === 'move' ? M[e.mv] : null;
  e.x += e.vx; e.z += e.vz;
  if (e.st !== 'roll') e.vz *= .6;
  if (e.y > 0 || e.vy > 0) {
    const g = GRAV * (1 + e.jug * .035) * ((e.st === 'fly' && e.team === 1 && has('float')) ? .66 : 1);
    e.vy -= g; e.y += e.vy; if (e.y > 0) e.airb = true;
    if (e.y <= 0) land(e, m);
  } else if (e.st === 'fly' || e.st === 'thrown') land(e, m);
  if (e.st !== 'fly' && e.st !== 'thrown' && e.st !== 'air' && e.y <= 0 && !(m && m.air)) e.vx *= m ? .86 : 1;
  if (e.leave) e.z = clamp(e.z, 2, ZMAX - 2); else if (e.team === 0 || e.entered) clampX(e); else { e.z = clamp(e.z, 2, ZMAX - 2); if (e.x > G.cam + 14 && e.x < G.cam + VW - 14) e.entered = true; }
  if ((e.st === 'fly' || e.st === 'thrown') && e.entered && (e.x <= G.cam + 13 || e.x >= G.cam + VW - 13)) { if (Math.abs(e.vx) > 3) { fx('dust', { x: e.x, z: e.z, n: 6, y: e.y + 20 }); shake(3); } e.vx *= -.45; }
  if (e.d.player && e.def === 'ling') { (e.hist = e.hist || []).push({ x: e.x, y: e.y, z: e.z, face: e.face, st: e.st, mv: e.mv, mt: e.mt, t: e.t, vx: e.vx, vy: e.vy, walk: e.walk, seq: e.seq, d: e.d, def: e.def, sc: 1, spd: e.spd }); if (e.hist.length > 60) e.hist.shift(); }
  if (e.d.player && has('danmu') && G.tick % 28 === 0 && alive(e) && G.tick - (e.rowT || -999) < 120) for (const v of foes(e)) if (hyp(v.x - e.x, (v.z - e.z) * 1.6) < 54 && v.y < 70) hurt(v, { dmg: 3 * has('danmu'), kx: .6, ky: 0, st: 10, fx: 'none', stop: 0, soft: 1 }, e, { dir: sgn(v.x - e.x) });
}

function land(e, m) {
  const hard = e.vy < -6.5; e.y = 0; const vy = e.vy; e.vy = 0;
  if (e.st === 'move' && m) {
    if (m.onLand && e.airb) { e.airb = false; e.vx = 0; m.onLand(e); if (e.st === 'move' && e.mv === m.id) { e.st = 'free'; e.mv = null; } }
    else if (m.air && e.airb) { e.airb = false; e.st = 'free'; e.mv = null; e.vx = 0; e.jumps = 0; }
    return;
  }
  if (e.st === 'air') { e.st = 'free'; e.vx = 0; e.jumps = 0; e.aci = 0; fx('dust', { x: e.x, z: e.z, n: 3 }); return; }
  if (e.st === 'thrown') { const o = byId(e.thrBy); e.st = 'fly'; e.held = 0; fx('ring', { x: e.x, z: e.z, r: 40, c: '#ffd27a' }); snd('slam'); shake(5); if (o) hurt(e, { dmg: 20, kx: 1.5, ky: 4, st: 20, fx: 'blunt', stop: 4, big: 1 }, o, { dir: sgn(e.vx) }); return; }
  if (e.st === 'fly') {
    fx('dust', { x: e.x, z: e.z, n: hard ? 9 : 4 });
    if (hard && !e.bounced) { e.bounced = 1; e.vy = Math.min(5, -vy * .42); e.y = .1; e.vx *= .6; snd('thud'); if (e.slammed) { shake(4); e.slammed = 0; } return; }
    e.bounced = 0; e.jug = 0; e.vx *= .4; snd('thud');
    if (e.dead) { e.st = 'dead'; e.t = 0; } else if (e.hp <= 0 && e.d.player) { e.st = 'ko'; e.t = 0; } else { e.st = 'down'; e.t = 0; }
  }
}

function ctlFree(e, c) {
  e.ci = -1; e.aci = 0; e.jumps = 0;
  const d = e.d, L = isDown(c, B.L), R = isDown(c, B.R), U = isDown(c, B.U), D = isDown(c, B.D);
  if (ctlAct(e, c, 'free')) return;
  if (isDown(c, B.G) && !e.hold && !(L || R || U || D)) { e.st = 'block'; e.t = 0; e.vx = 0; e.pw = G.tick - (e.lastBlk ?? -99) > 22 ? 7 : 2; e.lastBlk = G.tick; delete c.buf[B.G]; return; }
  const run = c.run && !e.hold, sp = (run ? d.run || d.spd * 1.8 : (d.player ? d.spd : d.spd * 1.35)) * (e.hold ? .62 : 1) * (e.buff > 0 ? 1.2 : 1);
  e.vx = (R - L) * sp; e.z = clamp(e.z + (D - U) * sp * .68, 2, ZMAX - 2);
  if (L !== R) e.face = R ? 1 : -1;
  e.moving = L !== R || U !== D; e.running = run && e.moving; if (e.running && G.tick - (e.stepT || 0) > 10) { e.stepT = G.tick; } e.walk += e.moving ? (run ? .34 : .2 * (sp / 2 + .2)) : 0;
  if (e.running && G.tick % 11 === 0) { fx('dust', { x: e.x - e.face * 8, z: e.z, n: 2 }); }
}

function updMove(e, c) {
  if (e.wind > 0 && e.wq >= 1) { e.wq--; e.wind--; return; }
  const m = M[e.mv], t = e.mt;
  if (m.inv && t >= m.inv[0] && t < m.inv[1]) e.inv = Math.max(e.inv, 2);
  for (const v of m.vx) if (v[0] === t) e.vx = e.face * v[1] * (e.buff > 0 ? 1.2 : 1);
  for (const v of m.ev) if (v[0] === t) { v[1](e); if (e.st !== 'move' || M[e.mv] !== m) return; }
  m.hit.forEach((h, i) => {
    if (m.arm) { if (!e.arm) return; h = armHit(e, h); }
    if (t === h.a && h.fx !== 'none') { snd(h.big ? 'swingB' : 'swing'); }
    if (t < h.a || t > h.b) return;
    for (const v of foes(e)) {
      const k = i + ':' + v.id; if (e.hs[k] !== undefined && (!h.every || t - e.hs[k] < h.every)) continue; if (v.st === 'down' && !(e.d.player && !v.otg && v.t > 2 && e.y <= 0 && h.ky >= 0)) continue;
      if (!overlap(e, v, h)) continue;
      if (hurt(v, h, e, { nth: ++e.nth })) { e.hs[k] = t; e.row = G.tick - (e.rowT || -99) < 70 ? (e.row || 0) + 1 : 1; e.rowT = G.tick; e.lastV = v.id; if (m.arm) armUse(e, v, h); if (e.y > 2 && e.st === 'move' && m.air && h.ky >= 0) e.vy = Math.max(e.vy, 2.6); } else if (v.st === 'block' || v.hitT === G.tick) e.hs[k] = t;
      if (e.st !== 'move' || M[e.mv] !== m) return;
    }
    if (G.props.length) hitProps(e, h, i); if (G.arms.length || m.arm) hitArms(e, h, m);
  });
  if (e.st !== 'move' || M[e.mv] !== m) return;
  e.mt++; if (e.wind > 0) e.wq += e.wr;
  if (c && t >= canOf(e, m) && m.can < m.dur + 1 && !m.keepHold) { if (ctlAct(e, c, 'move')) return; }
  if (e.mt >= m.dur) { if (e.ci >= 0 && e.mv === e.d.chain[e.ci]) { e.ciK = e.ci; e.ciT = G.tick; } e.mv = null; e.st = e.y > 1 ? 'air' : 'free'; e.t = 0; if (e.team === 1 || e.slot < 0) aiAfter(e, m); }
}
function overlap(e, v, h) {
  if (v.inv > 0 || v.st === 'up' || v.st === 'held' || v.st === 'thrown' || v.st === 'script') return false;
  const k = (e.sc > 1 ? e.sc : 1) * CH, dx = (v.x - e.x) * e.face;
  return dx >= h.x[0] * k - v.d.w && dx <= h.x[1] * k + v.d.w && Math.abs(v.z - e.z) <= h.z && v.y <= e.y + h.y[1] * CH && v.y + v.d.h * v.sc >= e.y + h.y[0] * CH;
}
function hitArea(own, x, z, rx, rz, h, o = {}) {
  let n = 0;
  for (const v of foes(own)) {
    if (v.inv > 0 || v.st === 'down' || v.st === 'up' || v.st === 'held' || v.st === 'script') continue;
    if (h.low && v.y > 12) continue;
    if (Math.abs(v.x - x) > rx + v.d.w || Math.abs(v.z - z) > rz + 5 || (v.y > (o.top || 90))) continue;
    if (hurt(v, h, own, { dir: sgn(v.x - x) })) n++;
  }
  return n;
}

// ── 受伤 / 死亡 ──
function hurt(v, h, att, o = {}) {
  if (v.dead || v.hp <= 0 || v.st === 'ko' || v.st === 'script' || (v.inv > 0 && !o.force)) return false;
  if (v.st === 'beg' || (v.team === 1 && !v.entered && !o.force)) return false;
  const dir = o.dir || (att ? att.face : 1), pl = att && att.team === 0;
  let dmg = h.dmg;
  if (pl) {
    dmg *= 1 + has('power') * .2 + (G.mercy || 0) * .15; if (att.buff > 0) dmg *= 1.4; if (att.extra > 0) dmg *= .5; if (!att.d.player && att.slot < 0) dmg *= .6; if (att.riposte > 0 && !h.soft) { dmg *= 1.5; att.riposte = 0; h = Object.assign({}, h, { stop: 12, big: 1 }); }
    if (o.nth > 2) dmg *= .6;
    if (v.y > 6 && has('float')) dmg *= 1.35;
    if (att.d.player && att.slot >= 0 && !G.slots[att.slot].lead) dmg *= .52;
    if (G.stains.some(q => hyp(q.x - att.x, (q.z - att.z) * 1.6) < q.r)) dmg *= 1.25;
  } else if (att) dmg *= DIFF[G.diff].dmg * (att.d.player ? 1 : 1);
  if (!pl && v.team === 0 && !v.d.player) dmg *= .7;
  const crit = pl && !h.soft && has('crit') && rnd() < .18 * has('crit'); if (crit) dmg *= 2;
  if (pl && !h.soft && G.T) { if (att.slot >= 0 && G.slots[att.slot].human) { tutEv('hits'); if (v.y > 8) tutEv('air'); if (att.mv && M[att.mv].launch) tutEv('launch'); } }
  if (v.st === 'down') { dmg *= .5; v.otg = 1; h = Object.assign({}, h, { ky: 3, kx: 1.4 }); }
  if (v.def === 'gen' && att && v.broken <= 0 && !h.soft) { if (dir === v.face) { dmg *= v.hp < v.maxhp * .5 ? 1.35 : 1.7; if (G.tick - (v.backT || -99) > 50) { v.backT = G.tick; fx('text', { x: v.x, y: v.d.h + 22, z: v.z, s: '披风没画完！', c: '#ff8a94' }); } } else dmg *= .85; }
  if (v.d.shield && v.broken <= 0 && !h.soft && !o.force && dir === -v.face && (v.st === 'free' || v.st === 'move')) { // 纸盾：正面打不动，重击破盾
    v.hitT = G.tick; if (!h.big) { snd('block'); fx('spark', { x: v.x + v.face * 14, y: 40, z: v.z, c: '#fff6e0', n: 5 }); v.vx = dir * 1.4; v.stop = 3; if (att && !o.proj) att.stop = Math.max(att.stop, 4); return false; }
    v.broken = 150; fx('text', { x: v.x, y: v.d.h + 22, z: v.z, s: '盾破了！', c: '#ffb347' }); snd('break');
  }
  // 格挡
  if (v.st === 'block' && !h.soft && (dir === -v.face || o.any)) {
    if (v.slot >= 0 && v.t <= (v.pw || 0)) {
      v.lastBlk = -99; v.riposte = 60;
      fx('parry', { x: v.x + v.face * 16, y: 42, z: v.z }); snd('parry'); tutEv('parry'); shake(5); G.slowmo = 14; v.mp = Math.min(100, v.mp + 14); v.ult = Math.min(100, v.ult + 8); v.inv = 14; v.t = 0; G.bond = Math.min(100, G.bond + 5);
      fx('text', { x: v.x, y: HEAD, z: v.z, s: '弹反！', c: '#fff27a', big: 1 });
      if (att && Math.abs(att.x - v.x) < 110 && !o.proj) { if (att.poise) att.poise -= 55; att.st = 'hurt'; att.mv = null; att.t = 0; att.hst = 52; att.vx = v.face * 2.4; }
      if (has('parry')) { hitArea(v, v.x, v.z, 110, 50, { dmg: 20 * has('parry'), kx: 5, ky: 6, st: 30, fx: 'boom', stop: 6, big: 1 }); fx('ring', { x: v.x, z: v.z, r: 110, c: '#fff27a' }); }
      return false;
    }
    if (!h.big) { dmg *= .15; v.hp = Math.max(1, v.hp - dmg); v.vx = dir * 2.4; v.stop = 3; if (v.slot >= 0) tutEv('block'); snd('block'); fx('spark', { x: v.x + v.face * 14, y: 34, z: v.z, c: '#9fd0ff', n: 5 }); return false; }
    dmg *= .5;
  }
  if (G.tstop > 0 && v.team === 1) { // 时间停止：伤害先记账
    v.stored = Math.min(v.maxhp * (v.d.tier > 1 ? .22 : .8), v.stored + dmg); v.flash = 4; snd('tick'); fx('spark', { x: v.x + vr(-8, 8), y: v.y + vr(16, 44), z: v.z, c: '#ffcf3e', n: 4 }); bumpCombo(v, att, dmg, h); if (h.mark && att.def === 'man') { v.marks = Math.min(9, v.marks + h.mark); v.markT = 700; } return true;
  }
  v.hp -= dmg; v.flash = 5; v.showHp = 150; v.hitT = G.tick;
  if (v.d.lines && v.team === 1 && v.hp > 0) for (const [k, s] of v.d.lines) if (v.hp < v.maxhp * k && !(v.ln = v.ln || {})[k]) { v.ln[k] = 1; talk([v.def, s]); }
  if (v.d.dummy) { v.dmgSum = (v.dmgSum || 0) + dmg; v.dmgT = 100; if (v.hp < 4000) v.hp = v.maxhp; }
  const st = Math.min(12, h.stop ?? 5);
  if (!h.soft) { v.stop = st; if (att && !o.proj && st) att.stop = Math.max(att.stop, Math.round(st * .8)); }
  const hx = v.x - dir * 4, hy = v.y + Math.min(v.d.h * .6, 42);
  if (h.fx !== 'none') { fx('hit', { x: hx, y: hy, z: v.z, hk: h.fx, big: h.big, dir, c: att && att.d.c }); snd(h.fx === 'slash' ? 'cut' : h.fx === 'paper' ? 'paper' : h.fx === 'ink' ? 'ink' : h.big ? 'hitB' : 'hit'); }
  fx('num', { id: v.id, x: v.x, y: v.y + v.d.h + 4, z: v.z, v: Math.max(1, Math.round(dmg)), c: v.team === 0 ? '#ff6b6b' : crit ? '#ffe14d' : '#ffffff', big: crit || dmg >= 20 });
  if (h.big && st > 5) shake(v.team === 0 ? 5 : 4); if (v.team === 0 && v.d.player) fx('hurtflash', { x: v.x });
  if (G.world.ink && !h.soft && v.team === 1 && (h.big || G.combo % 4 === 0)) stain(v.x, v.z, h.big ? 46 : 26, att && att.d.c);
  if (h.mark && att && att.def === 'man') { v.marks = Math.min(9, v.marks + h.mark); v.markT = 700; }
  if (pl) {
    if (!h.soft) bumpCombo(v, att, dmg, h);
    if (has('leech')) { const q = att.d.player ? att : byId(att.owner); if (q && alive(q)) q.hp = Math.min(q.maxhp, q.hp + dmg * .05 * has('leech')); }
  } else if (v.d.player) { v.ult = Math.min(100, v.ult + dmg * .45); if (v.hold) dropHeld(v); }
  // 剧本：把敌人改成自己人
  if (h.script && att) { if (tryConvert(v, att)) return true; }
  if (v.hp <= 0) { kill(v, att, false, dir, h); return true; }
  if (h.soft) return true;
  // 霸体 / 破防
  const mvA = v.st === 'move' && M[v.mv].armor;
  if (v.d.poise && v.broken <= 0) {
    v.poise -= dmg;
    if (v.poise <= 0) {
      v.pmax = (v.pmax || v.d.poise) * (v.d.tier > 1 ? 1.3 : 1); v.poise = v.pmax; v.broken = v.d.tier > 1 ? 135 : 170; v.hitRow = 0; fx('text', { x: v.x, y: v.d.h + 24, z: v.z, s: '破防！', c: '#ffb347', big: 1 }); snd('break'); shake(8); G.bond = Math.min(100, G.bond + 6);
      if (v.hold) dropHeld(v);
      v.st = 'hurt'; v.mv = null; v.t = 0; v.hst = 90; v.vx = dir * 2; v.stop = 12; return true;
    }
    if (v.d.tier >= 2 && ++v.hitRow > 13 && !(v.shoveT > G.tick)) { v.hitRow = 0; v.shoveT = G.tick + 260; fx('ring', { x: v.x, z: v.z, r: 90, c: '#ffffff' }); snd('swingB'); shake(6); hitArea(v, v.x, v.z, 74, 40, { dmg: 5, kx: 7, ky: 3.6, st: 20, fx: 'blunt', stop: 3 }); v.vx = -sgn((att ? att.x : v.x) - v.x) * 5; v.ai.wait = 6; }
    if (v.d.tier >= 2 || mvA) { v.vx += dir * .5; v.stop = Math.min(v.stop, 3); return true; }
    if (v.y <= 0) { v.st = 'hurt'; v.mv = null; v.t = 0; v.hst = 9; v.vx = dir * h.kx * .5; return true; }
  } else if ((mvA || (v.guts && v.st === 'move')) && v.broken <= 0) { v.guts = 0; v.stop = Math.min(v.stop, 3); return true; }
  unhold(v);
  // 击飞 / 硬直
  const wt = Math.sqrt(v.wt || 1);
  if (h.ky || v.y > 0 || v.st === 'fly') {
    if (v.jug > 16) { v.inv = 30; }
    v.st = 'fly'; v.mv = null; v.t = 0;
    v.vy = h.ky < 0 ? h.ky : Math.max(2.4, (h.ky || 3.2) - v.jug * .16) / wt; if (h.ky < 0) v.slammed = 1; v.bounced = 0;
    v.vx = dir * h.kx / wt; if (v.y <= 0) v.y = .1; v.jug++;
  } else { v.gst = G.tick - (v.gT || -999) > 180 ? 1 : (v.gst || 0) + 1; if (v.gst === 1) v.gT = G.tick; v.st = 'hurt'; v.mv = null; v.t = 0; v.hst = v.gst > 8 && !v.d.player ? 8 : h.st; v.vx = dir * h.kx / wt; v.hurtAlt = !v.hurtAlt; }
  if (v.d.player && v.st === 'hurt') v.hst = Math.min(v.hst, 18);
  if (v.d.player) v.face = -dir;
  return true;
}
function bumpCombo(v, att, dmg, h) {
  G.combo++; G.comboT = 120; G.maxCombo = Math.max(G.maxCombo, G.combo);
  const o = att && (att.d.player ? att : byId(att.owner));
  if (o && o.d.player && !h.soft) { if (!G.team && G.tstop <= 0 && G.tick > (o.ultLock || 0)) o.ult = Math.min(100, o.ult + Math.min(dmg, 30) * .3 * (1 + has('ult') * .6)); if (att === o) o.mp = Math.min(100, o.mp + 1.6); }
  let b = .55;
  if (att && v.lastBy && v.lastBy !== att.id && G.tick - v.lastT < 50 && !h.soft) { b += 1.6; }
  if (att) { v.lastBy = att.id; v.lastT = G.tick; }
  if (!G.team && !h.soft) { const was = G.bond; G.bond = Math.min(100, G.bond + b * (G.slots.length > 1 ? 1 : .8) * (1 + has('bond'))); if (was < 100 && G.bond >= 100) snd('ready'); }
  if (has('comic') && G.combo % 12 === 0 && !G.noProc && att) { G.noProc = 1; hitArea(att, v.x, v.z, 60, 28, { dmg: 11 * has('comic'), kx: 2, ky: 4, st: 20, fx: 'boom', stop: 3 }); fx('boom', { x: v.x, y: v.y + 24, z: v.z, r: 44, c: '#ffe14d' }); fx('text', { x: v.x, y: v.y + 60, z: v.z, s: pick(['砰！', '轰！', '啪！', '咚！']), c: '#ffe14d', big: 1 }); snd('boom'); G.noProc = 0; }
}
function stain(x, z, r, c) { G.stains.push({ x, z, r, t: 700, c: c || '#e8455a', s: G.nid }); if (G.stains.length > 26) G.stains.shift(); }

function kill(v, att, quiet, dir = 1, h = {}) {
  if (v.d.player && v.slot < 0 && v.away) { const s = G.slots.find(s => s.home === v.id); if (s) endPossess(s); }
  if (v.d.player) {
    v.hp = 0; v.mv = null; v.st = 'fly'; v.vy = 5; v.vx = dir * 3; v.y = Math.max(v.y, .1); v.koT = 0; v.save = null; dropHeld(v); say(v, pick(['我先躺会儿……', '救一下救一下！', '这不算！'])); snd('ko'); return;
  }
  if (v.slot >= 0) endPossess(G.slots[v.slot]);
  if (v.d.last && v.team === 1) { v.hp = 1; v.st = 'beg'; v.mv = null; v.t = 0; v.y = 0; v.vx = 0; v.inv = 0; beginEnding(v); return; }
  unhold(v); v.dead = true; v.hp = 0; v.mv = null; v.st = 'fly'; v.t = 0; v.vy = quiet ? 3 : Math.max(5.5, h.ky || 0); v.vx = dir * Math.max(2.4, (h.kx || 0) * .9); v.y = Math.max(v.y, .1);
  if (v.team === 0) { if (!quiet) fx('text', { x: v.x, y: HEAD, z: v.z, s: '领盒饭了', c: '#cfcfe0' }); return; }
  G.kills++; snd('kill'); loot(v); if (!quiet && !h.soft && !G.noProc) { v.stop = Math.max(v.stop, 10); if (att && att.d.player && Math.abs(att.x - v.x) < 90) att.stop = Math.max(att.stop, 8); }
  if (has('boom') && !G.noProc && att) { G.noProc = 1; hitArea(att, v.x, v.z, 70, 34, { dmg: 18 * has('boom'), kx: 3, ky: 5, st: 20, fx: 'boom', stop: 3 }); fx('boom', { x: v.x, y: 24, z: v.z, r: 60, c: '#ff8a3d' }); snd('boom'); G.noProc = 0; }
  const p = v.d.tier ? 1 : .2; if (rnd() < p) dropItem(v.x, v.z, rnd() < .6 ? 'noodle' : 'soda');
  if (!G.ents.some(q => q.team === 1 && alive(q)) && !G.queue.length) { G.slowmo = v.d.tier > 1 ? 80 : 42; fx('zoom', { x: v.x, z: v.z }); snd('last'); }
}
// 被偷走的稿子：抢回来是双倍
function loot(v) { if (!v.loot) return; const q = byId(v.from); if (q) { q.ult = Math.min(100, q.ult + v.loot * 2); fx('text', { x: v.x, y: HEAD + 16, z: v.z, s: '稿子抢回来了！', c: '#fff27a', big: 1 }); } v.loot = 0; dropItem(v.x - 12, v.z, 'noodle'); dropItem(v.x + 12, v.z, 'soda'); }
function unhold(v) { if (!v.held) return; const h = byId(v.held); if (h && h.hold && h.hold.eid === v.id) h.hold = null; v.held = 0; }
const dropItem = (x, z, k) => G.items.push({ x: clamp(x, G.cam + 24, G.cam + VW - 24), z: clamp(z, 6, ZMAX - 6), y: 20, vy: 4, k, t: 0 });

function updKO(e) {
  const near = G.ents.find(q => q !== e && q.team === 0 && q.d.player && alive(q) && !q.away && Math.abs(q.x - e.x) < 34 && Math.abs(q.z - e.z) < 20);
  const enemy = G.ents.some(q => q.team === 1 && alive(q) && q.st !== 'beg');
  if (near && near.st !== 'hurt') { e.koT += 1; near.reviving = 4; } else e.koT = Math.max(0, e.koT - .5);
  if (!enemy && !G.over) e.koT += 2;
  if (e.koT >= 100) { e.st = 'up'; e.t = 0; e.hp = e.maxhp * .45; e.inv = 90; e.koT = 0; fx('ring', { x: e.x, z: e.z, r: 50, c: '#7dff9a' }); snd('revive'); if (near) { say(near, pick(['起来，还没完呢。', '欠我一顿饭。'])); G.bond = Math.min(100, G.bond + 20); } }
}

function domino(e, thrown) {
  if (e.dead && !thrown && !has('domino')) return;
  if (!(thrown || (e.team === 1 && has('domino') && Math.abs(e.vx) > 2))) return;
  const by = byId(e.thrBy) || players()[0]; if (!by) return;
  for (const v of foes(by)) {
    if (v === e || v.st === 'down' || v.st === 'up' || v.inv > 0) continue; e.dom = e.dom || {};
    if (e.dom[v.id] > G.tick) continue;
    if (Math.abs(v.x - e.x) < 26 && Math.abs(v.z - e.z) < 20 && Math.abs(v.y - e.y) < 60) { e.dom[v.id] = G.tick + 40; hurt(v, { dmg: thrown ? 22 : 18 * has('domino'), kx: 4, ky: 5, st: 24, fx: 'blunt', stop: thrown ? 5 : 2, big: thrown }, by, { dir: sgn(e.vx || 1), proj: 1 }); }
  }
}

function throwHeld(e) {
  const h = e.hold; e.hold = null; if (!h) return; snd('throw');
  if (h.eid) { const v = byId(h.eid); if (!v) return; v.held = 0; v.st = 'thrown'; v.t = 0; v.thrBy = e.id; v.dom = {}; v.x = e.x + e.face * 14; v.y = 60; v.vx = e.face * 10; v.vy = 2.2; v.entered = true; }
  else proj('prop', { x: e.x + e.face * 16, y: 58, z: e.z, vx: e.face * 9.5, vy: 2.4, face: e.face, look: h.prop, team: e.team, owner: e.id, ttl: 90, pierce: 1, grav: 1, hit: { dmg: 24, kx: 4.5, ky: 5, st: 24, fx: 'blunt', stop: 6, big: 1 } });
}
function dropHeld(e) { const h = e.hold; e.hold = null; if (h && h.eid) { const v = byId(h.eid); if (v) { v.held = 0; v.st = 'fly'; v.vy = 2; } } }

// 小满：收剑，把所有“留白”一起结算
function detonate(e, k) {
  let n = 0; snd('sheathe'); shake(6);
  for (const v of foes(e)) if (v.marks > 0 && v.st !== 'held') {
    const c = v.marks; v.marks = 0; n += c; const x = v.x;
    v.inv = 0;
    hurt(v, { dmg: c * 6.5 * k, kx: 1 + c * .3, ky: c >= 3 ? 4 + c * .45 : 0, st: 30, fx: 'ink', stop: 8, big: c >= 5 }, e, { dir: sgn(v.x - e.x) || 1, force: 1 });
    fx('inkburst', { x, y: v.y + 26, z: v.z, n: 6 + c * 3 }); stain(x, v.z, 24 + c * 5, INKR);
    for (let i = 0; i < Math.min(6, c); i++) fx('slash', { x: x + vr(-10, 10), y: v.y + 28 + vr(-10, 10), z: v.z, ang: vr(180), len: 60 + c * 5, c: i % 2 ? INKR : INK });
  }
  fx('text', { x: e.x, y: HEAD, z: e.z, s: n ? (n >= 12 ? '落款。' : '收。') : '……没画到', c: INKR, big: n > 5 });
}

// ── 阿编：改剧本 ──
const minionCost = () => minionsOf(0).filter(m => !m.temp && !m.dead).reduce((a, m) => a + COST[m.d.tier], 0);
function tryConvert(v, by) {
  const th = CONV[v.d.tier];
  if (v.d.last) { // 句号会把剧本改回来
    fx('text', { x: v.x, y: 90, z: v.z, s: '反改！', c: '#ffffff', big: 1 }); snd('erase'); by.extra = 420; say(by, '等等，我怎么成路人乙了？！'); return false;
  }
  if (v.d.dummy) return false;
  if (v.hp > 0 && v.hp / v.maxhp > th && !(v.broken > 0 && v.d.tier === 1)) { fx('text', { x: v.x, y: v.d.h + 20, z: v.z, s: pick(['还不服！', '不接这个剧本！', '血再少点才肯改']), c: '#d8c8a0' }); return false; }
  convert(v, by); return true;
}
function convert(v, by, force) {
  if (v.d.dummy) return; const cost = COST[v.d.tier]; let ms = minionsOf(0).filter(m => !m.temp && m.slot < 0); if (minionCost() - ms.reduce((a, m) => a + COST[m.d.tier], 0) + cost > CAP) { tip(by, '戏份不够了', '#f2c02e'); return; }
  unhold(v); loot(v); v.leave = 0; G.projs = G.projs.filter(p => p.owner !== v.id);
  while (minionCost() + cost > CAP && ms.length) { const m = ms.shift(); say(m, '行，我领盒饭去了。'); kill(m, null, true); }
  v.team = 0; v.owner = by.id; v.temp = 0; v.st = 'free'; v.mv = null; v.y = 0; v.vx = v.vy = 0; v.inv = 40; v.broken = 0; v.marks = 0; v.held = 0; v.stored = 0; v.jug = 0;
  v.contract = v.d.tier >= 2 ? 780 : 1260; v.hp = v.maxhp * (v.d.tier >= 2 ? .3 : .5); if (v.d.tier >= 2) v.sc = .84; v.ai.wait = 20; v.face = by.face; v.entered = true;
  G.kills++; G.recruits++; snd('convert'); fx('ring', { x: v.x, z: v.z, r: 60, c: '#f2c02e' }); fx('script', { x: v.x, y: 40, z: v.z });
  fx('text', { x: v.x, y: v.d.h + 24, z: v.z, s: v.d.tier >= 2 ? '反派 → 精英配角！' : '反派 → 群演！', c: '#f2c02e', big: 1 });
  say(v, v.d.tier >= 2 ? '剧本给我看看……行，我演。' : pick(['从现在起我演好人。', '老板，盒饭有鸡腿吗？', '终于能站这边了！']));
  if (!G.ents.some(q => q.team === 1 && alive(q)) && !G.queue.length) G.slowmo = 30;
}
function spawnMinion(by, def, temp) {
  const m = spawn(def, by.team, by.x, by.z, { owner: by.id, temp: temp ? 1200 : 0, inv: 20, face: by.face, entered: true }); m.x = by.x; fx('puff', { x: by.x, z: by.z, y: 24, c: '#f2c02e', n: 10 }); say(m, pick(['群演到位！', '几号机位？', '我有台词吗？'])); return m;
}
function possess(e) {
  const s = G.slots[e.slot]; if (!s) return; const m = minionsOf(0).filter(m => m.slot < 0).sort((a, b) => COST[b.d.tier] - COST[a.d.tier] || Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
  if (!m) { tip(e, '没有手下能上场', '#d8c8a0'); return; }
  s.home = e.id; e.slot = -1; e.away = 1; e.st = 'free'; e.mv = null; m.slot = s.i; s.eid = m.id; s.possT = 900; m.st = 'free'; m.mv = null; m.held = 0; s.ctl.buf = {};
  fx('ring', { x: m.x, z: m.z, r: 40, c: '#f2c02e' }); fx('text', { x: m.x, y: HEAD, z: m.z, s: '亲自上场！（U 键回来）', c: '#f2c02e' }); snd('convert');
}
function endPossess(s) {
  if (!s.home) return; const h = byId(s.home), m = byId(s.eid); if (m) { m.slot = -1; m.ai.wait = 20; if (m.st === 'block') m.st = 'free'; }
  s.eid = s.home; s.home = 0; s.possT = 0; if (h) { h.slot = s.i; h.away = 0; }
}

// ── 弹道 ──
const PK = {
  pfist(p, o) { if (p.t === 7) { fx('dust', { x: p.x, z: p.z, n: 6 }); if (hitArea(o, p.x, p.z, 26, 16, { dmg: 22, kx: .4, ky: 7.8, st: 28, fx: 'punch', stop: 7, big: 1 }) && o.d.player) o.mp = Math.min(100, o.mp + 6); snd('hitB'); } },
  rift(p, o) {
    for (const v of foes(o)) { const dx = p.x - v.x, dz = p.z - v.z, r = hyp(dx, dz * 1.4); if (r < 170 && r > 4 && v.st !== 'held' && !(v.d.poise && v.broken <= 0 && v.d.tier > 1)) { const k = Math.min(r, 2.9) / r; v.x += dx * k; v.z += dz * k; } if (p.t % 14 === 0 && r < 48) hurt(v, { dmg: 3.5, kx: 0, ky: 0, st: 18, fx: 'punch', stop: 0 }, o, { proj: 1, dir: sgn(dx) }); }
    if (p.t === p.ttl - 1) { hitArea(o, p.x, p.z, 70, 34, { dmg: 16, kx: 2, ky: 7.4, st: 30, fx: 'boom', stop: 6, big: 1 }); fx('boom', { x: p.x, y: 20, z: p.z, r: 56, c: '#27e0d0' }); shake(7); snd('boom'); }
  },
  train(p, o) { p.x += p.vx; if (p.t % 3 === 0) shake(5); for (const v of foes(o)) if (!p.hs[v.id] && Math.abs(v.x - p.x) < 270 && (v.x - p.x) * p.face > -260) { p.hs[v.id] = 1; hurt(v, { dmg: 78, kx: 8, ky: 9, st: 40, fx: 'blunt', stop: 6, big: 1 }, o, { dir: p.face, proj: 1, force: 1 }); } },
  house(p, o) {
    if (p.t < 58) { p.x = o.x; p.z = o.z; p.y = lerp(-120, 58, clamp(p.t / 42, 0, 1)); if (p.t < 42 && p.t % 3 === 0) { fx('dust', { x: o.x + vr(-60, 60), z: o.z, n: 2 }); shake(3); } if (o.st !== 'move') p.t = 58; }
    else if (!p.landed) { if (p.t === 58) { p.vx = p.face * 7.4; p.vy = 5; snd('throw'); } p.x += p.vx; p.vy -= .52; p.y += p.vy; if (p.y <= 0) { p.landed = 1; p.y = 0; p.ttl = p.t + 34; shake(20); fx('invert', { life: 5 }); snd('boom'); snd('slam'); hitArea(o, p.x, 44, 330, 99, { dmg: 82, kx: 5, ky: 9, st: 40, fx: 'blunt', stop: 9, big: 1 }, { top: 300 }); fx('ring', { x: p.x, z: 44, r: 260, c: '#ffd27a' }); fx('dust', { x: p.x, z: 44, n: 50, w: 150 }); fx('debris', { x: p.x, z: 44, n: 26 }); } }
  },
  clock(p, o) { for (const v of foes(o)) if (hyp(v.x - p.x, (v.z - p.z) * 1.7) < 96) v.slow = 3; for (const q of G.projs) if (q.team !== p.team && hyp(q.x - p.x, (q.z - p.z) * 1.7) < 96 && q.vx) { q.x -= q.vx * .7; q.z -= q.vz * .7; } },
  echo(p, o) {
    const h = o.hist && o.hist[o.hist.length - 44]; if (!h) return; p.h = h; p.x = h.x; p.y = h.y; p.z = h.z; p.face = h.face;
    if (h.st !== 'move' || !h.mv) return; const m = M[h.mv], g = { x: h.x, y: h.y, z: h.z, face: h.face, sc: 1 };
    m.hit.forEach((q, i) => { if (h.mt < q.a || h.mt > q.b) return; for (const v of foes(o)) { const k = h.seq + ':' + i + ':' + v.id; if (p.hs[k] || !overlap(g, v, q)) continue; p.hs[k] = 1; hurt(v, Object.assign({}, q, { dmg: q.dmg * .7, stop: 2 }), o, { dir: h.face, proj: 1 }); } });
  },
  decoy(p, o) { if (p.t === p.ttl - 1) { hitArea(o, p.x, p.z, 52, 26, { dmg: 16 * has('decoy'), kx: 4, ky: 5, st: 24, fx: 'boom', stop: 4 }); fx('boom', { x: p.x, y: 24, z: p.z, r: 44, c: '#ff8a3d' }); snd('boom'); } },
  drop(p, o) { if (p.t < p.wait) return; p.y += p.vy; p.vy -= .3; if (p.y <= 0 && !p.done) { p.done = 1; p.y = 0; p.ttl = p.t + (p.look === 'wan' ? 26 : 8); if (p.look === 'wan') { const v = players().find(v => alive(v) && v.inv <= 0 && Math.abs(v.x - p.x) < p.r + v.d.w && Math.abs(v.z - p.z) < p.r * .55 + 5); if (v && npcSave(v, p)) return; } if (p.look === 'inkbig') { stain(p.x, p.z, 80, '#4a4460'); for (const v of G.ents) if (alive(v) && Math.abs(v.x - p.x) < p.r && Math.abs(v.z - p.z) < p.r * .55) v.slow = 200; shake(8); snd('slam'); } if (p.look === 'desk') { fx('debris', { x: p.x, z: p.z, n: 6 }); snd('crash'); } hitArea(o, p.x, p.z, p.r, p.r * .55, p.hit); fx(p.look[0] === 'i' ? 'inkburst' : 'dust', { x: p.x, y: 6, z: p.z, n: 10 }); snd(p.look === 'ink' ? 'ink' : 'thud'); if (p.look === 'wan') shake(5); if (p.look === 'ink' && o.team === 1 && G.world.ink) stain(p.x, p.z, 18, '#3a3550'); } },
  wave(p, o) { p.r += p.vr; for (const v of foes(o)) { if (p.hs[v.id]) continue; const r = hyp(v.x - p.x, (v.z - p.z) * 2); if (Math.abs(r - p.r) < 13 && v.y < 13) { p.hs[v.id] = 1; hurt(v, p.hit, o, { dir: sgn(v.x - p.x), proj: 1 }); } } },
  runner(p, o) { p.x += p.vx; p.walk = (p.walk || 0) + .4; for (const v of foes(o)) if (!p.hs[v.id] && Math.abs(v.x - p.x) < 30 && Math.abs(v.z - p.z) < 26) { p.hs[v.id] = 1; hurt(v, p.hit, o, { dir: sgn(p.vx), proj: 1, force: 1 }); } },
};
function updProj(p) {
  const o = byId(p.owner) || G.ents.find(e => e.team === p.team) || (p.k === 'drop' || p.k === 'arm' ? { team: p.team, x: p.x, z: p.z, face: 1, d: {}, stop: 0 } : null); p.t++;
  if (!o) { p.dead = 1; return; }
  if (p.team === 1 && G.tstop > 0) { p.t--; return; }
  if (PK[p.k]) PK[p.k](p, o);
  else {
    p.x += p.vx; p.z += p.vz; if (p.grav) { p.vy -= .3; p.y += p.vy; if (p.y <= 0) { fx('debris', { x: p.x, z: p.z, n: 8 }); fx('dust', { x: p.x, z: p.z, n: 6 }); snd('crash'); shake(4); p.dead = 1; } }
    for (const v of foes({ team: p.team })) {
      if (p.hs[v.id] || v.inv > 0 || v.st === 'down' || v.st === 'up' || v.st === 'held' || v.st === 'script') continue;
      if (Math.abs(v.x - p.x) < v.d.w + 10 + (p.pierce ? 8 : 0) && Math.abs(v.z - p.z) < 14 && p.y < v.y + v.d.h + 6 && p.y + 30 > v.y) {
        p.hs[v.id] = 1; const blocked = v.st === 'block', hp = v.hp, ok = hurt(v, p.hit, o, { dir: sgn(p.vx), proj: 1 });
        if (blocked && !ok && v.hp === hp && v.d.player) { p.team = v.team; p.owner = v.id; p.vx *= -1.4; p.vz = 0; p.face *= -1; p.hs = {}; p.ttl = p.t + 80; p.hit = Object.assign({}, p.hit, { dmg: p.hit.dmg * 2 }); return; } // 弹反会把东西打回去
        if (!p.pierce) { p.dead = 1; break; }
      }
    }
  }
  if (p.t >= p.ttl) p.dead = 1;
}

// ── 合体技（按两人的“属性”触发）──
function tryTeam(s) {
  const e = byId(s.eid); if (G.slots.length < 2) return narrate(e);
  if (G.bond < 100) { tip(e, '默契还没满', '#ff9ad5'); snd('no'); return false; }
  const o = G.slots[1 - s.i], a = mainOf(s), b = mainOf(o);
  if (s.home || o.home) { tip(e, '本体不在场', '#ff9ad5'); return false; }
  if (!alive(b) || b.st === 'fly' || b.st === 'down') { tip(e, '搭档还没站起来', '#ff9ad5'); return false; }
  if (o.human && s.human && !(G.teamReq && G.teamReq.i !== s.i)) { G.teamReq = { i: s.i, t: 110 }; say(e, '一起上！（搭档也按合体键）'); return false; }
  startTeam(a, b); return true;
}
const teamKey = (a, b) => [a, b].sort((x, y) => ROSTER.indexOf(x.def) - ROSTER.indexOf(y.def));
function startTeam(a, b) {
  [a, b] = teamKey(a, b); const tech = TEAM[a.def + b.def] || (b.def === 'bian' ? TEAM.anybian : TEAM.same);
  if (G.tstop > 0) { G.tstop = 0; resume(); if (G.phase === 'ending') return; }
  G.bond = 0; G.teamReq = null; G.teams++; tutEv('team');
  for (const e of [a, b]) { dropHeld(e); e.st = 'script'; e.mv = null; e.y = 0; e.vx = e.vy = 0; e.inv = 60; e.sp = 'guard'; }
  for (const v of G.ents) if (v.team === 1 && alive(v) && v.st === 'move') { v.st = 'free'; v.mv = null; if (v.y > 0) v.st = 'fly'; }
  G.projs = G.projs.filter(p => p.team === 0);
  const fs = foes(a).filter(onScreen), cx = fs.length ? fs.reduce((q, v) => q + v.x, 0) / fs.length : clamp((a.x + b.x) / 2 + 120, G.cam + 100, G.cam + VW - 100), cz = fs.length ? fs.reduce((q, v) => q + v.z, 0) / fs.length : 44;
  G.team = { tech, t: 0, a: a.id, b: b.id, cx: clamp(cx, G.cam + 110, G.cam + VW - 110), cz, face: sgn(cx - (a.x + b.x) / 2) };
  G.cine = { t: 78, T: 78, a: a.id, b: b.id, name: tech.name, team: 1 }; snd('team');
}
function updTeam() {
  const T = G.team, a = byId(T.a), b = byId(T.b); T.t++;
  for (const e of [a, b]) { e.inv = 30; e.st = 'script'; }
  T.tech.f(T, a, b, T.t, foes(a).filter(onScreen));
  if (T.t >= T.tech.dur) { for (const e of [a, b]) { e.st = 'free'; e.y = 0; e.hide = 0; e.inv = 50; e.sp = null; e.vx = e.vy = 0; clampX(e); } G.team = null; }
}
const th = (v, dmg, kx, ky, o, x) => hurt(v, Object.assign({ dmg, kx, ky, st: 34, fx: 'slash', stop: 2, big: dmg > 20 }, x), o, { dir: sgn(v.x - o.x) || 1, force: 1, proj: 1 });
const TEAM = {
  lieman: { name: '八面剑', desc: '门开八扇，剑只有一把', dur: 122, f(T, a, b, t, fs) {
    a.sp = 'raise'; b.hide = 3; a.face = T.face;
    if (t < 90) for (const v of fs) if (v.d.tier < 3 || v.broken) { v.x = lerp(v.x, T.cx + ((v.id * 13) % 30) - 15, .09); v.z = lerp(v.z, T.cz, .06); }
    if (t <= 84 && t % 7 === 0) {
      const i = t / 7, an = (i * 135) * RAD, dx = Math.cos(an) * 130, dy = Math.sin(an) * 56;
      fx('portal', { x: T.cx - dx, y: 40 - dy, z: T.cz, rx: 9, ry: 24, life: 16, c: '#27e0d0' }); fx('portal', { x: T.cx + dx, y: 40 + dy, z: T.cz, rx: 9, ry: 24, life: 16, c: '#c07bff' });
      fx('stroke', { x: T.cx, y: 40, z: T.cz, ang: Math.atan2(dy, dx) / RAD, len: 330, c: i % 2 ? INKR : INK, w: 6, bend: i % 2 ? .5 : -.5, life: 34 });
      fx('ghost', { e: b, x: T.cx + dx * .6, z: T.cz, y: Math.max(0, 30 + dy), pose: 'airP', face: sgn(dx), life: 14, tint: '#e8455a' });
      for (const v of fs) th(v, 8, .2, 2.8, a, { mark: 0 }); snd('cut'); shake(3);
    }
    if (t === 90) { b.x = T.cx + 70 * T.face; b.z = T.cz; clampX(b); b.face = T.face; }
    if (t > 90) { b.hide = 0; b.sp = 'sheathe'; }
    if (t === 104) { for (const v of fs) { th(v, 44, 4, 8.5, b, { fx: 'ink', stop: 10 }); fx('inkburst', { x: v.x, y: 30, z: v.z, n: 22 }); stain(v.x, v.z, 60, INKR); } shake(14); snd('sheathe'); snd('boom'); fx('flash', { c: '#ffffff', life: 10 }); }
  } },
  liezhu: { name: '无限下坠', desc: '上面一扇门，下面一扇门', dur: 134, f(T, a, b, t, fs) {
    if (t === 1) T.v = fs.filter(v => v.d.tier < 3 || v.broken > 0 || true).map(v => v.id); a.sp = 'raise'; b.sp = t < 96 ? 'win' : 'slam';
    if (t < 96) { T.portal = 1; T.v.forEach((id, i) => { const v = byId(id); if (!alive(v)) return; v.st = 'fly'; v.mv = null; v.vy = 0; v.vx = 0; v.x = lerp(v.x, T.cx + ((i * 23) % 80) - 40, .2); v.z = lerp(v.z, T.cz, .2); v.y = 190 - ((t * (4 + t * .1) + i * 47) % 190); if (t % 14 === 0) { v.hp -= 5; v.flash = 3; fx('num', { x: v.x, y: v.y + 40, z: v.z, v: 5, c: '#ffffff' }); if (v.hp <= 0) v.hp = 1; } }); if (t % 14 === 0) { snd('portal'); G.combo += T.v.length; G.comboT = 120; } }
    if (t === 60) say(b, '我也下去一趟！');
    if (t >= 86 && t < 110) { b.x = T.cx; b.z = T.cz; b.y = Math.max(0, (110 - t) * 10); b.sp = 'airS'; }
    if (t === 97) for (const id of T.v) { const v = byId(id); if (alive(v)) { v.y = 0; v.st = 'down'; v.t = -20; v.vy = 0; } }
    if (t === 110) { T.portal = 0; b.y = 0; for (const id of T.v) { const v = byId(id); if (alive(v)) { v.st = 'free'; th(v, 72, 3, 9, b, { fx: 'blunt', stop: 10 }); } } shake(20); snd('boom'); snd('slam'); fx('ring', { x: T.cx, z: T.cz, r: 190, c: '#ffd27a' }); fx('dust', { x: T.cx, z: T.cz, n: 34, w: 80 }); fx('debris', { x: T.cx, z: T.cz, n: 16 }); }
  } },
  lieling: { name: '昨日之门', desc: '昨天的我们，也来了', dur: 130, f(T, a, b, t) {
    a.sp = 'raise'; b.sp = 'snap';
    if (t < 104 && t % 8 === 0) { const i = t / 8, d = i % 2 ? 1 : -1, w = i % 4 < 2 ? a : b, z = 8 + ((i * 29) % 74); proj('runner', { x: d > 0 ? G.cam - 20 : G.cam + VW + 20, z, vx: d * 11, face: d, look: w.d.look, team: 0, owner: w.id, ttl: 66, hit: { dmg: 13, kx: 1.4, ky: 4.4, st: 30, fx: i % 2 ? 'punch' : 'slash', stop: 2, big: 1 } }); fx('portal', { x: d > 0 ? G.cam + 14 : G.cam + VW - 14, y: 28, z, rx: 9, ry: 30, life: 24, c: i % 2 ? '#27e0d0' : '#ffcf3e' }); snd('portal'); }
  } },
  manzhu: { name: '泼墨山河', desc: '画一座山，然后扔出去', dur: 128, f(T, a, b, t, fs) {
    a.sp = t < 50 ? (t % 16 < 8 ? 'sw2' : 'sw1') : 'sheathe'; b.sp = t < 62 ? 'raise' : 'throwP'; if (t < 50 && t % 8 === 0) { snd('wave'); fx('slash', { x: T.cx + vr(-90, 90), y: 130 + vr(-20, 20), z: T.cz, ang: vr(40, 140), len: 120, c: INK, w: 6 }); }
    T.mount = t < 60 ? { y: 120, k: clamp(t / 50, 0, 1) } : { y: Math.max(0, 120 - (t - 60) * (t - 60) * 1.1), k: 1 }; if (t > 112) T.mount.fade = (t - 112) / 16;
    if (t === 71) { for (const v of fs) { th(v, 88, 4, 9.5, b, { fx: 'ink', stop: 12 }); stain(v.x, v.z, 60, '#2f9e8f'); } stain(T.cx, T.cz, 150, '#e8455a'); fx('inkburst', { x: T.cx, y: 30, z: T.cz, n: 60 }); shake(24); snd('boom'); snd('slam'); fx('ring', { x: T.cx, z: T.cz, r: 260, c: INK }); }
  } },
  manling: { name: '定格画', desc: '时间停在最好看的那一格', dur: 112, f(T, a, b, t, fs) {
    a.sp = t < 84 ? ['sw1', 'sw2', 'sw3', 'thr'][Math.floor(t / 6) % 4] : 'sheathe'; b.sp = 'snap'; if (t === 1) { G.tstop = 400; G.tstopBy = b.id; snd('stop'); }
    if (t < 84 && t % 6 === 0) { const v = fs[Math.floor(rnd() * fs.length)]; if (v) { a.x = v.x + (rnd() < .5 ? -40 : 40); a.z = v.z; a.face = sgn(v.x - a.x); clampX(a); fx('ghost', { e: a, x: a.x, y: 0, z: a.z, pose: a.sp, life: 22, tint: '#e8455a' }); } for (const q of fs) hurt(q, { dmg: 8, kx: 2, ky: 0, st: 20, fx: 'none', stop: 0, mark: 0 }, a, { force: 1, proj: 1 }); fx('stroke', { x: T.cx + vr(-120, 120), y: vr(20, 60), z: T.cz, ang: vr(-60, 60), len: 380, c: t % 12 ? INK : INKR, w: 6, bend: vr(-1, 1), life: 104 - t }); }
    if (t === 90) { G.tstop = 1; fx('flash', { c: '#ffffff', life: 14 }); snd('sheathe'); shake(16); }
  } },
  zhuling: { name: '回旋队友', desc: '你扔，我转，我还会回来', dur: 136, f(T, a, b, t, fs) {
    a.sp = t < 12 ? 'carry' : t < 116 ? 'throwP' : 'raise'; if (t === 1) { say(b, '等等，你别——'); a.face = T.face; } if (t === 12) snd('throw');
    if (t < 12) { b.x = a.x; b.z = a.z + .1; b.y = 74; b.sp = 'down'; }
    else if (t < 118) { const u = (t - 12) / 106, w = dsin(u * Math.PI * 3), far = T.face > 0 ? G.cam + VW - 40 : G.cam + 40; b.x = lerp(a.x, far, Math.abs(w)); b.z = clamp(a.z + dsin(u * TAU * 3) * 40, 4, ZMAX - 4); b.y = 18; b.sp = 'spin'; if (t % 2 === 0) fx('ghost', { e: b, x: b.x, y: 18, z: b.z, pose: 'roll', life: 9, tint: '#ffcf3e', rot: t * 40 }); if (t % 6 === 0) snd('swing'); T.h = T.h || {}; for (const v of fs) if (Math.abs(v.x - b.x) < 46 && Math.abs(v.z - b.z) < 44 && (T.h[v.id] || 0) < t) { T.h[v.id] = t + 9; th(v, 13, 1.5, 4.6, b, { fx: 'blunt' }); } }
    else { b.y = Math.max(0, 40 - (t - 118) * 3); b.x = a.x + T.face * 26; b.sp = t < 128 ? 'jumpD' : 'win'; if (t === 118) { b.face = T.face; snd('slam'); for (const v of fs) th(v, 26, 4, 7, a, { fx: 'blunt' }); shake(12); fx('ring', { x: a.x, z: a.z, r: 220, c: '#ffcf3e' }); say(b, '……下次换你。'); } }
  } },
  anybian: { name: '强行大结局', desc: '作者说：到此为止', dur: 118, f(T, a, b, t, fs) {
    a.sp = 'raise'; b.sp = t < 50 ? 'castU' : 'slam'; T.stamp = { y: t < 46 ? 230 : Math.max(0, 230 - (t - 46) * (t - 46) * 2), t }; if (t > 100) T.stamp.fade = (t - 100) / 18; if (t === 4) say(b, '编不下去了，结局吧！');
    if (t === 57) { shake(24); snd('boom'); snd('slam'); fx('ring', { x: T.cx, z: 44, r: 280, c: '#e8344a' }); fx('dust', { x: T.cx, z: 44, n: 40, w: 160 }); for (const v of fs) { if (v.d.tier === 0 && v.hp < v.maxhp * .75) convert(v, b, true); else th(v, 70, 3, 8, a, { fx: 'paper', stop: 10 }); } }
  } },
  same: { name: '撞衫', desc: '两个一样的人，双倍的尴尬', dur: 120, f(T, a, b, t, fs) { TEAM.lieling.f(T, a, b, t, fs); if (t === 2) { say(a, '你学我？'); say(b, '你学我？'); } } },
};

// ── 场景物件：贩卖机能打爆，自行车能踢飞，人能扣进篮筐 ──
const PROPD = { vend: { hp: 34, w: 21, h: 82, drop: ['soda', 'soda'] }, bin: { hp: 12, w: 11, h: 30, drop: ['noodle'] }, desk: { hp: 12, w: 19, h: 34 }, bike: { hp: 1, w: 28, h: 40, fly: 1 }, jar: { hp: 18, w: 15, h: 34, ink: 1 }, box: { hp: 16, w: 15, h: 30, drop: ['soda'] }, hoop: { hp: 1e9, w: 4, h: 0, fixed: 1 } };
function addProp(k, x, z) { G.props.push({ id: G.nid++, k, x, z, hp: PROPD[k].hp, sh: 0, d: PROPD[k] }); }
function hitProp(p, dmg, dir, own) {
  p.sh = 10; p.dir = dir; p.hp -= dmg; snd('hitB'); fx('hit', { x: p.x - dir * 6, y: p.d.h * .5, z: p.z + 1, hk: 'blunt', dir, c: '#ffe08a' });
  if (p.d.fly) { p.dead = 1; proj('prop', { x: p.x, y: 14, z: p.z, vx: dir * 9, vy: 2.6, face: dir, look: p.k, team: own ? own.team : 0, owner: own ? own.id : 0, ttl: 90, pierce: 1, grav: 1, hit: { dmg: 18, kx: 4, ky: 4.6, st: 24, fx: 'blunt', stop: 5, big: 1 } }); snd('throw'); return; }
  if (p.hp > 0) return; p.dead = 1; snd('crash'); shake(6); fx('debris', { x: p.x, z: p.z, n: 16, pk: p.k }); fx('dust', { x: p.x, z: p.z, n: 10 }); (p.d.drop || []).forEach((k, i) => dropItem(p.x + (i ? 16 : -8), p.z + 8, k));
  if (p.d.ink) { stain(p.x, p.z, 74, own && own.d.c); hitArea(own || players()[0], p.x, p.z, 62, 30, { dmg: 12, kx: 2, ky: 4.4, st: 22, fx: 'ink', stop: 3 }); fx('inkburst', { x: p.x, y: 20, z: p.z, n: 30 }); }
}
function hitProps(e, h, i) { for (const p of G.props) { const k = 'p' + p.id + i; if (p.dead || p.d.fixed || e.hs[k]) continue; const dx = (p.x - e.x) * e.face; if (dx >= h.x[0] * CH - p.d.w && dx <= h.x[1] * CH + p.d.w && Math.abs(p.z - e.z) <= h.z + 6 && e.y < p.d.h) { e.hs[k] = 1; hitProp(p, h.dmg, e.face, e); e.stop = Math.max(e.stop, 4); } } }
function updProps() {
  for (const p of G.props) { if (p.sh > 0) p.sh--; for (const e of G.ents) { if (e.st !== 'fly' && e.st !== 'thrown') continue; const near = Math.abs(e.x - p.x) < p.d.w + 6 && Math.abs(e.z - p.z) < 16;
    if (p.k === 'hoop') { if (e.team === 1 && !e.dead && !e.dunk && e.vy < 1 && e.y > 58 && e.y < 118 && Math.abs(e.x - p.x) < 20 && e.z < 44) { e.dunk = 1; p.sh = 14; e.x = p.x; e.vx = 0; e.vy = -7; G.bond = Math.min(100, G.bond + 12); fx('text', { x: p.x, y: 130, z: p.z, s: '两分！！', c: '#ffcf3e', big: 1 }); snd('bell'); hurt(e, { dmg: 36, kx: 0, ky: -8, st: 30, fx: 'blunt', big: 1, stop: 10 }, players()[0], { force: 1, proj: 1, dir: e.face }); } }
    else if (near && Math.abs(e.vx) > 3 && e.y < p.d.h && !p.d.fixed && !p.dead && e.team === 1 && !(e.pt > G.tick)) { e.pt = G.tick + 30; hitProp(p, 14, sgn(e.vx), players()[0]); if (!e.dead) hurt(e, { dmg: 10, kx: 1, ky: 3, st: 20, fx: 'blunt', stop: 4 }, players()[0], { force: 1, proj: 1, dir: sgn(e.vx) }); } } }
  if (G.props.some(p => p.dead)) G.props = G.props.filter(p => !p.dead);
}

// ── 一个人玩的时候，O 键是“作者插一句” ──
function narrate(e) {
  if (G.bond < 100) { tip(e, '作者还没想好', '#ff9ad5'); snd('no'); return false; } if (G.phase === 'ending') return false; G.bond = 0; G.teams++; tutEv('team'); snd('team'); fx('flash', { c: '#fff6e0', life: 12 }); const vs = foes(e).filter(onScreen), k = e.hp < e.maxhp * .35 ? 2 : Math.floor(rnd() * 3), T = 150;
  if (k === 0) { G.narr = { t: T, T, s: '（突然，天上掉下来一排课桌。）' }; for (let i = 0; i < 9; i++) { const v = vs[i % Math.max(1, vs.length)]; proj('drop', { x: v ? v.x + rr(-24, 24) : G.cam + 60 + i * 64, z: v ? clamp(v.z + rr(-10, 10), 4, ZMAX - 4) : 44, y: 260, vy: -9, team: 0, owner: e.id, ttl: 160, wait: 14 + i * 8, r: 34, look: 'desk', hit: { dmg: 22, kx: 2, ky: 5, st: 26, fx: 'blunt', stop: 4, big: 1 } }); } }
  else if (k === 1) { G.narr = { t: T, T, s: '（所有反派同时忘了自己的台词。）' }; for (const v of vs) { hurt(v, { dmg: 20, kx: 0, ky: 0, st: 20, fx: 'paper', stop: 6 }, e, { force: 1, proj: 1 }); if (alive(v) && v.d.tier < 3) { v.st = 'hurt'; v.mv = null; v.t = 0; v.hst = 130; v.broken = Math.max(v.broken, 130); } } }
  else { G.narr = { t: T, T, s: '（就在这时，外卖到了。）' }; e.hp = Math.min(e.maxhp, e.hp + e.maxhp * .25); dropItem(e.x + 20, e.z, 'noodle'); dropItem(e.x - 20, e.z, 'soda'); hitArea(e, e.x, e.z, 130, 60, { dmg: 16, kx: 6, ky: 5, st: 26, fx: 'boom', stop: 5, big: 1 }); }
  return true;
}

// ── 主循环 ──
function tick(masks) {
  G.tick++;
  if (G.over || G.result) { G.endT = (G.endT || 0) + 1; }
  for (const s of G.slots) { const e = byId(s.eid); ctlFeed(s.ctl, s.human ? masks[G.slots.filter(q => q.human).indexOf(s)] || 0 : (e && !G.cine && !G.pick ? botMask(s, e) : 0)); }
  if (G.fade) { updFade(); return; }
  if (G.pick) { updPick(); return; }
  if (G.cine) { if (--G.cine.t <= 0) G.cine = null; return; }
  if (G.intro) { G.time++; updIntro(); return; }
  if (G.slowmo > 0) { G.slowmo--; if (G.slowmo % 3) return; }
  G.time++;
  if (G.comboT > 0 && --G.comboT === 0) { if (G.combo >= 12) fx('combo', { n: G.combo }); G.combo = 0; }
  if (G.teamReq && --G.teamReq.t <= 0) G.teamReq = null;
  if (G.inkT > 0) G.inkT--; if (G.eraseFx > 0) G.eraseFx--;
  for (const s of G.slots) { if (s.erased && --s.erased.t <= 0) s.erased = null; if (s.home && --s.possT <= 0) endPossess(s); }
  for (const e of [...G.ents]) { if (e.sayT > 0) e.sayT--; if (!e.gone) updEnt(e); }
  separate();
  if (G.props.length) updProps(); updArms();
  for (const p of [...G.projs]) if (!p.dead) updProj(p);
  if (G.team) updTeam();
  if (G.tstop > 0) { G.tstop--; if (G.tstop === 0) resume(); }
  for (const it of G.items) { it.t++; if (it.y > 0 || it.vy > 0) { it.vy -= .4; it.y = Math.max(0, it.y + it.vy); if (it.y === 0) it.vy = 0; } if (it.t > 24) for (const e of players()) if (alive(e) && !e.away && Math.abs(e.x - it.x) < 22 && Math.abs(e.z - it.z) < 14 && e.y < 20 && !it.got) { const need = it.k === 'noodle' ? e.hp < e.maxhp : e.mp < 90; if (!need && it.t < 500 && G.slots.length > 1) continue; it.got = 1; if (it.k === 'noodle') { const v = Math.round(e.maxhp * .3); e.hp = Math.min(e.maxhp, e.hp + v); fx('num', { x: e.x, y: 66, z: e.z, v: '+' + v, c: '#7dff9a', big: 1 }); } else { e.mp = 100; e.ult = Math.min(100, e.ult + 15); fx('text', { x: e.x, y: HEAD, z: e.z, s: '灵感回满！', c: '#7fb2ff' }); } snd('eat'); } }
  G.items = G.items.filter(i => !i.got && i.t < 1200);
  G.stains = G.stains.filter(q => --q.t > 0);
  G.projs = G.projs.filter(p => !p.dead);
  if (G.ents.some(e => e.gone)) { for (const e of G.ents) if (e.gone) G.map.delete(e.id); G.ents = G.ents.filter(e => !e.gone); }
  updStage();
}
function resume() {
  snd('resume'); shake(8); const by = byId(G.tstopBy) || players()[0];
  for (const v of G.ents) if (v.team === 1 && v.stored > 0) { const d = v.stored * 1.1; v.stored = 0; const c = G.combo; hurt(v, { dmg: d, kx: 4, ky: 7, st: 40, fx: 'boom', stop: 10, big: 1 }, by, { dir: sgn(v.x - by.x) || 1, force: 1, proj: 1 }); fx('boom', { x: v.x, y: 28, z: v.z, r: 44, c: '#ffcf3e' }); G.combo = Math.max(c, G.combo); }
}
function separate() {
  const es = G.ents.filter(e => alive(e) && e.y <= 0 && (e.st === 'free' || e.st === 'hurt') && !e.away);
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j]; if (a.d.player && b.d.player) continue; if (a.team !== b.team && (a.d.player || b.d.player) && a.d.w + b.d.w < 26) continue;
    const r = (a.d.w + b.d.w) * .8, dx = b.x - a.x, dz = (b.z - a.z) * 1.6, d = hyp(dx, dz); if (d < r) { const k = (r - d) * .12, ux = d > .1 ? dx / d : 1, uz = d > .1 ? dz / d : (i % 2 ? 1 : -1); a.x -= ux * k; b.x += ux * k; a.z = clamp(a.z - uz * k * .6, 2, ZMAX - 2); b.z = clamp(b.z + uz * k * .6, 2, ZMAX - 2); }
  }
}
