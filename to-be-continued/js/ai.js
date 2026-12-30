'use strict';
// ───────── 敌人 AI（收服后的手下也用它）与 队友 AI ─────────
function foeAI(e) {
  const a = e.ai, d = e.d; e.moving = false; e.running = false;
  if (d.dummy) { e.vx = 0; if (e.dmgT > 0 && --e.dmgT === 0) e.dmgSum = 0; if (Math.abs(e.x - e.hx0) > 4 && e.t > 50) e.x += clamp(e.hx0 - e.x, -1.5, 1.5); return; }
  if (G.team && e.team === 1) { e.vx = 0; return; }
  if (e.team === 1 && (G.phase === 'intro' || G.over)) { e.vx = 0; return; }
  let v = byId(a.tgt);
  if (!alive(v) || v.team === e.team || G.tick % 50 === e.id % 50) {
    let bd = 1e9; v = null;
    for (const q of foes(e)) { if (q.st === 'script') continue; const r = Math.abs(q.x - e.x) + Math.abs(q.z - e.z) + (q.away ? 60 : 0) + (q.d.player ? 0 : 30) + (e.team === 1 && G.ents.filter(z => z.team === 1 && z.ai.tgt === q.id).length * 24); if (r < bd) { bd = r; v = q; } }
    a.tgt = v ? v.id : 0;
  }
  if (d.thief && e.team === 1) { thiefAI(e); return; }
  const sp = d.spd * (e.buff > 0 ? 1.4 : 1) * (e.team === 0 ? 1.3 : 1);
  if (!v) { // 没有目标：手下跟着主人
    const o = byId(e.owner) || players()[0]; if (e.team === 0 && o) walkTo(e, o.x - o.face * (40 + (e.id % 3) * 22), o.z + ((e.id % 5) - 2) * 9, sp, o.face); else e.vx = 0; return;
  }
  if (armSeek(e, v, sp)) return;
  const dx = v.x - e.x, adx = Math.abs(dx), dz = v.z - e.z; if (e.st === 'free') e.face = sgn(dx || 1);
  if (a.wait > 0) a.wait -= e.buff > 0 ? 2 : 1;
  let role = -1; if (e.team === 1 && d.tier < 2 && !d.shy) {
    role = G.ents.filter(q => q.team === 1 && alive(q) && q.d.tier < 2 && !q.d.shy && !q.d.thief && q.ai.tgt === v.id && (q === e || q.st === 'free' || q.st === 'move')).indexOf(e);
    if (v.d.player && v.row >= 6 && G.tick - v.rowT < 40 && adx < 150 && G.tick - (e.hitT ?? -999) > 80 && G.tick > (G.gutsT || 0)) { G.gutsT = G.tick + 210 - G.diff * 45; v.row = 2; a.wait = 0; e.guts = 1; if (d.say) shout(e, pick(['看这边！', '放开他！', '当我不存在？'])); } // 只顾着打一个？旁边的人会扑上来，还不怕疼
    if (role > 1 + (G.diff > 1) && !e.guts && a.wait < 28) a.wait = 28;
  }
  if (G.diff === 2 && e.team === 1 && d.tier === 0 && !d.shy && v.st === 'move' && v.mt < 5 && adx < 80 && Math.abs(dz) < 16 && rnd() < .07) { e.st = 'block'; e.t = 0; e.vx = 0; e.pw = 0; return; }
  const busy = e.team === 1 ? G.ents.filter(q => q.team === 1 && q !== e && q.st === 'move' && M[q.mv].tele).length : 0;
  const tok = DIFF[G.diff].tok + (G.slots.length > 1 ? 1 : 0);
  if (a.wait <= 0 && onScreen(e) && e.x > G.cam + 10 && e.x < G.cam + VW - 10 && (busy < tok || d.tier >= 2)) {
    const c = (e.arm ? armMoves(e) : d.ai).filter(m => adx >= m.r[0] - v.d.w && adx <= m.r[1] + v.d.w * .6 && Math.abs(dz) <= (m.dz || 11) && !(e.cds[m.m] > 0) && (!m.below || e.hp / e.maxhp < m.below) && v.y < 70);
    if (c.length) {
      let w = c.reduce((s, m) => s + m.w, 0) * rnd(), m = c[0]; for (const q of c) { w -= q.w; if (w <= 0) { m = q; break; } }
      e.cds[m.m] = M[m.m].cd || m.cd || 0; startMove(e, m.m); return;
    }
  }
  // 走位：等待时在外圈游走，出手前贴近
  const near = e.arm ? armPref(e) : d.pref, ready = a.wait < 26, pref = ready ? near : near + 34 + (e.id % 4) * 12;
  if (G.tick % 90 === e.id % 90) { a.oz = rr(-30, 30); if (rnd() < .25) a.side = -a.side; }
  let side = d.shy || d.tier >= 1 ? -sgn(dx) : (adx < 26 ? a.side : -sgn(dx)); if (d.shy && adx < 90 && ready) side = -sgn(dx);
  if (role === 0 || role === 1) { if (!a.sd || G.tick % 40 === e.id % 40) a.sd = role ? -v.face : v.face; side = a.sd; }
  let tx = v.x + side * pref, tz = v.z + (ready ? 0 : a.oz); if (role >= 0 && sgn(e.x - v.x) !== side && adx < pref + 12) tz = v.z + (a.oz >= 0 ? 26 : -26); // 绕过去，不从人身上穿
  if (tx < G.cam + 20) tx = d.shy ? G.cam + 24 : v.x + pref; if (tx > G.cam + VW - 20) tx = d.shy ? G.cam + VW - 24 : v.x - pref;
  walkTo(e, tx, tz, sp * (ready ? 1 : .8), sgn(dx || 1));
  if (rnd() < .0009 && d.say && e.team === 1) say(e, pick(d.say));
}
// 偷剧本的人：摸一下就偷走你一半大招，然后满场跑，12 秒后溜走
function thiefAI(e) {
  const a = e.ai, sp = e.d.spd * (e.buff > 0 ? 1.3 : 1); a.t = (a.t || 0) + 1;
  if (!e.loot) {
    const v = players().filter(p => alive(p) && !p.away).sort((p, q) => Math.abs(p.x - e.x) - Math.abs(q.x - e.x))[0]; if (!v) { e.vx = 0; return; } walkTo(e, v.x, v.z, sp, sgn(v.x - e.x)); e.running = e.moving;
    if (Math.abs(v.x - e.x) < 22 && Math.abs(v.z - e.z) < 11 && v.y < 6 && v.inv <= 0 && v.st !== 'block' && v.st !== 'script') { e.loot = Math.max(15, v.ult * .5); v.ult = Math.max(0, v.ult - e.loot); e.from = v.id; a.t = 0; snd('grab'); shout(e, '稿子到手！'); fx('text', { x: v.x, y: HEAD, z: v.z, s: '大招被偷了！打他！', c: '#ff8a94' }); }
    return;
  }
  if (a.t > 720) { e.leave = 1; a.dir = a.dir || (e.x > G.cam + VW / 2 ? 1 : -1); e.vx = a.dir * sp * 1.1; e.face = a.dir; e.moving = e.running = true; if (e.x < G.cam - 50 || e.x > G.cam + VW + 50) e.gone = true; return; }
  if (a.t % 75 === 1) { const m = players().reduce((s, p) => s + p.x, 0) / Math.max(1, players().length); a.fx = m > G.cam + VW / 2 ? G.cam + rr(40, 150) : G.cam + VW - rr(40, 150); a.fz = rr(8, ZMAX - 8); }
  walkTo(e, a.fx, a.fz, sp, 0); if (e.vx) e.face = sgn(e.vx); e.running = e.moving;
}
function walkTo(e, x, z, sp, face) {
  const dx = x - e.x, dz = z - e.z; e.vx = Math.abs(dx) > 5 ? clamp(dx, -sp, sp) : 0; const vz = Math.abs(dz) > 3 ? clamp(dz, -sp * .62, sp * .62) : 0; e.z = clamp(e.z + vz, 2, ZMAX - 2);
  e.moving = !!(e.vx || vz); if (e.moving) e.walk += .13 + sp * .04; if (face) e.face = face;
}
function aiAfter(e, m) {
  const d = e.d, n = d.combo && d.combo[m.id];
  if (n && rnd() < .72) { const v = byId(e.ai.tgt); if (alive(v) && Math.abs(v.x - e.x) < 110 && Math.abs(v.z - e.z) < 20) { e.face = sgn(v.x - e.x); startMove(e, n, 1); return; } }
  const w = d.wait || [50, 100], rage = d.tier >= 2 && e.hp < e.maxhp * .5 ? .6 : 1; e.ai.wait = rr(w[0], w[1]) * rage * (e.team === 0 ? .7 : 1) * [1.35, 1, .7][G.diff];
}

// ── 队友 AI：产生的是“按键”，和真人走同一条路 ──
const BOTSK = {
  lie: [['d', 60, (n, dx) => n >= 3 && dx > 40 && dx < 190], ['u', 40, (n, dx) => dx > 110], ['n', 40, (n, dx) => dx > 50 && dx < 300]],
  man: [['d', 90, (n, dx, v, e) => G.ents.some(q => q.team !== e.team && q.marks >= 5)], ['n', 50, (n, dx) => dx > 60 && dx < 260], ['u', 25, (n, dx) => dx < 44]],
  zhu: [['d', 50, (n, dx) => n >= 2 && dx < 100], ['n', 60, (n, dx) => dx < 50], ['u', 30, (n, dx) => dx > 90 && dx < 200]],
  ling: [['n', 50, (n, dx) => n >= 2 && dx > 50 && dx < 170], ['d', 50, (n, dx) => dx < 70], ['u', 60, (n, dx, v, e) => e.save && e.hp < e.save.hp - 30]],
  bian: [['n', 90, (n, dx, v) => dx < 240 && v.hp / v.maxhp < CONV[v.d.tier] && !v.d.last], ['d', 40, () => minionsOf(0).length === 0 || minionsOf(0).length > 1]],
};
function botMask(s, e) {
  const b = s.bot, prev = s.ctl.now; let m = 0; const press = k => { if (!(prev & k)) m |= k; };
  if (!alive(e) || e.away) return 0;
  const go = (x, z, r = 6) => { if (x - e.x > r) m |= B.R; else if (e.x - x > r) m |= B.L; if (z - e.z > 4) m |= B.D; else if (e.z - z > 4) m |= B.U; };
  if (e.hold) { const v = nearest(e, 600, { any: 1 }); if (v && (v.x - e.x) * e.face < 0) m |= v.x > e.x ? B.R : B.L; if (G.tick % 20 === 0) press(B.A); return m; }
  const ko = players().find(q => q.st === 'ko'), hs = G.slots.find(q => q.human), hum = hs && byId(hs.eid);
  const fs = foes(e).filter(onScreen); let v = byId(b.tgt);
  if (!alive(v) || v.team === e.team || G.tick % 80 === 0) { v = null; let bd = 1e9; const hv = hum && G.tick - (hum.rowT || -99) < 90 ? hum.lastV : 0; for (const q of fs) { const r = Math.abs(q.x - e.x) + Math.abs(q.z - e.z) * 1.3 - (q.st === 'fly' ? 30 : 0) + (q.id === hv && q.d.tier < 2 ? 120 : 0) - (q.loot ? 90 : 0); if (r < bd) { bd = r; v = q; } } b.tgt = v ? v.id : 0; }
  const aside = hs && G.phase === 'tut' && G.T && (G.T.i < 5 || G.T.ok > 0); if (aside) v = null; // 教学时让玩家自己练
  const close = !aside && fs.find(q => q.st === 'move' && M[q.mv].tele && M[q.mv].hit[0] && q.mt > M[q.mv].hit[0].a - 7 && q.mt < M[q.mv].hit[0].b && Math.abs(q.x - e.x) < 72 && Math.abs(q.z - e.z) < 18);
  if (close && e.st === 'free' && rnd() < .12) { m |= rnd() < .5 ? B.U : B.D; m |= close.x > e.x ? B.L : B.R; press(B.G); return m; }
  if (ko && ko !== e && (fs.length < 5 || Math.abs(ko.x - e.x) < 60)) { if (Math.abs(ko.x - e.x) > 20 || Math.abs(ko.z - e.z) > 10) go(ko.x, ko.z, 12); return m; }
  if (!v) {
    const h = G.slots.find(q => q.human), l = h && byId(h.eid); const it = G.items.find(i => Math.abs(i.x - e.x) < 200 && ((i.k === 'noodle' && e.hp < e.maxhp * .6 && (!l || l.hp > l.maxhp * .7))));
    if (it) go(it.x, it.z, 4); else if (l && l !== e) { if (Math.abs(l.x - e.x) > 70 || Math.abs(l.z - e.z) > 34) go(l.x - 44 * l.face, l.z + 14, 20); } else if (G.phase === 'walk') m |= B.R;
    return m;
  }
  const dx = v.x - e.x, adx = Math.abs(dx), dz = v.z - e.z, near = fs.filter(q => Math.abs(q.x - e.x) < 130).length, reach = e.arm ? Math.min(66, armReach(e) - 4) : e.d.id === 'man' ? 56 : e.d.id === 'bian' ? 52 : 42, am = armBot(e, b, v, prev); if (am >= 0) return am;
  if (e.st === 'air' || (e.st === 'move' && e.y > 1)) { if (v.y > 10 && adx < 60 && G.tick % 6 === 0) press(B.A); if (dx > 14) m |= B.R; if (dx < -14) m |= B.L; return m; }
  if (e.st === 'move') {
    if (G.tick % 7 === 0 && adx < 88 && Math.abs(dz) < 20) { if (v.st === 'fly' && v.y > 26 && M[e.mv].launch) press(B.J); else { if (rnd() < .13) m |= B.U; press(B.A); } }
    if (dx > 0) m |= B.R; else m |= B.L; if (m & B.U) m &= ~(B.L | B.R); return m;
  }
  if (e.ult >= 100 && (near >= 3 || (v.d.tier >= 2 && v.hp > 120)) && G.tick % 40 === 0) press(B.X);
  if (--b.sk <= 0) {
    b.sk = 26 + rnd() * 40; const l = (BOTSK[e.def] || []).filter(q => !(e.cds[e.d.skills[q[0]]] > 0) && (M[e.d.skills[q[0]]].cost || 0) <= e.mp && Math.abs(dz) < 44 && q[2](near, adx, v, e));
    if (l.length && rnd() * 100 < l[0][1] + 25) { const k = l[0][0]; if (k === 'u') m |= B.U; if (k === 'd') m |= B.D; if (k === 'n') m |= dx > 0 ? B.R : B.L; press(B.S); return m; }
  }
  const side = hum && hum !== e && Math.abs(hum.x - v.x) < 90 ? (hum.x < v.x ? 1 : -1) : dx > 0 ? -1 : 1, cross = sgn(e.x - v.x) !== side; if (cross && adx < reach + 24) go(v.x + side * reach, v.z + (e.z > v.z ? 22 : -22), 5); else if (adx > reach || Math.abs(dz) > 9) go(v.x + side * (reach - 8), v.z, 5);
  else { if (sgn(dx) !== e.face) m |= dx > 0 ? B.R : B.L; if (G.tick % 9 === 0 && v.st !== 'down' && v.st !== 'up') press(B.A); }
  return m;
}
