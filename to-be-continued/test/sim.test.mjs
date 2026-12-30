// 不开浏览器，直接跑战斗逻辑。用法：node test/sim.test.mjs（自动分 6 段并行）；只跑一段：node test/sim.test.mjs 段号
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';

const PART = process.argv[2] ? +process.argv[2] : -1, PARTS = 6;
if (PART < 0) {
  const rs = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise(r => { let o = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), String(i)]); c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', code => r({ o, code })); })));
  rs.forEach((r, i) => console.log(`── 第 ${i} 段 退出码 ${r.code}\n${r.o.trim()}`)); const bad = rs.filter(r => r.code).length; console.log(bad ? `\n${bad} 段失败` : '\n全部通过'); process.exit(bad ? 1 : 0);
}
let pairN = 0;

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'js');
const src = ['core', 'moves', 'keys', 'fx', 'audio', 'sim', 'ai', 'stage', 'arms'].map(f => readFileSync(join(dir, f + '.js'), 'utf8')).join('\n;\n');
const store = {};
const ctx = vm.createContext({ console, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } } });
vm.runInContext(src + '\n;globalThis.X = { newGame, tick, get G() { return G; }, B, M, DEF, TEAM, ROSTER, Save, byId, players, alive, startTeam, convert, tryConvert, spawn, foes, minionsOf, retry, loadWorld, has, WORLDS, KEYS, kill, hurt };', ctx);
const X = ctx.X;
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const sane = tag => { for (const e of X.G.ents) for (const k of ['x', 'y', 'z', 'hp', 'vx', 'vy']) if (!Number.isFinite(e[k])) throw new Error(`${tag}: ${e.def}.${k}=${e[k]} st=${e.st} mv=${e.mv}`); };
const hash = () => { let h = 0; for (const e of X.G.ents) for (const v of [e.x, e.y, e.z, e.hp]) h = (Math.imul(h, 31) + Math.round(v * 1000)) | 0; return h ^ X.G.kills ^ (X.G.maxCombo << 8); };

console.log('1. 每招都存在且格式正确');
{ let bad = []; for (const id in X.DEF) { const d = X.DEF[id]; for (const m of [...d.chain, ...(d.air || []), ...Object.values(d.skills), ...(d.ai || []).map(a => a.m), d.launch, d.dash, d.slam].filter(Boolean)) if (!X.M[m]) bad.push(id + ':' + m); } ok(!bad.length, '引用的招式都存在 ' + bad.join(',')); const nk = Object.keys(X.M).filter(k => !X.KEYS[k] && !/^(per|dot)/.test(k)); ok(!nk.length, '每招都有关键帧 ' + nk.join(',')); }

console.log('2. 机器人双人通关（所有角色组合，正常难度）');
for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
  if (pairN++ % 5 !== PART) continue;
  const a = X.ROSTER[i], b = X.ROSTER[j]; X.newGame({ seed: 100 + i * 7 + j, diff: 1, players: [{ char: a, bot: 1, lead: 1 }, { char: b, bot: 1 }] }); // 一号位按真人伤害算，二号位是 AI 队友
  let n = 0, over = 0, ko = 0, log = [], mark = 0, w = ''; const down = new Set();
  while (n < 60 * 60 * 25 && X.G.phase !== 'ending') { X.tick([0, 0]); n++; if (n % 30 === 0) sane(a + b); for (const e of X.players()) { if (e.st === 'ko') { if (!down.has(e.id)) { ko++; down.add(e.id); } } else down.delete(e.id); } const k = X.G.worldId + X.G.sec; if (k !== w) { log.push(`${w}:${((n - mark) / 60).toFixed(0)}s`); w = k; mark = n; } if (X.G.bond >= 100 && !X.G.team && !X.G.cine && n % 60 === 0) { const [p, q] = X.players(); if (X.alive(p) && X.alive(q) && p.st === 'free' && q.st === 'free' && X.foes(p).length) X.startTeam(p, q); } if (X.G.over) { over++; if (over > 12) break; X.retry(); } }
  const g = X.G; ok(g.phase === 'ending', `${X.DEF[a].name}+${X.DEF[b].name} ${(n / 3600).toFixed(1)}分 倒地${ko} 重来${over} 连击${g.maxCombo} 收编${g.recruits} 合体${g.teams} | ${log.slice(1).join(' ')} ${w}`);
}

if (PART < 5) process.exit(fail ? 1 : 0);
console.log('3. 同种子同结果（联机的前提）');
{ const run = () => { X.newGame({ seed: 42, diff: 1, players: [{ char: 'lie', bot: 1 }, { char: 'man', bot: 1 }] }); for (let i = 0; i < 6000; i++) X.tick([0, 0]); return hash(); }; const a = run(), b = run(); ok(a === b, `${a} == ${b}`); }

console.log('4. 随机乱按 5 个角色（找崩溃）');
for (const c of X.ROSTER) for (const world of ['school', 'ink', 'page', 'zero', 'arena', 'gym']) {
  X.newGame({ seed: 9, diff: 1, world, mode: world === 'gym' ? 'gym' : world === 'arena' ? 'endless' : 'story', players: [{ char: c }, { char: X.ROSTER[(X.ROSTER.indexOf(c) + 1) % 5] }] }); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; let m = [0, 0];
  for (let i = 0; i < 5000; i++) { for (let p = 0; p < 2; p++) if (r() < .25) { m[p] = 0; for (const k in X.B) if (r() < (k === 'L' ? .2 : k === 'R' ? .35 : .25)) m[p] |= X.B[k]; } X.tick(m); if (i % 20 === 0) sane(c + world); if (X.G.over) X.retry(); }
}
ok(true, '30 组 × 5000 帧没有崩溃、没有 NaN');

console.log('5. 合体技都能打出伤害');
for (let i = 0; i < 5; i++) for (let j = i; j < 5; j++) { const a = X.ROSTER[i], b = X.ROSTER[j]; X.newGame({ seed: 3, diff: 1, world: 'school', players: [{ char: a }, { char: b }] }); X.G.phase = 'hold'; X.G.pt = -9999; for (let k = 0; k < 4; k++) X.spawn('fat', 1, 260 + k * 40, 20 + k * 15, { entered: true, hp: 900, maxhp: 900 }); for (let k = 0; k < 5; k++) X.tick([0, 0]); const before = X.G.ents.filter(e => e.def === 'fat').reduce((s, e) => s + e.hp, 0), [p, q] = X.players(); X.startTeam(p, q); const nm = X.G.team.tech.name; for (let k = 0; k < 420; k++) X.tick([0, 0]); const after = X.G.ents.filter(e => e.def === 'fat' && e.team === 1).reduce((s, e) => s + Math.max(0, e.hp), 0); ok(before - after > 150 && !X.G.team && p.st !== 'script', `${X.DEF[a].name}+${X.DEF[b].name}【${nm}】总伤害 ${Math.round(before - after)}`); }

console.log('6. 隐藏入口：开局一直往左顶墙');
{ X.Save.d.bian = false; X.newGame({ seed: 1, diff: 0, players: [{ char: 'lie' }] }); let n = 0; while (X.G.worldId === 'school' && n < 1200) { X.tick([X.B.L]); n++; } ok(X.G.worldId === 'zero', `第 ${(n / 60).toFixed(1)} 秒进入 ${X.G.worldId}`); let k = 0; while (X.G.worldId === 'zero' && k < 60 * 240) { for (const e of X.G.ents) if (e.team === 1 && k % 60 === 0 && !e.dead) { e.hp = 1; } const p = X.players()[0]; p.hp = p.maxhp; const v = X.foes(p)[0]; let m = 0; if (X.G.pick) m = k % 40 === 0 ? X.B.A : 0; else if (v) { if (v.x > p.x + 20) m |= X.B.R; else if (v.x < p.x - 20) m |= X.B.L; if (v.z > p.z + 5) m |= X.B.D; else if (v.z < p.z - 5) m |= X.B.U; if (k % 12 === 0) m |= X.B.A; } X.tick([m]); k++; } ok(X.Save.d.bian && X.G.worldId === 'school', '打完第 0 关解锁阿编并回到学校'); }

console.log('7. 改剧本');
{ X.newGame({ seed: 1, diff: 1, world: 'gym', mode: 'gym', players: [{ char: 'bian' }] }); X.G.ents = X.G.ents.filter(e => e.team === 0); const p = X.players()[0]; const mk = (d, k) => { const e = X.spawn(d, 1, 200, 40, { entered: true }); e.hp = e.maxhp * k; return e; }; const full = mk('thug', 1), low = mk('thug', .3), boss = mk('dean', .2); ok(!X.tryConvert(full, p) && full.team === 1, '满血小兵不肯改'); ok(X.tryConvert(low, p) && low.team === 0, '残血小兵改成自己人'); ok(X.tryConvert(boss, p) && boss.team === 0 && boss.d.chain.length === 3, '残血教导主任变精英，保留三连招'); const g2 = mk('gen', .1); X.tryConvert(g2, p); const cost = X.minionsOf(0).filter(m => !m.temp).reduce((s, m) => s + [1, 2, 4, 4][m.d.tier], 0); ok(cost <= 5, `戏份不超过 5（现在 ${cost}）`); const per = mk('period', .05); ok(!X.tryConvert(per, p) && p.extra > 0, '对句号用会被反改成路人乙'); }

console.log('8. 两种结局');
for (const [key, want] of [['T', 'true'], ['A', 'normal']]) { X.newGame({ seed: 1, diff: 0, world: 'page', players: [{ char: 'lie' }] }); let n = 0; while (!X.G.result && n < 9000) { const p = X.players()[0], v = X.G.ents.find(e => e.def === 'period'); if (v && X.G.phase === 'fight' && v.y <= 0) { v.hp = Math.min(v.hp, 1); } p.hp = p.maxhp; let m = 0; if (v) { if (v.x > p.x + 30) m |= X.B.R; else if (v.x < p.x - 30) m |= X.B.L; if (v.z > p.z + 6) m |= X.B.D; else if (v.z < p.z - 6) m |= X.B.U; if (X.G.phase === 'ending' ? (key === 'A' || n % 14 === 0) : n % 14 === 0) m |= X.B[X.G.phase === 'ending' ? key : 'A']; if (X.G.phase === 'ending' && X.G.end.kind && !X.T0) X.T0 = X.G.end.t; } X.tick([m]); n++; } ok(X.G.result && X.G.result.kind === want && X.T0 >= 470, `${key} → ${X.G.result && X.G.result.kind}，第 ${X.T0} 帧才生效（话说完之前按键不算）`); X.T0 = 0; }
console.log('9. 新机制');
{ X.Save.d.tut = false; X.newGame({ seed: 4, diff: 1, tut: 1, players: [{ char: 'lie' }, { char: 'man', bot: 1 }] }); let n = 0; while (X.G.phase !== 'tut' && n++ < 1500) X.tick([X.B.R]); let hop = 0; const g = X.G; while (g.phase === 'tut' && n++ < 6000) { const q = g.T.i; for (const k of ['hits', 'launch', 'air', 'parry', 'skill', 'team']) g.T[k] = 9; X.tick([0, 0]); if (g.phase === 'tut' && g.T.i !== q) hop++; } ok(g.phase === 'fight' && X.Save.d.tut === true && hop === 5, `教学六步走完进入正式战斗（${(n / 60).toFixed(0)} 秒）`); }
for (const [c, mate] of [['lie', 'man'], ['zhu', 'ling'], ['man', ''], ['ling', 'bian']]) { // 像新手一样只用按键，一步一步做
  X.Save.d.tut = false; X.newGame({ seed: 8, diff: 1, tut: 1, players: [{ char: c }, ...(mate ? [{ char: mate, bot: 1 }] : [])] }); const g = X.G, B = X.B; let n = 0, t0 = 0, cur = 0, k = 0; const secs = []; while (g.phase !== 'tut' && n++ < 1500) X.tick([B.R]);
  n = 0; while (g.phase === 'tut' && n++ < 60 * 150) { const T = g.T, p = X.players()[0], v = X.G.ents.find(e => e.tut && !e.dead); let m = 0; k++; if (T.i !== cur) { secs.push(((n - t0) / 60).toFixed(1)); t0 = n; cur = T.i; k = 0; }
    if (v && !(T.ok > 0)) { const dx = v.x - p.x, dz = v.z - p.z, far = Math.abs(dx) > (T.i === 3 ? 44 : 34) || Math.abs(dz) > 8; if (far && p.st !== 'air') { if (Math.abs(dx) > 30) m |= dx > 0 ? B.R : B.L; if (Math.abs(dz) > 5) m |= dz > 0 ? B.D : B.U; k = 0; } else if ((dx > 0 ? 1 : -1) !== p.face && p.st === 'free') m |= dx > 0 ? B.R : B.L;
      else if (T.i === 0) m = k % 9 === 0 ? B.A : 0; else if (T.i === 1) m = k % 40 < 4 ? B.U | (k % 40 === 2 ? B.A : 0) : 0; else if (T.i === 2) { const q = k % 110; m = q < 4 ? B.U | (q === 2 ? B.A : 0) : q === 18 ? B.J : q > 24 && q % 8 === 0 ? B.A : 0; } else if (T.i === 3) m = v.st === 'move' ? B.G : 0; else if (T.i === 4) m = k % 40 === 1 ? B.S : 0; }
    if (T.i === 5 && n % 40 === 0) m = B.T; X.tick([m]); }
  secs.push(((n - t0) / 60).toFixed(1)); ok(g.phase === 'fight', `${X.DEF[c].name}${mate ? '+' + X.DEF[mate].name : '（单人）'} 只靠按键走完教学，每步秒数 ${secs.join(' / ')}`); }
{ X.newGame({ seed: 4, diff: 1, players: [{ char: 'zhu' }] }); const g = X.G; let n = 0; while (g.phase !== 'fight' && n++ < 1500) X.tick([X.B.R]); const die = () => { const p = X.players()[0]; p.inv = 0; X.kill(p); let k = 0; while (!g.over && p.st !== 'free' && k++ < 400) X.tick([0]); }; die(); ok(!g.over && X.players()[0].hp > 0, '单人第一次倒下，作者救场'); g.wave = 1; die(); ok(g.over, '第二次倒下才算输'); X.retry(); ok(g.phase === 'fight' && g.wave === 1 && !g.over, '重来回到当前这一波'); }
{ X.newGame({ seed: 4, diff: 1, world: 'gym', mode: 'gym', players: [{ char: 'lie' }] }); const g = X.G, p = X.players()[0]; g.ents = g.ents.filter(e => e.team === 0); const s = X.spawn('shield', 1, p.x + 30, p.z, { entered: true, face: -1 }), hp = s.hp; X.hurt(s, { dmg: 9, kx: 1, ky: 0, st: 10, stop: 1, fx: 'punch' }, p); const a = s.hp; p.x = s.x + 30; p.face = -1; X.hurt(s, { dmg: 9, kx: 1, ky: 0, st: 10, stop: 1, fx: 'punch' }, p); ok(a === hp && s.hp < hp, '纸盾兵：正面打不动，背后能打'); const t = X.spawn('thief', 1, p.x + 60, p.z, { entered: true }); p.inv = 0; g.mode = 'story'; p.ult = 80; let n = 0; while (!t.loot && n++ < 300) X.tick([0]); const u = p.ult; X.kill(t, p); ok(t.loot === 0 && u < 80 && p.ult > u + 40, '偷剧本的人：偷走大招，打倒后双倍还回来'); }
console.log(fail ? `\n${fail} 项失败` : '\n本段通过'); process.exit(fail ? 1 : 0);
