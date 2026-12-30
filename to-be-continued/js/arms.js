'use strict';
// ───────── 捡武器 / 扔东西（战斗逻辑；样子在 armsart.js）─────────
// 一件武器 = ARMS 里一行数据 + armsart.js 里一个外观。动作只有四类，谁拿起来都用同一套。
// 状态只有三处，都能打包：地上的 G.arms、手里的 e.arm、飞着的 G.projs（k = 'arm'）
//
// 空出手的规则（只有一条）：不是武器的招——技能、挑空、冲刺、空中招、抓人、大招、合体——一律先把武器背到背后，
// 打完自动回到手里，不掉、不耗耐久。脱手只看结果：被打飞、倒地、破防、被弹反。

// 空手的人才能捡。新角色空手的话，在这里加一个名字
const BARE = { lie: 1, zhu: 1, thug: 1, chalk: 1, fat: 1, monk: 1, wire: 1, stick: 1 };

// ── 四类动作：轻 / 长 / 重 / 只能扔 ──
const ARMCLS = {
  light: { chain: ['armL1', 'armL2', 'armL3'], dash: 'armL3', pref: 40 },
  long: { chain: ['armP1', 'armP2', 'armP3'], dash: 'armP1', pref: 56 },
  heavy: { chain: ['armH1', 'armH2'], dash: 'armH2', pref: 42 },
  toss: { chain: [], pref: 130 },
};
// ── 六种飞法。mv 用哪个扔的动作，v 初速，up 上抛，g 重力，r 敌人多远会扔 ──
const ARMFLY = {
  dart: { mv: 'armT1', v: 11, up: .8, g: .06, ttl: 74, dmg: 15, kx: 3.4, ky: 0, r: [100, 330] },               // 直飞，一路穿过去
  spin: { mv: 'armT2', v: 8.4, up: 3, g: .3, ttl: 90, dmg: 20, kx: 3.4, ky: 4.2, big: 1, r: [80, 240] },       // 打着转砸过去，弹开落地
  bounce: { mv: 'armT2', v: 7.6, up: 3.4, g: .36, ttl: 260, dmg: 11, kx: 1.4, ky: 0, r: [60, 260] },           // 在人和地之间弹来弹去
  boom: { mv: 'armT3', v: 10.4, up: 0, g: 0, ttl: 260, dmg: 12, kx: 1.2, ky: 0, r: [70, 230] },                // 飞出去再回到手里
  shatter: { mv: 'armT2', v: 6.6, up: 4.6, g: .34, ttl: 120, dmg: 18, kx: 2.4, ky: 4, big: 1, r: [70, 250] },  // 落地碎开，留一滩
  slide: { mv: 'armT4', v: 9.6, up: 0, g: 0, ttl: 120, dmg: 13, kx: 1.6, ky: 3.6, r: [70, 280] },              // 贴着地滑，绊倒一排
};

// ── 武器表 ──
// cls 动作类别 | n 耐久 | dmg 伤害倍率 | rng 多打多远 | wz 多扫多宽 | kx 击退倍率 | fx 命中火花 | wt 重量（脱手时掉多远）
// fly 怎么飞（k 飞法，其余覆盖 ARMFLY）| tc 扔一次耗几点 | on 命中效果 | bye 用坏时说什么
const ARMS = {
  broom: { n: 12, name: '竹扫帚', cls: 'long', dmg: 1, rng: 2, wz: 4, kx: 1.5, fx: 'blunt', wt: 1, fly: { k: 'spin', dmg: 15, kx: 5 }, tc: 2, bye: '扫帚秃了' },
  stool: { n: 8, name: '折凳', cls: 'heavy', dmg: 1.05, rng: 0, fx: 'blunt', wt: 1.5, fly: { k: 'spin', dmg: 24 }, tc: 2, bye: '折凳散架了' },
  bag: { n: 10, name: '书包', cls: 'light', dmg: 1.05, rng: 4, kx: 1.3, fx: 'paper', wt: 1.2, fly: { k: 'spin', v: 7.4, up: 3.8, dmg: 14, spill: 1 }, tc: 3, on: 'paper', drop: 'noodle', bye: '便当掉出来了！' },
  ball: { n: 6, name: '篮球', cls: 'toss', dmg: 1, fx: 'punch', wt: .6, fly: { k: 'bounce' }, tc: 1, bye: '气漏光了' },
  bamboo: { n: 12, name: '竹竿', cls: 'long', dmg: .92, rng: 14, wz: -2, fx: 'slash', wt: 1, fly: { k: 'dart' }, tc: 2, bye: '竹竿劈了' },
  jar: { n: 1, name: '墨坛', cls: 'toss', dmg: 1, fx: 'ink', wt: 1.6, fly: { k: 'shatter' }, tc: 1, bye: '' },
  hat: { n: 9, name: '斗笠', cls: 'light', dmg: .92, rng: 0, wz: 6, fx: 'slash', wt: .5, fly: { k: 'boom', dmg: 7, hover: 26, every: 8 }, tc: 1, bye: '斗笠散了' },
  cube: { n: 9, name: '贴图丢失', cls: 'light', dmg: 1.1, rng: 2, fx: 'boom', wt: 1, morph: 1, fly: { k: 'boom' }, tc: 2, bye: 'Error 404' },
  eraser: { n: 11, name: '橡皮', cls: 'light', dmg: 1, rng: 2, wz: 4, fx: 'paper', wt: 1, erase: 1, fly: { k: 'slide' }, tc: 2, bye: '橡皮用完了' },
  comma: { n: 11, name: '逗号', cls: 'light', dmg: 1.05, rng: 6, fx: 'ink', wt: 1, fly: { k: 'boom', dmg: 14, v: 11.4 }, tc: 1, on: 'pause', vs: 'period', bye: '还没完，' },
};
const MORPH = ['broom', 'stool', 'bag', 'bamboo', 'hat', 'eraser', 'comma'], MORPHFLY = ['dart', 'spin', 'bounce', 'boom', 'slide'];

// ── 摆在哪：[武器, x, z]，按段写。没东西可捡太久，会从天上再掉一件 ──
const ARMPUT = {
  school: [[['bag', 372, 60], ['broom', 548, 22]], [['ball', 838, 30], ['stool', 1010, 66]], [['stool', 1462, 28], ['ball', 1580, 66], ['broom', 1720, 24]]],
  ink: [[['bamboo', 330, 34], ['jar', 506, 70]], [['hat', 846, 36], ['jar', 1090, 18], ['bamboo', 1130, 70]], [['hat', 1470, 30], ['jar', 1580, 68], ['bamboo', 1740, 20]]],
  page: [[['eraser', 210, 62], ['comma', 330, 20]]],
  zero: [[['cube', 256, 32], ['cube', 420, 72]]],
  arena: [[['stool', 200, 66], ['ball', 440, 26]]],
  gym: [Object.keys(ARMS).map((k, i) => [k, 62 + i * 57, 80])],
};
const ARMPOOL = { school: ['broom', 'stool', 'bag', 'ball'], ink: ['bamboo', 'jar', 'hat', 'jar'], page: ['eraser', 'comma'], zero: ['cube'], arena: Object.keys(ARMS) };
const ARMSAY = ['这个归我了！', '有家伙了！', '看我的！', '别抢，我先看到的！'];

// ── 共用招式：玩家版写一遍，敌人版自动从它放慢起手得来 ──
const ARMKEY = {}; // 关键帧写在招式旁边，最后并进 KEYS
const amv = (id, o, keys) => { mv(id, Object.assign({ arm: 1, lim: 'w' }, o)); ARMKEY[id] = keys; };
amv('armL1', { dur: 20, can: 10, hit: [H(5, 8, -4, 40, 8, 1.4, 0, { st: 20, z: 16 })], vx: [[3, 2.8]] }, [G0, [3, 'aL1w'], [5, 'aL1c', 'i'], [8, 'aL1f'], [12, 'aL1f'], END(20)]);
amv('armL2', { dur: 20, can: 10, hit: [H(5, 8, -4, 42, 8, 1.4, 0, { st: 20, z: 16 })], vx: [[3, 2.8]] }, [G0, [3, 'aL2w'], [5, 'aL2c', 'i'], [8, 'aL2f'], [12, 'aL2f'], END(20)]);
amv('armL3', { dur: 32, can: 22, hit: [H(11, 14, -8, 46, 14, 5, 4.2, { stop: 9, big: 1, z: 18 })], vx: [[7, 3.6]] }, [G0, [4, 'aL3a'], [8, 'aL3w'], [11, 'aL3c', 'i'], [14, 'aL3f'], [22, 'aL3f'], END(32)]);
amv('armP1', { dur: 24, can: 12, hit: [H(7, 10, 0, 56, 8, 2.2, 0, { st: 20, z: 13 })], vx: [[5, 2.8]] }, [G0, [4, 'aP1w'], [7, 'aP1c', 'i'], [13, 'aP1c'], END(24)]);
amv('armP2', { dur: 28, can: 15, hit: [H(9, 12, -10, 52, 9, 2.2, 0, { st: 22, z: 24 })], vx: [[7, 2]] }, [G0, [6, 'aP2w'], [9, 'aP2c', 'i'], [12, 'aP2f'], [17, 'aP2f'], END(28)]);
amv('armP3', { dur: 38, can: 26, hit: [H(14, 17, -18, 56, 15, 5, 4, { stop: 9, big: 1, z: 28 })], vx: [[11, 3]], ev: [[14, e => { fx('dust', { x: e.x + e.face * 58, z: e.z, n: 5 }); }]] }, [G0, [6, 'aP3a'], [11, 'aP3w'], [14, 'aP3c', 'i'], [18, 'aP3f'], [26, 'aP3f'], END(38)]);
amv('armH1', { dur: 32, can: 18, hit: [H(11, 14, -6, 42, 14, 3, 0, { st: 24, stop: 9, z: 18 })], vx: [[8, 2.8]] }, [G0, [7, 'aH1w'], [11, 'aH1c', 'i'], [14, 'aH1f'], [20, 'aH1f'], END(32)]);
amv('armH2', { dur: 44, can: 32, hit: [H(17, 20, -8, 46, 22, 3, 5, { stop: 12, big: 1, z: 26 })], vx: [[13, 2.6]], ev: [[17, e => { fx('ring', { x: e.x + e.face * 40, z: e.z, r: 44, c: '#ffd27a' }); fx('dust', { x: e.x + e.face * 40, z: e.z, n: 6 }); shake(5); snd('slam'); }]] }, [G0, [9, 'aH2w'], [14, 'aH2w'], [17, 'aH2c', 'i'], [21, 'aH2f'], [30, 'aH2f'], END(44)]);
amv('armPick', { dur: 14, can: 9, lim: 'A', ev: [[5, e => armGrab(e)]] }, [G0, [4, 'aPk'], [7, 'aPk'], END(14)]);
amv('armT1', { dur: 26, can: 17, ev: [[7, e => armThrow(e)]] }, [G0, [4, 'aT1w'], [7, 'aT1c', 'i'], [12, 'aT1f'], [17, 'aT1f'], END(26)]);
amv('armT2', { dur: 27, can: 18, ev: [[8, e => armThrow(e)]] }, [G0, [5, 'aT2w'], [8, 'aT2c', 'i'], [13, 'aT2f'], [18, 'aT2f'], END(27)]);
amv('armT3', { dur: 26, can: 16, ev: [[7, e => armThrow(e)]] }, [G0, [4, 'aT3w'], [7, 'aT3c', 'i'], [12, 'aT3f'], [16, 'aT3f'], END(26)]);
amv('armT4', { dur: 28, can: 18, ev: [[8, e => armThrow(e)]] }, [G0, [5, 'aT4w'], [8, 'aT4c', 'i'], [13, 'aT4f'], [18, 'aT4f'], END(28)]);
amv('armTA', { dur: 20, can: 15, air: 1, ev: [[5, e => armThrow(e)]] }, [G0, [3, 'aTAw'], [5, 'aTAc', 'i'], [12, 'aTAc'], [20, 'jumpD', 's']]);
// 敌人版：d 起手多停几帧，k 伤害倍率。白边 = 能弹反
function armFoeMv(id, d, k = 1) {
  const m = M[id], K = ARMKEY[id], w = Math.max(1, K.findIndex(q => q[2] === 'i') - 1), up = q => [q[0] + d, q[1]];
  amv(id + 'E', { tele: m.hit[0] || /T\d/.test(id) ? 1 : 0, parry: m.hit[0] ? 0 : 1, lim: m.lim, dur: m.dur + d + 10, can: m.dur + d + 2, hit: m.hit.map(h => Object.assign({}, h, { a: h.a + d, b: h.b + d, dmg: Math.round(h.dmg * k) })), ev: m.ev.map(up), vx: m.vx.map(up) },
    [G0, [Math.max(6, d * .55), K[w][1], 's'], [K[w][0] + d, K[w][1]], ...K.slice(w + 1).map(q => q[2] === undefined ? [q[0] + d, q[1]] : [q[0] + d, q[1], q[2]])]);
}
for (const [id, d, k] of [['armL1', 14, .9], ['armL3', 13, .72], ['armP1', 14, .9], ['armP2', 14, .9], ['armH1', 13, .7], ['armH2', 14, .62], ['armPick', 10], ['armT1', 21], ['armT2', 21], ['armT3', 21], ['armT4', 21]]) armFoeMv(id, d, k);
for (const k in ARMKEY) { KEYS[k] = M[k].keys = ARMKEY[k]; M[k].hit.forEach((h, i) => { h.hid = k + i; }); }

// ── 小工具 ──
const armOf = e => ARMS[e.arm.as || e.arm.k];                    // 手里这件现在算什么（贴图丢失会变）
const armFly = k => Object.assign({}, ARMFLY[ARMS[k].fly.k], ARMS[k].fly);
const canArm = e => !!BARE[e.def] && !e.arm && !e.hold && !e.away;
const armReach = e => { const c = ARMCLS[armOf(e).cls].chain; return c.length ? (M[c[0]].hit[0].x[1] + (armOf(e).rng || 0)) * CH : 200; };
function armNear(e, rx = 26, rz = 15) { // 脚边能捡的那一件
  if (G.tut || G.phase === 'ending' || !G.arms.length) return null; let b = null, bd = 1e9;
  for (const q of G.arms) { const dx = Math.abs(q.x - e.x), dz = Math.abs(q.z - e.z); if (q.y > 4 || q.t < 12 || dx > rx || dz > rz) continue; if (dx + dz < bd) { bd = dx + dz; b = q; } }
  return b;
}
function armFoe(e, r = 70) { return G.ents.some(v => v.team !== e.team && alive(v) && v.st !== 'beg' && v.st !== 'down' && v.y < 70 && (v.x - e.x) * e.face > -18 && (v.x - e.x) * e.face < r + v.d.w && Math.abs(v.z - e.z) < 22); }
function armPut(k, n, x, z, y, vx, vy) { if (G.arms.length > 13) { const i = G.arms.findIndex(q => q.x < G.cam - 40); G.arms.splice(Math.max(0, i), 1); } const q = { id: G.nid++, k, n, x, z: clamp(z, 6, ZMAX - 4), y, vx, vy, t: 0 }; G.arms.push(q); return q; }
function armPlace() { G.arms = []; G.armT = 0; (ARMPUT[G.worldId] || []).forEach(sec => { for (const [k, x, z] of sec) armPut(k, ARMS[k].n, x, z, 0, 0, 0).t = 99; }); }

// ── 攻击键：捡、扔、拿着打。返回 true = 这一下已经用掉了 ──
function armKey(e, c, ctx, air) {
  const held = c.aD ?? -1, dn = held >= 0; // 按攻击的那一刻，↓ 已经按了几帧（-1 = 没按）
  if (e.arm) {
    const w = ARMS[e.arm.k], toss = w.cls === 'toss';
    if (air) { if (!toss || dn) return false; startMove(e, 'armTA'); return true; } // 跳起来扔；空中 ↓+攻击 仍然是下砸
    // 一路按着 ↓ 走过来、面前就是人：那是想打，不是想扔
    if (dn && !(held > 24 && !toss && armFoe(e))) { e.wi = -1; e.ci = -1; startMove(e, armFly(e.arm.k).mv); return true; }
    if (isDown(c, B.U)) return false; if (toss) { e.wi = -1; e.ci = -1; startMove(e, armFly(e.arm.k).mv); return true; }
    const cur = M[e.mv], go = ctx === 'move' ? cur && cur.arm && cur.hit.length && (e.wi ?? -1) >= 0 : G.tick < (e.wiT ?? -99) + 24, run = c.run && ctx === 'free';
    if (w.morph) { e.arm.as = pick(MORPH); fx('glitch', { x: e.x + e.face * 18, y: e.y + 40, z: e.z, n: 9 }); snd('glitch'); }
    const C = ARMCLS[armOf(e).cls], n = go ? ((e.wi ?? -1) + 1) % C.chain.length : 0; e.ci = -1;
    if (run) { e.wi = -1; c.run = 0; startMove(e, C.dash); return true; }
    e.wi = n; e.wiT = G.tick + M[C.chain[n]].dur; startMove(e, C.chain[n]); return true;
  }
  if (air || !canArm(e) || (ctx === 'move' && !dn)) return false;
  if (!armNear(e) || (!dn && (isDown(c, B.U) || armFoe(e, c.run ? 170 : 70)))) return false;
  e.ci = -1; c.run = 0; startMove(e, 'armPick'); return true;
}
function armGrab(e) {
  const q = !e.arm && armNear(e, 40, 24); if (!q) return; G.arms = G.arms.filter(v => v !== q); e.arm = { k: q.k, n: q.n, as: '', t: G.tick, t0: G.tick }; e.wi = -1; if (Math.abs(q.x - e.x) > 4) e.face = sgn(q.x - e.x); snd('grab');
  fx('text', { x: e.x, y: HEAD, z: e.z, s: ARMS[q.k].name, c: e.team ? '#ffb0a0' : '#ffe9a0' }); if (e.team === 1 && rnd() < .5) shout(e, pick(ARMSAY));
}

// ── 打中 ──
const armHC = new Map(); // 算过的判定存起来，只是省时间，不是状态
function armHit(e, h) {
  const k = e.arm.as || e.arm.k, id = k + h.hid; let q = armHC.get(id); if (q) return q; const w = ARMS[k];
  q = Object.assign({}, h, { x: [h.x[0], h.x[1] + (w.rng || 0)], z: h.z + (w.wz || 0), dmg: h.dmg * w.dmg, kx: h.kx * (w.kx || 1), fx: w.fx }); armHC.set(id, q); return q;
}
function armOn(w, v, att, dmg) { // 命中效果：data 里写名字，这里一行一个
  if (v.y > 0 && v.st === 'fly' && (v.aj = (v.aj || 0) + 1) >= 3) { v.vy = -7; v.bounced = 1; } // 一次浮空里武器最多打三下，第三下砸回地面：不能靠武器把人一直留在天上
  if (w.on === 'pause' && v.y <= 0 && v.st === 'hurt') { v.slow = Math.max(v.slow, 44); fx('text', { x: v.x, y: v.d.h + 16, z: v.z, s: '，', c: '#ffffff', big: 1 }); }
  if (w.on === 'paper') fx('paper', { x: v.x, y: v.y + 44, z: v.z, n: 3 });
  if (w.vs && v.def === w.vs && alive(v)) { hurt(v, { dmg: dmg * .5, kx: 0, ky: 0, st: 0, fx: 'none', stop: 0, soft: 1 }, att, { proj: 1 }); if (!(v.vsT > G.tick)) { v.vsT = G.tick + 90; fx('text', { x: v.x, y: v.d.h + 26, z: v.z, s: '还没完，', c: '#ffe9a0', big: 1 }); } }
}
function armUse(e, v, h) { const a = e.arm; if (!a) return; armOn(armOf(e), v, e, h.dmg); if (!e.hs.w) { e.hs.w = 1; a.n--; a.t = G.tick; } }
function armBreak(e) {
  const k = e.arm.k, w = ARMS[k]; e.arm = null; e.wi = -1; const x = e.x + e.face * 24; fx('shards', { look: k, x, y: e.y + 42, z: e.z, dir: e.face }); snd(w.morph ? 'glitch' : 'break'); shake(3);
  if (w.bye) fx('text', { x: e.x, y: HEAD, z: e.z, s: w.bye, c: '#ffe9c8' }); if (w.drop) dropItem(x, e.z, w.drop);
}
function armDrop(e) { const a = e.arm; e.arm = null; e.wi = -1; const w = ARMS[a.k]; armPut(a.k, a.n, e.x, e.z + (e.id % 2 ? 4 : -4), e.y + 34, clamp(e.vx * .5, -2.4, 2.4) / w.wt, 4.6 / Math.sqrt(w.wt)); snd('swing'); }

// ── 打飞地上的武器（自带武器的人）；橡皮擦掉弹道 ──
const WIPE = { chalk: 1, arrow: 1, drop: 1, wave: 1, inkwave: 1, prop: 1, script: 1, puddle: 1, arm: 1 };
function armWipe(q) { if (q.k === 'arm') armLand(q, 0, 3); else q.dead = 1; fx('crumb', { x: q.x, y: Math.min(q.y, 60) + 6, z: q.z, n: 9 }); snd('erase'); }
function hitArms(e, h, m) {
  if (m.arm) {
    if (!armOf(e).erase) return; let n = 0; // 连还没落下来的预告圈都能擦
    for (const q of G.projs) { if (q.dead || q.team === e.team || !WIPE[q.k]) continue; const dx = (q.x - e.x) * e.face; if (dx < h.x[0] * CH - 14 || dx > h.x[1] * CH + 14 || Math.abs(q.z - e.z) > h.z + 12 || (q.y > 96 && !(q.k === 'drop' && q.t < q.wait + 20))) continue; armWipe(q); n++; }
    if (n) fx('text', { x: e.x + e.face * 40, y: 74, z: e.z, s: '擦掉！', c: '#8fc8ff' }); return;
  }
  if (e.slot < 0 || BARE[e.def] || e.y > 30 || h.dmg <= 0) return;
  for (const q of [...G.arms]) { const dx = (q.x - e.x) * e.face; if (q.y > 40 || q.t < 12 || dx < h.x[0] * CH - 12 || dx > h.x[1] * CH + 12 || Math.abs(q.z - e.z) > h.z + 8) continue; G.arms = G.arms.filter(v => v !== q); e.stop = Math.max(e.stop, 4); fx('hit', { x: q.x, y: 14, z: q.z + 1, hk: 'blunt', dir: e.face, c: '#ffe08a' }); snd('hitB'); armFling(e, q.k, q.n - 1, q.x, 16, .85); }
}

// ── 扔 ──
function armThrow(e) { const a = e.arm; if (!a) return; e.arm = null; snd('throw'); armFling(e, a.k, a.n - ARMS[a.k].tc, e.x + e.face * 20, e.y + (armFly(a.k).k === 'slide' ? 2 : 46), 1); }
function armFling(e, k, n, x, y, pw) {
  const w = ARMS[k], fk = w.morph ? pick(MORPHFLY) : w.fly.k, F = Object.assign({}, ARMFLY[fk], w.fly, { k: fk }), v = nearest(e, 460, { front: 1 }), D = v ? Math.max(20, Math.abs(v.x - x)) : 160; let vx = F.v, vy = F.up, y0 = y;
  if (fk === 'slide') y0 = 0; if (fk === 'boom') y0 = Math.max(30, Math.min(y, 60)); if (fk === 'shatter' && v) { const T = (vy + Math.sqrt(vy * vy + 2 * F.g * y0)) / F.g; vx = clamp(D / T * 1.12, 3, 8.6); }
  const t = Math.max(8, D / vx), p = proj('arm', { look: k, fl: fk, n, x, y: y0, z: e.z, vx: e.face * vx, vy, vz: v ? clamp((v.z - e.z) / t, -1.8, 1.8) : 0, g: F.g, face: e.face, team: e.team, owner: e.id, ttl: F.ttl, b: 0, pw, hit: { dmg: F.dmg * pw * (e.team === 1 ? .6 : 1), kx: F.kx, ky: F.ky, st: 24, fx: w.fx, stop: F.big ? 7 : 4, big: F.big || 0 } });
  if (fk === 'bounce' && y > 60) { const q = G.props.find(q => q.k === 'hoop' && (q.x - x) * e.face > 30 && (q.x - x) * e.face < 280 && e.z < 60); if (q) { const T = 40; p.vx = (q.x - x) / T; p.vz = (12 - e.z) / T; p.vy = (106 - y + .5 * F.g * T * T) / T; p.aim = 1; } } // 篮筐前面跳投：手感来了
  return p;
}
// 不飞了，变回地上的一件（用完了就碎）
function armLand(p, vx = 0, vy = 0) {
  p.dead = 1; if (p.n <= 0) { fx('shards', { look: p.look, x: p.x, y: p.y + 6, z: p.z, dir: sgn(p.vx) }); snd(ARMS[p.look].morph ? 'glitch' : 'break'); if (ARMS[p.look].drop) dropItem(p.x, p.z, ARMS[p.look].drop); return; }
  armPut(p.look, p.n, clamp(p.x, G.cam + 26, G.cam + VW - 26), p.z, Math.max(0, p.y), vx, vy);
}
function armSmash(p, o) { // 墨坛：碎开，留一滩滑的
  p.dead = 1; fx('shards', { look: p.look, x: p.x, y: 10, z: p.z, dir: sgn(p.vx) }); fx('inkburst', { x: p.x, y: 12, z: p.z, n: 26 }); snd('crash'); snd('ink'); shake(6);
  hitArea(o, p.x, p.z, 48, 24, p.hit); proj('puddle', { x: p.x, z: p.z, team: p.team, owner: p.owner, r: 46, ttl: 420 }); if (G.world.ink) stain(p.x, p.z, 52, p.team === 0 && o.d.c ? o.d.c : '#3a3550');
}
function armBack(p, v, dir) { // 弹反：瞄着扔的人原样还回去；会转弯的打完还会飞到你手里
  const u = armFrom(p, v), f = u ? sgn(u.x - p.x || -dir) : -dir, D = u ? Math.abs(u.x - p.x) : 160, boom = p.fl === 'boom', s = boom ? clamp(Math.sqrt(.8 * (D + 18)), 8, 16) : Math.max(8, Math.abs(p.vx) * 1.2), T = Math.max(6, boom ? s / .4 : D / s);
  p.vx = f * s; p.vz = u ? clamp((u.z - p.z) / T, -1.8, 1.8) : 0; if (p.g) p.vy = (38 - p.y) / T + .5 * p.g * T; p.face = f; p.team = v.team; p.owner = v.id; p.ret = 0; p.hv = 0; p.hs = {}; p.nb = {}; p.ttl = p.t + 160; p.hit = Object.assign({}, p.hit, { dmg: p.hit.dmg * 2.4 });
}
const armFrom = (p, v) => { const u = byId(p.owner); return u && u.team !== v.team && alive(u) && Math.abs(u.x - p.x) < 460 ? u : null; }; // 扔的人还在不在
PK.arm = (p, o) => {
  const w = ARMS[p.look], own = byId(p.owner), dir = sgn(p.vx || p.face), edge = p.x < G.cam + 14 ? -1 : p.x > G.cam + VW - 14 ? 1 : 0;
  // 怎么动
  if (p.fl === 'boom') {
    if (!p.ret) { p.vx -= p.face * .4; if (p.vx * p.face <= 0 || edge) { if (w.fly.hover && (p.hv = (p.hv || 0) + 1) < w.fly.hover) { p.vx = p.vz = 0; } else { p.ret = 1; p.hs = {}; p.sp = 1; } } }
    else {
      if (!own || !alive(own) || own.away) { armLand(p, dir, 2); return; } p.sp = Math.min(10.5, p.sp + .5); const dx = own.x - p.x, dz = own.z - p.z, d = Math.max(1, hyp(dx, dz)); p.vx = dx / d * p.sp; p.vz = dz / d * p.sp; p.y += (own.y + 42 - p.y) * .12;
      if (d < 18) { if (canArm(own) && own.st !== 'fly' && own.st !== 'down' && p.n > 0) { own.arm = { k: p.look, n: p.n, as: '', t: G.tick, t0: G.tick }; own.wi = -1; p.dead = 1; snd('grab'); fx('spark', { x: own.x + own.face * 10, y: own.y + 46, z: own.z, c: '#ffe9a0' }); } else armLand(p, 0, 3); return; }
    }
  } else if (p.fl === 'slide') { p.vx *= .984; if (Math.abs(p.vx) < 1.6 || edge) { armLand(p); return; } if (p.t % 4 === 0) fx('crumb', { x: p.x - dir * 10, y: 2, z: p.z, n: 2 }); }
  p.x += p.vx; p.z = clamp(p.z + p.vz, 3, ZMAX - 3); if (p.g) { p.vy -= p.g; p.y += p.vy; }
  if (w.erase) for (const q of G.projs) if (q !== p && !q.dead && q.team !== p.team && WIPE[q.k] && Math.abs(q.x - p.x) < 28 && Math.abs(q.z - p.z) < 22 && (q.y < 70 || (q.k === 'drop' && q.t < q.wait + 20))) armWipe(q);
  // 篮球进筐
  if (p.fl === 'bounce' && p.vy < 0 && !p.in) for (const q of G.props) if (q.k === 'hoop' && Math.abs(p.x - q.x) < 20 && p.y > 74 && p.y < 116 && p.z < 46) { p.in = 1; p.x = q.x; p.vx = 0; p.vz = .6; p.vy = -3; q.sh = 14; G.bond = Math.min(100, G.bond + 14); fx('text', { x: q.x, y: 132, z: q.z, s: '空心三分！！', c: '#ffcf3e', big: 1 }); snd('bell'); hitArea(o, q.x, p.z, 110, 60, { dmg: 16, kx: 3, ky: 4.4, st: 26, fx: 'boom', stop: 5, big: 1 }); fx('ring', { x: q.x, z: 30, r: 110, c: '#ffcf3e' }); }
  // 打到谁
  for (const v of foes({ team: p.team })) {
    if (v.inv > 0 || v.st === 'down' || v.st === 'up' || v.st === 'held' || v.st === 'script') continue; const last = p.hs[v.id]; if (last !== undefined && !(w.fly.every && !p.ret && p.t - last >= w.fly.every)) continue;
    if (Math.abs(v.x - p.x) > v.d.w + 11 || Math.abs(v.z - p.z) > 15 || p.y > v.y + v.d.h + 4 || p.y + 22 < v.y) continue;
    p.hs[v.id] = p.t; const blk = v.st === 'block', hp = v.hp, ok = hurt(v, p.hit, o, { dir, proj: 1 });
    if (blk && !ok && v.hp === hp && v.d.player) { armBack(p, v, dir); return; }
    if (!ok && blk) { armLand(p, -dir * 1.8, 4); return; } if (!ok) continue; armOn(w, v, o, p.hit.dmg);
    if (p.fl === 'shatter') { armSmash(p, o); return; }
    if (p.fl === 'spin') { if (w.fly.spill) { fx('paper', { x: v.x, y: v.y + 40, z: v.z, n: 14 }); snd('paper'); for (const q of foes({ team: p.team })) if (q !== v && q.d.tier < 2 && q.y <= 0 && Math.abs(q.x - v.x) < 74 && Math.abs(q.z - v.z) < 30 && (q.st === 'free' || q.st === 'move')) { q.st = 'hurt'; q.mv = null; q.t = 0; q.hst = q.d.player ? 16 : 46; if (!q.d.player) say(q, pick(['作业？！', '我没写……', '几号交的？']), 60); } } armLand(p, -dir * 1.6, 4.4); return; }
    if (p.fl === 'bounce') { // 弹向下一个人，先找还没挨过的
      snd('bounce'); const nb = p.nb || (p.nb = {}); nb[v.id] = (nb[v.id] || 0) + 1; if (++p.b >= 5) { armLand(p, -dir * 1.4, 4); return; } let q = null, bd = 1e9; for (const u of foes({ team: p.team })) { if (u === v || u.inv > 0 || u.st === 'down' || u.st === 'held' || !onScreen(u)) continue; const r = Math.abs(u.x - p.x) + Math.abs(u.z - p.z) * 1.3; if (r < 250 && r + (nb[u.id] || 0) * 250 < bd) { bd = r + (nb[u.id] || 0) * 250; q = u; } }
      if (q) { const T = 26; p.vx = clamp((q.x - p.x) / T, -9, 9); p.vz = clamp((q.z - p.z) / T, -2.6, 2.6); p.vy = (24 - p.y + .5 * p.g * T * T) / T; p.hs = { [v.id]: p.t }; } else { p.vx = -dir * 2.4; p.vz = 0; p.vy = 5; p.hs = { [v.id]: p.t }; } return;
    }
    if (p.fl === 'dart') { p.hit = Object.assign({}, p.hit, { dmg: p.hit.dmg * .85 }); }
  }
  // 落地、出界、到时间
  if (p.g && p.y <= 0 && p.vy < 0) {
    if (p.fl === 'shatter') { p.y = 0; armSmash(p, o); return; }
    if (p.fl === 'bounce') { p.y = 0; if (p.in || Math.abs(p.vy) < 2 || ++p.b > 6) { armLand(p, p.vx * .5, 2.4); return; } p.vy = Math.max(3.4, -p.vy * .82); p.vx *= .92; p.hs = {}; snd('bounce'); fx('dust', { x: p.x, z: p.z, n: 2 }); }
    else { p.y = 0; armLand(p, p.vx * .3, 2.6); snd('thud'); return; }
  }
  if (edge && dir === edge && !p.ret && p.fl !== 'boom') { if (p.fl === 'bounce') p.vx *= -.8; else if (p.fl === 'shatter') { armSmash(p, o); return; } else { armLand(p, -dir * 1.6, 2); snd('thud'); return; } }
  if (p.t >= p.ttl - 1) armLand(p, 0, 0);
};
// 地上那滩：小个子踩上去滑一跤（每滩每人一次），大块头和主角只是走不快
PK.puddle = (p, o) => {
  for (const v of foes({ team: p.team })) {
    if (v.y > 0 || v.inv > 0 || hyp(v.x - p.x, (v.z - p.z) * 2) > p.r || (v.st !== 'free' && v.st !== 'move')) continue;
    if (v.d.player || v.d.tier > 0 || p.hs[v.id]) { v.slow = Math.max(v.slow, 5); continue; } if (!v.vx && !v.moving) continue;
    p.hs[v.id] = 1; hurt(v, { dmg: 5, kx: 2.6, ky: 3.4, st: 20, fx: 'none', stop: 0 }, o, { dir: sgn(v.vx || v.face), proj: 1 }); snd('slip'); fx('text', { x: v.x, y: v.d.h + 8, z: v.z, s: '滑——', c: '#c8c0e0' });
  }
};

// ── 每帧：脱手、碎掉、地上的东西落下来、补货 ──
function updArms() {
  for (const e of G.ents) {
    if (e.aj && e.y <= 0) e.aj = 0; const a = e.arm; if (!a) continue; const m = e.st === 'move' ? M[e.mv] : null; if (a.as && !(m && m.arm)) a.as = '';
    if (a.n <= 0) armBreak(e); else if (e.st === 'fly' || e.st === 'down' || e.st === 'ko' || e.st === 'dead' || e.st === 'held' || e.st === 'thrown' || (e.st === 'hurt' && e.hst >= 50)) armDrop(e);
  }
  for (const q of G.arms) {
    q.t++; if (q.y <= 0 && !q.vx && !q.vy) continue; const ox = q.x; q.vy -= .4; q.y += q.vy; q.x += q.vx; if (G.phase !== 'walk' || q.x > ox) q.x = clamp(q.x, Math.min(ox, G.cam + 22), Math.max(ox, Math.min(G.world.len - 16, G.cam + VW - 22)));
    if (q.y <= 0) { q.y = 0; const b = ARMS[q.k].fly.k === 'bounce'; if (q.vy < -2.2) { q.vy = -q.vy * (b ? .7 : .34); q.vx *= .55; snd(b ? 'bounce' : 'thud'); if (!b) fx('dust', { x: q.x, z: q.z, n: 2 }); } else { q.vy = 0; q.vx = b && Math.abs(q.vx) > .2 ? q.vx * .95 : 0; } }
  }
  if (G.world.gym) { if (G.tick % 90 === 0) for (const [k, x, z] of ARMPUT.gym[0]) if (!G.arms.some(q => q.k === k) && !G.ents.some(e => e.arm && e.arm.k === k) && !G.projs.some(p => p.k === 'arm' && p.look === k)) armPut(k, ARMS[k].n, x, z, 200, 0, 0); return; }
  if (G.phase !== 'fight' || G.tut || G.intro) return; const L = ARMPOOL[G.worldId]; if (!L) return;
  G.armT = G.arms.some(onScreen) || G.ents.some(e => e.arm) || G.projs.some(p => p.k === 'arm') ? 0 : G.armT + 1;
  if (G.armT > (G.world.endless ? 480 : 900)) { G.armT = 0; const k = pick(L); armPut(k, ARMS[k].n, G.cam + rr(120, VW - 120), rr(16, ZMAX - 16), 260, 0, 0); }
}

// ── 敌人（和手下）怎么用 ──
function armSeek(e, v, sp) { // 看见地上有家伙，跑过去捡
  const a = e.ai; if (e.arm && !e.arm.go) { e.arm.go = 1; a.wait = Math.min(a.wait, 14); } if (!canArm(e) || G.phase !== 'fight' || G.tut) return false;
  if (!a.ak) {
    if ((G.tick + e.id * 7) % 40 || !G.arms.length || (a.ac || 0) > G.tick || rnd() > (e.d.tier ? .25 : .5)) return false; const lim = e.team === 1 ? 1 + G.diff : 2;
    if (G.ents.filter(q => q.team === e.team && !q.d.player && alive(q) && (q.arm || q.ai.ak)).length >= lim) return false; let b = null, bd = 200;
    for (const q of G.arms) { if (q.y > 0 || q.t < 50 || !onScreen(q) || G.ents.some(u => u.ai.ak === q.id)) continue; const r = Math.abs(q.x - e.x) + Math.abs(q.z - e.z); if (r < bd) { bd = r; b = q; } }
    if (!b) return false; a.ak = b.id; a.aw = G.tick + 170;
  }
  const q = G.arms.find(q => q.id === a.ak); if (!q || G.tick > a.aw) { a.ak = 0; a.ac = G.tick + 200; return false; }
  if (Math.abs(q.x - e.x) < 20 && Math.abs(q.z - e.z) < 10) { a.ak = 0; a.ac = G.tick + (e.team ? 260 : 700); e.vx = 0; a.wait = Math.max(a.wait, 24); startMove(e, 'armPickE'); return true; }
  walkTo(e, q.x, q.z, sp * 1.15, Math.abs(q.x - e.x) > 6 ? sgn(q.x - e.x) : 0); return true;
}
const ARMAI = {}; for (const k in ARMCLS) ARMAI[k] = ARMCLS[k].chain.map(id => id + 'E').filter(id => M[id]);
function armMoves(e) { // 拿着武器时的出招表，和 DEF 里的 ai 一个格式
  const w = ARMS[e.arm.k], F = armFly(e.arm.k); if (w.morph) e.arm.as = pick(['bag', 'hat', 'eraser', 'comma']); const L = ARMAI[w.cls].map((m, i) => ({ m, r: [0, (M[m].hit[0].x[1] + (w.rng || 0)) * CH - 6], w: i ? 2 : 3, dz: 11 }));
  if (!L.length || e.d.shy || e.arm.n <= 2 || G.tick - (e.arm.t0 || 0) > 420) L.push({ m: F.mv + 'E', r: F.r, w: 3, dz: 13, cd: 60 }); return L; // 先拿来打，拿久了、快坏了才扔
}
const armPref = e => e.d.shy ? 170 : ARMCLS[ARMS[e.arm.k].cls].pref * 1.15;

// ── 队友 AI：还是“按键”，返回 -1 = 没我的事 ──
function armBot(e, b, v, prev) {
  if (e.hold || e.y > 0 || e.st !== 'free' || G.tut) return -1; let m = 0; const press = k => { if (!(prev & k)) m |= k; }, dx = v.x - e.x, adx = Math.abs(dx), dz = v.z - e.z;
  const face = () => { if (sgn(dx) !== e.face) { m |= dx > 0 ? B.R : B.L; return false; } return true; };
  if (e.arm) {
    const F = armFly(e.arm.k), toss = ARMS[e.arm.k].cls === 'toss'; if (!toss && !(e.arm.n <= 2 || ((F.k === 'boom' || F.k === 'slide') && b.sk < 14))) return -1; if (v.st === 'down' || v.st === 'up' || adx > F.r[1] + 40) return -1;
    if (Math.abs(dz) > 11) { m |= dz > 0 ? B.D : B.U; if (adx < 40) m |= dx > 0 ? B.L : B.R; return m; } if (!toss && adx < 46) return -1; if (!face()) return m; if (G.tick % 5 === 0) { if (!toss) m |= B.D; press(B.A); } return m;
  }
  if (!canArm(e) || !G.arms.length) return -1;
  if (!b.ak) {
    if (G.tick % 30 !== 7 || (b.ac || 0) > G.tick || rnd() > .5 || (adx < 60 && Math.abs(dz) < 20)) return -1; let w = null, bd = 150; for (const q of G.arms) { if (q.y > 0 || q.t < 40 || !onScreen(q)) continue; const r = Math.abs(q.x - e.x) + Math.abs(q.z - e.z) * 1.3; if (r < bd) { bd = r; w = q; } }
    if (!w) return -1; b.ak = w.id; b.aw = G.tick + 110;
  }
  const w = G.arms.find(q => q.id === b.ak); if (!w || G.tick > b.aw) { b.ak = 0; b.ac = G.tick + 240; return -1; }
  if (Math.abs(w.x - e.x) < 18 && Math.abs(w.z - e.z) < 11) { m |= B.D; press(B.A); if (m & B.A) { b.ak = 0; b.ac = G.tick + 420; } return m; }
  if (w.x - e.x > 5) m |= B.R; else if (e.x - w.x > 5) m |= B.L; if (w.z - e.z > 4) m |= B.D; else if (e.z - w.z > 4) m |= B.U; return m;
}

// 联机算版本号用：这个文件里所有影响胜负的函数和表
const ARMSIM = { fn: [armFoeMv, armNear, armFoe, armPut, armPlace, armKey, armGrab, armHit, armOn, armUse, armBreak, armDrop, armWipe, hitArms, armThrow, armFling, armLand, armSmash, armBack, armFrom, updArms, armSeek, armMoves, armBot, armOf, armFly, canArm, armReach, armPref], tb: [ARMS, ARMCLS, ARMFLY, ARMPUT, ARMPOOL, BARE, WIPE, MORPH, MORPHFLY] };
// 新声音
Object.assign(SFX, { bounce: s => { s.tone(190, 90, .09, 'sine', .7); s.nz(.03, 900, 1, .25, 0, 'lowpass', 300); }, slip: s => s.tone(500, 1500, .2, 'sine', .26), glitch: s => { for (let i = 0; i < 4; i++) s.tone([1760, 220, 990, 110][i], [1760, 220, 990, 110][i], .03, 'square', .2, i * .03); } });
