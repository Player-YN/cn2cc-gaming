'use strict';
// ───────── 捡来的武器：长什么样、怎么拿、怎么飞、怎么碎（只管画，不影响胜负）─────────
// 武器坐标：l 沿着柄走（手握在 0），q 垂直于柄——武器指向正前方时 q 朝上。
// 每件只写一个 draw，手里、背后、地上、飞行、碎片都用它。
addPal3({
  bam: ['#f2f6b0', '#c3d46a', '#8fae48', '#5f7f3c', '#3d5634', '#17241c'],
  glaze: ['#e4efff', '#8d9fd6', '#4a5596', '#2e3468', '#1e2044', '#0b0b1e'],
  ballC: ['#ffe2ac', '#ffa651', '#ea7628', '#b34d24', '#74302a', '#2c1218'],
  rub: ['#ffffff', '#fdf1f1', '#e6ccd4', '#b698ac', '#7e6a88', '#2f2338'],
  bagB: ['#ffd9a0', '#f58a4a', '#d85a3a', '#9c3a38', '#642838', '#280f1c'],
  miss: ['#ffb4f6', '#ff3fdc', '#e612c0', '#a80a96', '#6c0a6c', '#1c0420'],
  missK: ['#5a4a6a', '#2c2238', '#1a1424', '#120d1a', '#0c0812', '#050308'],
});
const WPA = G3.WP, WPB = 20, WPH = 21, WSC = 1.06; // 两个部件号（要互相勾线时用）、前手、武器统一比例
const armV = (T, ha, w, s, wl, z, ph) => { const dx = Math.sin(w * RAD) * s, dy = Math.cos(w * RAD) * s; return { s, z, ph, at: (l, q) => T([ha[0] + dx * l * wl + dy * q, ha[1] + dy * l * wl - dx * q]) }; };
// rod：沿 [l, q, 半径] 扫出来的棍 / 瓶 / 球；face：闭合色块（点表必须是常量，会按数组缓存）
const rod = (V, P, ramp, o = {}) => loft(o.g || WPA, P.map((p, i) => { const r = Math.max(.62, p[2] * V.s); return { ...pt3(V.at(p[0], p[1])), a: r, b: r, t: Math.min(1.3, r), u: i / (P.length - 1) }; }), { z: V.z + (o.dz || 0), ramp, dl: o.dl, bands: o.bands, pleat: o.pleat, pf: o.pf, cut0: o.cut0, cut1: o.cut1 });
const face = (V, P, ramp, idx, o = {}) => poly3(o.g || WPA, P, q => V.at(q[0], q[1]), V.z + (o.dz ?? 1), ramp, idx, o.on);
const rect = (l0, l1, q0, q1, r) => r ? [[l0 + r, q0], [l1 - r, q0], [l1, q0 + r], [l1, q1 - r], [l1 - r, q1], [l0 + r, q1], [l0, q1 - r], [l0, q0 + r]] : [[l0, q0, 1], [l1, q0, 1], [l1, q1, 1], [l0, q1, 1]];

// 折凳先按“站着的样子”画，再转到“握着一条腿”的坐标
const STA = Math.atan2(19, 16), stF = (x, y) => { const X = x + 8 - Math.cos(STA) * 5, Y = y - Math.sin(STA) * 5; return [X * Math.cos(STA) + Y * Math.sin(STA), Y * Math.cos(STA) - X * Math.sin(STA)]; };
const stP = (P, r) => P.map(q => [...stF(q[0], q[1]), r]), ST3 = {
  a: stP([[-8, 0], [8, 19]], 1.15), b: stP([[8, 0], [-8, 19]], 1.15), a2: stP([[-4.6, 1.6], [10.6, 19]], .95), b2: stP([[11, 1.6], [-4.6, 19]], .95), f1: stP([[-8.6, -.6], [-7.2, .9]], 1.5), f2: stP([[8.6, -.6], [7.2, .9]], 1.5), bar: stP([[-8, .4], [-4.6, 1.8]], .8), bar2: stP([[8, .4], [11, 1.8]], .8),
  top: [[-11.4, 21.6, 1], [9.6, 21.6, 1], [14, 24.6, 1], [-7, 24.6, 1]].map(q => [...stF(q[0], q[1]), 1]), side: [[-11.4, 18.2, 1], [9.6, 18.2, 1], [9.6, 21.6, 1], [-11.4, 21.6, 1]].map(q => [...stF(q[0], q[1]), 1]), end: [[9.6, 18.2, 1], [14, 21.2, 1], [14, 24.6, 1], [9.6, 21.6, 1]].map(q => [...stF(q[0], q[1]), 1]), hi: [[-9, 22.6, 1], [6, 22.6, 1], [7.4, 23.6, 1], [-7.4, 23.6, 1]].map(q => [...stF(q[0], q[1]), 1]), pin: [[-1.1, 8.6], [1.1, 8.6], [1.1, 10.8], [-1.1, 10.8]].map(q => stF(q[0], q[1])),
};
const TWIG = [-3.4, -2.2, -1.1, 0, 1.1, 2.2, 3.4].map((i, k) => [[31, i * .5, .8], [38, i * 1.25, .9], [44 + [1, 3.4, 1.6, 4.4, 2.4, 3.8, .4][k], i * 2.05 + [.6, -.4, .3, 0, -.5, .4, -.3][k], .62]]);
const BMN = [-15, -6, 3, 13, 23, 32, 41], BMR = [[-22, 0, 1.4], ...BMN.flatMap(n => [[n - .9, 0, 1.3], [n - .5, 0, 1.85], [n + .5, 0, 1.85], [n + .9, 0, 1.35]]), [47, 0, 1.25], [53, 0, .3]], BMU = l => BMR.findIndex(q => q[0] >= l) / (BMR.length - 1);
const BAG3 = { body: [[2.4, 0, 6.6], [4, 0, 8], [12, 0, 8.8], [21, 0, 9], [23.4, 0, 8]], flap: [[2.6, -5.6], [2.6, 5.6], [5, 8], [12, 8.6], [14.6, 6.2, 1], [15.4, 0], [14.6, -6.2, 1], [12, -8.6], [5, -8]], flapS: [[12.2, -8.4], [14, -5.6], [14.6, 0], [14, 5.6], [12.2, 8.4], [14.6, 6.4, 1], [15.6, 0], [14.6, -6.4, 1]], pk: rect(16.4, 22, -5.8, 5.8, 1), pkI: rect(17.4, 21.4, -4.8, 4.8, .8), b1: rect(12.4, 17.2, -4.4, -2.6), b2: rect(12.4, 17.2, 2.6, 4.4), g1: rect(14.4, 16.2, -4.8, -2.2), g2: rect(14.4, 16.2, 2.2, 4.8), tag: rect(5.6, 9.6, -3, 3), tagL: rect(7, 7.9, -2, 2) };
const BALL3 = { v: [[3.4, -7.4], [4.4, -7.4], [4.7, 0], [4.4, 7.4], [3.4, 7.4], [3.7, 0]], h: [[-3.4, -.6], [4, -.2], [11.4, -.6], [11.4, .5], [4, .9], [-3.4, .5]], l: [[-1.6, -5.6], [.6, -3], [1.3, 0], [.6, 3], [-1.6, 5.6], [-.4, 5.8], [1.7, 3.2], [2.4, 0], [1.7, -3.2], [-.4, -5.8]].map(q => [q[0] - .6, q[1]]), r: [[9.6, -5.6], [7.4, -3], [6.7, 0], [7.4, 3], [9.6, 5.6], [8.4, 5.8], [6.3, 3.2], [5.6, 0], [6.3, -3.2], [8.4, -5.8]].map(q => [q[0] + .6, q[1]]) };
const LEAF = [[0, 0, 1], [3, 1.7], [9.5, .4, 1], [3.4, -1.1]], leafAt = (l, q, a, k = 1) => LEAF.map(p => [l + (p[0] * Math.cos(a) - p[1] * Math.sin(a)) * k, q + (p[0] * Math.sin(a) + p[1] * Math.cos(a)) * k, p[2]]);
const BML = [leafAt(42, 1.2, .75), leafAt(42, 1, 1.5, .8), leafAt(33, -1.2, -.8, .9), leafAt(24, 1.2, .9, .7)];
const JAR3 = { body: [[-10.4, 0, 5.4], [-8.4, 0, 6.8], [-3, 0, 8.6], [1.6, 0, 8.3], [5.2, 0, 5.8], [6.8, 0, 4.4]], lid: [[6.4, 0, 5.1], [8.6, 0, 5.7], [10.4, 0, 4.2], [12, 0, 1.4]], skirt: [[5, 0, 5.8], [6.8, 0, 5.2]], rope: [[6.3, 0, 4.7], [7.3, 0, 4.7]], pa: [[-7, 0, 1], [-1.2, -5.8, 1], [4.6, 0, 1], [-1.2, 5.8, 1]], s1: rect(1, 2, -1.6, 1.6), s2: rect(-1.6, -.6, -3, 3), s3: rect(-4.2, 1.6, -.5, .5), s4: rect(-4.2, -3.2, -1.8, 1.8) };
const HAT3 = { cone: [[-2, 0, 1], [5, 4.4], [11.6, 11], [13, 12.2], [14.4, 11], [21, 4.4], [28, 0, 1], [20, -2.2], [13, -2.9], [6, -2.2]], dk: [[13.6, 11.8, 1], [14.6, 11], [21, 4.4], [28, 0, 1], [20, -2.2], [16.4, -2.7, 1]], rim: [[-2, 0, 1], [6, -2.2], [13, -2.9], [20, -2.2], [28, 0, 1], [20, -1], [13, -1.6], [6, -1]], w1: [[4.4, 3.4, 1], [13, 1.4], [21.6, 3.4, 1], [13, 2.3]], w2: [[8.4, 7.2, 1], [13, 5.8], [17.6, 7.2, 1], [13, 6.7]], hi: [[4, 2.6, 1], [10.6, 9.6, 1], [11.4, 9.2, 1], [6.4, 2.2, 1]] };
const CUBE3 = (() => { const F = (i, j) => rect(i * 4.5, i * 4.5 + 4.5, -6.75 + j * 4.5, -2.25 + j * 4.5), U = (i, j) => { const k = q => [q[0] * 4.5 + q[1] * 1.7, 6.75 + q[1] * 1.5, 1]; return [k([i, j]), k([i + 1, j]), k([i + 1, j + 1]), k([i, j + 1])]; }, S = (i, j) => { const k = q => [13.5 + q[0] * 1.7, -6.75 + q[1] * 4.5 + q[0] * 1.5, 1]; return [k([i, j]), k([i + 1, j]), k([i + 1, j + 1]), k([i, j + 1])]; }, L = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) L.push([F(i, j), (i + j) % 2, 1], [U(i, j), (i + j + 1) % 2, 0], [S(i, j), (i + j + 1) % 2, 3]); return L; })();
const ERA3 = { sl: rect(-7, 9, -5.6, 5.6), slT: [[-7, 5.6, 1], [9, 5.6, 1], [11.4, 8.6, 1], [-4.6, 8.6, 1]], st: rect(3, 6.4, -5.6, 5.6), stT: [[3, 5.6, 1], [6.4, 5.6, 1], [8.8, 8.6, 1], [5.4, 8.6, 1]], ln: rect(-4.6, 1, -1.4, 1.4), rb: [[9, -5.6, 1], [16.4, -5.6], [18.6, -4], [18.8, 3.4], [17.4, 5.6], [9, 5.6, 1]], rbT: [[9, 5.6, 1], [17.4, 5.6], [20, 8], [19, 8.6], [11.4, 8.6, 1]], rbE: [[17.4, 5.6], [18.8, 3.4], [18.6, -4], [20.6, -1.4], [21, 5.6], [20, 8.2]], wear: [[15.6, -5.6, 1], [16.6, -3.4], [18.8, -1.6, 1], [18.6, -4], [16.4, -5.6]], w2: [[12.4, -5.6, 1], [13.4, -4.6], [15, -5.6, 1]] };
const COM3 = { sh: [[-5, -4.4, 1], [2, -6.6], [8, -8.2], [14, -9], [20, -8], [25.4, -3.6], [26.6, 2.4], [23.4, 8], [17.4, 10], [11.4, 7.6], [8.4, 2.6], [6.4, -.8], [1.6, -2.6]], lt: [[9.8, 2.6], [12.4, 7], [17.4, 9], [22.4, 7.4], [18, 7.4], [13.4, 5]], rm: [[4, -6.4], [9, -7.6], [14, -8.2], [20, -7.2], [24.4, -3.4], [20, -5.8], [14, -6.8], [9, -6.6]], e1: rect(14.6, 16.8, -.8, 4.6, .6), e2: rect(19.6, 21.8, -.8, 4.6, .6), hi: [[13.6, 6.2], [15.8, 7.6], [17.4, 7.8], [15.6, 6.4]] };

// len 打击端多远 | c 中心在哪（转的时候绕它转）| rest 躺在地上的角度 | w 站着时的角度 | g2 前手握哪（没有就是单手）| st 站姿 | bw 背在背后的角度
const ARMV = {
  broom: { len: 47, th: 6, c: 16, rest: 78, w: 128, g2: 15, bw: 202, draw: V => {
    rod(V, [[-18, 0, 1.1], [29, 0, 1.15]], 'wood', { bands: [[0, .03, 'red', 0], [.2, .215, 'wood', -.6], [.46, .475, 'wood', -.6], [.72, .735, 'wood', -.6]] }); rod(V, [[25, 0, 2], [30, 0, 3], [37, 0, 4.9], [43, 0, 6.2]], 'straw', { g: WPB, pleat: .5, pf: 9, cut1: 1, dl: -.12 });
    TWIG.forEach((t, i) => rod(V, t, 'straw', { g: WPB, dz: .9, dl: i % 2 ? .22 : -.34 })); rod(V, [[24.6, 0, 2.3], [28.4, 0, 2.9]], 'red', { g: WPB, dz: 1.8, cut0: 1, cut1: 1 }); rod(V, [[32.2, 0, 3.9], [33.4, 0, 4.2]], 'red', { g: WPB, dz: 2, cut0: 1, cut1: 1 });
  } },
  stool: { len: 27, c: 11, rest: 90 + STA / RAD, w: 88, th: 13, g2: 9, st: 'heavy', bw: 150, draw: V => {
    rod(V, ST3.a2, 'steel', { dl: -.5, dz: -3 }); rod(V, ST3.b2, 'steel', { dl: -.5, dz: -3 }); rod(V, ST3.bar, 'steel', { dl: -.3, dz: -2 }); rod(V, ST3.bar2, 'steel', { dl: -.3, dz: -2 }); rod(V, ST3.b, 'steel', { dl: -.05 }); rod(V, ST3.a, 'steel', { dl: .1, dz: .4 }); rod(V, ST3.f1, 'ink', { dz: 1 }); rod(V, ST3.f2, 'ink', { dz: 1 }); face(V, ST3.pin, 'gold', 1, { dz: 2 });
    face(V, ST3.top, 'red', 1, { g: WPB, dz: 3 }); face(V, ST3.hi, 'red', 0, { g: WPB, dz: 3, on: WPB }); face(V, ST3.side, 'red', 2, { g: WPB, dz: 3 }); face(V, ST3.end, 'red', 3, { g: WPB, dz: 3 });
  } },
  bag: { len: 23, th: 9, c: 12, rest: 0, w: 4, st: 'low', bw: 0, draw: V => {
    rod(V, [[7, -7, 1.1], [13, -10.6, 1.1], [20, -9.4, 1.1], [23.6, -6, 1]], 'brown', { dz: -2.5, dl: -.2 }); rod(V, [[5, -4, 1], [.4, -3.2, 1], [-1, 0, 1.1], [.4, 3.2, 1], [5, 4, 1]], 'brown', { dz: -.5 }); rod(V, BAG3.body, 'bagB', { g: WPB, dl: -.12, cut0: 1, cut1: 1 });
    face(V, BAG3.pk, 'bagB', 3, { g: WPB, dz: 2 }); face(V, BAG3.pkI, 'bagB', 2, { g: WPB, dz: 2, on: WPB }); face(V, BAG3.flap, 'bagB', 1, { g: WPB, dz: 2 }); face(V, BAG3.flapS, 'bagB', 3, { g: WPB, dz: 2, on: WPB }); face(V, BAG3.b1, 'brown', 2, { g: WPB, dz: 2.2 }); face(V, BAG3.b2, 'brown', 2, { g: WPB, dz: 2.2 }); face(V, BAG3.g1, 'gold', 1, { g: WPB, dz: 2.4 }); face(V, BAG3.g2, 'gold', 1, { g: WPB, dz: 2.4 }); face(V, BAG3.tag, 'white', 0, { g: WPB, dz: 2.4 }); face(V, BAG3.tagL, 'blue', 2, { g: WPB, dz: 2.4 });
  } },
  ball: { len: 11, c: 4, rest: 72, w: 100, st: 'toss', bw: 180, draw: V => {
    rod(V, [[3.95, 0, 7.6], [4.05, 0, 7.6]], 'ballC'); for (const k in BALL3) face(V, BALL3[k], 'ink', 3, { on: WPA });
  } },
  bamboo: { len: 53, c: 15, rest: 84, w: 112, g2: 17, bw: 202, draw: V => {
    rod(V, BMR, 'bam', { bands: [...BMN.map(n => [BMU(n - .9) - .004, BMU(n + .9) + .004, 'bam', -.42]), [0, .02, 'bam', .3]] }); BML.forEach((l, i) => face(V, l, 'green', i % 2 ? 2 : 1, { g: WPB, dz: 2 }));
  } },
  jar: { len: 11, c: 0, rest: 180, w: 178, st: 'toss', bw: 180, draw: V => {
    rod(V, JAR3.body, 'glaze', { cut0: 1, bands: [[0, .12, 'glaze', -.3]] }); rod(V, JAR3.lid, 'red', { g: WPB, dz: .6, pleat: .3, pf: 8, dl: .06 }); rod(V, JAR3.rope, 'gold', { g: WPB, dz: 1.2, cut0: 1, cut1: 1 }); face(V, JAR3.pa, 'red', 1, { dz: 1.6 }); for (const k of ['s1', 's2', 's3', 's4']) face(V, JAR3[k], 'ink', 3, { dz: 1.7 });
  } },
  hat: { len: 28, c: 13, rest: 90, w: 60, bw: 180, draw: V => {
    face(V, HAT3.cone, 'straw', 1); face(V, HAT3.dk, 'straw', 2, { on: WPA }); face(V, HAT3.w1, 'straw', 3, { on: WPA }); face(V, HAT3.w2, 'straw', 3, { on: WPA }); face(V, HAT3.rim, 'wood', 3, { on: WPA });
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .3 + (V.ph || 0), k = Math.cos(a); if (k > .05) rod(V, [[13 + Math.sin(a) * 1.2, 10.8, .5], [13 + Math.sin(a) * 14.6, -2.2 * k, .5]], 'straw', { dz: 1.4, dl: -.55 }); } face(V, HAT3.hi, 'straw', 0, { on: WPA }); rod(V, [[12.4, 11.6, 1.7], [13.6, 11.6, 1.7]], 'red', { g: WPB, dz: 2 });
  } },
  cube: { len: 15, th: 7, c: 7.6, rest: 90, w: 90, st: 'toss', bw: 90, draw: V => {
    const j = V.ph || 0, U = j ? { ...V, at: (l, q) => V.at(l + (q > 1 ? j : -j * .6), q) } : V; for (const [P, k, i] of CUBE3) face(U, P, k ? 'missK' : 'miss', i, { g: WPA });
  } },
  eraser: { len: 20, th: 6, c: 6, rest: 90, w: 118, bw: 176, draw: V => {
    face(V, ERA3.rb, 'rub', 1); face(V, ERA3.rbT, 'rub', 0); face(V, ERA3.rbE, 'rub', 3); face(V, ERA3.wear, 'slate', 3, { on: WPA }); face(V, ERA3.w2, 'slate', 2, { on: WPA }); face(V, ERA3.sl, 'blue', 2, { g: WPB, dz: 1.4 }); face(V, ERA3.slT, 'blue', 0, { g: WPB, dz: 1.4 }); face(V, ERA3.st, 'white', 1, { g: WPB, dz: 1.4 }); face(V, ERA3.stT, 'white', 0, { g: WPB, dz: 1.4 }); face(V, ERA3.ln, 'yellow', 1, { g: WPB, dz: 1.4 });
  } },
  comma: { len: 27, th: 9, c: 14, rest: 142, w: 116, bw: 150, draw: V => {
    face(V, COM3.sh, 'ink', 2); face(V, COM3.lt, 'ink', 0, { on: WPA }); face(V, COM3.rm, 'ink', 4, { on: WPA }); face(V, COM3.hi, 'white', 0, { on: WPA }); face(V, COM3.e1, 'white', 0, { on: WPA }); face(V, COM3.e2, 'white', 0, { on: WPA });
  } },
};
// 站着的样子按“怎么拿”分五种，不按人也不按件。carry = 跑起来还端在身前，其余拖在身后跑
const ARMSTAND = {
  light: { A: [16, 86], w: 150 }, long: { A: [-6, 66], w: 112 }, heavy: { A: [-10, 62], w: 116, carry: 1 },
  low: { A: [16, 78], w: 4, carry: 1 }, toss: { A: [2, 78], B: [26, 84], w: 180, carry: 1, le: -2 },
};
const armKeyOf = e => e.arm.as || e.arm.k;
function armLook(e) { // “这个人 + 这件武器”的站姿：腿和身子还是他自己的，只换手和武器角度
  const b = e.d.look, k = armKeyOf(e), id = b + '#' + k; if (STY[id]) return id; const S = styleOf(b), V = ARMV[k], P = ARMSTAND[V.st || ARMS[k].cls]; return STY[id] = { ...S, armed: 1, carry: P.carry, arms: Math.min(S.arms, .5), idle: Object.assign({}, S.idle, { A: P.A, w: V.w ?? P.w, le: S.idle.le + (P.le || 0) }, P.B ? { B: P.B } : {}) }, id;
}
// 每帧给姿势贴标签：拿着哪件、在手里还是背后、前手搭上去多少
function armTag(e, r, p) {
  const k = armKeyOf(e), m = e.st === 'move' ? M[e.mv] : null, bk = e.hold || e.st === 'roll' || e.st === 'script' || (m && !m.arm) ? 1 : 0, two = ARMV[k].g2 && !bk && !(e.st === 'free' && e.running) && (e.st === 'free' || e.st === 'move' || e.st === 'block') ? 1 : 0; r.ik = lerp(r.ik || 0, two, .4);
  return Object.assign({}, p, { arm: k, bk, ik: r.ik > .03 ? r.ik : 0, miss: e.arm.as ? 1 : 0, ph: k === 'cube' && hash(G.tick >> 2) > .86 ? 1.8 : 0 });
}
const armOff = p => Object.assign({}, p, { arm: '', bk: 0, ik: 0, miss: 0 });
// 打到地面就顺着地面转平，不往地里插
function armAng(p, hA, low, s, ws) {
  let w = p.w === undefined ? 60 : p.w; const A = ARMV[p.arm]; if (p.bk || p.air > .5 || Math.abs(p.rot || 0) > 20 || Math.abs(Math.sin(w * RAD)) < .62) return w; const top = low + (p.up || 0) * s + 2, d = Math.sin(w * RAD) < 0 ? -4 : 4;
  for (let i = 0; i < 26 && hA[1] + (Math.cos(w * RAD) * A.len + Math.abs(Math.sin(w * RAD)) * (A.th || 2)) * ws > top; i++) w += d; return w;
}
// 前手去够柄：够不着就沿着柄往回滑，永远不离开柄
function armIK(p, s, ws, sh, hA, el, ha) {
  const g = ARMV[p.arm].g2; if (!g || p.bk) return; const w = p.aw * RAD, dx = Math.sin(w), dy = Math.cos(w), a = 7.6 * s, R = a * 1.96, qx = hA[0] - sh[0], qy = hA[1] - sh[1], b = qx * dx + qy * dy, D = b * b - qx * qx - qy * qy + R * R; let l = g * ws; if (D <= 0) l = clamp(-b, -6 * s, l); else { const r = Math.sqrt(D); l = clamp(l, -b - r, -b + r); }
  if (Math.abs(l) < 4.6 * s) l = l < 0 ? -4.6 * s : 4.6 * s; const tx = lerp(ha[0], hA[0] + dx * l, p.ik) - sh[0], ty = lerp(ha[1], hA[1] + dy * l, p.ik) - sh[1], d0 = Math.hypot(tx, ty) || 1, d = Math.min(d0, a * 1.99), ux = tx / d0, uy = ty / d0, h = Math.sqrt(Math.max(0, a * a - d * d / 4)), sg = ux >= -.2 * Math.abs(uy) ? 1 : -1; // 肘朝下
  el[0] = sh[0] + ux * d / 2 - uy * h * sg; el[1] = sh[1] + uy * d / 2 + ux * h * sg; ha[0] = sh[0] + ux * d; ha[1] = sh[1] + uy * d;
}
const armSkin = () => { for (let y = Math.max(4, qy0); y <= qy1; y++) for (let x = Math.max(2, qx0), i = y * SW + x; x <= qx1; x++, i++) if (b3g[i] === WPA || b3g[i] === WPB) b3r[i] = RID3[((x >> 2) + (y >> 2)) & 1 ? 'missK' : 'miss']; }; // 形状猜对了，贴图还是没找到
function armDraw(T, J, p, s, sc, wl) {
  const A = ARMV[p.arm], ws = CH * WSC * sc; if (!p.bk) { A.draw(armV(T, J.haA, p.aw, ws, wl, 8.6, p.ph)); if (p.miss) armSkin(); return; }
  const w = A.bw - (p.le * 1.25 + (p.cu || 0)) * (A.bw > 90 ? 1 : .4), o = [J.chest[0] - 6.4 * s, J.chest[1] + 4.6 * s], dx = Math.sin(w * RAD), dy = Math.cos(w * RAD); A.draw(armV(T, [o[0] - dx * A.c * ws, o[1] - dy * A.c * ws], w, ws, 1, -12, p.ph));
}
function armBody(c, M) { armDraw(c.T, c.J, c.p, c.s, c.opt.sc || 1, c.wl); if (c.p.ik > .4 && !c.p.bk) hand3(c, WPH, c.J.elB, c.J.haB, 13, 1, M.handR || M.skin, M.fist || 1); }
function armOver(T, J, s, p, wl, sc, K) { const a = [bx0, bx1, by0, by1]; b3g.fill(0); b3n = 0; qx0 = SW; qx1 = 0; qy0 = SH; qy1 = 0; armDraw(T, J, p, s, sc, wl); resolve3({}); bx0 = Math.min(a[0], bx0); bx1 = Math.max(a[1], bx1); by0 = Math.min(a[2], by0); by1 = Math.max(a[3], by1); if (p.bk) return;
  const h = T(J.haA), e = T([lerp(J.elA[0], J.haA[0], .55), lerp(J.elA[1], J.haA[1], .55)]); if (K.stick) { capRaster(...e, 1.35 * s + .9, ...h, 1.9 * s + .9, { m: pack([23, 20, 31]) }, 0, { flat: 1 }); capRaster(...e, 1.35 * s, ...h, 1.9 * s, ramp('#ffffff'), 0, { flat: 1 }); } else { capRaster(...e, .75 * s, ...h, .75 * s, ramp(K.wire), 0, { flat: 1 }); dot(h[0] - 1, h[1] - 1, 4, 4, '#ff5bd0'); } } // 线框人、火柴人没有立体身体，武器单独补一层

// ── 共用姿势（名字和 arms.js 里的招式对应）──
Object.assign(POSE, {
  aL1w: K_(-8, -.8, [138, 190], [60, 100], [-16, -30], [22, -10], 226, { hd: -2, an: -1, sq: 1 }), aL1c: K_(20, .75, [92, 86], [-20, 30], [-38, -52], [46, 2], 78, { an: -1, hd: -11, face: 4 }), aL1f: K_(28, 1, [38, 12], [-42, -10], [-42, -58], [50, -2], 14, { an: -1, hd: -15, face: 4 }),
  aL2w: K_(24, .9, [12, -34], [-36, 0], [-38, -56], [50, -6], -48, { an: -1, hd: -13, cu: 5 }), aL2c: K_(6, .2, [94, 104], [-30, 20], [-30, -46], [38, 2], 104, { an: -1, hd: -4, face: 4 }), aL2f: K_(-12, -.3, [146, 168], [-44, 0], [-22, -34], [28, 0], 196, { an: -1, hd: 5, face: 4 }),
  aL3a: K_(14, -.7, [-34, -58], [60, 90], [-24, -48], [36, -10], -66, { an: -1, sq: 2, cu: 6, hd: -8 }), aL3w: K_(-22, -1, [176, 212], [108, 140], [-26, -46], [32, -22], 248, { up: 3, hd: 2, sk: .07, cu: -6, face: 2 }), aL3c: K_(44, .9, [68, 56], [-56, -60], [-54, -66], [68, -16], 48, { hd: -26, cu: 10, an: 1, sk: -.05, face: 2 }), aL3f: K_(48, .9, [44, 26], [-64, -78], [-56, -68], [70, -18], 56, { hd: -28, cu: 10, an: 1, face: 4 }),
  aP1w: K_(-12, -.9, [-64, 40], [66, 78], [-10, -40], [20, -20], 92, { an: -1, hd: 7, sq: 1 }), aP1c: K_(34, 1, [90, 88], [56, 90], [-58, -62], [64, -6], 90, { an: -1, hd: -20, hx: 5, face: 4 }),
  aP2w: K_(6, -1, [-60, -84], [20, 46], [-20, -38], [32, -8], -104, { an: 1, sq: 1, hd: 0, face: 4 }), aP2c: K_(24, 1, [84, 82], [10, 50], [-46, -58], [50, 0], 82, { an: 1, hd: -14, face: 2 }), aP2f: K_(18, 1, [124, 138], [30, 70], [-44, -56], [48, 0], 146, { an: 1, hd: -10, face: 4 }),
  aP3a: K_(6, .4, [60, 100], [40, 80], [-24, -40], [30, -8], 150, { an: -1, sq: 1, hd: -4 }), aP3w: K_(-26, -.4, [178, 210], [170, 200], [-26, -42], [30, -16], 226, { cu: -8, up: 3, sk: .08, face: 2 }), aP3c: K_(52, .6, [66, 52], [66, 52], [-56, -68], [72, -26], 58, { cu: 12, hd: -32, an: 1, sk: -.08, face: 2 }), aP3f: K_(50, .6, [58, 44], [58, 44], [-54, -66], [70, -24], 50, { cu: 12, hd: -30, an: 1, face: 4 }),
  aH1w: K_(2, -1, [-58, -80], [14, 40], [-22, -38], [34, -8], -96, { an: 1, sq: 2, face: 4 }), aH1c: K_(30, 1, [86, 88], [40, 70], [-48, -60], [54, 2], 88, { an: 1, hd: -16, hx: 3, face: 2 }), aH1f: K_(24, 1, [122, 136], [60, 100], [-46, -58], [52, 0], 142, { an: 1, hd: -12, face: 4 }),
  aH2w: K_(-26, -.1, [184, 214], [174, 204], [-26, -36], [30, -8], 230, { cu: -10, hd: 4, sk: .08, up: 4, face: 2 }), aH2c: K_(58, .2, [64, 44], [66, 46], [-56, -64], [76, -30], 46, { cu: 14, hd: -34, sk: -.1, sq: 2, face: 2, an: 1 }), aH2f: K_(54, .2, [58, 40], [60, 44], [-54, -60], [72, -26], 40, { cu: 12, hd: -30, sk: -.03, face: 4, an: 1 }),
  aPk: K_(58, .5, [26, 0], [-20, 20], [26, -62], [62, -36], 20, { cu: 18, hd: -18, sq: 3 }),
  aT1w: K_(-16, -1, [-108, -196], [84, 92], [-30, -44], [36, -14], 96, { an: -1, hd: 2, face: 4 }), aT1c: K_(32, 1, [104, 90], [-50, -30], [-52, -66], [62, -6], 90, { an: 1, hd: -20, face: 2 }), aT1f: K_(46, 1, [46, 20], [-60, -50], [-56, -72], [66, -14], 60, { an: 1, hd: -26, face: 4 }),
  aT2w: K_(-26, 0, [184, 212], [176, 206], [-28, -42], [34, -12], 204, { cu: -9, hd: 4, sk: .05, face: 4 }), aT2c: K_(40, .3, [94, 80], [102, 86], [-52, -66], [60, -8], 92, { hd: -24, an: 1, face: 2 }), aT2f: K_(50, .3, [58, 42], [66, 50], [-56, -70], [66, -14], 60, { hd: -28, cu: 6, an: 1, face: 4 }),
  aT3w: K_(8, -1, [-60, -92], [54, 76], [-22, -42], [34, -8], -96, { an: 1, sq: 2, hd: -2, face: 4 }), aT3c: K_(22, 1, [94, 92], [-40, 0], [-46, -60], [52, 0], 92, { an: 1, hd: -13, face: 2 }), aT3f: K_(16, 1, [128, 140], [-54, -20], [-44, -58], [50, 0], 136, { an: 1, hd: -9, face: 4 }),
  aT4w: K_(24, -.8, [-64, -92], [56, 74], [-30, -62], [48, -20], -86, { an: 1, sq: 2, hd: -14, face: 4 }), aT4c: K_(56, .7, [46, 58], [-44, -20], [-72, -98], [78, -34], 60, { cu: 12, hd: -36, sq: 3, an: 1, face: 2 }), aT4f: K_(48, .7, [98, 112], [-56, -30], [-70, -94], [74, -30], 100, { cu: 10, hd: -32, sq: 2, an: 1, face: 4 }),
  aTAw: K_(-20, -.3, [182, 208], [168, 196], [-10, -70], [40, -52], 200, { air: 1, cu: -8, hd: -4, sk: .06, face: 4 }), aTAc: K_(32, .5, [92, 72], [100, 78], [-24, -86], [40, -68], 88, { air: 1, cu: 10, hd: -16, face: 2 }),
});

// ── 地上、飞行、碎片：按角度缓存成小图 ──
const armCv = new Map();
function armSprite(k, ang, o = {}) { // 返回 { cv, ox, oy }，(ox, oy) 是武器中心在图里的位置
  ang = ((Math.round(ang / 15) * 15) % 360 + 360) % 360; const env = o.env || ENV[G && G.world ? G.world.id : 'none'] || ENV.none, key = `${k}|${ang}|${o.rest || 0}|${env.id}|${o.outline || ''}|${o.tint || ''}|${o.ph || 0}|${o.fl || 1}|${o.miss || 0}`; let q = armCv.get(key); if (q) return q; if (armCv.size > 420) armCv.clear();
  const A = ARMV[k], w = o.rest ? A.rest : ang, ws = CH * WSC, dx = Math.sin(w * RAD), dy = Math.cos(w * RAD); sbuf.fill(0); b3g.fill(0); b3n = 0; qx0 = SW; qx1 = 0; qy0 = SH; qy1 = 0; V3.now = 1; A.draw(armV(p => [OX + p[0], 150 + p[1]], [-dx * A.c * ws, -dy * A.c * ws], w, ws, 1, 8, o.ph)); if (o.miss) armSkin(); resolve3({}); finishPix({ env, fl: o.fl || 1, outline: o.outline, tint: o.tint });
  let x0 = SW, x1 = 0, y0 = SH, y1 = 0; for (let y = Math.max(0, by0 - 1); y <= Math.min(SH - 1, by1 + 1); y++) for (let x = Math.max(0, bx0 - 1); x <= Math.min(SW - 1, bx1 + 1); x++) if (sbuf[y * SW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const W = Math.max(1, x1 - x0 + 1), H = Math.max(1, y1 - y0 + 1), cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(shared(), -x0, -y0, x0, y0, W, H); q = { cv, ox: OX - x0, oy: 150 - y0, w: W, h: H }; armCv.set(key, q); return q;
}
function armBlit(c, q, x, y, f = 1, kx = 1, ky = 1) { x = Math.round(x); y = Math.round(y); const w = Math.round(q.w * kx), h = Math.round(q.h * ky), ox = Math.round(q.ox * kx), oy = Math.round(q.oy * ky); if (f < 0) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(q.cv, -ox, y - oy, w, h); c.restore(); } else c.drawImage(q.cv, x - ox, y - oy, w, h); }

// 真人脚边那件（能捡 / 能打飞）：亮边 + 按键提示，一帧只算一次
let armHotT = -1, armHotL = [];
function armHot() {
  if (armHotT === G.tick) return armHotL; armHotT = G.tick; armHotL = []; if (G.tut || G.cine || G.team || G.over) return armHotL;
  for (const s of G.slots) { if (!s.human || (Net.lock && s !== meSlot())) continue; const e = byId(s.eid); if (!e || !alive(e) || e.arm || e.hold || e.y > 0 || (e.st !== 'free' && e.st !== 'move')) continue; const own = !BARE[e.def], q = armNear(e, own ? 46 : 26, own ? 18 : 15); if (q && !armHotL.some(h => h.q === q)) armHotL.push({ q, e, own, dn: !own && armFoe(e) }); }
  return armHotL;
}
const star4 = (c, x, y, r, col) => { c.fillStyle = col; c.fillRect(x - r, y, r * 2 + 1, 1); c.fillRect(x, y - r, 1, r * 2 + 1); if (r > 2) c.fillRect(x - 1, y - 1, 3, 3); };
function drawArmItem(c, q) {
  const X = sx(q.x), G0 = sy(q.z); if (X < -70 || X > VW + 70) return; const A = ARMV[q.k], air = q.y > 0, hot = armHot().some(h => h.q === q), ph = q.k === 'cube' && hash((G.tick >> 2) + q.id) > .84 ? 1.8 : 0, o = { outline: hot ? '#fff3a0' : '', ph }, s = air ? armSprite(q.k, A.rest + Math.floor(q.t * 1.6) * 15 * (q.vx < 0 ? -1 : 1), o) : armSprite(q.k, 0, { ...o, rest: 1 }), k = clamp(1 - q.y / 220, .3, 1);
  pxOval(c, X, G0, Math.max(8, Math.min(40, s.w * .46)) * k, 3.4 * k, 'rgba(26,12,38,.5)'); if (air) { armBlit(c, s, X, G0 - q.y - 12); return; }
  c.drawImage(s.cv, X - (s.w >> 1), G0 - s.h + 2); const u = (G.tick + q.id * 29) % 110; if (u < 16) { const r = [0, 1, 2, 3, 3, 2, 1, 0][u >> 1]; if (r) star4(c, X - (s.w >> 1) + Math.round(s.w * (.2 + u * .04)), G0 - Math.round(s.h * .8), r, '#ffffff'); }
}
function armGround(c, p, X, Y) {
  if (p.k === 'arm') { const k = clamp(1 - p.y / 240, .3, 1), w = (p.look === 'bamboo' ? 34 : 15) * k; pxOval(c, X, Y, w, 3.4 * k, 'rgba(26,12,38,.5)'); return; }
  if (p.k !== 'puddle') return; const left = p.ttl - p.t, k = Math.min(1, p.t / 7) * (left < 50 ? left / 50 : 1), R0 = p.r * k; if (R0 < 3) return;
  for (const [m, col, dy] of [[1, '#0c0a14', 1], [.93, '#1d1a2a', 0]]) for (let i = 0; i < 7; i++) { const a = i * .9 + hash(p.id + i) * .8, d = i ? R0 * .52 : 0, r = (i ? R0 * (.3 + hash(p.id * 3 + i) * .22) : R0 * .74) * m; pxOval(c, X + Math.cos(a) * d, Y + Math.sin(a) * d * .42 + dy, r, r * .42, col); }
  pxLine(c, X - R0 * .5, Y - R0 * .16, X - R0 * .1, Y - R0 * .23, 2, 1, '#6a6488'); pxLine(c, X + R0 * .1, Y + R0 * .1, X + R0 * .36, Y + R0 * .06, 1, 1, '#4a4562'); const u = p.t % 70; if (u < 22 && left > 60) pxArcs(c, X + (hash(p.t / 70 | 0) - .5) * R0 * .7, Y, 3 + u * .7, 1.4 + u * .3, 1, '#6a6488', u / 22, p.id);
}
// 每种飞法一眼就分得开：直飞拉直线，打转带圆弧，弹跳留一串影子，回旋两道环，墨坛滴着墨，橡皮贴地扬屑
function drawArmProj(c, p, X, Y) {
  const F = sgn(p.vx || p.face), t = p.t, k = p.look, ours = p.team === 0, a1 = ours ? '#fff0b0' : '#ff9a86', a2 = ours ? '#d89a3a' : '#a8323c', y = Y - 11, L = ARMV[k].len * .8, back = i => [X - p.vx * i, p.g ? y + p.vy * i + .5 * p.g * i * i : y];
  switch (p.fl) {
    case 'dart': for (let i = 0; i < 5; i++) { const l = 26 + hash(i + (t >> 1)) * 46, h = [-7, 6, -3, 9, 1][i]; pxLine(c, X - F * 34, y + h, X - F * (34 + l), y + h, i % 2 ? 2 : 1, 1, i % 2 ? a1 : '#ffffff'); } armBlit(c, armSprite(k, 90), X, y, F); { const u = t % 6; pxLine(c, X + F * (44 - u * 5), y - 2 - u, X + F * (30 - u * 6), y - 5 - u, 2, 1, '#ffffff'); pxLine(c, X + F * (44 - u * 5), y + 3 + u, X + F * (30 - u * 6), y + 6 + u, 2, 1, a1); } break;
    case 'spin': { const an = t * 26; for (const [i, col] of [[3, a2], [1.6, a1]]) { const [bx, by] = back(i); armBlit(c, armSprite(k, an - i * 26, { tint: col }), bx, by, F); } armBlit(c, armSprite(k, an), X, y, F); pxArcs(c, X, y, L, L, 2, '#ffffff', .72, t * .8); pxArcs(c, X, y, L + 4, L + 4, 1, a1, .78, t * .8 + 2); break; }
    case 'bounce': { for (let i = 4; i > 0; i--) { const [bx, by] = back(i * 1.7); pxOval(c, bx, by, 8 - i * 1.4, 8 - i * 1.4, i > 2 ? a2 : a1); } const q = p.y < 7 && p.vy > 0 ? 1 : 0; armBlit(c, armSprite(k, t * 17), X, y + q * 2, F, 1 + q * .22, 1 - q * .22); if (p.aim && t % 2) star4(c, X - F * 12, y + 8, 3, '#ffcf3e'); break; }
    case 'boom': {
      if (k === 'hat') { const hv = p.hv > 0 && !p.ret; for (let i = 0; i < 3; i++) pxArcs(c, X, y + 3, 24 + i * (hv ? 5 : 3), 6 + i * 1.6, i ? 1 : 2, i ? a1 : '#ffffff', .45 + i * .12, t * .7 + i * 2); const [bx, by] = back(2.4); if (!hv) armBlit(c, armSprite(k, 90, { tint: a1 }), bx, by, F); armBlit(c, armSprite(k, 90, { ph: +((t * .55 % (TAU / 8)).toFixed(1)) }), X, y + (hv ? Math.round(Math.sin(t * .8)) : 0), F); break; }
      const an = -t * 41; for (const [i, col] of [[2.6, a2], [1.3, a1]]) { const [bx, by] = back(i); armBlit(c, armSprite(k, an + i * 41, { tint: col }), bx, by, F); } armBlit(c, armSprite(k, an), X, y, F); pxArcs(c, X, y, L * .95, L * .95, 3, '#ffffff', .62, -t * 1.1); pxArcs(c, X, y, L * .7, L * .7, 1, a1, .6, -t * 1.1 + 2); if (p.ret) for (let i = 1; i < 5; i++) star4(c, Math.round(X - p.vx * i * 2.2), Math.round(y + Math.sin(t + i) * 5), 2, i % 2 ? '#ffffff' : a1); break;
    }
    case 'shatter': for (let i = 0; i < 7; i++) { const [bx, by] = back(i * .9 + 1), r = 3.4 - i * .4; pxOval(c, bx + (hash(i + (t >> 1)) - .5) * 9, by - 4 + hash(i * 3 + t) * 12, r, r, i % 3 ? '#17151f' : '#45405e'); } armBlit(c, armSprite(k, 180 - t * 11), X, y, F); break;
    case 'slide': { const y1 = Y - 9; for (let i = 0; i < 6; i++) { const l = 14 + hash(i * 5 + (t >> 1)) * 40; pxLine(c, X - F * 18, Y - 1 - i * 3, X - F * (18 + l), Y - 1 - i * 3, i < 2 ? 2 : 1, 1, i % 2 ? a1 : '#ffffff'); } armBlit(c, armSprite(k, 90), X, y1 + (t % 4 < 2 ? 0 : -1), F); pxLine(c, X + F * 17, Y - 1, X + F * 23, Y - 7, 2, 1, '#ffffff'); break; }
  }
}

// ── 碎裂等特效：位置全用算式推出来（一帧里可能被画好几遍，不能边画边改）──
Object.assign(LIFE, { shards: 54, glitch: 16, paper: 62, crumb: 26 });
const ARMFX = {
  shards(c, f, X, Y, u) { // 把武器自己的图切成十来块飞出去，落地弹一下
    const s = armSprite(f.look, 0, { rest: 1 }), long = s.w > s.h * 3, nx = long ? 7 : 4, ny = long ? 2 : 3, cw = Math.ceil(s.w / nx), ch = Math.ceil(s.h / ny), t = f.t, g = .36;
    if (t < 4) { const q = armSprite(f.look, 0, { rest: 1, tint: '#ffffff' }); c.drawImage(q.cv, X - (q.w >> 1), Y - (q.h >> 1)); } if (t < 12) { const r = 8 + t * 3.6; pxArcs(c, X, Y, r, r, t < 5 ? 4 : 2, t < 5 ? '#ffffff' : '#ffe0a0', t / 13, f.sd); for (let i = 0; i < 9; i++) { const a = i * .7 + f.sd, r0 = 6 + t * 3.4, l = 11 * (1 - t / 12); pxLine(c, X + Math.cos(a) * r0, Y + Math.sin(a) * r0, X + Math.cos(a) * (r0 + l), Y + Math.sin(a) * (r0 + l), 2, 1, i % 3 ? '#ffffff' : '#ffcf7a'); } }
    if (t >= 3) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const n = i * ny + j, h1 = hash(f.sd + n * 7), h2 = hash(f.sd * 3 + n * 13), T0 = t - 3, x0 = (i + .5) * cw - s.w / 2, y0 = Math.max(2, f.y + s.h / 2 - (j + .5) * ch), vx = x0 * .1 + (h1 - .5) * 3.4 + (f.dir || 1) * 1.7, vy = 2.2 + h2 * 4.6, tl = (vy + Math.sqrt(vy * vy + 2 * g * y0)) / g, vb = (g * tl - vy) * .36, tt = Math.max(0, T0 - tl), tb = Math.min(tt, 2 * vb / g);
      if (u > .62 + h1 * .34 && (t + n) % 3) continue; const x = X + x0 + vx * Math.min(T0, tl) + vx * .4 * tb, y = T0 < tl ? y0 + vy * T0 - g * T0 * T0 / 2 : Math.max(0, vb * tb - g * tb * tb / 2), k = Math.floor((T0 < tl ? T0 : tl + tb * .5) / 4 * (h1 > .5 ? 1 : -1)), z = u > .8 ? .7 : 1;
      c.save(); c.translate(Math.round(x), Math.round(Y + f.y - y - 2)); c.rotate(k * Math.PI / 2); c.drawImage(s.cv, i * cw, j * ch, cw, ch, -(cw * z >> 1), -(ch * z >> 1), Math.round(cw * z), Math.round(ch * z)); c.restore();
    }
  },
  glitch(c, f, X, Y, u) { const q = f.t >> 1; for (let i = 0; i < (f.n || 8) * 2; i++) { const h = hash(f.sd + i * 5 + q * 31), g = hash(f.sd * 2 + i * 9 + q * 17), r = 30 * (1 - u * .5); if (hash(i + q) < u) continue; c.fillStyle = ['#ff3fdc', '#120d1a', '#27e0d0', '#ffffff', '#ff3fdc', '#120d1a'][i % 6]; const s = 3 + (h * 3 | 0) * 2; c.fillRect(X + Math.round((h - .5) * r * 2 / 4) * 4, Y + Math.round((g - .5) * r * 2 / 4) * 4, i % 4 ? s : s * 3, i % 4 ? s : 2); } },
  paper(c, f, X, Y, u) { for (let i = 0; i < f.n; i++) { if (u > .8 && (f.t + i) % 2) continue; const h = hash(f.sd + i * 7), g = hash(f.sd + i * 3 + 1), e = (1 - Math.exp(-.11 * f.t)) / .11, x = X + (h - .5) * 7 * e + Math.sin(f.t * .13 + i * 2) * 7, y = Math.min(Y + f.y - 5, Y - (2 + g * 3.4) * e + f.t * (.9 + h * .7)); drawPaper(c, x, y, y >= Y + f.y - 5 ? .3 + h : f.t * .22 + i); if (i % 3 === 0) { c.fillStyle = '#e8344a'; c.fillRect(Math.round(x) - 1, Math.round(y) - 3, 3, 1); c.fillRect(Math.round(x), Math.round(y) - 4, 1, 3); } } }, // 满天飞的作业本，三张里有一张画着红叉
  crumb(c, f, X, Y, u) { for (let i = 0; i < f.n; i++) { if (u > .7 && (f.t + i) % 2) continue; const h = hash(f.sd + i * 7), g = hash(f.sd + i * 11), vy = 1 + g * 2.4, x = X + (h - .5) * 5 * f.t * (1 - u * .4), y = Math.min(Y + f.y - 1, Y - vy * f.t + .13 * f.t * f.t); c.fillStyle = '#2f2338'; c.fillRect(Math.round(x) - 1, Math.round(y), 4 + (i % 2), 3); c.fillStyle = i % 3 ? '#e6ccd4' : '#8a86a0'; c.fillRect(Math.round(x), Math.round(y), 2 + (i % 2), 1); } },
};

// ── 提示：脚边的键帽、手里还能用几下 ──
function armCap(x, y, k, s, c = '#fff3a0') { const tw = 12 * s.length, w = 15 + 3 + tw, x0 = Math.round(x - w / 2); R(x0, y, 15, 16, '#1a1024'); R(x0 + 1, y + 1, 13, 13, '#fff6da'); R(x0 + 1, y + 11, 13, 3, '#c8b088'); T(k, x0 + 7.5, y - .5, { al: 'center', c: '#2a1636', ol: null }); T(s, x0 + 18, y + 1, { c }); }
function armTips() {
  if (G.tut || G.fade || G.cine || G.team || G.pick || G.over || G.phase === 'ending') return; const b = (G.tick >> 4) % 2;
  for (const h of armHot()) { const x = clamp(vx_(h.q.x - G.cam), 52, VW - 52), y = vy_(FY + h.q.z) + 7 + b; if (h.own) armCap(x, y, keyName('J'), '打飞它', '#ffd0a0'); else if (h.dn && byTouch()) armCap(x, y, 'J', '往下划捡'); else armCap(x, y, h.dn ? '↓' : keyName('J'), h.dn ? '+' + keyName('J') + ' 捡' : '捡' + ARMS[h.q.k].name); }
  for (const s of G.slots) {
    const e = byId(s.eid); if (!s.human || !e || !e.arm || !alive(e) || e.hide > 0) continue; const a = e.arm, w = ARMS[a.k], x = Math.round(vx_(e.x - G.cam)), y = Math.round(vy_(FY + e.z)) + 7;
    if (w.n > 1 && (G.tick - a.t < 100 || a.n <= 2)) { const W = w.n * 4 - 1, low = a.n <= 2; R(x - (W >> 1) - 2, y, W + 4, 6, '#1a1024'); for (let i = 0; i < w.n; i++) R(x - (W >> 1) + i * 4, y + 1, 3, 4, i < a.n ? low ? b ? '#ff6a4a' : '#ffb0a0' : '#ffe08a' : '#4a3d5a'); }
    if (G.tick - a.t0 < 170 && e.y <= 0) { const Y = vy_(FY + e.z - e.d.h) - 34; if (Net.lock && s !== meSlot()) continue; if (w.cls === 'toss') armCap(x, Y, keyName('J'), '扔出去'); else if (byTouch()) armCap(x, Y, 'J', '往下划扔出去'); else armCap(x, Y, '↓', '+' + keyName('J') + ' 扔出去'); }
  }
}
