// 捡武器 / 扔东西 的测试，不开浏览器，全程走真实按键。用法：node test/arms.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'js'), read = f => readFileSync(join(dir, f + '.js'), 'utf8');
const src = ['core', 'moves', 'keys', 'fx', 'audio', 'sim', 'ai', 'stage', 'arms', 'net'].map(read).join('\n;\n');
const mk = () => { const c = vm.createContext({ console, performance, localStorage: { getItem: () => null, setItem() {} } }); vm.runInContext(src + '\n;globalThis.X = { newGame, tick, get G() { return G; }, B, M, KEYS, DEF, ROSTER, ARMS, ARMCLS, ARMFLY, ARMPUT, ARMPOOL, ARMSIM, MORPH, MORPHFLY, BARE, PROPD, players, spawn, startMove, hurt, proj, armPut, armFly, armDrop, canArm, alive, packG, unpackG, hashG, simVer, H, retry };', c); return c.X; };
const X = mk(), { B, ARMS } = X; let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log(`  ${c ? '✓' : '✗'} ${m}`); };

// 一个干净的场地：没有剧情、没有自动出怪，只有我们摆上去的人和东西
const room = (char = 'lie', o = {}) => { X.newGame({ seed: o.seed || 7, diff: 1, world: o.world || 'school', players: [{ char }] }); const G = X.G; G.fade = null; G.tut = 0; G.T = null; G.talk = []; G.intro = null; G.phase = o.phase || 'hold'; G.queue = []; G.props = []; G.arms = []; const p = X.players()[0]; G.ents = G.ents.filter(e => e === p); Object.assign(p, { x: 200, z: 44, y: 0, face: 1, inv: 0, st: 'free' }); return p; };
const foe = (id, x, o = {}) => { const v = X.spawn(id, 1, x, 44, { entered: true, face: -1, ...o }); v.ai.wait = 1e9; if (o.hp) v.hp = v.maxhp = o.hp; return v; };
// hold 阶段放着不管会自动进下一关，所以每帧把它的计时清零
const run = (n, mask = 0, each) => { for (let i = 0; i < n; i++) { const m = typeof mask === 'function' ? mask(i) : mask; if (X.G.phase === 'hold') X.G.pt = 0; X.tick([m]); if (each && each(i) === false) break; } };
const press = (m, wait = 30, each) => { run(2, m, each); run(wait, 0, each); };
const lay = (k, x = 214, o = {}) => { const q = X.armPut(k, o.n ?? ARMS[k].n, x, 44, 0, 0, 0); q.t = 99; return q; };
const give = (p, k, n) => { p.arm = { k, n: n ?? ARMS[k].n, as: '', t: 0, t0: 0 }; };
const K = Object.keys(ARMS);

console.log('1. 表格写得对不对');
{
  const bad = []; for (const k of K) { const w = ARMS[k]; if (!X.ARMCLS[w.cls]) bad.push(k + ' 类别'); if (!X.ARMFLY[w.fly.k]) bad.push(k + ' 飞法'); if (!(w.n > 0) || !w.name || !w.wt || !w.tc) bad.push(k + ' 缺字段'); }
  for (const w in X.ARMPUT) for (const s of X.ARMPUT[w]) for (const [k] of s) if (!ARMS[k]) bad.push('摆放 ' + k); for (const w in X.ARMPOOL) for (const k of X.ARMPOOL[w]) if (!ARMS[k]) bad.push('补货 ' + k); for (const k of [...X.MORPH]) if (!ARMS[k] || !X.ARMCLS[ARMS[k].cls].chain.length) bad.push('变形 ' + k);
  ok(!bad.length, `${K.length} 件武器字段齐全 ${bad.join('，')}`); ok(new Set(K.map(k => ARMS[k].fly.k)).size >= 4, `飞法 ${new Set(K.map(k => ARMS[k].fly.k)).size} 种`);
  const LOOK = vm.runInNewContext(read('looks') + ';LOOK'), wrong = Object.keys(X.DEF).filter(id => { const L = LOOK[X.DEF[id].look || id]; return L && X.BARE[id] && L.weapon; }); ok(!wrong.length, '能捡的名单里没有自带武器的人 ' + wrong.join());
  const names = [...read('arms').matchAll(/^function (\w+)/gm)].map(m => m[1]), src2 = read('arms').match(/ARMSIM = \{ fn: \[([^\]]*)\]/)[1].split(',').map(s => s.trim()), miss = names.filter(n => !src2.includes(n)); ok(!miss.length, 'arms.js 里的函数都算进了联机版本号 ' + miss.join());
  const v0 = X.simVer(); ARMS.stool.dmg += .01; const v1 = X.simVer(); ARMS.stool.dmg -= .01; ok(v0 !== v1 && X.simVer() === v0, '改一个伤害数字，联机版本号就会变');
  const art = read('armsart'), noArt = K.filter(k => !new RegExp(`^  ${k}: \\{ len:`, 'm').test(art)); ok(!noArt.length, '每件都有外观 ' + noArt.join());
}

console.log('2. 谁能捡、什么时候捡');
for (const id of X.ROSTER) { const p = room(id), bare = !!X.BARE[id]; lay('broom'); press(B.A); ok(bare ? p.arm && p.arm.k === 'broom' && !X.G.arms.length : !p.arm, `${X.DEF[id].name}（${bare ? '空手' : '自带武器'}）按攻击：${bare ? '捡起来了' : '没捡'}`); }
{ let p = room(); lay('broom'); foe('thug', 250, { hp: 900 }); press(B.A, 4); ok(!p.arm && p.st === 'move' && !X.M[p.mv].arm, '面前有敌人：按攻击是打人，不是弯腰捡东西');
  p = room(); lay('broom'); foe('thug', 250, { hp: 900 }); run(2, B.D); run(2, B.D | B.A); run(20); ok(p.arm, '面前有敌人：↓+攻击照样能捡');
  p = room(); lay('broom', 300); press(B.A); ok(!p.arm, '离得远：捡不到'); p = room(); X.G.tut = 1; lay('broom'); press(B.A); ok(!p.arm, '教学期间：捡不了');
  p = room(); lay('broom'); run(2, B.J); run(6); press(B.A, 6); ok(!p.arm, '在空中：捡不了'); p = room(); lay('broom'); lay('stool', 206); press(B.A); const k = p.arm && p.arm.k; press(B.A, 40); ok(k === 'stool' && p.arm.k === 'stool' && X.G.arms.length === 1, '两件挨着：捡近的那件；手里有了就不再捡'); }
{ const p = room('man'); lay('stool', 226); const v = foe('thug', 330, { hp: 900 }); let flew = 0; press(B.A, 40, () => { if (X.G.projs.some(q => q.k === 'arm')) flew = 1; }); ok(flew && v.hp < 900, `小满一挥，把地上的折凳打飞，砸到 130 外的敌人（掉 ${(900 - v.hp).toFixed(0)}）`); }

console.log('3. 拿着打、扔出去');
for (const k of K) {
  const p = room(), v = foe('thug', 300, { hp: 900 }); give(p, k); const land = []; run(2, B.D); run(2, B.D | B.A, () => { v.ai.wait = 1e9; }); let seen = '', mn = 1e9, mx = -1e9; run(290, 0, () => { v.ai.wait = 1e9; const q = X.G.projs.find(q => q.k === 'arm'); if (q) { seen = q.fl; mn = Math.min(mn, q.y); mx = Math.max(mx, q.y); } });
  const back = p.arm && p.arm.k === k, down = X.G.arms.some(q => q.k === k); ok(seen && v.hp < 900 && !X.G.projs.some(q => q.k === 'arm'), `${ARMS[k].name}：${seen}，掉 ${(900 - v.hp).toFixed(0)} 血，之后${back ? '回到手里' : down ? '落在地上' : '碎了'}${X.ARMFLY[ARMS[k].fly.k].k === 'boom' ? '' : ''}`); if (['hat', 'comma'].includes(k)) ok(back, `${ARMS[k].name} 会自己飞回来`);
}
{ const p = room(); give(p, 'broom'); const v = foe('thug', 262, { hp: 900 }); run(120, i => i % 6 < 2 ? B.A : 0, () => { v.ai.wait = 1e9; }); ok(v.hp < 900 && p.arm && p.arm.n < ARMS.broom.n, `拿着扫帚连按攻击：掉 ${(900 - v.hp).toFixed(0)} 血，耐久剩 ${p.arm && p.arm.n}/${ARMS.broom.n}`);
  const q = room(); give(q, 'broom'); const u = foe('thug', 262, { hp: 900 }); run(40, B.D, () => { u.ai.wait = 1e9; u.z = q.z; u.x = 262; }); run(2, B.D | B.A); ok(q.st === 'move' && q.mv === 'armP1', '一路按着 ↓ 走过来、面前是人：打人，不会误扔');
  const r = room(); give(r, 'broom'); run(2, B.J); run(8); run(2, B.D | B.A); run(2); ok(r.arm && r.mv === X.DEF.lie.slam, '空中 ↓+攻击：还是原来的下砸，武器不丢'); run(60);
  const s = room(); give(s, 'broom'); run(2, B.U); run(2, B.U | B.A); ok(s.mv === X.DEF.lie.launch && s.arm, '↑+攻击：还是原来的挑空'); run(50); run(3, B.S); run(60); ok(s.arm, '放技能：武器背到背后，放完还在');
  const z = room('zhu'); give(z, 'broom'); const t = foe('thug', 228, { hp: 900 }); run(3, B.S, () => { t.ai.wait = 1e9; }); let held = 0; run(40, 0, () => { if (z.hold) held = 1; }); ok(held && z.arm, '铁柱拿着武器照样抓人，武器还在'); }

console.log('4. 脱手和争抢');
{ const p = room(); give(p, 'stool', 5); const v = foe('thug', 240, { hp: 900 }); X.hurt(p, X.H(0, 0, 0, 0, 10, 1, 0, { st: 14 }), v, { dir: -1 }); run(4); ok(p.arm, '挨一下轻的：不掉'); X.hurt(p, X.H(0, 0, 0, 0, 10, 4, 5, { st: 24, big: 1 }), v, { dir: -1 }); run(40); const q = X.G.arms.find(q => q.k === 'stool'); ok(!p.arm && q && q.n === 5 && q.y === 0, '被打飞：武器掉在地上，剩余次数不变');
  const w = room('lie', { phase: 'fight' }), t = foe('thug', 300, { hp: 900 }); t.ai.wait = 1e9; w.inv = 1e9; w.x = 120; lay('broom', 320); let got = 0; run(1200, 0, () => { w.inv = 1e9; w.x = 120; if (t.arm) { got = 1; return false; } }); ok(got, '敌人会跑过去捡');
  const y = room(); foe('ninja', 240, { hp: 900 }); ok(!X.canArm(X.G.ents.find(e => e.def === 'ninja')), '自带武器的敌人不会捡');
  const f = foe('thug', 280, { hp: 900 }); give(f, 'bag'); X.hurt(f, X.H(0, 0, 0, 0, 10, 4, 5, { st: 24, big: 1 }), y, { dir: 1 }); run(40); ok(!f.arm && X.G.arms.some(q => q.k === 'bag'), '敌人被打飞也会掉，我们能抢'); }

console.log('5. 耐久和碎掉');
{ for (const k of ['broom', 'stool', 'comma']) { const p = room(); give(p, k); const v = foe('fat', 256, { hp: 1e6 }); v.d; let used = 0, prev = p.arm.n, bad = 0; run(3000, i => i % 5 < 2 ? B.A : 0, () => { v.ai.wait = 1e9; v.st = v.st === 'fly' || v.st === 'down' ? 'free' : v.st; v.y = 0; v.x = p.x + 46; v.z = p.z; v.inv = 0; if (p.arm) { if (p.arm.n < prev) { used++; if (prev - p.arm.n > 1) bad = 1; prev = p.arm.n; } } else return false; }); ok(!p.arm && !bad && used >= ARMS[k].n - 1 && !X.G.arms.length, `${ARMS[k].name} 打满 ${ARMS[k].n} 下当场碎掉，不留在地上`); }
  const p = room(); give(p, 'stool'); for (let i = 0; i < 4; i++) foe('thug', 246 + i * 4, { hp: 900 }); press(B.A, 30); ok(p.arm.n === ARMS.stool.n - 1, '一下打中四个人也只算一次');
  const b = room(); give(b, 'bag', 1); foe('thug', 246, { hp: 900 }); let lunch = 0; press(B.A, 30, () => { if (X.G.items.some(q => q.k === 'noodle')) lunch = 1; }); ok(!b.arm && lunch, '书包打坏：掉出一份便当'); }

console.log('6. 敌人扔、格挡、弹反');
{ const go = (k, block, any) => { const p = room(), v = foe('thug', 360, { hp: 900 }); p.face = 1; const hp = p.hp; give(v, k); X.startMove(v, X.armFly(k).mv + 'E'); let warn = 0, thrown = 0, back = 0; run(170, i => { const q = X.G.projs.find(q => q.k === 'arm' && q.team === 1); return block && q && Math.abs(q.x - p.x) < block ? B.G : 0; }, () => { v.ai.wait = 1e9; if (!thrown && v.arm) warn++; const q = X.G.projs.find(q => q.k === 'arm'); if (q) { thrown = 1; if (q.team === 0) back = 1; } }); return { lost: hp - p.hp, foeLost: 900 - v.hp, warn, back }; };
  const r = K.map(k => [k, go(k, 0), go(k, 60)]); ok(r.every(([, a]) => a.warn >= 26), `十件扔之前都有 ${Math.min(...r.map(q => q[1].warn))} 帧以上的预备动作`); ok(r.every(([, a]) => a.lost > 0), '站着不动会被砸中 ' + r.filter(([, a]) => !(a.lost > 0)).map(q => q[0])); const nb = r.filter(([, , b]) => !b.back); ok(!nb.length, '看准了格挡，十件都能弹反回去 ' + nb.map(q => q[0])); ok(r.filter(([, , b]) => b.foeLost > 0).length >= 8, `弹回去能砸中扔的人：${r.filter(([, , b]) => b.foeLost > 0).length}/10`); ok(r.every(([, , b]) => b.lost < 1), '弹反成功不掉血');
  const p = room(), v = foe('thug', 360, { hp: 900 }), h0 = p.hp; give(v, 'stool'); X.startMove(v, 'armT2E'); run(150, B.G, () => { v.ai.wait = 1e9; }); ok(h0 - p.hp < 12, `一直按着格挡：只掉 ${(h0 - p.hp).toFixed(0)} 血`); }

console.log('7. 小惊喜');
{ let p = room(); give(p, 'eraser'); X.proj('chalk', { x: 250, y: 40, z: 44, vx: -4, vy: 0, team: 1, owner: 0, ttl: 200, hit: X.H(0, 0, 0, 0, 8, 1, 0, {}) }); const h = p.hp; press(B.A, 60); ok(p.hp === h && !X.G.projs.length, '橡皮一挥，把飞来的粉笔擦掉');
  p = room(); give(p, 'jar'); const a = foe('thug', 300, { hp: 900 }); run(2, B.A); run(60, 0, () => { a.ai.wait = 1e9; }); ok(X.G.projs.some(q => q.k === 'puddle'), '墨坛碎开，地上留一滩墨');
  p = room(); give(p, 'cube'); foe('fat', 256, { hp: 1e6 }); const seen = new Set(); run(260, i => i % 6 < 2 ? B.A : 0, () => { if (p.arm && p.arm.as) seen.add(p.arm.as); if (p.arm) p.arm.n = 9; const v = X.G.ents[1]; v.x = p.x + 46; v.ai.wait = 1e9; }); ok(seen.size >= 4, `贴图丢失每一下都变成别的东西：${[...seen].map(k => ARMS[k].name).join('、')}`);
  p = room(); give(p, 'ball'); const vs = [280, 330, 380].map(x => foe('thug', x, { hp: 900 })); run(2, B.A); run(200, 0, () => { vs.forEach(v => { v.ai.wait = 1e9; }); }); ok(vs.filter(v => v.hp < 900).length === 3, '篮球在三个人之间弹来弹去，都打到了');
  p = room('lie', { phase: 'fight' }); foe('thug', 480, { hp: 1e6 }); let got = 0; run(1500, 0, () => { p.inv = 99; X.G.ents[1].ai.ac = 1e9; if (X.G.arms.length) { got = 1; return false; } }); ok(got, '没东西可捡太久：从天上掉一件'); }

console.log('8. 不能把人一直打在天上');
{ // 往死里压：敌人一站稳就把主角贴回面前，武器永远不坏；空地 / 墙角、一个人 / 两个人、只按攻击 / 夹着挑空
  const lab = cs => { X.newGame({ seed: 7, diff: 1, world: 'school', players: cs.map(char => ({ char })) }); const G = X.G; Object.assign(G, { fade: null, tut: 0, T: null, talk: [], intro: null, phase: 'hold', queue: [], props: [], arms: [] }); const ps = X.players(); G.ents = G.ents.filter(e => ps.includes(e)); ps.forEach(p => Object.assign(p, { x: 200, z: 44, y: 0, face: 1, inv: 0, st: 'free' })); return ps; };
  const air = (cs, k, id, wall, gap, up) => { const ps = lab(cs), v = foe(id, wall ? 612 : 300, { hp: 1e7 }); let a = 0, best = 0, hit = 0;
    for (let i = 0; i < 1800; i++) { X.G.pt = 0; X.G.bond = 0; v.ai.wait = 1e9; for (const p of ps) { p.hp = p.maxhp; p.mp = p.ult = 0; if (k) { if (!p.arm) give(p, k); p.arm.n = 9; } }
      if (v.y <= 0 && (v.st === 'free' || v.st === 'move')) { if (!wall && (v.x > 520 || v.x < 200)) v.x = 300; ps.forEach((p, j) => { if (p.y <= 0 && p.st === 'free') { const s = j && !wall ? -1 : 1; p.x = v.x - s * 46; p.z = v.z; p.face = s; } }); }
      const h = v.hp; X.tick(ps.map((_, j) => { const q = i + j * 3, atk = q % gap < 2 ? B.A : 0; return up && q % 97 > 70 ? (atk ? B.U | B.A : B.U) : atk; })); if (v.hp < h) hit++; if (v.y > 0) best = Math.max(best, ++a); else a = 0; }
    return [best, hit]; };
  const C = K.filter(k => X.ARMCLS[ARMS[k].cls].chain.length), worst = (cs, k) => { let b = 0, h = 0; for (const id of ['thug', 'fat', 'chalk']) for (const wall of [0, 1]) for (const up of [0, 1]) for (const gap of [4, 7, 11, 16]) { const r = air(cs, k, id, wall, gap, up); b = Math.max(b, r[0]); h += r[1]; } return [b, h]; };
  for (const [n, cs] of [['一个人', ['lie']], ['两个人一起', ['lie', 'zhu']]]) { const bare = worst(cs, ''), r = C.map(k => [k, ...worst(cs, k)]).sort((a, b) => b[1] - a[1]); ok(r[0][1] <= 130 && r.every(q => q[2] > 50), `${n}拿着武器猛打：敌人单次离地最久 ${r[0][1]} 帧（${ARMS[r[0][0]].name}），空手是 ${bare[0]} 帧`); }
}
console.log('8b. 拿着武器乱按（找崩溃）');
{ let err = '', nan = 0, n = 0; for (const char of ['lie', 'zhu']) for (const [j, k] of K.entries()) { const p = room(char, { world: ['school', 'ink', 'page', 'zero', 'arena'][j % 5], phase: 'fight' }); let s = 11 + j; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; let m = 0; for (let q = 0; q < 3; q++) foe(['thug', 'archer', 'ninja'][q], 260 + q * 50, { hp: 1e6 }).ai.wait = 20;
    try { run(1500, () => { if (r() < .3) { m = 0; for (const b in B) if (r() < .28) m |= B[b]; } return m; }, () => { n++; p.hp = p.maxhp; if (!p.arm && r() < .1 && X.canArm(p)) give(p, k); for (const e of X.G.ents) if (!Number.isFinite(e.x + e.y + e.z + e.hp)) nan++; for (const q of X.G.projs) if (!Number.isFinite(q.x + q.z)) nan++; }); } catch (e) { err = err || `${char} ${k}：${e.message}`; } }
  { let e1 = '', did = 0; for (const k of K) { const p = room(); give(p, k); try { run(12, B.G); p.mp = 0; if (p.st === 'block') did++; run(2, B.G | B.S | B.A); run(30); } catch (e) { e1 = e1 || `${k}：${e.message}`; } } ok(!e1 && did === 10, `格挡中没蓝时一起按技能和攻击：不崩 ${e1}`); }
  ok(!err && !nan && n === 30000, `20 组共 ${n} 帧，没有崩溃、没有 NaN ${err}`); }

console.log('9. 打包还原、同种子');
{ const Y = mk(), start = Z => Z.newGame({ seed: 77, diff: 2, world: 'school', players: [{ char: 'lie', bot: 1, lead: 1 }, { char: 'zhu', bot: 1 }] }); start(X); let packs = 0, bad = 0, armed = 0, flying = 0; const it = Z => { if (Z.G.over) Z.retry(); Z.tick([0, 0]); };
  for (let i = 0; i < 9000; i++) { it(X); const has = X.G.ents.some(e => e.arm), fly = X.G.projs.some(p => p.k === 'arm'); if (i % 450 === 449 || (has && fly && packs < 60 && i % 40 === 0)) { Y.unpackG(X.packG()); packs++; if (has) armed++; if (fly) flying++; const s = X.packG(); let u = 0; for (let j = 0; j < 90; j++) { it(X); it(Y); if (X.hashG() !== Y.hashG()) u = 1; } bad += u; if (s.length < 10) bad++; i += 90; } }
  ok(!bad && armed > 3 && flying > 0, `打包还原 ${packs} 次（其中 ${armed} 次有人拿着、${flying} 次正在飞），之后各跑 90 帧，不一致 ${bad} 次`); const h = Z => { start(Z); let a = 0; for (let i = 0; i < 9000; i++) { it(Z); a = (Math.imul(a, 31) + Z.hashG()) | 0; } return a; }; const a = h(X), b = h(mk()); ok(a === b, `同种子跑两遍，9000 帧每帧指纹都一样 ${a}`); }

console.log('10. AI 会用、不发呆、不反复捡扔');
{ let picks = 0, throws = 0, quick = 0, idle = 0, hits = 0; for (const [i, w] of ['school', 'ink', 'arena', 'zero'].entries()) { X.newGame({ seed: 31 + i, diff: 1, world: w, mode: w === 'arena' ? 'endless' : 'story', players: [{ char: 'lie', bot: 1, lead: 1 }, { char: 'zhu', bot: 1 }] }); const last = {}, still = {}, had = {}; for (let n = 0; n < 7200; n++) { if (X.G.over) X.retry(); X.tick([0, 0]); for (const e of X.players()) { const a = e.arm ? e.arm.k : ''; if (a && !had[e.id]) { picks++; if (last[e.id] && X.G.tick - last[e.id] < 45 && !['hat', 'comma', 'cube'].includes(a)) quick++; } if (!a && had[e.id] && /^armT/.test(e.mv || '')) { throws++; last[e.id] = X.G.tick; } had[e.id] = a; const sig = Math.round(e.x) + e.st + (e.mv || ''), q = still[e.id] || (still[e.id] = { s: '', n: 0 }); if (sig === q.s && X.G.phase === 'fight' && X.G.ents.some(v => v.team === 1 && X.alive(v) && v.entered && v.st !== 'script') && e.st === 'free') { q.n++; idle = Math.max(idle, q.n); } else { q.s = sig; q.n = 0; } } } }
  ok(picks > 8 && throws > 4, `四个世界各两分钟：捡 ${picks} 次，扔 ${throws} 次`); ok(quick <= 1, `扔完马上又捡的 ${quick} 次`); ok(idle < 240, `有敌人时站着不动最久 ${(idle / 60).toFixed(1)} 秒`); }
console.log(fail ? `\n${fail} 项没通过` : '\n全部通过'); process.exit(fail ? 1 : 0);
