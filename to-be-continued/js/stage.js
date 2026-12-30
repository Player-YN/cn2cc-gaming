'use strict';
// ───────── 关卡流程：教学 → 分段锁屏 → 波次 / 事件 → 三选一 → 下一段 ─────────
// 对白 [说话的人, 台词]。不在队里的人用“画外音”。人物按角色说话，不按 1P / 2P
const WORLDS = {
  school: {
    id: 'school', no: '宇宙 #1', name: '放学后', rule: '没有特殊规则。大概。', len: 1920, music: 'school', next: 'ink', wind: .14, door: 1610,
    open: [['zhu', '通关了！……怎么没人喊“再来一把”？'], ['ling', '四个手柄，四个人，刚好。'], ['man', '……以前也刚好吗？']],
    secs: [
      { x: 0, trig: 240, pick: 1, props: [['bin', 430, 8], ['bike', 560, 10]], after: [['zhu', '晚上关东煮，五份。'], ['ling', '我们四个人。'], ['zhu', '……我饭量大。']], waves: [[['thug', 3]], [['thug', 2], ['broom', 1]], [['fat', 1], ['thug', 1], ['broom', 1]]] },
      { x: 640, trig: 170, pick: 1, bell: 1, props: [['vend', 916, 6], ['hoop', 763, 3], ['bike', 1110, 8], ['desk', 1190, 60], ['bin', 1040, 5]], before: [['lie', '自动贩卖机？打它两下说不定掉饮料。']], waves: [[['broom', 2], ['chalk', 2]], [['thief', 1], ['thug', 2]], [['fat', 1], ['chalk', 2], ['thug', 2]]] },
      { x: 1280, trig: 170, pick: 1, boss: 'dean', props: [['desk', 1400, 64], ['desk', 1800, 20]], after: [['dean', '他那张假条，我批了八年。'], ['man', '……谁的假条？']], waves: [[['fat', 1], ['broom', 2, 'door'], ['thug', 2, 'door']], [['dean', 1], ['chalk', 1]]] },
    ],
  },
  ink: {
    id: 'ink', no: '宇宙 #47', name: '水墨江湖', rule: '这里只有黑白。打中敌人会溅出颜色，站在颜色里伤害 +25%。', len: 1920, music: 'ink', next: 'page', ink: 1, wind: .22,
    open: [['lie', '颜色呢？'], ['man', '这山是我八岁画的。我没跑，是没人接着往下写了。']],
    secs: [
      { x: 0, trig: 200, pick: 1, props: [['jar', 420, 10], ['jar', 590, 58]], waves: [[['ninja', 2], ['archer', 1]], [['shield', 2], ['archer', 2]], [['ninja', 2], ['shield', 1], ['archer', 1]]] },
      { x: 640, trig: 170, pick: 1, drip: 1, props: [['jar', 980, 8], ['jar', 1180, 62]], before: [['ling', '头顶那滴墨……是不是越来越大了？']], waves: [[['monk', 1], ['archer', 2]], { hold: 1500, max: 4, mix: ['ninja', 'archer', 'shield', 'ninja'] }, [['monk', 1], ['shield', 2], ['ninja', 1]]] },
      { x: 1280, trig: 170, pick: 1, boss: 'gen', props: [['jar', 1420, 66]], after: [['gen', '若见到他，告诉他……烂尾也行。'], ['ling', '每次想聊他，这章就掉下来。'], ['lie', '聊谁？'], ['ling', '……我忘了。']], waves: [[['shield', 1], ['ninja', 2], ['monk', 1]], [['gen', 1]]] },
    ],
  },
  page: {
    id: 'page', no: '最后一页', name: '全剧终。', rule: '……这个句号，是不是动了一下？', len: 640, music: 'boss', next: null, wind: .06,
    open: [['zhu', '就这？这就完了？'], ['man', '等等，那个句号……']], secs: [{ x: 0, trig: 0, boss: 'period', waves: [[['period', 1]]] }],
  },
  zero: {
    id: 'zero', no: '第 0 关', name: '未完成', rule: 'TODO：把这里做完（截止日期：八年前）', len: 640, music: 'zero', next: 'school', wire: 1, wind: .05,
    open: [['lie', '墙……是空心的？！'], ['ling', '这关根本没画完啊。']], secs: [{ x: 0, trig: 0, pick: 1, boss: 'stick', props: [['box', 180, 12], ['box', 470, 60]], waves: [[['wire', 4]], [['wire', 3], ['fat', 1]], [['stick', 1]]] }],
  },
  arena: { id: 'arena', no: '加更模式', name: '无限连载', rule: '编辑说：不许停。', len: 640, music: 'arena', open: [], secs: [{ x: 0, trig: 0, waves: [], props: [['vend', 90, 6], ['desk', 540, 60]] }], endless: 1, wind: .1 },
  gym: { id: 'gym', no: '练习场', name: '随便打', rule: '技能条、大招、默契全部无限。', len: 640, music: 'school', open: [], secs: [{ x: 0, trig: 0, waves: [], props: [['vend', 560, 8]] }], gym: 1, wind: .14 },
};
const talk = (...l) => { for (const [w, s] of l) G.talk.push({ w, s, t: 0 }); };

function loadWorld(id) {
  const W = WORLDS[id]; Object.assign(G, { world: W, worldId: id, sec: 0, wave: 0, queue: [], phase: 'walk', pt: 0, cam: 0, projs: [], items: [], stains: [], props: [], talk: [], said: {}, tstop: 0, team: null, wall: 0, wt: 0, edge: 0, rollcall: null, intro: null, stampT: 0, hold: 0, bellT: 0, T: null });
  if (G.fromZero && id === 'school') G.wall = -1;
  G.npc = W.endless || W.gym ? null : { x: id === 'school' ? 330 : id === 'page' ? -400 : -80, z: -5, t: 0, n: 0, said: 0 };
  for (const s of G.slots) endPossess(s);
  const keep = G.ents.filter(e => e.team === 0 && !e.dead); G.ents = keep; G.map = new Map(keep.map(e => [e.id, e]));
  G.slots.forEach((s, i) => {
    let e = byId(s.eid); if (!e) { e = spawn(s.char, 0, 0, 0, { slot: i }); s.eid = e.id; }
    Object.assign(e, { x: 96 - i * 40, z: 40 + i * 20, y: 0, vx: 0, vy: 0, vz: 0, face: 1, st: 'free', mv: null, inv: 60, save: null, hold: null, hist: null, stop: 0, hide: 0, sp: null, sc: 1, extra: 0 });
    e.hp = Math.max(e.hp, e.maxhp * .7); s.erased = null;
  });
  keep.filter(e => !e.d.player).forEach((e, i) => Object.assign(e, { x: 40 + i * 14, z: 20 + i * 14, y: 0, st: 'free', mv: null, held: 0 }));
  if (id === 'gym') for (let i = 0; i < 3; i++) spawn('dummy', 1, 340 + i * 70, 30 + i * 16, { entered: true, hx0: 340 + i * 70, look: i });
  for (const sec of W.secs) for (const [k, x, z] of sec.props || []) addProp(k, x, z); armPlace();
  if (!(G.fromZero && id === 'school')) talk(...W.open);
  if (W.endless) { G.phase = 'fight'; G.wave = -1; }
  if (typeof Snd !== 'undefined') Snd.music(W.music);
}

// ── 波次 ──
function endlessWave(n) {
  if (n % 5 === 4) return [[['dean', 'gen', 'stick'][Math.floor(n / 5) % 3], 1], ['ninja', 1 + Math.floor(n / 8)]];
  const out = [], pool = n < 3 ? ['thug', 'broom', 'chalk'] : n < 8 ? ['thug', 'broom', 'chalk', 'ninja', 'archer', 'wire', 'dot', 'shield'] : ['broom', 'ninja', 'archer', 'chalk', 'shield', 'dot'];
  let budget = 3 + Math.floor(n * .7); if (n > 1 && n % 3 === 2) { out.push([pick(['fat', 'monk']), 1 + Math.floor(n / 9)]); budget -= 2; } if (n % 4 === 3) out.push(['thief', 1]);
  while (budget > 0) { const c = Math.min(budget, 1 + Math.floor(rnd() * 3)); out.push([pick(pool), c]); budget -= c; } return out;
}
function startWave() {
  const W = G.world, sec = W.secs[G.sec], w = W.endless ? endlessWave(G.wave) : sec.waves[G.wave]; let n = 0;
  if (W.endless) G.banner = { t: 80, T: 80, small: 1, name: `第 ${G.wave + 1} 话` };
  if (w.hold) { G.hold = w.hold; G.banner = { t: 90, T: 90, small: 1, name: '守住这里！' }; return; }
  for (const [def, c, from] of w) for (let i = 0; i < c; i++) { G.queue.push({ def, d: 14 + n * 22, side: from === 'door' ? 0 : DEF[def].tier >= 2 ? 1 : (n % 3 === 2 ? -1 : 1) }); n++; }
}
function runQueue() {
  const w = G.world.secs[G.sec].waves[G.wave];
  if (G.hold > 0) { // 守住：撑到时间，剩下的人自己不打了
    G.hold--; if (G.hold % 34 === 0 && G.hold > 200 && G.ents.filter(e => e.team === 1 && alive(e)).length < w.max) G.queue.push({ def: pick(w.mix), d: 1, side: rnd() < .5 ? -1 : 1 });
    if (G.hold === 0) { G.queue = []; for (const e of G.ents) if (e.team === 1 && alive(e)) { shout(e, '不打了不打了！'); kill(e, null, true); } }
  }
  for (const q of G.queue) q.d--;
  const go = G.queue.filter(q => q.d <= 0); if (!go.length) return; G.queue = G.queue.filter(q => q.d > 0);
  for (const q of go) {
    const d = DEF[q.def], hpk = G.world.endless ? 1 + G.wave * .06 : 1;
    const e = spawn(q.def, 1, q.side > 0 ? G.cam + VW + 30 : q.side < 0 ? G.cam - 30 : G.world.door + rr(-20, 20), q.side ? rr(8, ZMAX - 8) : 4, { hpk, face: -q.side || -1 });
    if (!q.side) { e.entered = true; e.inv = 24; fx('dust', { x: e.x, z: e.z, n: 6 }); }
    if (q.def === 'period') Object.assign(e, { x: G.cam + 452, z: 40, y: 150, entered: true, st: 'air', inv: 60 });
    if (d.tier >= 2) { const seen = (G.met = G.met || {})[q.def]; G.met[q.def] = 1; G.intro = { t: 0, T: seen ? 84 : 156, id: e.id, x0: e.x }; snd('boss'); if (G.world.music !== 'zero') Snd.music({ gen: 'gen', period: 'period' }[q.def] || 'boss'); e.ai.wait = 60; e.inv = 100; }
    else if (d.say && rnd() < .4) shout(e, pick(d.say));
  }
}
// 战斗里同时最多一个敌人喊话，免得气泡糊成一片
function shout(e, s) { if (!G.ents.some(q => q !== e && q.sayT > 0)) say(e, s, 60); }

// ── Boss 登场：所有人停手，他走进来，亮个相 ──
const INTRO_POSE = { dean: ['m1w', 'point'], gen: ['g2w', 'plant'], stick: ['win', 'shout'] };
function updIntro() {
  const I = G.intro, e = byId(I.id); I.t++; if (!e) { G.intro = null; return; }
  for (const q of G.ents) if (q !== e && q.st === 'free') { q.vx = 0; q.moving = q.running = false; }
  if (e.def === 'period') { if (e.y > 0) { e.vy -= .5; e.y = Math.max(0, e.y + e.vy); if (e.y === 0) { shake(14); snd('slam'); fx('ring', { x: e.x, z: e.z, r: 130, c: '#15121e' }); fx('dust', { x: e.x, z: e.z, n: 20 }); } } e.st = e.y > 0 ? 'air' : 'free'; }
  else if (I.t <= 34) { e.x = lerp(I.x0, G.cam + VW - 170, I.t / 34); e.z = lerp(e.z, 44, .1); e.moving = true; e.st = 'free'; e.face = -1; e.entered = true; }
  else { e.moving = false; e.st = 'script'; e.sp = (INTRO_POSE[e.def] || INTRO_POSE.stick)[I.t < 58 ? 0 : 1]; }
  if (I.t === 58) { shake(7); snd('stampS'); fx('flash', { c: '#fff6e0', life: 7 }); } if (I.t === 100 && I.T > 100) snd('stampS');
  if (I.t > 62 && I.t < I.T - 12 && G.slots.some(s => s.human && s.ctl.now & ~s.ctl.prev & B.A)) I.t = I.T - 12;
  if (I.t >= I.T) { e.st = 'free'; e.sp = null; e.y = 0; e.vy = 0; e.inv = 0; G.intro = null; for (const s of G.slots) s.ctl.buf = {}; }
}

// ── 每帧 ──
function updStage() {
  const W = G.world, sec = W.secs[G.sec]; G.wt++; G.pt++;
  if (G.banner && --G.banner.t <= 0) G.banner = null; if (G.narr && --G.narr.t <= 0) G.narr = null;
  updTalk(); updNpc(); updEvents(sec);
  if (G.phase === 'ending') { updEnding(); return; }
  if (!G.over && players().every(e => !alive(e)) && players().every(e => e.st === 'ko')) { if (!rescue()) { G.over = 1; G.endT = 0; G.deaths++; snd('over'); } return; }
  if (G.over) return;
  // 镜头
  const lead = G.slots.filter(s => s.human).map(s => byId(s.eid)).filter(Boolean); const es = lead.length ? lead : G.slots.map(s => byId(s.eid)).filter(Boolean);
  const mid = es.reduce((a, e) => a + e.x, 0) / Math.max(1, es.length), mx = Math.max(...es.map(e => e.x));
  if (G.phase === 'walk') {
    const t = clamp(mid - VW * .42, 0, sec.x); if (t > G.cam) G.cam += Math.min(5, Math.max(.4, (t - G.cam) * .1)); if (G.cam > sec.x) G.cam = sec.x;
    if (W.gym) return;
    if (W.id === 'school' && G.sec === 0) hiddenWall();
    if (sec.before && !G.said[G.sec] && G.cam >= sec.x - 60) { G.said[G.sec] = 1; talk(...sec.before); }
    if (G.cam >= sec.x - 1 && (mx > sec.x + sec.trig || !sec.trig) && G.pt > (sec.trig ? 20 : 60) && (!G.talk.length || G.sec > 0)) {
      G.cam = sec.x; if (G.tut && W.id === 'school' && G.sec === 0) { startTut(); return; }
      G.phase = 'fight'; G.wave = 0; G.pt = 0; startWave();
    }
  } else if (G.phase === 'tut') updTut();
  else if (G.phase === 'fight') {
    runQueue(); if (G.intro) return; const left = G.ents.filter(e => e.team === 1 && alive(e)).length, nx = W.endless ? null : sec.waves[G.wave + 1];
    const soon = nx && !G.hold && left === 1 && !G.queue.length && G.pt > 300 && !nx.hold && !nx.some(w => DEF[w[0]].tier >= 2); // 剩一个就放下一波，不冷场
    if (!G.queue.length && G.pt > 30 && !G.hold && (!left || soon)) {
      if (W.endless) {
        if (G.wave >= 0) { Save.put({ endless: Math.max(Save.d.endless, G.wave + 1) }); G.mercy = 0; }
        if (G.wave >= 0 && G.wave % 2 === 1 && !G.gotPick) { G.gotPick = 1; openPick(); return; }
        G.gotPick = 0; G.wave++; G.pt = 0; startWave();
      } else if (++G.wave < sec.waves.length) { G.pt = 0; startWave(); } else { G.phase = 'clear'; G.pt = 0; G.mercy = 0; if (sec.boss) Snd.music(W.music); if (sec.after) talk(...sec.after); }
    }
  } else if (G.phase === 'clear') {
    if (G.pt === 70 && sec.pick) { openPick(); return; }
    if (G.pt > 82 && G.sec + 1 < W.secs.length) { G.sec++; G.phase = 'walk'; G.pt = 0; snd('go'); return; }
    if (G.pt > 82 && !G.talk.length) {
      if (W.id === 'zero') { if (!G.knowBian) { G.knowBian = 1; Save.put({ bian: true }); G.unlock = { t: 300, s: '解锁稀有角色：阿编', sub: '“我只管稿子，不写结局。写结局的那个，八年前搬走了。”' }; snd('unlock'); G.phase = 'hold'; G.pt = 0; } else { G.fromZero = 1; fadeTo('school'); } }
      else if (W.next && !G.stampT) G.stampT = 1;
    }
    if (G.stampT) { G.stampT++; if (G.stampT === 14) { snd('stamp'); shake(9); } if (G.stampT === 58) snd('pen'); if (G.stampT === 60 && W.id === 'school') talk(['man', '谁盖的？字还挺好看。']); if (G.stampT > 130 && !G.talk.length) { G.stampT = 0; G.phase = 'leave'; fadeTo(W.next); } }
  } else if (G.phase === 'hold') { if (G.pt > 240) { G.unlock = null; G.fromZero = 1; fadeTo('school'); } }
  if (G.unlock && --G.unlock.t <= 0) G.unlock = null;
}
function fadeTo(id) { if (G.fade) return; G.fade = { t: 0, to: id }; snd('page'); }
function updFade() { const f = G.fade; f.t++; if (f.t === 34) loadWorld(f.to); if (f.t >= 160) G.fade = null; }
const pressing = b => G.slots.some(s => s.human && isDown(s.ctl, b));
function updTalk() {
  const q = G.talk[0]; if (!q) return; if (!q.t) q.party = players().some(e => e.def === q.w);
  const n = q.s.length; if (q.t < n * 2 && q.t % 4 === 0) snd('type');
  q.t += pressing(B.A) && G.phase !== 'fight' ? 4 : 1; if (q.t > n * 2 + (G.phase === 'fight' ? 70 : 46)) G.talk.shift();
}

// ── 场景事件 ──
function updEvents(sec) {
  if (G.phase === 'fight' && sec.bell && !G.bellT && G.wave === 1 && G.pt === 420) { // 放学铃：全员愣一秒，然后跑得更快
    G.bellT = 1; snd('bell'); const vs = G.ents.filter(e => e.team === 1 && alive(e));
    for (const e of vs) if (e.d.tier < 2 && e.y <= 0 && e.st !== 'held') { e.st = 'hurt'; e.mv = null; e.t = 0; e.hst = 66; e.buff = 360; } if (vs[0]) say(vs[0], '放学了？！', 70); G.banner = { t: 80, T: 80, small: 1, name: '叮铃铃铃——' };
  }
  if (G.phase === 'fight' && sec.drip && G.time % 780 === 300) { const v = pick(players().filter(alive)) || players()[0]; proj('drop', { x: v.x, z: v.z, y: 280, vy: -8, team: 1, owner: 0, ttl: 150, wait: 70, r: 56, look: 'inkbig', hit: { dmg: 14, kx: 2, ky: 4, st: 26, fx: 'ink', stop: 4 } }); snd('tele'); }
  // 教导主任点名：被点到的人别动，一动就挨粉笔
  const r = G.rollcall; if (r) {
    const v = byId(r.id), o = byId(r.by); if (--r.t <= 0 || !v || !o || !alive(v) || !alive(o)) G.rollcall = null;
    else { if (r.t < 190 && r.t % 13 === 0 && hyp(v.x - r.x, v.z - r.z) > 1.1) proj('drop', { x: v.x + v.vx * 6, z: v.z, y: 240, vy: -9, team: o.team, owner: o.id, ttl: 80, wait: 16, r: 20, look: 'chalk', hit: { dmg: 7, kx: 1, ky: 3, st: 16, fx: 'punch', stop: 2 } }); r.x = v.x; r.z = v.z; }
  }
  // 句号：白边是真的会合拢
  const b = G.worldId === 'page' && G.phase === 'fight' ? G.ents.find(e => e.def === 'period') : null, want = b && b.hp < b.maxhp * .6 ? (1 - b.hp / (b.maxhp * .6)) * 74 : 0; G.edge = Math.max(0, G.edge + clamp(want - G.edge, -1.5, .25));
  if (G.edge > 8) for (const e of players()) if (alive(e) && e.inv <= 0 && e.st !== 'roll') { const l = e.x <= G.cam + 14 + G.edge, rt = e.x >= G.cam + VW - 14 - G.edge; if (l || rt) { hurt(e, { dmg: 6, kx: 4.5, ky: 3.4, st: 14, fx: 'paper', stop: 3 }, null, { dir: l ? 1 : -1 }); e.inv = Math.max(e.inv, 50); } }
}
// 每个世界都有的那个路人。他只是路过
const NPC_LINES = { school: [[1, '借过，搬个东西。']], ink: [[0, '……这山画得真好。'], [1, '挺远的地方。']], zero: [[0, '这儿以前……有五把椅子。']] };
function updNpc() {
  const n = G.npc; if (!n) return; n.t++; if (n.sayT > 0) n.sayT--;
  if (n.guard > 0) { n.guard--; return; } const near = players().find(e => alive(e) && Math.abs(e.x - n.x) < 80); if (!(n.sayT > 0 && near)) n.x += .42; if (n.cd > 0) n.cd--;
  const L = (NPC_LINES[G.worldId] || [])[n.said]; if (L && near && G.phase !== 'fight' && G.sec >= L[0]) { n.said++; n.say = L[1]; n.sayT = 150; }
  if (n.x > G.cam + VW + 60 && G.phase !== 'ending') n.x = G.cam - 70; if (n.x < G.cam - 80 && G.worldId !== 'page') n.x = G.cam - 60;
  if (!n.cd) for (const e of players()) if (e.st === 'move' && e.z < 14) { const h = M[e.mv].hit.find(h => e.mt >= h.a && e.mt <= h.b), dx = (n.x - e.x) * e.face; if (h && dx > -8 && dx < h.x[1] * CH + 8) { n.cd = 60; G.npcHits = (G.npcHits || 0) + 1; n.x += e.face * 12; n.say = ['我只是路过。', '……没事，习惯了。', '你们以前不打我的。'][Math.min(2, G.npcHits - 1)]; n.sayT = 110; snd('hit'); break; } }
}
// 一次都没打过他的话，最后一页他会替你挡一下
function npcSave(e) { if (G.npcHits || G.npcSaved || G.worldId !== 'page' || !G.npc) return false; G.npcSaved = 1; Object.assign(G.npc, { x: e.x + 4, z: e.z + 1, guard: 150, say: '借过。', sayT: 140 }); snd('parry'); shake(8); G.slowmo = 30; e.inv = 60; talk(['passer', '……我刚好路过。']); return true; }

// ── 教学：六步，全部动手 ──
const TUT = [
  { k: ['J', 'J', 'J', 'J'], s: '连着按，打满一套', ok: T => T.hits >= 4 }, { k: ['↑', '+', 'J'], s: '按住上再打，把他挑上天', ok: T => T.launch >= 1 },
  { k: ['↑', '+', 'J', '→', 'K', '→', 'J', 'J'], s: '挑飞以后跳起来，在空中接着打', ok: T => T.air >= 3 }, { k: ['I'], s: '他身上亮白边就是要出手，这时候按', ok: T => T.parry >= 1 || T.block >= 3 },
  { k: ['L'], s: '技能。配合 ↑ 或 ↓ 是另外两招', ok: T => T.skill >= 1 }, { k: ['O'], s: '默契满了，和搭档放个大的', ok: T => T.team >= 1 },
];
const tutEv = k => { if (G.T) G.T[k] = (G.T[k] || 0) + 1; };
function tutFoe() { const e = spawn('thug', 1, G.cam + VW - 40, 44, { entered: true, tut: 1 }); e.hp = e.maxhp = 200; e.ai.wait = 40; return e; }
function startTut() { G.phase = 'tut'; G.pt = 0; G.T = { i: 0, t: 0, ok: 0 }; shout(tutFoe(), '新来的？先陪我练练。'); }
function endTut() { const v = G.ents.find(e => e.tut && !e.dead); G.T = null; G.tut = 0; Save.put({ tut: true }); if (v) { v.tut = 0; v.hp = v.maxhp = v.d.hp; shout(v, '行，来真的！'); } G.phase = 'fight'; G.wave = 0; G.pt = 0; startWave(); }
function updTut() {
  const T = G.T, q = TUT[T.i]; let v = G.ents.find(e => e.tut && !e.dead); if (!v) v = tutFoe(); v.hp = v.maxhp; for (const e of players()) { e.hp = Math.max(e.hp, e.maxhp * .5); e.mp = 100; }
  if (T.ok > 0) { if (--T.ok === 0) { T.i++; T.t = 0; for (const k of ['hits', 'launch', 'air', 'parry', 'block', 'skill', 'team']) T[k] = 0; if (T.i >= TUT.length) endTut(); } return; }
  T.t++; if (T.i === 5) G.bond = 100; if (q.ok(T)) { T.ok = 40; snd('stampS'); }
}

// 极隐蔽入口：故事告诉你往右走，可左边的墙没画完……
function hiddenWall() {
  if (G.wall < 0) return;
  const e = G.slots.filter(s => s.human).map(s => ({ e: byId(s.eid), c: s.ctl })).find(q => q.e && q.e.x <= G.cam + 16 && isDown(q.c, B.L));
  if (!e) { if (G.wall > 0 && G.tick % 3 === 0) G.wall--; return; }
  G.wall++; G.talk.length = 0;
  if (G.wall === 40) { say(e.e, '嗯？这墙是软的。'); snd('crack'); }
  if (G.wall === 90 || G.wall === 140) { snd('crack'); shake(5); }
  if (G.wall === 185) { snd('boom'); shake(16); fx('flash', { c: '#ffffff', life: 24 }); G.wall = -1; fadeTo('zero'); }
}

// ── 三选一：一张进攻、一张保命、一张改玩法 ──
function openPick() {
  const lim = { djump: 1, decoy: 2, float: 1, comic: 3, danmu: 3 }, ok = k => !(lim[k] && has(k) >= lim[k]) && !(k === 'bond' && G.slots.length < 2), opts = [];
  for (const g of ['atk', 'live', 'fun']) { const pool = Object.keys(UPG).filter(k => UPG[k][2] === g && ok(k)); if (pool.length) opts.push(pick(pool)); }
  const rest = Object.keys(UPG).filter(k => ok(k) && !opts.includes(k)); while (opts.length < 3 && rest.length) opts.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
  G.pick = { opts, sel: 1, t: 0, done: 0 }; snd('pick');
}
function updPick() {
  const p = G.pick; p.t++; if (p.done) { if (++p.done > 24) choosePick(p.sel); return; }
  const hs = G.slots.filter(s => s.human); let ok = !hs.length && p.t > 30;
  for (const s of hs) { const nw = s.ctl.now & ~s.ctl.prev; if (nw & B.L) { p.sel = (p.sel + 2) % 3; p.mv = p.t; snd('ui'); } if (nw & B.R) { p.sel = (p.sel + 1) % 3; p.mv = p.t; snd('ui'); } if (nw & B.A && p.t > 24) ok = true; }
  if (ok) { p.done = 1; snd('stampS'); }
}
function choosePick(i) {
  const k = G.pick.opts[i]; G.up[k] = has(k) + 1; G.picks.push(k); G.pick = null; snd('unlock'); if (G.phase === 'clear') G.pt = 81;
  if (k === 'heart') for (const e of players()) { e.maxhp += 35; e.hp = e.maxhp; if (e.st === 'ko') { e.st = 'up'; e.t = 0; e.inv = 90; e.koT = 0; } }
  for (const e of players()) if (alive(e)) { e.hp = Math.min(e.maxhp, e.hp + e.maxhp * .2); }
  for (const s of G.slots) s.ctl.buf = {};
}

// ── 结局：补一刀，还是伸出手 ──
const END_AT = 470; // 他把话说完之前，按什么都不算
function beginEnding(v) {
  G.phase = 'ending'; G.end = { t: 0, id: v.id, kind: '', hold: 0 }; G.tstop = 0; G.queue = []; G.talk = []; G.slowmo = 60; G.projs = []; shake(16); snd('break'); Snd.music('quiet');
  for (const e of G.ents) if (e.team === 1 && e !== v && alive(e)) kill(e, null, true); for (const s of G.slots) s.ctl.buf = {};
}
function updEnding() {
  const E = G.end, v = byId(E.id); E.t++;
  if (E.kind) {
    E.k++;
    if (E.kind === 'true') { if (E.k === 40) say(v, '……我能玩 5P 吗？', 190); if (E.k === 200) { G.npc = { x: v.x - 60, z: v.z + 4, t: 0, box: 1, guard: 9999 }; snd('land'); } if (E.k === 330) { G.result = { kind: 'true' }; finish(); } }
    else { if (E.k === 1) G.npc = { x: G.cam + 120, z: 30, t: 0, n: 0, said: 9, cd: 9999 }; if (E.k === 230) { G.result = { kind: 'normal' }; finish(); } }
    return;
  }
  if (E.t === 50) say(v, '……行吧，你们赢了。', 130); if (E.t === 200) say(v, '反正手柄只有四个。', 100); if (E.t === 310) say(v, '你们玩，我看着就好。', 120); if (E.t === 440) { talk(['zhu', '……丸子？']); E.name = 1; }
  if (E.t < END_AT) return; let hold = 0;
  for (const s of G.slots) {
    const e = byId(s.eid); if (!s.human || !e) continue; const near = Math.abs(e.x - v.x) < 90 && Math.abs(e.z - v.z) < 40;
    if (near && take(s.ctl, B.T)) { E.kind = 'true'; E.k = 0; snd('team'); Snd.music('true'); fx('ring', { x: v.x, z: v.z, r: 120, c: '#ffcf3e' }); e.st = 'script'; e.sp = 'cast'; e.face = sgn(v.x - e.x); say(e, '那就买第五个。'); return; }
    if (near && isDown(s.ctl, B.A)) { hold = 1; e.face = sgn(v.x - e.x); if (++E.hold >= 45) { E.kind = 'normal'; E.k = 0; startMove(e, e.d.chain[e.d.chain.length - 1]); v.dead = true; v.st = 'fly'; v.vy = 9; v.vx = e.face * 6; v.y = 1; snd('boom'); Snd.music('none'); shake(20); fx('flash', { c: '#ffffff', life: 20 }); return; } }
  }
  if (!hold) E.hold = Math.max(0, E.hold - 2);
}
function finish() { G.endT = 0; Save.put({ clear: true, bian: true, trueEnd: Save.d.trueEnd || G.result.kind === 'true', best: Math.max(Save.d.best, G.maxCombo) }); snd('unlock'); }

// 没有搭档的时候，作者每个世界救你一次
function rescue() {
  G.saved = G.saved || {}; if (G.slots.length > 1 || G.world.endless || G.world.gym || G.saved[G.worldId]) return false; G.saved[G.worldId] = 1; const e = players()[0];
  Object.assign(e, { st: 'up', t: 0, hp: e.maxhp * .45, inv: 130, koT: 0 }); G.narr = { t: 150, T: 150, s: '（不行，这段重写。）' }; snd('erase'); fx('flash', { c: '#ffffff', life: 22 }); hitArea(e, e.x, e.z, 150, 60, { dmg: 10, kx: 6, ky: 5, st: 30, fx: 'paper', stop: 4 }); return true;
}
// 倒下后重来：从当前这一波开头
const DEATH_NOTE = ['主角死在这里？太草率，重写。', '读者会骂的。再来一版。', '这段打斗我不满意，重画。', '……行吧，给你开个后门。'];
function retry() {
  if (G.world.gym) { loadWorld('gym'); return; }
  const died = G.over, sec = G.sec, cam = G.world.secs[sec].x, fighting = died && G.phase === 'fight';
  Object.assign(G, { over: 0, endT: 0, combo: 0, queue: [], projs: [], tstop: 0, team: null, rollcall: null, intro: null, hold: 0, edge: 0, talk: [], T: null, phase: 'walk', pt: 0 }); armPlace();
  for (const s of G.slots) { endPossess(s); s.erased = null; s.ctl.buf = {}; }
  G.ents = G.ents.filter(e => e.team === 0 && !e.dead); G.map = new Map(G.ents.map(e => [e.id, e]));
  G.cam = cam; G.slots.forEach((s, i) => Object.assign(byId(s.eid), { x: cam + 90 - i * 34, z: 40 + i * 18, y: 0, vx: 0, vy: 0, st: 'free', mv: null, inv: 90, koT: 0, mp: 70, ult: 30, stop: 0, hold: null, extra: 0, sc: 1, away: 0, sp: null }));
  for (const e of players()) e.hp = e.maxhp * (died ? .85 : 1);
  if (died && G.deaths > 2) G.mercy = Math.min(4, (G.mercy || 0) + 1);
  if (died) G.narr = { t: 170, T: 170, s: DEATH_NOTE[Math.min(3, G.deaths - 1)] + (G.mercy ? `　伤害 +${G.mercy * 15}%` : ''), red: 1 };
  if (G.world.endless) { G.phase = 'fight'; G.wave = Math.max(-1, G.wave - 1); G.gotPick = 1; } else { if (fighting) { G.phase = 'fight'; startWave(); } Snd.music(G.world.music); }
}
