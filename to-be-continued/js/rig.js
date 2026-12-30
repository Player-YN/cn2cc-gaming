'use strict';
// ───────── 人物绘制：骨架求解 → 逐像素上色 → 环境光 / 轮廓光 ─────────
// 角度约定：0 = 竖直向下，90 = 正前方，180 = 正上方，负数 = 身后
// 站姿：远侧腿(R)在前、近侧腿(L)在后；近侧手(A)是主力手 / 持械手，远侧手(B)是前手
const SW = 336, SH = 300, OX = 168, OY = 236;
const sbuf = new Uint32Array(SW * SH);
let bx0 = SW, bx1 = 0, by0 = SH, by1 = 0;

const hex = h => h.length === 4 ? hex('#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]) : [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pack = c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
const rampCache = {};
// 六阶色：高光偏暖、暗部偏紫蓝（色相偏移，不是单纯加黑）
function ramp(h) {
  if (rampCache[h]) return rampCache[h];
  const c = hex(h);
  return rampCache[h] = {
    h: pack(mix(c, [255, 250, 230], .58)), l: pack(mix(c, [255, 240, 205], .28)), m: pack(c),
    d: pack(mix(c, [52, 26, 92], .36)), e: pack(mix(c, [34, 16, 66], .6)), o: pack(mix(c, [18, 9, 34], .82)),
  };
}
const darken = (v, k) => (255 << 24 | (((v >> 16 & 255) * k + 26 * (1 - k)) & 255) << 16 | (((v >> 8 & 255) * k + 10 * (1 - k)) & 255) << 8 | (((v & 255) * k + 16 * (1 - k)) & 255)) >>> 0;

// mode 0 填充 / 1 描边 / 2 接触阴影（把身后的部件压暗，做出前后层次）
function capRaster(x0, y0, r0, x1, y1, r1, R, mode, o) {
  const ext = mode === 1 ? 1.1 : mode === 2 ? 3 : 0, mr = Math.max(r0, r1) + ext;
  const ax = Math.max(0, Math.floor(Math.min(x0, x1) - mr)), bx = Math.min(SW - 1, Math.ceil(Math.max(x0, x1) + mr)), ay = Math.max(0, Math.floor(Math.min(y0, y1) - mr)), by = Math.min(SH - 1, Math.ceil(Math.max(y0, y1) + mr));
  if (mode < 2) { if (ax < bx0) bx0 = ax; if (bx > bx1) bx1 = bx; if (ay < by0) by0 = ay; if (by > by1) by1 = by; }
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-6, flat = o && o.flat, shine = o && o.shine;
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
    const px = x + .5, py = y + .5; let t = ((px - x0) * dx + (py - y0) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = px - x0 - dx * t, ey = py - y0 - dy * t, r = r0 + (r1 - r0) * t, d2 = ex * ex + ey * ey, i = y * SW + x;
    if (mode === 1) { if (d2 <= (r + 1.05) * (r + 1.05)) sbuf[i] = R.o; }
    else if (mode === 2) { if (sbuf[i] && ey > -r * .3 && d2 <= (r + 2.6) * (r + 2.6) && d2 > r * r) sbuf[i] = darken(sbuf[i], .74); }
    else if (d2 <= r * r) {
      if (flat) { sbuf[i] = R.m; continue; }
      const l = (-.42 * ex - .82 * ey) / Math.max(r, 1.3);
      sbuf[i] = shine && l > .62 && l < .86 ? R.h : l > .34 ? R.l : l < -.62 ? R.e : l < -.2 ? R.d : R.m;
    }
  }
}
function part(caps, color, o) {
  const R = typeof color === 'string' ? ramp(color) : color;
  if (!(o && o.noAO)) for (const c of caps) capRaster(...c, R, 2);
  if (!(o && o.noRim)) for (const c of caps) capRaster(...c, R, 1);
  for (const c of caps) capRaster(...c, R, 0, o);
}
const dot = (x, y, w, h, color) => {
  const v = typeof color === 'number' ? color : pack(hex(color)); x = Math.round(x); y = Math.round(y);
  if (x < bx0) bx0 = Math.max(0, x); if (x + w > bx1) bx1 = Math.min(SW - 1, x + w); if (y < by0) by0 = Math.max(0, y); if (y + h > by1) by1 = Math.min(SH - 1, y + h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = x + i, Y = y + j; if (X >= 0 && X < SW && Y >= 0 && Y < SH) sbuf[Y * SW + X] = v; }
};
// 沿线细节（拉链、缝线、鞋底）：只画在已有像素上
const seam = (a, b, color, w = 1) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])), v = pack(hex(color)); for (let i = 0; i <= n; i++) { const X = Math.round(a[0] + (b[0] - a[0]) * i / (n || 1)), Y = Math.round(a[1] + (b[1] - a[1]) * i / (n || 1)); for (let k = 0; k < w; k++) { const q = Y * SW + X + k; if (X >= 0 && X + k < SW && Y >= 0 && Y < SH && sbuf[q]) sbuf[q] = v; } } };

// ── 骨架求解 ──
const BONE = { th: 10, sh: 10.2, ua: 7.6, fa: 7.6, lo: 6.6, hi: 8.6, ft: 2.5 };
const guardRef = {}, BODY_R = { fL: 2.6, fR: 2.6, kL: 2.9, kR: 2.9, hd: 7.2, chest: 4.4, hip: 3.8, elA: 2.4, elB: 2.4, haA: 2.4, haB: 2.4 };
const WEAPON_LEN = { brush: 36, hand: 23, pencil: 29, broom: 35, ruler: 32, blade: 22, spear: 48, bow: 6 };
function solve(lookId, p, sc = 1, raw) {
  const K = LOOK[lookId], s = CH * (K.s || 1) * sc, bk = K.bulk || 1, tw = p.tw || 0, N = BONE, lg = K.leg || 1;
  const v = (a, l) => { a *= RAD; return [Math.sin(a) * l * s, Math.cos(a) * l * s]; }, add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const hw = Math.min(1.9, 1.1 * Math.sqrt(bk)), hipL = [(-hw + tw * 1.3) * s, 0], hipR = [(hw - tw * 1.3) * s, 0];
  const xL = lg * (p.xL || 1), xR = lg * (p.xR || 1), kL = add(hipL, v(p.L[0], N.th * xL)), fL = add(kL, v(p.L[1], N.sh * xL)), kR = add(hipR, v(p.R[0], N.th * xR)), fR = add(kR, v(p.R[1], N.sh * xR));
  const pa = p.le * .6 * RAD, ua = (p.le * 1.25 + (p.cu || 0)) * RAD, sq = 1 - (p.sq || 0) * .035;
  const mid = [Math.sin(pa) * N.lo * s * sq, -Math.cos(pa) * N.lo * s * sq], chest = add(mid, [Math.sin(ua) * N.hi * s * sq, -Math.cos(ua) * N.hi * s * sq]);
  const bw = Math.pow(bk, .75), shA = add(chest, [(-2.7 + tw * 4.6) * s * bw - Math.sin(ua) * 2 * s, 2.3 * s]), shB = add(chest, [(3.3 - tw * 4.6) * s * bw - Math.sin(ua) * 2 * s, 2.4 * s]);
  const xA = p.xA || 1, xB = p.xB || 1, elA = add(shA, v(p.A[0], N.ua * xA)), haA = add(elA, v(p.A[1], N.fa * xA)), elB = add(shB, v(p.B[0], N.ua * xB)), haB = add(elB, v(p.B[1], N.fa * xB));
  const ha = ua * .42 + (p.hd || 0) * RAD, hd = add(chest, [Math.sin(ha) * 8.4 * s + 1.1 * s, -Math.cos(ha) * 8.4 * s]);
  if (p.arm) p.aw = armAng(p, haA, Math.max(fL[1], fR[1]) + N.ft * s, s, CH * WSC * sc); const w = (p.arm ? p.aw : p.w === undefined ? 60 : p.w) * RAD, tl = p.arm ? (p.bk ? 0 : ARMV[p.arm].len * CH * WSC * sc) : (WEAPON_LEN[K.weapon] || 0) * s, tip = [haA[0] + Math.sin(w) * tl, haA[1] + Math.cos(w) * tl];
  if (p.arm && p.ik) armIK(p, s, CH * WSC * sc, shB, haA, elB, haB);
  const J = { hip: [0, 0], hipL, hipR, kL, fL, kR, fR, mid, chest, shA, shB, elA, haA, elB, haB, hd, tip };
  if (raw) return { J, s };
  // 支撑脚钉地：髋部跟着脚走，而不是脚在地上滑
  const g = guardRef[lookId + sc] || (guardRef[lookId + sc] = (() => { const q = solve(lookId, styleOf(lookId).idle, sc, true).J; return [q.fL[0], q.fR[0]]; })());
  const an = p.an || 0, ox = (p.hx || 0) * s + (an < 0 ? -an * (g[0] - fL[0]) : an * (g[1] - fR[0]));
  const low = Math.max(fL[1], fR[1]) + N.ft * s, hy = -lerp(low + (p.up || 0) * s, (22 + (p.hy || 0)) * s, p.air || 0);
  const cr = Math.cos((p.rot || 0) * RAD), sr = Math.sin((p.rot || 0) * RAD), pv = [chest[0] * .42, chest[1] * .42], k = 1 + (p.sk || 0), kx = 1 / Math.sqrt(k); let dy = 0;
  const T = q => { const x = q[0] - pv[0], y = q[1] - pv[1]; return [(pv[0] + x * cr + y * sr + ox) * kx, (hy + dy + pv[1] - x * sr + y * cr) * k]; };
  if (p.gr || p.fl !== undefined) { let m = -1e9; for (const n in BODY_R) m = Math.max(m, T(J[n])[1] + BODY_R[n] * s); if (p.gr) dy = -m * p.gr; else if (m > p.fl) dy = p.fl - m; }
  let wl = 1; if (tl) { const a = T(haA), b = T(tip), g = (p.fl || 0) + 3; if (b[1] > g && !(p.air > .5 && p.fl === undefined)) wl = clamp((g - a[1]) / (b[1] - a[1]), .4, 1); J.tip = [haA[0] + (tip[0] - haA[0]) * wl, haA[1] + (tip[1] - haA[1]) * wl]; }
  const O = {}; for (const n in J) O[n] = T(J[n]);
  return { J, T, O, s, bk, K, wl };
}

// ── 把姿势画进 sbuf ──
const shadeC = {}; const shade = (h, k) => shadeC[h + k] || (shadeC[h + k] = '#' + mix(hex(h), [44, 24, 80], 1 - k).map(v => v.toString(16).padStart(2, '0')).join(''));
function rasterize(lookId, p, opt) {
  sbuf.fill(0); bx0 = SW; bx1 = 0; by0 = SH; by1 = 0; V3.now = 0;
  const K = LOOK[lookId]; if (!V3.off && BODY[lookId]) return BODY3(lookId, p, opt); if (K.ball) return rasterBall(K, p, opt, CH * (K.s || 1) * (opt.sc || 1));
  const Q = solve(lookId, p, opt.sc || 1), { J, s, bk } = Q, blk = Math.sqrt(bk);
  const T = q => { const r = Q.T(q); return [OX + r[0], OY + r[1]]; }, add = (a, b) => [a[0] + b[0] * s, a[1] + b[1] * s];
  const cap = (a, ra, b, rb) => { const A = T(a), C = T(b); return [A[0], A[1], ra * s, C[0], C[1], rb * s]; }, on = (a, b, t, ox = 0, oy = 0) => [lerp(a[0], b[0], t) + ox * s, lerp(a[1], b[1], t) + oy * s];
  const meta = () => ({ O: Q.O, s, top: Q.O.hd[1] - 9 * s, neck: Q.O.chest, head: Q.O.hd, hip: Q.O.hip, hx: Q.O.haA[0], hy: Q.O.haA[1] });
  if (K.wire || K.stick) { rasterLine(K, T, J, s, p); if (p.arm) armOver(T, J, s, p, Q.wl, opt.sc || 1, K); return meta(); }
  const far = c => shade(c, .8);

  const leg = (h, k, f, col, shoe, aShin) => {
    const th = 3.5 * blk, kn = 2.9 * blk, an = 2.3 * blk;
    part([cap(h, th, k, kn)], col); part([cap(on(h, k, .86), kn * .98, on(k, f, .82), an * 1.06)], K.shorts ? K.skin : col); if (K.shorts) part([cap(on(h, k, .3), th * 1.08, on(h, k, .95), kn * 1.18)], col);
    if (K.boot) part([cap(on(k, f, .35), an * 1.28, on(k, f, .95), an * 1.22)], shoe);
    if (K.cuff) part([cap(on(k, f, .78), an * 1.15, on(k, f, .9), an * 1.18)], K.cuff, { noAO: 1 });
    // 脚掌：贴地时放平，离地时跟着小腿
    const foot = T(f), lift = clamp((OY - 3.4 * s - foot[1]) / (5 * s), 0, 1), an2 = lerp(90, aShin + 92, lift), da = [Math.sin(an2 * RAD), Math.cos(an2 * RAD)], L = K.shoeL || 4.4;
    const heel = add(f, [-da[0] * 1.3 - .2, -da[1] * 1.3 + .4]), toe = add(f, [da[0] * L, da[1] * L + .5 * (1 - lift)]);
    part([cap(heel, 2.35, toe, 1.75)], shoe); const a = T(add(heel, [-da[1] * 1.7, da[0] * 1.9])), b = T(add(toe, [-da[1] * 1.3, da[0] * 1.4])); seam(a, b, K.sole || '#e9e4f2');
  };
  const arm = (sh, el, ha, top, glove, isFar) => {
    const u = 3.2 * blk, m = 2.6 * blk, w = 2.1 * blk, bare = K.sleeve === 0 || K.sleeve === .5, sk = isFar ? far(K.skin) : K.skin;
    part([cap(sh, u, el, m)], K.sleeve === 0 ? sk : top); part([cap(el, m * .98, ha, w)], bare ? sk : top);
    if (K.sleeve === 0) part([cap(add(sh, [0, -.4]), u * 1.12, on(sh, el, .24), u * 1.02)], top);
    if (K.wrap) part([cap(on(el, ha, .45), w * 1.12, on(el, ha, .92), w * 1.12)], isFar ? far(K.wrap) : K.wrap, { noAO: 1 }); else if (K.trim) part([cap(on(el, ha, .82), w * 1.16, on(el, ha, .9), w * 1.16)], K.trim, { noAO: 1 });
    const d = Math.atan2(ha[0] - el[0], ha[1] - el[1]), kn = [ha[0] + Math.sin(d) * 1.5 * s, ha[1] + Math.cos(d) * 1.5 * s], fr = (K.fist || 2.55) * Math.min(1.25, blk);
    part([cap(ha, fr, kn, fr * .92)], glove ? (isFar ? far(glove) : glove) : sk); const q = T(add(kn, [0, -.2])); dot(q[0], q[1] + 1, 1, 1, ramp(glove || K.skin).e);
  };
  if (K.flags) for (let i = 0; i < 4; i++) { // 靠旗：背后四面，没画完的那面只剩旗杆
    const a = (-14 - i * 21) * RAD, b0 = add(J.chest, [-2.6, 1.6]), tp = add(b0, [Math.sin(a) * 25, -Math.cos(a) * 25]), md = on(b0, tp, .62), n = [-Math.cos(a), -Math.sin(a)]; part([cap(b0, .55, tp, .5)], '#8a6a3a', { noAO: 1 }); if (i === 3) continue;
    part([cap(on(b0, tp, .96), .9, add(on(b0, tp, .86), [n[0] * 7, n[1] * 7]), .6), cap(md, .9, add(on(b0, tp, .86), [n[0] * 7, n[1] * 7]), .6), cap(on(b0, tp, .8), 2.6, add(on(b0, tp, .82), [n[0] * 3.4, n[1] * 3.4]), 1.7)], K.flags[i % 2], { shine: 1 });
  }
  if (K.sack) part([cap(add(J.chest, [-6.4, 3]), 3.6, add(J.mid, [-6.8, 1]), 4.8)], K.strap);
  arm(J.shB, J.elB, J.haB, far(K.arm || K.top), K.glove, true);
  if (K.robe) part([cap(J.hip, 3.9 * bk, on(J.kL, J.kR, .5, -2.6, -2), 4.4 * bk)], far(K.robe));
  leg(J.hipR, J.kR, J.fR, far(K.pants), far(K.shoe), p.R[1]); leg(J.hipL, J.kL, J.fL, K.pants, K.shoe, p.L[1]);
  // 躯干：骨盆 + 腰 + 胸廓，扭转时胸廓跟着变宽变窄
  const tw = p.tw || 0, cw = (5 - Math.abs(tw) * .5) * bk, top = K.top;
  part([cap([0, -.6 * s], 3.7 * bk, J.mid, 3.6 * bk), cap(J.mid, 3.7 * bk, add(J.chest, [tw * .8, 2.6]), cw)], top);
  if (K.belly) part([cap(on(J.hip, J.mid, .6, 2.2 * bk, 0), 4.1 * bk, on(J.mid, J.chest, .3, 1.6 * bk, 0), 4 * bk)], top, { noRim: 1, noAO: 1 });
  if (K.inner) { const a = T(on(J.mid, J.chest, .95, 2.6 * bk + tw * 1.6, 1.4)), b = T(on(J.hip, J.mid, .4, 2.3 * bk + tw, 0)); part([[a[0], a[1], 1.5 * s * blk, b[0], b[1], 1.1 * s * blk]], K.inner, { noAO: 1, noRim: 1 }); }
  if (K.zip) seam(T(on(J.mid, J.chest, .9, 3 * bk + tw * 1.6, 1)), T(on(J.hip, J.mid, .1, 2.9 * bk + tw, 0)), K.zip);
  if (K.hem) { const a = T([-3.6 * s * bk, .6 * s]), b = T([3.7 * s * bk, .6 * s]); capRaster(a[0], a[1], 1.15 * s, b[0], b[1], 1.15 * s, ramp(K.hem), 0); }
  if (K.robe) {
    const a = J.kL, b = J.kR, bf = a[0] < b[0], back = on(a, b, bf ? .12 : .88, -1.2, -1), front = on(a, b, bf ? .86 : .14, .6, -1.4), C = K.robe;
    part([cap(J.hip, 4 * bk, on(J.hip, back, .92), 4.2 * bk)], C); part([cap([.8 * s, 0], 3.7 * bk, on(J.hip, front, .86), 3.7 * bk)], C); seam(T([1.8 * s, 0]), T(on(J.hip, on(back, front, .55), 1.05)), K.robeLine || '#9a93ad');
  }
  if (K.belt) { const a = T([-3.6 * s * bk, -.8 * s]), b = T([3.8 * s * bk, -.8 * s]); capRaster(a[0], a[1], 1.25 * s, b[0], b[1], 1.25 * s, ramp(K.belt), 0); const c = T([2.6 * s * bk, -.8 * s]); if (K.buckle) dot(c[0] - 1, c[1] - 1, 3, 3, K.buckle); }
  if (K.strap) seam(T(on(J.mid, J.chest, 1, -3 * bk, 0)), T([3 * s * bk, -3 * s]), K.strap, 2);
  if (K.tie) { const a = T(add(J.chest, [2.6 + tw * 1.4, 1.2])), b = T(add(J.mid, [3 + tw, 1.5])); part([[a[0], a[1], 1 * s, b[0], b[1], 1.5 * s]], K.tie, { noAO: 1 }); }
  if (K.beads) for (let i = 0; i < 7; i++) { const q = T(add(J.chest, [(-4.6 + i * 1.7) * bk, 2.6 + Math.sin(i * .52) * 3.6])); part([[q[0], q[1], 1.1 * s, q[0], q[1], 1.1 * s]], K.beads, { noAO: 1 }); }
  if (K.badge) { const q = T(add(J.chest, [1.4 + tw * 2, 3.6])); part([[q[0], q[1], 1.9, q[0], q[1], 1.9]], '#fff6da', { noAO: 1 }); dot(q[0], q[1] - 1, 1, 2, '#2a2038'); dot(q[0], q[1], 2, 1, '#2a2038'); }
  if (K.hood) part([cap(add(J.chest, [-4.6, .2]), 3, add(J.chest, [-.4, -.6]), 2.4)], K.hood);
  part([cap(add(J.chest, [.3, .4]), 2.3 * blk, on(J.chest, J.hd, .5), 2.2 * blk)], K.style === 'hood' ? K.hair : K.skin); // 脖子
  drawHead(K, T, J.hd, s, p, add, cap);
  if (K.collar) part([cap(add(J.chest, [-2.6, -.6]), 2.1, add(J.chest, [3 + tw, -.2]), 2)], K.collar);
  if (K.scarf) part([cap(add(J.chest, [-2.9, -.9]), 2.3, add(J.chest, [3.2 + tw, -.5]), 2.3)], K.scarf);
  if (K.shield && !opt.nosh) { const u = add(J.haB, [2.6, -9]), v = add(J.haB, [2.6, 10]); part([cap(u, 3.7, v, 3.3)], K.shield, { shine: 1 }); const a = T(add(J.haB, [2.8, -6])), b = T(add(J.haB, [2.8, 7])), m = T(add(J.haB, [2.8, .5])); seam(a, b, '#b8a880'); part([[m[0], m[1], 2.1 * s, m[0], m[1], 2.1 * s]], '#d8353a', { noAO: 1 }); }
  if (K.weapon) drawWeapon(K.weapon, T, J.haA, p.w === undefined ? 60 : p.w, s, Q.wl);
  arm(J.shA, J.elA, J.haA, K.arm || K.top, K.glove, false);
  if (K.plate) part([cap(add(J.shA, [-.6, -1.4]), 3 * blk, add(J.shA, [.4, 1.2]), 3.3 * blk)], K.plate, { shine: 1 });
  return meta();
}

// ── 头：五官随表情变化。face 0 平静 1 吃痛 2 张嘴 3 眨眼 4 发力 ──
function drawHead(K, T, hd, s, p, add, cap) {
  const r = K.headR || 7, ang = (p.le * .42 + (p.hd || 0)) * RAD * .8, ca = Math.cos(ang), sa = Math.sin(ang), at = (x, y) => add(hd, [x * ca - y * sa, x * sa + y * ca]), H = K.hair, st = K.style, C = (a, ra, b, rb) => cap(at(...a), ra, at(...b), rb), line = (a, b, w, col) => { const A = T(at(...a)), Z = T(at(...b)); capRaster(A[0], A[1], w * s, Z[0], Z[1], w * s, ramp(col), 0); };
  if (st === 'bun') part([C([-4.6, -6.6], 3.5, [-6, -8.2], 3.5)], H, { shine: 1 });
  if (st === 'bob') part([C([-4, -1], 6, [-6.4, 5.4], 3.2)], H);
  // 头型：颅骨 + 下颌，不是一个圆
  const skin = st === 'hood' ? H : K.skin; part([C([-.4, -.6], r, [.4, .2], r), C([1.6, 2.6], r * .74, [3, 4], r * .52)], skin);
  if (st !== 'hood' && st !== 'helm') { const e = T(at(-3.6, 1.6)); part([[e[0], e[1], 1.5 * s, e[0], e[1] + s, 1.1 * s]], K.skin, { noAO: 1 }); dot(e[0], e[1], 1, 2, ramp(K.skin).e); }
  if (K.beard) part([C([.6, 4.6], 2.6, [4.2, 5], 2)], K.beard, { noAO: 1 });
  if (st === 'hood') line([-.4, 1.4], [6.2, 1.2], 2, K.skin);
  drawHair(K, C, line, T, at, s, H, st);
  const e1 = T(at(1.5, 1.3)), e2 = T(at(5.4, 1.3)), dk = '#170d20', f = p.face || 0, big = s > 1.5, ew = big ? 3 : 2, eh = big ? 5 : 4, brow = K.brow || shade(H || '#333333', .7), y0 = -2;
  const X1 = Math.round(e1[0]), Y1 = Math.round(e1[1]), X2 = Math.round(e2[0]), Y2 = Math.round(e2[1]);
  const mouth = (w, h, col, dx = 0) => { const m = T(at(3.8, 5.1)); dot(m[0] - w / 2 + dx, m[1], w, h, col); };
  if (f === 1) { for (const [X, Y] of [[X1, Y1], [X2, Y2]]) { dot(X - 1, Y - 1, 1, 1, dk); dot(X, Y, 2, 1, dk); dot(X - 1, Y + 1, 1, 1, dk); dot(X + 1, Y - 1, 1, 1, dk); } if (st !== 'hood') mouth(4, 2, '#7a2230'); }
  else if (f === 3) { dot(X1, Y1 + 1, ew, 1, dk); dot(X2, Y2 + 1, ew, 1, dk); if (st !== 'hood') mouth(2, 1, '#8a4a44'); }
  else {
    const iris = K.eye || dk; for (const [X, Y] of [[X1, Y1], [X2, Y2]]) { dot(X, Y + y0, ew, eh, dk); dot(X + ew - 1, Y + y0 + 2, 1, eh - 2, iris); dot(X, Y + y0, 1, 1, '#ffffff'); }
    if (f === 4) { dot(X1 - 1, Y1 + y0 - 2, 2, 1, brow); dot(X1 + 1, Y1 + y0 - 1, 2, 1, brow); dot(X2 - 1, Y2 + y0 - 1, 1, 1, brow); dot(X2, Y2 + y0 - 2, 2, 1, brow); } else if (st !== 'hood') { dot(X1 - 1, Y1 + y0 - 2, 3, 1, brow); dot(X2, Y2 + y0 - 2, 2, 1, brow); }
    if (st !== 'hood') { if (f === 2) { mouth(4, 3, '#6a1a28'); mouth(2, 1, '#ff9a8a', 1); } else if (f === 4) mouth(3, 1, '#ffffff'); else mouth(2, 1, '#8a4a44'); }
  }
  if (K.blush && f !== 1) dot(X1 - 1, Y1 + eh - 1, 2, 1, K.blush);
  if (K.scar) dot(X1 + ew + 1, Y1 + 2, 1, 2, K.scar);
  if (K.glasses) { const g = K.glasses === 1 ? '#231c30' : K.glasses; for (const [X, Y] of [[X1, Y1], [X2, Y2]]) { dot(X - 1, Y - 3, ew + 2, 1, g); dot(X - 1, Y + 2, ew + 2, 1, g); dot(X - 2, Y - 2, 1, 4, g); dot(X + ew + 1, Y - 2, 1, 4, g); if (f === 4 || K.glint) dot(X - 1, Y - 2, ew + 2, 4, '#dff4ff'); else dot(X - 1, Y - 2, 1, 2, '#e8f8ff'); } dot(X1 + ew + 1, Y1 - 1, Math.max(1, X2 - X1 - ew - 2), 1, g); }
}
function drawHair(K, C, line, T, at, s, H, st) {
  const sh = { shine: 1 };
  switch (st) {
    case 'spiky':
      part([C([-4.4, 1], 3.4, [-9.4, 5.6], .7), C([-5, -1.6], 4.2, [-13, .6], .7)], H, sh); part([C([-4, -3.6], 4.6, [-13.4, -6.2], .7), C([-1.6, -5.4], 4.6, [-9.6, -12.4], .7)], H, sh); part([C([1.6, -6], 4, [-2.6, -13.6], .8), C([-2, -4.4], 5, [2.6, -5.4], 3.8)], H, sh);
      part([C([4, -5.6], 2.6, [8.6, -2.2], .7), C([1.6, -5], 2.2, [4, -.9], .6)], H, sh); if (K.streak) { line([-9.6, -5.4], [-12.4, -6], .8, K.streak); line([-7, -10], [-8.8, -11.8], .8, K.streak); line([6.4, -3.6], [8, -2.4], .7, K.streak); } break;
    case 'bun': part([C([-3, -3.8], 5.2, [3, -5.4], 3.6), C([-5.6, -1], 2.6, [-5.6, 3.4], 1.2), C([5.6, -4.6], 1.9, [7.2, 1.4], .5), C([2.6, -5], 1.6, [3.4, -1.4], .4)], H, sh); line([-6.8, -5.4], [-3.4, -8.4], .9, K.belt || '#d8354a'); line([-9.6, -10.6], [-1.6, -6.6], .55, '#e9c46a'); break;
    case 'flat': part([C([-4, -4.8], 3.8, [4, -5.6], 3.2), C([-6, -1.4], 2.2, [-5.6, 2.6], 1.4)], H); line([-6.8, -2.6], [7, -3], 1.4, K.band); break;
    case 'bob': part([C([-5.4, -1], 3.2, [-7, 4.6], 1.4), C([-3, -4.2], 5.4, [3, -5.2], 3.8)], H, sh); part([C([4.6, -5.6], 2.4, [7.8, 1.4], .7), C([1.4, -5.4], 2.2, [4.2, -1.2], .6), C([-1.4, -5], 2, [-.4, -.8], .6)], H, sh); line([-4.6, -7], [-1.6, -2.4], .45, shade(H, .72)); line([-.6, -8.6], [2, -3.4], .45, shade(H, .72)); if (K.streak) { line([4.6, -7], [7.2, -.6], .9, K.streak); line([-6, -3], [-7, 3.4], .7, K.streak); } if (K.phones) { line([-6.6, -7.4], [2, -9.4], 1, K.phones); part([C([-3.8, .6], 2.6, [-3.6, 1.6], 2.6)], K.phones, sh); } break;
    case 'beret': part([C([-6, -1], 3, [-6.6, 4.2], 1.6), C([-2, -4], 4, [5, -4.4], 2.2), C([4.8, -4], 1.8, [6.6, .2], .5)], H, sh); part([C([-6.4, -6], 4.2, [4.6, -7.6], 3.2)], K.beret || '#c43a3a', sh); line([-6.6, -3], [6, -4.8], .8, shade(K.beret || '#c43a3a', .6)); { const q = T(at(-2, -11)); dot(q[0], q[1] - 2, 2, 3, shade(K.beret || '#c43a3a', .6)); } break;
    case 'pomp': part([C([-4, -4], 4.6, [2, -6], 4), C([1, -7.6], 4, [10.4, -9.2], 3.4), C([-6.2, -1], 2.4, [-6, 3.4], 1.2)], H, sh); line([3, -10], [10, -11], .7, '#6a5a8a'); break;
    case 'cap': part([C([-5.8, 0], 2.6, [-6, 3.6], 1.4)], H); part([C([-3, -4.4], 4.8, [3, -4.8], 4.4)], K.capc, sh); part([C([4, -3.2], 1.6, [12, -2.2], 1.1)], shade(K.capc, .82)); break;
    case 'bowl': part([C([-3, -4], 5.4, [3.4, -4.8], 4), C([-5.6, -2], 3.2, [-6, 2.8], 1.6), C([5.6, -4], 2, [7, -.6], .8)], H, sh); line([-3, -2.2], [6.6, -2.4], 1.1, H); break;
    case 'tuft': part([C([-3, -5.4], 3.4, [3, -6.2], 2.8), C([0, -7], 2, [3.4, -13], .5), C([-1, -7], 2, [-3.6, -12], .5)], H, sh); break;
    case 'comb': part([C([-6, -1], 2.8, [-5.8, 3.4], 1.7)], H); for (const i of [-3, -.6, 1.8, 4]) line([-6, i * .4 - 5], [5.4, i * .5 - 6.6], .5, H); break;
    case 'hood': part([C([-1, -4], 5.8, [2, -4.6], 5)], H); line([-6.6, -2.4], [7, -3], 1.3, K.scarf || '#c23340'); { const q = T(at(2.4, -3)); dot(q[0], q[1] - 1, 4, 3, '#c9cfdc'); } break;
    case 'straw': part([C([-5, -4], 3, [5, -5], 2.8), C([-1, -7], 2.8, [1, -10.6], .8)], H, sh); part([C([-12, -1.6], 1.2, [12, -3], 1)], H); line([-9, -2.6], [9, -4], .5, shade(H, .6)); break;
    case 'bald': { const q = T(at(-1, -5)); for (const i of [0, 3, 6]) for (const j of [0, 3]) dot(q[0] + i - 2, q[1] + j - 1, 1, 1, '#4a4e58'); } break;
    case 'helm': part([C([-3.6, -3.6], 5.6, [3.6, -5], 4.6), C([-6.2, 0], 3.2, [-6.6, 6], 2.4)], K.helm || '#4a4759', sh); part([C([4.6, -5.4], 1.9, [7.4, -6.6], .8)], '#d8a53a', sh); part([C([-.2, -8.6], 1.9, [-.4, -12.6], .9)], '#d8a53a', sh); line([-6, -1.8], [7.4, -2.8], 1.3, '#d8a53a'); break;
  }
}

const WEAPON = { // [起点,终点,半径起,半径止,颜色,高光]
  brush:  [[-9, 20, .9, .9, '#8a5430'], [20, 24, 1.5, 1.7, '#e0b04a', 1], [24, 30, 2.4, 2.1, '#2a2438'], [30, 36, 2.1, .4, '#d8354a']],
  hand:   [[-3, 2, 1.5, 1.5, '#3a3450'], [2, 17, 1.2, 1, '#cfe9f5', 1], [14, 23, 2.5, .4, '#ffcf3e', 1]],
  pencil: [[-8, 21, 1.9, 1.9, '#f2b92e', 1], [21, 26, 1.8, .9, '#f1d3a8'], [26, 29, .9, .3, '#241c30'], [-11, -8, 1.9, 1.9, '#e87a8c'], [-8.4, -7, 2, 2, '#c8ccd8', 1]],
  broom:  [[-14, 23, 1, 1, '#b07c40'], [23, 25, 1.7, 2, '#c23340'], [25, 35, 2.2, 4, '#e0b750']],
  ruler:  [[-1, 32, 1.8, 1.8, '#f0cf70', 1]],
  blade:  [[-5, 0, 1, 1, '#8b2030'], [0, 1.4, 2, 2, '#d8a53a'], [1.4, 22, 1.3, .4, '#e4ebf4', 1]],
  spear:  [[-20, 36, 1, 1, '#7a2836'], [34, 37, 2.6, 2.4, '#d8293a'], [37, 48, 2.2, .3, '#eef3f8', 1]],
};
function drawWeapon(w, T, ha, ang, s, wl = 1) {
  const dx = Math.sin(ang * RAD) * s, dy = Math.cos(ang * RAD) * s;
  if (w === 'bow') { const pts = []; for (let i = -4; i <= 4; i++) { const u = i / 4; pts.push(T([ha[0] + dx * (6 - u * u * 7) - dy * u * 15, ha[1] + dy * (6 - u * u * 7) + dx * u * 15])); } const c = []; for (let i = 0; i < 8; i++) c.push([...pts[i], 1.1, ...pts[i + 1], 1.1]); part(c, '#9a6636', { noAO: 1 }); capRaster(...pts[0], .45, ...pts[8], .45, ramp('#e8e0d0'), 0); return; }
  for (const q of WEAPON[w]) { const a = T([ha[0] + dx * q[0] * wl, ha[1] + dy * q[0] * wl]), b = T([ha[0] + dx * q[1] * wl, ha[1] + dy * q[1] * wl]); part([[...a, q[2] * s, ...b, q[3] * s]], q[4], { noAO: 1, shine: q[5] }); }
}
function rasterLine(K, T, j, s, p) {
  const c = K.stick ? '#ffffff' : K.wire, R = ramp(c), dkR = { m: pack([23, 20, 31]) }, seg = (a, b, r = K.stick ? 1.35 : .75) => { const A = T(a), C = T(b); if (K.stick) capRaster(...A, r * s + .9, ...C, r * s + .9, dkR, 0, { flat: 1 }); return () => capRaster(...A, r * s, ...C, r * s, R, 0, { flat: 1 }); };
  const L = [[j.hip, j.mid], [j.mid, j.chest], [j.hip, j.kL], [j.kL, j.fL], [j.hip, j.kR], [j.kR, j.fR], [j.chest, j.elA], [j.elA, j.haA], [j.chest, j.elB], [j.elB, j.haB]].map(q => seg(...q)); L.forEach(f => f());
  const h = T(j.hd), r = 7.4 * s; if (K.stick) { capRaster(...h, r + 1, ...h, r + 1, dkR, 0, { flat: 1 }); capRaster(...h, r, ...h, r, R, 0, { flat: 1 }); capRaster(...h, r - 2, ...h, r - 2, { m: pack([42, 36, 56]) }, 0, { flat: 1 }); }
  else for (let a = 0; a < TAU; a += .06) dot(h[0] + Math.cos(a) * r, h[1] + Math.sin(a) * r, 1, 1, R.m);
  if (K.stick) { const e = T([j.hd[0] + 1.4 * s, j.hd[1] - s]), f = T([j.hd[0] + 4.6 * s, j.hd[1] - s]), q = p.face === 1; dot(e[0], e[1], 2, q ? 1 : 3, '#ffffff'); dot(f[0], f[1], 2, q ? 1 : 3, '#ffffff'); const m = T([j.hd[0] + 1.6 * s, j.hd[1] + 3 * s]); dot(m[0], m[1], 5, p.face === 2 || p.face === 4 ? 2 : 1, '#ff2bd6'); }
  else for (const q of [j.kL, j.kR, j.elA, j.elB, j.haA, j.haB, j.chest, j.hip, j.fL, j.fR]) { const t = T(q); dot(t[0] - 1, t[1] - 1, 3, 3, '#ff5bd0'); }
}
function rasterBall(K, p, opt, s) {
  const r = K.br * s, k = 1 + (p.sk || 0), ry = r * k, rx = r / Math.sqrt(k), rot = (p.rot || 0) * RAD, tail = p.tail || 0, up = (p.up || 0) * s + tail * r * .5, cy = OY - ry - up, R = ramp(K.ball);
  if (tail) for (let i = 0; i <= 26; i++) { const u = i / 26 * tail, tx = OX + rx * (.62 - u * u * .95), ty = cy + ry * (.42 + u * .98); capRaster(tx, ty, lerp(r * .42, 1, u), tx, ty, lerp(r * .42, 1, u), R, 0); }
  const ho = K.king ? .6 : 0;
  for (let y = -Math.ceil(ry + 2); y <= ry + 2; y++) for (let x = -Math.ceil(rx + 2); x <= rx + 2; x++) {
    const nx = x / rx, ny = y / ry, d = Math.hypot(nx, ny), e = 1 + 1.4 / r; if (d > e) continue; const l = -.5 * nx - .8 * ny + Math.sin(Math.atan2(ny, nx) * 3 + rot + d * 5) * .06;
    if (ho && d < ho) { dot(OX + x, cy + y, 1, 1, d > ho - 1.4 / r ? pack([10, 7, 18]) : ny < -.1 - nx * .3 && d > ho - .13 ? pack([200, 190, 168]) : pack([247, 244, 234])); continue; }
    dot(OX + x, cy + y, 1, 1, d > 1 ? pack([10, 7, 18]) : l > .74 ? pack([150, 138, 190]) : l > .52 ? pack([82, 72, 118]) : l > .2 ? pack([44, 37, 66]) : l > -.45 ? R.m : l > -.62 ? pack([16, 12, 26]) : pack([54, 40, 84]));
  }
  const c = Math.cos(-rot), q = Math.sin(-rot), at = (x, y) => [OX + (x * c - y * q) * rx, cy + (x * q + y * c) * ry], w = Math.max(2, Math.round(r * .17)), h = Math.max(2, Math.round(r * .38 * (p.blink ? .15 : 1))), lx = (p.lx || 0) * (K.king ? .045 : .1), a = at(ho ? -.14 + lx : .14 + lx, -.08), b = at(ho ? .24 + lx : .62 + lx, -.08), W = ho ? '#15121e' : '#ffffff', mx0 = ho ? .08 : .4;
  if (p.face === 1 || p.face === 4) { for (let i = 0; i < w + 3; i++) { dot(a[0] + i - 1, a[1] - 2 + Math.round(i * .55), 1, 3, W); dot(b[0] + i - 1, b[1] + 1 - Math.round(i * .55), 1, 3, W); } if (K.king) { const m = at(mx0, .3); dot(m[0] - 4, m[1], 9, 1, '#e8344a'); for (let i = 0; i < 4; i++) dot(m[0] - 3 + i * 2, m[1] + 1, 1, 1, '#e8344a'); } }
  else if (p.face === 5) { dot(a[0] - 1, a[1] + 1, w + 2, 2, W); dot(b[0] - 1, b[1] + 1, w + 2, 2, W); dot(b[0] + w, b[1] + 4, 2, 4, '#7fc8ff'); dot(b[0] + w, b[1] + 9, 1, 2, '#7fc8ff'); }
  else { dot(a[0], a[1] - h / 2, w, h, W); dot(b[0], b[1] - h / 2, w, h, W); if (p.face === 2) { const m = at(mx0, .3); dot(m[0] - 3, m[1], 7, 5, '#e8344a'); dot(m[0] - 1, m[1] + 3, 4, 2, '#ff9aa4'); } }
  const z = { hd: [0, -ry * 1.6 - up], chest: [0, -ry - up], hip: [0, -ry * .5], haA: [rx, -ry], tip: [rx, -ry], haB: [rx, -ry], fL: [0, 0], fR: [0, 0] };
  return { O: z, s, top: -ry * 2 - up - 4, neck: z.chest, head: z.hd, hip: z.hip, hx: rx, hy: -ry };
}

// ── 环境光：整体染色 + 受光侧轮廓光 ──
const ENV = {
  school: { id: 's', mul: [1.02, .9, .92], add: [10, 0, 10], rim: [255, 176, 96], dir: 1, k: .78 },
  ink: { id: 'i', mul: [1, 1, 1], add: [0, 0, 0], rim: [255, 255, 250], dir: 1, k: .35 },
  page: { id: 'p', mul: [1, .99, .96], add: [0, 0, 0], rim: [255, 255, 255], dir: -1, k: .3 },
  zero: { id: 'z', mul: [.72, .78, 1.06], add: [0, 4, 26], rim: [124, 146, 255], dir: -1, k: .8 },
  arena: { id: 'a', mul: [.84, .74, 1.02], add: [14, 0, 24], rim: [255, 86, 184], dir: 1, k: .8, rim2: [39, 224, 208] },
  none: { id: 'n', mul: [1, 1, 1], add: [0, 0, 0], rim: [255, 255, 255], dir: 1, k: 0 },
};
ENV.gym = ENV.school;
const edge = [];
function relight(env, face) {
  const { mul, add, rim, k, rim2 } = env, dir = env.dir * face, x0 = Math.max(2, bx0 - 1), x1 = Math.min(SW - 3, bx1 + 1), y0 = Math.max(2, by0 - 1), y1 = Math.min(SH - 3, by1 + 1), c = v => v > 255 ? 255 : v < 0 ? 0 : v | 0;
  if (k > 0) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { // 从受光侧往里数：最外是描边，里面一格是轮廓光
    const i = y * SW + x, v = sbuf[i]; if (!v) continue; const q = !sbuf[i + dir] ? (V3.now ? .06 : .62) : !sbuf[i + dir * 2] || !sbuf[i - SW + dir] ? (V3.now ? .6 : .5) : V3.now ? 0 : !sbuf[i - SW] ? .25 : 0, z = q ? rim : rim2 && (!sbuf[i - dir] || !sbuf[i - dir * 2]) ? rim2 : null; if (!z) continue;
    const a = (q || .4) * k, r = v & 255, g = v >> 8 & 255, b = v >> 16 & 255; edge.push(i, r + (z[0] - r) * a, g + (z[1] - g) * a, b + (z[2] - b) * a);
  }
  const h = y1 - y0 || 1;
  if (mul[0] !== 1 || mul[1] !== 1 || mul[2] !== 1) for (let y = y0; y <= y1; y++) { const g = 1.05 - .13 * (y - y0) / h; for (let x = x0; x <= x1; x++) { const i = y * SW + x, v = sbuf[i]; if (v) sbuf[i] = (255 << 24 | c((v >> 16 & 255) * mul[2] * g + add[2]) << 16 | c((v >> 8 & 255) * mul[1] * g + add[1]) << 8 | c((v & 255) * mul[0] * g + add[0])) >>> 0; } }
  for (let n = 0; n < edge.length; n += 4) sbuf[edge[n]] = (255 << 24 | c(edge[n + 3]) << 16 | c(edge[n + 2]) << 8 | c(edge[n + 1])) >>> 0; edge.length = 0;
}
const relC = {}; const relCol = (h, env) => relC[h + env.id] || (relC[h + env.id] = '#' + hex(h).map((v, i) => clamp(Math.round(v * env.mul[i] + env.add[i]), 0, 255).toString(16).padStart(2, '0')).join(''));

function finishPix(opt) {
  if (opt.env) relight(opt.env, opt.fl || 1);
  if (opt.outline) { const oc = pack(hex(opt.outline)), l = []; for (let y = Math.max(1, by0 - 1); y <= Math.min(SH - 2, by1 + 1); y++) for (let x = Math.max(1, bx0 - 1); x <= Math.min(SW - 2, bx1 + 1); x++) { const i = y * SW + x; if (!sbuf[i] && (sbuf[i - 1] || sbuf[i + 1] || sbuf[i - SW] || sbuf[i + SW])) l.push(i); } for (const i of l) sbuf[i] = oc; bx0--; bx1++; by0--; by1++; }
  if (opt.tint) { const t = pack(hex(opt.tint)); for (let y = Math.max(0, by0); y <= Math.min(SH - 1, by1); y++) for (let x = Math.max(0, bx0); x <= Math.min(SW - 1, bx1); x++) if (sbuf[y * SW + x]) sbuf[y * SW + x] = t; }
}
let sImg = null; const shared = () => sImg || (sImg = new ImageData(new Uint8ClampedArray(sbuf.buffer), SW, SH));

// 界面、残影用：按姿势缓存
const sprCache = new Map();
function getSprite(lookId, pose, opt = {}) {
  const q = v => Math.round((v || 0) / 4), n = v => Math.round((v || 0) * 20);
  const key = lookId + [pose.le, pose.A[0], pose.A[1], pose.B[0], pose.B[1], pose.L[0], pose.L[1], pose.R[0], pose.R[1], pose.w, pose.rot, pose.cu, pose.hd].map(q).join() + '|' + [pose.hy, pose.sq, pose.up, pose.hx, pose.tw, pose.an, pose.sk, pose.air].map(n).join() + (pose.face || 0) + (pose.arm ? '#' + pose.arm + (pose.bk || 0) + n(pose.ik) + (pose.miss || 0) : '') + '|' + (opt.sc || 1) + (opt.tint || '') + (opt.outline || '') + (opt.env ? opt.env.id + (opt.fl || 1) : '');
  let c = sprCache.get(key); if (c) return c; if (sprCache.size > 700) sprCache.clear();
  const meta = rasterize(lookId, pose, opt); finishPix(opt); const x0 = Math.max(0, bx0), y0 = Math.max(0, by0), w = Math.max(1, Math.min(SW, bx1 + 1) - x0), h = Math.max(1, Math.min(SH, by1 + 1) - y0), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').putImageData(shared(), -x0, -y0, x0, y0, w, h); c = { cv, ox: OX - x0, oy: OY - y0, meta }; sprCache.set(key, c); return c;
}
// 场上人物用：每人一张画布，每帧重画，动作不再被缓存粒度卡成一格一格
function liveSprite(r, lookId, pose, opt) {
  if (!r.cv) { r.cv = document.createElement('canvas'); r.cv.width = SW; r.cv.height = SH; r.cx = r.cv.getContext('2d'); }
  opt.cl = r.cl || 0; const meta = rasterize(lookId, pose, opt); finishPix(opt); const x = Math.max(0, bx0), y = Math.max(0, by0), w = Math.min(SW, bx1 + 1) - x, h = Math.min(SH, by1 + 1) - y;
  r.cx.clearRect(0, 0, SW, SH); if (w > 0 && h > 0) r.cx.putImageData(shared(), 0, 0, x, y, w, h); if (opt.sh) castShadow(r, opt.sh, opt.fl || 1); return { cv: r.cv, ox: OX, oy: OY, meta, x, y, w: Math.max(1, w), h: Math.max(1, h) };
}
// 影子：把本人的剪影压扁、按光的方向斜着铺在地上。sh = { len 长度比, skew 每像素横移, dir 1 朝观众 / -1 朝远处, c 颜色 }
const SHW = 420, SHH = 110, shBuf = new Uint32Array(SHW * SHH); let shImg = null;
function castShadow(r, sh, face) {
  if (!r.sh) { r.sh = document.createElement('canvas'); r.sh.width = SHW; r.sh.height = SHH; r.shx = r.sh.getContext('2d'); } if (!shImg) shImg = new ImageData(new Uint8ClampedArray(shBuf.buffer), SHW, SHH); shBuf.fill(0);
  const col = pack(hex(sh.c)), top = Math.max(0, by0), n = Math.min(SHH - 6, Math.ceil((OY - top) * sh.len)), cy = sh.dir > 0 ? 4 : SHH - 5; for (let j = -2; j <= n; j++) { const y = Math.min(SH - 1, OY - Math.round(j / sh.len)), dx = Math.round(j / sh.len * sh.skew) + SHW / 2, Y = cy + j * sh.dir; if (Y < 0 || Y >= SHH) continue; for (let x = Math.max(0, bx0); x <= bx1 && x < SW; x++) if (sbuf[y * SW + x]) { const X = (x - OX) * face + dx; if (X >= 0 && X < SHW) shBuf[Y * SHW + X] = col; } }
  r.shx.putImageData(shImg, 0, 0); r.shy = cy;
}
function blitSprite(ctx, spr, x, y, face, alpha = 1) {
  x = Math.round(x); y = Math.round(y); if (alpha < 1) ctx.globalAlpha = alpha;
  const q = spr.w ? [spr.x, spr.y, spr.w, spr.h] : [0, 0, spr.cv.width, spr.cv.height], X = q[0] - spr.ox, Y = y + q[1] - spr.oy; if (face < 0) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(spr.cv, ...q, X, Y, q[2], q[3]); ctx.restore(); } else ctx.drawImage(spr.cv, ...q, x + X, Y, q[2], q[3]);
  ctx.globalAlpha = 1;
}
