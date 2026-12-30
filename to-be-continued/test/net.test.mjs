// 联机的地基测试，不用浏览器：两台“假电脑”+ 一条会延迟、会丢包、会乱序的“假网线”。
// 用法：node test/net.test.mjs（自动并行）；只跑一种网络：node test/net.test.mjs 编号
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';

const NETS = [
  { n: '同城直连', lat: 12, jit: 3, loss: 0 }, { n: '跨省直连', lat: 32, jit: 9, loss: .01 }, { n: '晚高峰 WiFi', lat: 45, jit: 28, loss: .05 }, { n: '走公共线路', lat: 105, jit: 25, loss: 0, relay: 1 },
  { n: '断网三秒又回来', lat: 30, jit: 6, loss: .01, cut: [1500, 1680] }, { n: '一台快一台慢', lat: 25, jit: 5, loss: .01, drift: 1.03 }, { n: '中途整局重传', lat: 25, jit: 5, loss: .01, resend: 1 },
];
const PART = process.argv[2] ? +process.argv[2] : -1;
if (PART < 0) {
  const rs = await Promise.all(NETS.map((_, i) => new Promise(r => { let o = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), String(i)]); c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', code => r({ o, code })); })));
  rs.forEach(r => console.log(r.o.trim())); const bad = rs.filter(r => r.code).length; console.log(bad ? `\n${bad} 种网络失败` : '\n全部通过'); process.exit(bad ? 1 : 0);
}
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'js'), src = ['core', 'moves', 'keys', 'fx', 'audio', 'sim', 'ai', 'stage', 'arms', 'net'].map(f => readFileSync(join(dir, f + '.js'), 'utf8')).join('\n;\n');
const mk = () => { const store = {}, c = vm.createContext({ console, performance, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } } }); vm.runInContext(src + '\n;globalThis.X = { newGame, tick, get G() { return G; }, B, packG, unpackG, hashG, simVer, Lock, netFrame, CMD, players };', c); return c.X; };
const N = NETS[PART]; let seed = 77 + PART * 13; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log(`  ${c ? '✓' : '✗'} ${m}`); };
console.log(`【${N.n}】单程 ${N.lat}±${N.jit}ms 丢包 ${N.loss * 100}%`);

const A = mk(), C = mk(), P = [A, C]; ok(A.simVer() === C.simVer(), '版本号两边一致 ' + A.simVer());
const chars = [['lie', 'man'], ['zhu', 'ling'], ['ling', 'bian'], ['man', 'bian'], ['bian', 'zhu'], ['lie', 'ling'], ['ling', 'man']][PART], world = ['school', 'ink', 'arena', 'page', 'school', 'zero', 'arena'][PART];
A.newGame({ seed: 500 + PART, diff: 1, world, mode: world === 'arena' ? 'endless' : 'story', players: [{ char: chars[0] }, { char: chars[1] }] });
C.unpackG(A.packG()); ok(A.hashG() === C.hashG(), '整局打包再还原，指纹一致（' + Math.round(A.packG().length / 1024) + 'KB）');

let T = 0, wire = []; const base = N.relay ? 3 : 0, side = i => ({ X: P[i], L: new P[i].Lock({ me: i, frame: 0, epoch: 1, now: () => T, rtt: 80, base }), acc: 0, due: i * 7, wait: 0, frozen: 0, m: 0, sentT: 0, hist: new Map(), worst: 0 });
let S = [side(0), side(1)], bad = 0, cutoff = 0, Dsum = 0, Dn = 0, lateMax = 0;
const send = (i, u) => { const f = S[i].L.f; if (N.relay && T - S[i].sentT < 48) return; S[i].sentT = T; if (N.cut && T > N.cut[0] * 16.667 && T < N.cut[1] * 16.667) return; if (r() < N.loss) return; wire.push({ t: T + N.lat + (r() * 2 - 1) * N.jit + (r() < .01 ? N.jit * 3 : 0), to: 1 - i, u }); };
const FR = 60 * 100, step = i => { const s = S[i], L = s.L; if (r() < .2) { s.m = 0; for (const k in s.X.B) if (r() < (k === 'L' ? .2 : k === 'R' ? .34 : .22)) s.m |= s.X.B[k]; if (r() < .004) s.m |= s.X.CMD.PAUSE; if (s.X.G.paused || s.X.G.over) s.m |= r() < .5 ? s.X.CMD.RESUME | s.X.CMD.RETRY : 0; } s.acc |= s.m; s.m &= 1023;
  if (!L.ready()) { s.wait++; s.frozen++; s.worst = Math.max(s.worst, s.wait); if (s.wait === 2) L.stalls++; if (s.wait % 3 === 0) send(i, L.pack()); return; } s.wait = 0; if (L.f % 20 === 0) L.tune(); if (L.sample(s.acc)) s.acc = 0; const ms = L.take(); s.X.netFrame(ms); s.hist.set(L.f, s.X.hashG()); if (L.f % 30 === 0) L.mark(s.X.hashG()); send(i, L.pack()); if (i === 0 && L.f > 600) { Dsum += L.D; Dn++; } };
let guard = 0, resent = 0; while (Math.min(S[0].L.f, S[1].L.f) < FR && guard++ < FR * 60) {
  T += 1; const due = wire.filter(w => w.t <= T); if (due.length) { wire = wire.filter(w => w.t > T); for (const w of due) S[w.to].L.recv(w.u); }
  for (let i = 0; i < 2; i++) if (T >= S[i].due) { S[i].due += 16.667 / (S[i].L.pace() * (i && N.drift ? N.drift : 1)); step(i); }
  if (N.resend && !resent && S[0].L.f > 2500) { resent = 1; const d = P[0].packG(); P[1].unpackG(d); wire = []; const o = S; S = [0, 1].map(i => Object.assign(side(i), { L: new P[i].Lock({ me: i, frame: 0, epoch: 2, now: () => T, rtt: 60 }), due: T + i * 5, hist: new Map() })); cutoff = o[0].L.f; }
}
let cmpN = 0; for (const [f, h] of S[0].hist) { const q = S[1].hist.get(f); if (q !== undefined) { cmpN++; if (q !== h) bad++; } }
ok(guard < FR * 60, `跑满 ${(FR / 60)} 秒对打没有卡死${cutoff ? '（第 ' + cutoff + ' 帧整局重传过）' : ''}`); ok(cmpN > FR * .55 && bad === 0, `逐帧比对 ${cmpN} 帧，不一致 ${bad} 帧；内置指纹报警 ${S[0].L.bad + S[1].L.bad} 次`);
const fz = Math.max(...S.map(s => s.frozen / s.L.f * 100)), D = Dsum / Dn; console.log(`  · 按键延迟平均 ${D.toFixed(1)} 帧（${(D * 16.7).toFixed(0)}ms）　停下来等的帧 ${fz.toFixed(2)}%　最久一次 ${Math.max(...S.map(s => s.worst))} 帧`); if (!N.cut) ok(fz < 2.5, '等待帧少于 2.5%');
process.exit(fail ? 1 : 0);
