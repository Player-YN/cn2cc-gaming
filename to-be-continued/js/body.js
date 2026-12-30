'use strict';
// ───────── 立体人物：连续曲面 + 同一个光源 + 互相投影，再压成像素；头部逐块手绘 ─────────
// 每个像素记：深度 z、受光 l（≥9 表示手绘的固定色阶）、色阶表 r、部件 g、曲面坐标 u(沿肢体) v(-1 背侧 ~ +1 正面)
const V3 = { off: false }, BODY = {};
const b3z = new Float32Array(SW * SH), b3l = new Float32Array(SW * SH), b3u = new Float32Array(SW * SH), b3v = new Float32Array(SW * SH), b3r = new Uint8Array(SW * SH), b3g = new Uint8Array(SW * SH), b3q = new Uint8Array(SW * SH);
let qx0 = SW, qx1 = 0, qy0 = SH, qy1 = 0; const stamps3 = [];
const LX = -.38, LY = -.66, LZ = .65; // 光从左上前方来
// 色阶：亮 → 暗 五级 + 描边色。暗部偏冷偏紫，亮部偏暖，手工挑的，不是乘黑
const PAL3 = {
  skinL: ['#fff0dc', '#fbd9bd', '#eab596', '#c98678', '#95586a', '#43203a'],
  white: ['#fffef6', '#eeebf5', '#c4bedd', '#8f88b6', '#5f588c', '#2b2446'],
  ink: ['#847ea8', '#534d72', '#38334e', '#262137', '#191527', '#0d0a16'],
  boot: ['#a09ac0', '#5d5678', '#3a354c', '#282337', '#1a1626', '#0d0a16'],
  hairB: ['#a9b2ea', '#5c5a92', '#36314f', '#252038', '#181428', '#0c0914'],
  red: ['#ffab94', '#f0505a', '#cb2c46', '#941e42', '#611639', '#2d0a21'],
  gold: ['#fff6c8', '#f5cf6a', '#d29a3c', '#94602e', '#603a2c', '#2c1720'],
  wood: ['#f0c088', '#c98a50', '#9a6038', '#6c3f30', '#48282a', '#22121c'],
  sole: ['#c9c4dc', '#8f88aa', '#665f82', '#484262', '#322c48', '#151022'],
};
const RP3 = [null], RID3 = {}; for (const k in PAL3) { RID3[k] = RP3.length; RP3.push(PAL3[k].map(h => pack(hex(h)))); }

// ── 曲面放样：沿一条弯曲的中线扫过去，正面 / 背面可以不一样宽 ──
// P: [{x,y,a 正面半宽,b 背面半宽,t 厚度,u}]  o: z 基准深度, ramp, bands [[u0,u1,色阶,明暗]], dl 整体明暗, pleat 褶裥, cut0/cut1 端头切平
const b3m = new Uint16Array(SW * SH), b3list = new Int32Array(SW * SH * 3); let b3n = 0, b3id = 0; // 每块曲面自己的像素清单
function loft(g, P, o) {
  const n = P.length - 1, R = RID3[o.ramp], dl = o.dl || 0, BD = o.bands, nb = BD ? BD.length : 0, pl = o.pleat || 0, pf = o.pf || 6, pp = o.pp || 0, z0 = o.z, start = b3n; if (++b3id > 65000) { b3m.fill(0); b3id = 1; } const id = b3id;
  let pa = 0, na = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x);
  for (let k = 0; k < n; k++) {
    const A = P[k], C = P[k + 1], dx = C.x - A.x, dy = C.y - A.y, L = Math.sqrt(dx * dx + dy * dy) || 1e-4, ux = dx / L, uy = dy / L, ma = Math.max(A.a, C.a), mb = Math.max(A.b, C.b), m = Math.max(ma, mb) + 1, da = C.a - A.a, db = C.b - A.b, sa = da / L * .7, sb = db / L * .7;
    const ca = na; na = k < n - 1 ? Math.atan2(P[k + 2].y - C.y, P[k + 2].x - C.x) : ca; const t0 = k ? Math.min(1.2, Math.abs(Math.tan(ca - pa))) : 0, t1 = k < n - 1 ? Math.min(1.2, Math.abs(Math.tan(na - ca))) : 0; pa = ca;
    const x0 = Math.max(2, Math.floor(Math.min(A.x, C.x) - m)), x1 = Math.min(SW - 3, Math.ceil(Math.max(A.x, C.x) + m)), y0 = Math.max(4, Math.floor(Math.min(A.y, C.y) - m)), y1 = Math.min(SH - 3, Math.ceil(Math.max(A.y, C.y) + m));
    if (x0 < qx0) qx0 = x0; if (x1 > qx1) qx1 = x1; if (y0 < qy0) qy0 = y0; if (y1 > qy1) qy1 = y1;
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * SW + x0; x <= x1; x++, i++) {
      const rx = x + .5 - A.x, ry = y + .5 - A.y, sd = rx * uy - ry * ux; if (sd > ma || -sd > mb) continue;
      const al = rx * ux + ry * uy; let t = al / L, sq = sd < 0 ? -sd : sd; if (t < 0) { if (k === 0 ? (o.cut0 || -al > m) : -al > sq * t0 + .5) continue; t = 0; } else if (t > 1) { if (k === n - 1 ? (o.cut1 || al - L > m) : al - L > sq * t1 + .5) continue; t = 1; }
      const ex = rx - dx * t, ey = ry - dy * t, f = sd >= 0, w = f ? A.a + da * t : A.b + db * t, d2 = ex * ex + ey * ey; if (d2 > w * w) continue;
      const v = Math.sqrt(d2) / w, h = Math.sqrt(1 - v * v), z = z0 + (A.t + (C.t - A.t) * t) * h; if (b3g[i] && b3z[i] >= z) continue;
      const s = f ? sa : sb, u = A.u + (C.u - A.u) * t, sv = f ? v : -v; let l = (ex / w - ux * s) * LX + (ey / w - uy * s) * LY + h * LZ + dl, r = R;
      for (let q = 0; q < nb; q++) { const e = BD[q]; if (u >= e[0] && u <= e[1]) { r = RID3[e[2]]; l += e[3] || 0; } }
      if (pl) l += Math.sin(sv * pf + pp) * pl * Math.min(1, .25 + u);
      b3z[i] = z; b3l[i] = l; b3r[i] = r; b3g[i] = g; b3u[i] = u; b3v[i] = sv; if (b3m[i] !== id && b3n < b3list.length) { b3m[i] = id; b3list[b3n++] = i; }
    }
  }
  return { g, a: start, b: b3n };
}
const profAt = (T, u) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < u) i++; const a = T[i], b = T[i + 1], k = clamp((u - a[0]) / (b[0] - a[0] || 1), 0, 1), q = k * k * (3 - 2 * k); return [lerp(a[1], b[1], q), lerp(a[2], b[2], q), lerp(a[3], b[3], q)]; };
// 三个关节点 → 一条圆顺的肢体；弯得越狠，关节尖越凸
function limb3(a, b, c, T, k, o = {}) {
  const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || .01, ub = l1 / (l1 + l2), r = Math.min(o.r || .14, ub, 1 - ub), n = o.n || 12, cr = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l1 * l2), P = [];
  const at = u => u < ub ? [lerp(a[0], b[0], u / ub), lerp(a[1], b[1], u / ub)] : [lerp(b[0], c[0], (u - ub) / (1 - ub)), lerp(b[1], c[1], (u - ub) / (1 - ub))], p0 = at(ub - r), p2 = at(ub + r);
  for (let i = 0; i <= n; i++) { const u = i / n; let q; if (Math.abs(u - ub) < r) { const t = (u - ub + r) / (2 * r), m = 1 - t; q = [m * m * p0[0] + 2 * m * t * b[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * b[1] + t * t * p2[1]]; } else q = at(u); const w = profAt(T, u), j = Math.max(0, 1 - Math.abs(u - ub) / .16) * cr * (o.jt || 0); P.push({ x: q[0], y: q[1], a: (w[0] + (o.knee ? j : 0)) * k, b: (w[1] + (o.knee ? 0 : j)) * k, t: w[2] * k, u }); }
  return P;
}
// 在曲面上画图案 / 褶子：坐标是 (u, v)，跟着身体弯
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
function deco3(S, P, ramp, dl = 0) { const R = RID3[ramp], g = S.g; let u0 = 9, u1 = -9; for (const q of P) { if (q[0] < u0) u0 = q[0]; if (q[0] > u1) u1 = q[0]; } for (let k = S.a; k < S.b; k++) { const i = b3list[k], u = b3u[i]; if (u < u0 || u > u1 || b3g[i] !== g || b3l[i] >= 9) continue; if (inPoly(P, u, b3v[i])) { if (ramp) b3r[i] = R; b3l[i] += dl; } } }
// 褶子：一条暗线，靠光一侧跟着一条亮线。len/wid 是这块曲面大概多长多宽（像素）
function crease3(S, a, b, len, wid, k = .5) {
  const ax = a[0] * len, ay = a[1] * wid, dx = b[0] * len - ax, dy = b[1] * wid - ay, L2 = dx * dx + dy * dy || 1, Li = 1 / Math.sqrt(L2), g = S.g;
  for (let n = S.a; n < S.b; n++) { const i = b3list[n], px = b3u[i] * len - ax, py = b3v[i] * wid - ay, d = (px * dy - py * dx) * Li; if (d > 1 || d < -2.1 || b3g[i] !== g || b3l[i] >= 9) continue; const t = (px * dx + py * dy) / L2; if (t < 0 || t > 1) continue; const w = .75 * Math.sin((.15 + t * .85) * Math.PI) + .2; if (Math.abs(d) < w) b3l[i] -= k; else if (d < 0 && d > -w - 1.1) b3l[i] += k * .4; }
}
// ── 手绘色块：闭合曲线，第三个数为 1 的点是尖角 ──
const curveC = new Map();
function curve3(pts) { // 按原始数组缓存，只算一次
  let q = curveC.get(pts); if (q) return q; q = []; const n = pts.length, tan = i => pts[i][2] ? [0, 0] : [(pts[(i + 1) % n][0] - pts[(i + n - 1) % n][0]) * .5, (pts[(i + 1) % n][1] - pts[(i + n - 1) % n][1]) * .5];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], ta = tan(i), tb = tan((i + 1) % n); for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2; q.push([h0 * a[0] + h1 * ta[0] + h2 * b[0] + h3 * tb[0], h0 * a[1] + h1 * ta[1] + h2 * b[1] + h3 * tb[1]]); } }
  curveC.set(pts, q); return q;
}
const plX = new Float64Array(1024), plY = new Float64Array(1024), plS = new Float64Array(64);
function poly3(g, pts, map, z, ramp, idx, on) { // map 都是“旋转 + 缩放 + 平移”，取三个点就知道整个变换
  const C = curve3(pts), n = C.length, R = RID3[ramp], o = map([0, 0]), ex = map([1, 0]), ey = map([0, 1]), a = ex[0] - o[0], b = ex[1] - o[1], c = ey[0] - o[0], d = ey[1] - o[1]; let y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { const p = C[i], Y = o[1] + p[0] * b + p[1] * d; plX[i] = o[0] + p[0] * a + p[1] * c; plY[i] = Y; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } y0 = Math.max(4, Math.floor(y0)); y1 = Math.min(SH - 3, Math.ceil(y1)); if (y0 < qy0) qy0 = y0; if (y1 > qy1) qy1 = y1;
  for (let y = y0; y <= y1; y++) {
    const Y = y + .5; let m = 0; for (let i = 0, j = n - 1; i < n; j = i++) if ((plY[i] > Y) !== (plY[j] > Y) && m < 64) { const X = (plX[j] - plX[i]) * (Y - plY[i]) / (plY[j] - plY[i]) + plX[i]; let k = m++; while (k > 0 && plS[k - 1] > X) { plS[k] = plS[k - 1]; k--; } plS[k] = X; }
    for (let k = 0; k + 1 < m; k += 2) { const xa = Math.max(2, Math.ceil(plS[k] - .5)), xb = Math.min(SW - 3, Math.floor(plS[k + 1] - .5)); if (xa > xb) continue; if (xa < qx0) qx0 = xa; if (xb > qx1) qx1 = xb; for (let i = y * SW + xa, e = y * SW + xb; i <= e; i++) { const h = b3g[i]; if (on ? h !== on : h && h !== g && b3z[i] > z) continue; if (!on) b3z[i] = z; b3g[i] = g; b3l[i] = 10 + idx; b3r[i] = R; b3u[i] = .5; b3v[i] = 0; } }
  }
}
// ── 收尾：投影 → 定色阶 → 去杂点 → 只在前后分明的地方勾线 ──
const b3soft = new Float32Array(32);
function resolve3(soft) {
  const x0 = Math.max(3, qx0 - 1), x1 = Math.min(SW - 4, qx1 + 1), y0 = Math.max(5, qy0 - 1), y1 = Math.min(SH - 4, qy1 + 1), G = b3g, Z = b3z, Q = b3q, W = SW; b3soft.fill(0); for (const k in soft) b3soft[k] = soft[k];
  for (let y = y0; y <= y1; y++) for (let i = y * W + x0, e = y * W + x1; i <= e; i++) { const g = G[i]; if (!g) continue; const z = Z[i] + 2.6, j = i - W * 3 - 2, k = i - W * 2 - 1, sh = (G[j] && G[j] !== g && Z[j] > z) || (G[k] && G[k] !== g && Z[k] > z) ? 1 : 0; let l = b3l[i]; if (l >= 9) Q[i] = Math.min(4, l - 10 + sh); else { l -= sh * .46; Q[i] = l > .9 ? 0 : l > .56 ? 1 : l > .12 ? 2 : l > -.34 ? 3 : 4; } }
  for (let y = y0; y <= y1; y++) for (let i = y * W + x0, e = y * W + x1; i <= e; i++) { const g = G[i]; if (!g || b3l[i] >= 9) continue; const q = Q[i], r = b3r[i]; let n = 0, m = 0, j = i - 1; if (G[j] === g && b3r[j] === r) { if (Q[j] === q) continue; n++; m = Q[j]; } j = i + 1; if (G[j] === g && b3r[j] === r) { if (Q[j] === q) continue; n++; m = Q[j]; } j = i - W; if (G[j] === g && b3r[j] === r) { if (Q[j] === q) continue; n++; m = Q[j]; } j = i + W; if (G[j] === g && b3r[j] === r) { if (Q[j] === q) continue; n++; m = Q[j]; } if (n > 2) Q[i] = m; }
  for (let y = y0; y <= y1; y++) for (let i = y * W + x0, e = y * W + x1; i <= e; i++) {
    const g = G[i], z = g ? Z[i] + 2.2 : -1e9; let best = z, r = 0, j = i - 1, h = G[j]; if (h && h !== g && Z[j] > best && !(g && b3u[j] < b3soft[h])) { best = Z[j]; r = b3r[j]; } j = i + 1; h = G[j]; if (h && h !== g && Z[j] > best && !(g && b3u[j] < b3soft[h])) { best = Z[j]; r = b3r[j]; } j = i - W; h = G[j]; if (h && h !== g && Z[j] > best && !(g && b3u[j] < b3soft[h])) { best = Z[j]; r = b3r[j]; } j = i + W; h = G[j]; if (h && h !== g && Z[j] > best && !(g && b3u[j] < b3soft[h])) { best = Z[j]; r = b3r[j]; }
    if (r) sbuf[i] = RP3[r][5]; else if (g) sbuf[i] = RP3[b3r[i]][Q[i]];
  }
  bx0 = x0; bx1 = x1; by0 = y0; by1 = y1;
}
// 小图章：五官用，直接按像素画，只落在头上；转身翻滚时按 90° 转
function stamp3(rows, pos, dir, on, pal, sc = 1) { stamps3.push([rows, pos, dir, on, pal, sc]); }
function flush3() {
  for (const [rows, pos, dir, on, pal, sc] of stamps3) { const w = rows[0].length, h = rows.length, X = Math.round(pos[0] - w * sc / 2), Y = Math.round(pos[1] - h * sc / 2), cx = pos[0], cy = pos[1]; for (let j = 0; j < h * sc; j++) for (let i = 0; i < w * sc; i++) { const q = rows[j / sc | 0][i / sc | 0]; if (q === '.') continue; let x = X + i, y = Y + j; if (dir) { const a = x + .5 - cx, b = y + .5 - cy; [x, y] = dir === 1 ? [cx - b, cy + a] : dir === 2 ? [cx - a, cy - b] : [cx + b, cy - a]; x = Math.floor(x); y = Math.floor(y); } if (x < 0 || y < 0 || x >= SW || y >= SH) continue; const k = y * SW + x; if (b3g[k] === on) sbuf[k] = pal[q]; } } stamps3.length = 0;
}
const col3 = o => { const r = {}; for (const k in o) r[k] = pack(hex(o[k])); return r; };

function BODY3(id, p, opt) {
  V3.now = 1;   b3g.fill(0); b3n = 0; qx0 = SW; qx1 = 0; qy0 = SH; qy1 = 0; const Q = solve(id, p, opt.sc || 1), { J, s, K } = Q, T = q => { const r = Q.T(q); return [OX + r[0], OY + r[1]]; }, k1 = s / CH;
  const c = { id, J, s, K, p, T, wl: Q.wl, cl: opt.cl || 0, opt, add: (a, x, y) => [a[0] + x * s, a[1] + y * s], on: (a, b, t, x = 0, y = 0) => [lerp(a[0], b[0], t) + x * s, lerp(a[1], b[1], t) + y * s] };
  const ha = (p.le * .42 + (p.hd || 0)) * RAD * .8, ca = Math.cos(ha), sa = Math.sin(ha); c.at = q => T([J.hd[0] + (q[0] * ca - q[1] * sa) * k1, J.hd[1] + (q[0] * sa + q[1] * ca) * k1]);
  const e0 = c.at([0, 0]), e1 = c.at([1, 0]), an = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]); c.dir = ((Math.round(an / (Math.PI / 2)) % 4) + 4) % 4; c.px = Math.max(1, Math.round(k1 * .92));
  const soft = BODY[id](c) || {}; resolve3(soft); flush3();
  return { O: Q.O, s, top: Q.O.hd[1] - 9 * s, neck: Q.O.chest, head: Q.O.hd, hip: Q.O.hip, hx: Q.O.haA[0], hy: Q.O.haA[1] };
}
// 脚：贴地放平，离地跟着小腿
const SHOE3 = { boot: [[-2.1, 2.4], [-2.5, 0], [-2.5, -2.4, 1], [5.3, -2.4, 1], [6, -1.5], [5.1, -.2], [3, .8], [1.9, 2.4]], hi: [[-1.6, 1.9], [.6, 1.6], [2.8, .3], [4.9, -.6], [4.2, -.9], [1.8, -.2], [-1.4, .6]], sole: [[-2.6, -1.55, 1], [5.9, -1.55, 1], [5.4, -2.6, 1], [-2.6, -2.6, 1]] };
function foot3(c, g, f, aShin, z, ramp, far, sole = 'sole') {
  const { T, s } = c, ft = T(f), lift = clamp((OY - 3.4 * s - ft[1]) / (5 * s), 0, 1), a = lerp(90, aShin + 92, lift) * RAD, dx = Math.sin(a), dy = Math.cos(a), m = q => T([f[0] + (dx * q[0] + dy * q[1]) * s, f[1] + (dy * q[0] - dx * q[1]) * s]); poly3(g, SHOE3.boot, m, z, ramp, 2 + far); poly3(g, SHOE3.hi, m, z, ramp, 1 + far, g); poly3(g, SHOE3.sole, m, z, sole, 1 + far, g);
}
const HAND3 = { fist: [[-.9, -1.6], [1, -2.1], [2.7, -1.6], [3.1, 0], [2.7, 1.6], [1, 2.1], [-.9, 1.6]], sh: [[-.6, .5], [1.4, .8], [3.1, .1], [2.7, 1.6], [1, 2.1], [-.9, 1.6]], kn: [[1.5, -1.5], [2, -1.6], [2.1, .3], [1.6, .3]] };
function hand3(c, g, el, ha, z, far, R = 'skinL', fs = 1) { const { T } = c, s = c.s * fs, a = Math.atan2(ha[1] - el[1], ha[0] - el[0]), t0 = T(el), t1 = T(ha), sg = Math.cos(Math.atan2(t1[1] - t0[1], t1[0] - t0[0])) >= 0 ? 1 : -1, m = q => T([ha[0] + (Math.cos(a) * q[0] - Math.sin(a) * q[1] * sg) * s, ha[1] + (Math.sin(a) * q[0] + Math.cos(a) * q[1] * sg) * s]); poly3(g, HAND3.fist, m, z, R, 1 + far); poly3(g, HAND3.sh, m, z, R, 2 + far, g); poly3(g, HAND3.kn, m, z, R, 3, g); }

const pt3 = q => ({ x: q[0], y: q[1] });

