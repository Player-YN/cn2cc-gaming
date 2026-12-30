'use strict';
// ───────── 渲染：低分辨率世界 → 放大 → 高清像素字与界面 ─────────
let cvs, mx, S = 2, wcv, wx, dcv, dc, kcv, kc;
const FONT = 'Pix, "Microsoft YaHei", sans-serif';
function initRender() { cvs = document.getElementById('game'); mx = cvs.getContext('2d'); wcv = mkCv(VW, VH); wx = wcv.getContext('2d'); dcv = mkCv(VW, VH); dc = dcv.getContext('2d'); kcv = mkCv(VW, VH); kc = kcv.getContext('2d'); resize(); addEventListener('resize', resize); }
function resize() {
  const rot = coarse() && innerHeight > innerWidth * 1.05, W = rot ? innerHeight : innerWidth, H = rot ? innerWidth : innerHeight, st = document.getElementById('stage'); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = 'translate(-50%,-50%)' + (rot ? ' rotate(90deg)' : '');
  const k = Math.min(W / VW, H / VH), n = clamp(Math.ceil(k * (devicePixelRatio || 1) - .25), 1, Math.min(Qual.max, coarse() ? 3 : 5)); if (n !== S) txtCache.clear(); S = n; cvs.width = VW * S; cvs.height = VH * S; cvs.style.width = Math.floor(VW * k) + 'px'; cvs.style.height = Math.floor(VH * k) + 'px'; mx.imageSmoothingEnabled = false; Pad.layout(W, H, rot);
}
const txtCache = new Map();
function T(s, x, y, o = {}) {
  s = String(s); if (!s) return 0; const z = o.z || 12, c = o.c || '#ffffff', ol = o.ol === undefined ? '#1a1024' : o.ol, key = s + '|' + z + c + ol; let q = txtCache.get(key);
  if (!q) {
    if (txtCache.size > 900) txtCache.clear(); const font = `${z * S}px ${FONT}`; mx.font = font; const w = Math.ceil(mx.measureText(s).width), p = (z >= 36 ? 3 : z >= 24 ? 2 : 1), cv = mkCv(Math.max(1, w + p * 2 * S + 2), Math.ceil(z * S * 1.3) + p * 2 * S), k = cv.getContext('2d'); k.font = font; k.textBaseline = 'top';
    if (ol) { k.fillStyle = ol; for (let i = -p; i <= p; i++) for (let j = -p; j <= p; j++) if ((i || j) && (p < 3 || Math.abs(i) + Math.abs(j) < 5)) k.fillText(s, (p + i) * S, (p + j) * S); }
    k.fillStyle = c; k.fillText(s, p * S, p * S); q = { cv, w: cv.width / S, h: cv.height / S, p }; txtCache.set(key, q);
  }
  const k = o.k || 1, w = q.w * k, h = q.h * k, X = o.al === 'center' ? x - w / 2 : o.al === 'right' ? x - w + q.p : x - q.p; if (o.a !== undefined) mx.globalAlpha = clamp(o.a, 0, 1); mx.drawImage(q.cv, Math.round(X * S) / S, Math.round((y - q.p) * S) / S, w, h); mx.globalAlpha = 1; return w - q.p * 2;
}
const R = (x, y, w, h, c) => { mx.fillStyle = c; mx.fillRect(x, y, w, h); };
function panel(x, y, w, h, bd = '#4a3d6a', bg = 'rgba(20,12,36,.82)') { R(x + 1, y, w - 2, h, bg); R(x, y + 1, w, h - 2, bg); mx.fillStyle = bd; mx.fillRect(x + 1, y, w - 2, 1); mx.fillRect(x + 1, y + h - 1, w - 2, 1); mx.fillRect(x, y + 1, 1, h - 2); mx.fillRect(x + w - 1, y + 1, 1, h - 2); }

// ── 人物：每帧现画，影子按各世界的光来 ──
const SHADOW = {
  school: { len: .4, dir: 1, c: '#2a1636', a: .5, sk: X => clamp((X - 320) / 270, -1.1, 1.1) }, ink: { len: .2, dir: -1, c: '#2a2734', a: .28, sk: () => .5 }, page: { len: .3, dir: 1, c: '#8f8468', a: .4, sk: () => .8 },
  zero: { len: .34, dir: -1, c: '#05071a', a: .6, sk: () => 0 }, arena: { len: .36, dir: 1, c: '#0c0520', a: .6, sk: X => (X - 320) / 330 },
}; SHADOW.gym = SHADOW.school;
const blinkOut = e => (e.st === 'dead' && e.t > 24 && e.t % 4 < 2) || (e.d.player && e.inv > 20 && e.st !== 'script' && e.st !== 'move' && G.tick % 6 < 2);
// 敌人出手预警：白边 = 可以弹反，红边 = 只能躲。一直亮到快打出来
function teleOf(e) { const m = e.st === 'move' && e.team === 1 ? M[e.mv] : null; if (!m || !m.tele) return ''; const a = m.hit[0] ? m.hit[0].a : m.ev.length ? m.ev[m.ev.length - 1][0] : 0; if (e.mt < 2 || e.mt > a) return ''; return (a - e.mt < 9 ? G.tick % 4 < 2 : G.tick % 10 < 6) ? (m.parry || (m.hit[0] && !m.hit[0].big) ? '#fff6d8' : '#ff4a4a') : ''; }
function prepEnt(e) {
  if (e.hide > 0) return; if (!e.r || !e.r.pose) stepAnim(e); const X = sx(e.x), S0 = SHADOW[G.world.id] || SHADOW.school; let tint = '', outline = teleOf(e);
  if (e.flash > 3) tint = '#ffffff'; else if (G.tstop > 0 && e.team === 1 && e.stored > 0 && G.tick % 12 < 3) tint = '#ffcf3e'; if (!outline) outline = e.team === 0 && !e.d.player ? '#f2c02e' : '';
  const ck = tint + outline + e.face + (e.broken > 0) + e.st; if (e.slot < 0 && e.r.spr && e.r.ck === ck && (G.tick + e.id) & 1) return; e.r.ck = ck; // 敌人隔帧重画，错开算；位置仍然每帧更新
  e.r.spr = liveSprite(e.r, e.d.look, e.r.pose, { sc: e.sc || 1, nosh: e.broken > 0, ch: e.r.ch && BODY[e.d.look] && !V3.off ? e.r.ch.map(P => P && P.map(p => [(p.x - e.x) * e.face, p.y - FY - e.z + e.y])) : null, tint, outline, env: ENV[G.world.id] || ENV.none, fl: e.face, sh: { len: S0.len, dir: S0.dir, c: S0.c, skew: S0.sk(X) } }); e.r.skew = S0.sk(X); e.r.tint = tint;
}
const jolt = e => e.stop > 0 && e.flash > 0 ? (e.stop % 2 ? 2 : -2) : 0;
function drawEnt(c, e, plain) {
  if (e.hide > 0 || blinkOut(e) || !e.r || !e.r.spr) return; const X = sx(e.x) + jolt(e), Y = sy(e.z, e.y);
  drawChains(c, e, false, e.r.tint); blitSprite(c, e.r.spr, X, Y, e.face, e.away ? .75 : 1); drawChains(c, e, true, e.r.tint);
  if (e.loot) drawPaper(c, X - e.face * 4, Y - 78 + Math.round(Math.sin(G.tick * .2) * 2), G.tick * .08);
  if (e.hold && e.hold.prop) { const s = propSprite(e.hold.prop), O = e.r.spr.meta.O, hx = (O.haA[0] + O.haB[0]) / 2, hy = Math.min(O.haA[1], O.haB[1]); c.drawImage(s, Math.round(X + hx * e.face - s.width / 2), Math.round(Y + hy - s.height + 4)); }
  if (!plain && e.slow > 0 && G.tick % 3 === 0 && G.tstop <= 0) { c.fillStyle = '#ffcf3e'; c.fillRect(X + vr(-12, 12) | 0, Y - vr(60) | 0, 2, 2); }
}
function drawShadow(c, e) {
  if (e.hide > 0 || e.st === 'held' || !e.r || !e.r.sh || blinkOut(e)) return; const S0 = SHADOW[G.world.id] || SHADOW.school, X = sx(e.x), Y = sy(e.z), k = clamp(1 - e.y / 300, .3, 1), w = (LOOK[e.d.look].br || 9 * Math.sqrt(LOOK[e.d.look].bulk || 1)) * CH * (e.sc || 1) * (e.st === 'down' || e.st === 'dead' ? 1.5 : 1);
  c.globalAlpha = S0.a * k; c.drawImage(e.r.sh, X - SHW / 2 + Math.round(e.y * e.r.skew), Y - e.r.shy + Math.round(e.y * S0.len * S0.dir)); c.globalAlpha = S0.a * .7 * k; pxOval(c, X, Y, w * k, w * .3 * k, S0.c); c.globalAlpha = 1;
  if (e.slot >= 0) { const s = G.slots[e.slot]; pxRing(c, X, Y, 17, 6, 1, s.human ? (e.slot ? '#5ab0ff' : '#ff5a78') : '#9aa3c0', s.human ? 0 : 3); }
}

function stainPath(c, q, k = 1) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = hash(q.s * 3 + i) * TAU, r = q.r * (.35 + hash(q.s + i * 7) * .4), d = i ? q.r * .55 : 0, X = q.x - G.cam + Math.cos(a) * d, Y = FY + q.z + Math.sin(a) * d * .45, z = (i ? r : q.r * .8) * k; c.moveTo(X + z, Y); c.ellipse(X, Y, z, z * .46, 0, 0, TAU); } c.fill(); }

function renderWorld() {
  const c = wx, W = G.world; c.globalAlpha = 1; drawBg(c, W.id);
  if (G.tstop > 0) drawBigClock(c);
  if (W.ink) for (const q of G.stains) { c.globalAlpha = .5 * Math.min(1, q.t / 80); c.fillStyle = q.c; stainPath(c, q); c.globalAlpha = 1; }
  if (G.inkT > 0) { c.globalAlpha = .82 * Math.min(1, G.inkT / 14); c.fillStyle = '#f4f0e4'; c.fillRect(0, 0, VW, VH); c.globalAlpha = 1; }
  if (G.cine || G.team) { c.globalAlpha = .45; c.fillStyle = '#0c0618'; c.fillRect(0, 0, VW, VH); c.globalAlpha = 1; }
  
  drawGroundFx(c); for (const p of G.projs) drawProjGround(c, p);
  const TM = G.team; if (TM && TM.portal) portalDraw(c, sx(TM.cx), sy(TM.cz), 74, 24, '#c07bff', G.tick);
  for (const s of G.slots) { const e = byId(s.eid); if (e && e.save) { c.globalAlpha = .5; blitSprite(c, getSprite(e.d.look, POSE.win, { tint: '#ffcf3e' }), sx(e.save.x), sy(e.save.z), 1, .4); pxRing(c, sx(e.save.x), sy(e.save.z), 16, 6, 1, '#ffcf3e', 2); c.globalAlpha = 1; } }
  for (const e of G.ents) prepEnt(e); for (const e of G.ents) drawShadow(c, e);
  const L = [...G.ents.map(e => [e.z, 0, e]), ...G.projs.map(p => [p.k === 'train' ? 1 : p.k === 'house' && !p.landed ? 90 : p.z, 1, p]), ...G.items.map(i => [i.z, 2, i]), ...G.props.map(p => [p.z, 3, p]), ...G.arms.map(q => [q.z, 5, q]), ...(G.npc ? [[G.npc.z, 4, G.npc]] : [])].sort((a, b) => a[0] - b[0]), one = (k, q, own) => q[1] === 0 ? drawEnt(k, q[2], own) : q[1] === 1 ? drawProj(k, q[2]) : q[1] === 2 ? drawItem(k, q[2]) : q[1] === 3 ? drawProp(k, q[2]) : q[1] === 5 ? drawArmItem(k, q[2]) : drawPasser(k, q[2], W); for (const q of L) one(c, q);
  if (TM && TM.portal) portalDraw(c, sx(TM.cx), 44, 74, 16, '#27e0d0', G.tick);
  if (W.ink || G.tstop > 0) { // 只有“我们”有颜色：先把整张画去色，再按前后遮挡把自己人的颜色抠回来
    dc.globalCompositeOperation = 'copy'; dc.drawImage(wcv, 0, 0); const lay = (op, col) => { dc.globalCompositeOperation = op; dc.fillStyle = col; dc.fillRect(0, 0, VW, VH); }; lay('saturation', '#808080'); if (G.tstop > 0) lay('multiply', '#8f9be0'); else { lay('multiply', '#fbf2df'); lay('screen', '#16142a'); }
    kc.globalCompositeOperation = 'source-over'; kc.clearRect(0, 0, VW, VH); if (W.ink) { kc.fillStyle = '#000'; for (const q of G.stains) { kc.globalAlpha = Math.min(1, q.t / 80); stainPath(kc, q); } kc.globalAlpha = 1; pxOval(kc, 470, 112, 28, 28, '#000'); }
    for (const p of G.projs) if (p.team === 0) drawProjGround(kc, p); if (TM && TM.portal) portalDraw(kc, sx(TM.cx), sy(TM.cz), 74, 24, '#c07bff', G.tick);
    for (const q of L) { const own = q[1] === 0 ? q[2].team === 0 : q[1] === 1 ? q[2].team === 0 : q[1] === 2 || q[1] === 5; kc.globalCompositeOperation = own ? 'source-over' : 'destination-out'; one(kc, q, 1); } kc.globalCompositeOperation = 'source-over'; if (TM && TM.portal) portalDraw(kc, sx(TM.cx), 44, 74, 16, '#27e0d0', G.tick);
    dc.globalCompositeOperation = 'destination-out'; dc.drawImage(kcv, 0, 0); dc.globalCompositeOperation = 'source-over'; c.drawImage(dcv, 0, 0);
  }
  for (const e of G.ents) if (e.hide <= 0) drawTrail(c, e);
  if (TM && TM.mount) { const m = TM.mount, X = sx(TM.cx), Y = sy(TM.cz, m.y) + 14; c.globalAlpha = m.fade ? Math.max(0, 1 - m.fade) : 1; for (let i = -100; i <= 100; i++) { const u = (i + 100) / 200; if (u > m.k) break; const h = (Math.pow(1 - Math.abs(i) / 100, .8) * 96) * (.75 + fbm(i * .06 + 5) * .5); c.fillStyle = '#1b1826'; c.fillRect(X + i, Y - h | 0, 1, h | 0); c.fillStyle = '#4c4858'; c.fillRect(X + i, Y - h * .55 | 0, 1, h * .3 | 0); c.fillStyle = '#8a8696'; if (hash(i) > .4) c.fillRect(X + i, Y - h * .22 | 0, 1, h * .16 | 0); } c.globalAlpha = 1; }
  if (TM && TM.stamp) { const m = TM.stamp, X = sx(TM.cx), Y = sy(44, m.y) - 4; c.globalAlpha = m.fade ? Math.max(0, 1 - m.fade) : 1; c.fillStyle = '#7a1020'; c.fillRect(X - 160, Y - 104, 320, 110); c.fillStyle = '#e8344a'; c.fillRect(X - 157, Y - 101, 314, 104); c.fillStyle = '#fff2e0'; c.fillRect(X - 150, Y - 94, 300, 90); c.fillStyle = '#e8344a'; c.fillRect(X - 146, Y - 90, 292, 82); c.font = `84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff2e0'; c.fillText('大结局', X, Y - 47); c.textAlign = 'left'; c.globalAlpha = 1; }
  introLines(c); drawFx(c); drawFront(c, W.id); drawHurt(c);
  if (G.edge > 1) for (let y = 0; y < VH; y += 3) { const k = Math.round(G.edge + Math.sin(y * .3 + G.tick * .06) * 3 + hash(y) * 4); c.fillStyle = '#fbf6e8'; c.fillRect(0, y, k, 3); c.fillRect(VW - k, y, k, 3); c.fillStyle = '#e8344a'; if (y % 6 === 0) { c.fillRect(k, y, 2, 2); c.fillRect(VW - k - 2, y, 2, 2); } }
}
// 每个宇宙都有的那个路人
function drawPasser(c, n, W) { const X = sx(n.x), Y = sy(n.z); if (X < -40 || X > VW + 40) return; const mv = !(n.guard > 0) && !n.still, p = n.guard > 0 && !n.box ? POSE.block : walkPose(mv ? n.x / STRIDE.walk : 0, false, 'passer'), hold = W.id === 'school' || W.id === 'ink'; const q = hold ? Object.assign({}, p, { A: [40, 86], B: [48, 92] }) : p; pxOval(c, X, Y, 11, 3, 'rgba(26,12,38,.4)'); blitSprite(c, getSprite('passer', q, W.wire ? { tint: '#5b6cff' } : { env: ENV[W.id] }), X, Y, 1); if (hold) c.drawImage(propSprite('carton'), X + 4, Y - 56); if (n.box) c.drawImage(propSprite('carton'), X + 16, Y - 22); }

function blitWorld() {
  mx.imageSmoothingEnabled = false; mx.fillStyle = '#000'; mx.fillRect(0, 0, VW, VH); const q = shakeV > .3 ? shakeV : 0, ox = Math.round((Math.random() - .5) * q * 1.6), oy = Math.round((Math.random() - .5) * q * 1.3); let z = 1, zx = VW / 2, zy = VH / 2;
  if (zoomFx) { const u = zoomFx.t / 46; z = 1 + .22 * Math.sin(Math.min(1, (1 - u) * 5) * Math.PI / 2) * Math.min(1, u * 3); zx = clamp(sx(zoomFx.x), 120, VW - 120); zy = sy(zoomFx.z, 30); }
  const ic = introCam(); if (ic) { z = ic.z; zx = ic.zx; zy = ic.zy; }
  view = { z, zx, zy, ox, oy }; mx.save(); mx.translate(zx + ox, zy + oy); mx.scale(z, z); mx.translate(-zx, -zy); mx.drawImage(wcv, 0, 0); if (q) { mx.drawImage(wcv, 0, 0, 4, VH, -8, 0, 8, VH); mx.drawImage(wcv, VW - 4, 0, 4, VH, VW, 0, 8, VH); } mx.restore();
  if (invFx > 0) { mx.globalCompositeOperation = 'difference'; R(0, 0, VW, VH, '#ffffff'); mx.globalCompositeOperation = 'source-over'; }
  if (flashFx) { mx.globalAlpha = flashFx.t / flashFx.T * .85; R(0, 0, VW, VH, flashFx.c); mx.globalAlpha = 1; }
}
let view = { z: 1, zx: 0, zy: 0, ox: 0, oy: 0 };
const vx_ = x => (x - view.zx) * view.z + view.zx + view.ox, vy_ = y => (y - view.zy) * view.z + view.zy + view.oy;

function overlayText() {
  for (const e of G.ents) {
    if (e.hide > 0 || e.st === 'dead') continue; const X = vx_(e.x - G.cam), Y = vy_(FY + e.z - e.y - e.d.h * (e.sc || 1)) - 14; if (X < -60 || X > VW + 60) continue;
    if (e.team === 1 && e.d.tier < 2 && e.showHp > 0 && !e.d.dummy) { if (!G.pick) e.showHp--; const w = e.d.tier ? 44 : 28, k = clamp(e.hp / e.maxhp, 0, 1); R(X - w / 2 - 1, Y + 7, w + 2, 5, '#1a1024'); R(X - w / 2, Y + 8, w * k, 3, k < .35 ? '#ff6a4a' : '#ffcf3e'); if (e.d.poise) R(X - w / 2, Y + 11, w * clamp(e.poise / e.d.poise, 0, 1), 1, '#8fd0ff'); }
    if (e.d.dummy && e.dmgSum > 0) T('连击伤害 ' + Math.round(e.dmgSum), X, Y - 8, { al: 'center', c: '#ffe08a' });
    if (e.marks > 0) for (let i = 0; i < e.marks; i++) { R(X - e.marks * 2.5 + i * 5, Y + 2, 4, 4, '#1a1024'); R(X - e.marks * 2.5 + i * 5 + 1, Y + 3, 2, 2, e.marks >= 6 ? '#ff5a6e' : '#ffffff'); }
    if (e.broken > 0 && e.d.poise) T('★', X + Math.sin(G.tick * .2) * 12, Y - 4 + Math.cos(G.tick * .2) * 3, { al: 'center', c: '#ffcf3e' });
    if (e.team === 0 && !e.d.player) { const w = 26, k = clamp(e.hp / e.maxhp, 0, 1); R(X - w / 2 - 1, Y + 9, w + 2, 4, '#1a1024'); R(X - w / 2, Y + 10, w * k, 2, '#7dff9a'); T(e.slot >= 0 ? '亲自上场 ' + Math.ceil(G.slots[e.slot].possT / 60) : '友情出演', X, Y - 5, { al: 'center', c: '#f2c02e' }); }
    if (e.extra > 0) T('路人乙', X, Y - 2, { al: 'center', c: '#cfcfe0' });
    if (e.st === 'ko') { T('靠近扶起来！', X, Y + 4, { al: 'center', c: '#ff9a9a' }); R(X - 16, Y + 19, 32, 4, '#1a1024'); R(X - 15, Y + 20, 30 * clamp(e.koT / 100, 0, 1), 2, '#7dff9a'); }
    if (e.slot >= 0 && e.st !== 'ko' && e.d.player && G.slots.length > 1 && !e.extra) T(whoIs(G.slots[e.slot]), X, Y + 2, { al: 'center', c: G.slots[e.slot].human ? (e.slot ? '#8fc8ff' : '#ff8aa0') : '#b8bfd8', a: .85 });
  }
  for (const f of FX) {
    const X = vx_(f.x - G.cam), Y = vy_(FY + f.z - f.y);
    if (f.k === 'num') T(f.v, X, Y - 8, { al: 'center', c: f.c, z: f.big ? 24 : 12, a: f.t > f.life - 8 ? f.t % 2 : 1, k: f.pop > 0 ? 1 + f.pop * .07 : f.t < 4 ? 1.35 - f.t * .08 : 1 });
    else if (f.k === 'text') T(f.s, X, Y - 12 - f.t * .35, { al: 'center', c: f.c, z: f.big ? 24 : 12, a: fade(f, .65), k: f.big && f.t < 5 ? 1.5 - f.t * .1 : 1 });
    else if (f.k === 'name') { const e = byId(f.e); if (e) T(f.s, vx_(e.x - G.cam), vy_(FY + e.z - e.y) - 84 - Math.min(6, f.t), { al: 'center', c: f.c, a: fade(f, .7) }); }
    else if (f.k === 'combo') T(`${f.n} 连击！${rank(f.n)}`, VW - 20, 128 - f.t * .3, { al: 'right', c: '#ffe14d', z: 24, a: fade(f, .6) });
  }
  const bub = [];
  for (const e of [...G.ents, ...(G.npc && G.npc.sayT > 0 ? [{ x: G.npc.x, z: G.npc.z, y: 0, d: { h: 72 }, sayT: 1, sayS: G.npc.say }] : [])]) if (e.sayT > 0) { const s = e.sayS; mx.font = `12px ${FONT}`; const w = Math.ceil(mx.measureText(s).width) + 12, X = clamp(vx_(e.x - G.cam), w / 2 + 4, VW - w / 2 - 4), Y0 = Math.max(56, vy_(FY + e.z - e.y - e.d.h * (e.sc || 1)) - 36); let Y = Y0; for (const b of bub) if (Math.abs(b[0] - X) < (b[2] + w) / 2 + 2 && Math.abs(b[1] - Y) < 20) Y = b[1] - 21; bub.push([X, Y, w]); R(X - w / 2 + 1, Y, w - 2, 18, '#1a1024'); R(X - w / 2, Y + 1, w, 16, '#1a1024'); R(X - w / 2 + 1, Y + 1, w - 2, 16, '#fffaf0'); R(X - 3, Y + 17, 6, 2, '#fffaf0'); R(X - 1, Y + 19, 3, 2, '#fffaf0'); T(s, X, Y + 2.5, { al: 'center', c: '#2a1a34', ol: null }); }
}
const rank = n => n >= 100 ? '编剧辞职了' : n >= 60 ? '这合理吗？！' : n >= 40 ? '编剧看傻了' : n >= 24 ? '离谱' : n >= 12 ? '可以可以' : '有点意思';

// 头像 / 立绘：以头为中心裁切，只用整数倍
function portrait(look, x, y, w, h, k, face = 1, pose = 'guard', o = {}) {
  const s = getSprite(look, poseRef(pose, look), { env: o.env, fl: 1 }), H = s.meta.O.hd; mx.save(); mx.beginPath(); mx.rect(x, y, w, h); mx.clip(); mx.imageSmoothingEnabled = false; mx.translate(Math.round(x + w * (o.cx ?? .5)), Math.round(y + h * (o.cy ?? .55))); mx.scale(face * k, k); mx.drawImage(s.cv, -s.ox - Math.round(H[0]), -s.oy - Math.round(H[1])); mx.restore();
}
const MNAME = { shd1: '盾撞', shd2: '纸剑', deanRoll: '点名', thug2: '飞踹', broom2: '横扫', chalkT: '丢粉笔', fatC: '冲撞', deanFan: '粉笔三连', deanRush: '不许跑', deanCall: '叫家长', nin1: '突刺', ninS: '闪身', arc1: '放箭', arcRain: '箭雨', monk2: '震地波', genT: '一笔穿心', genR: '落墨成雨', dotHop: '蹦' };
const PADN = ['Y', '↑Y', '↓Y', 'RB', 'LB'], KEYN = [['L', '↑L', '↓L', 'U', 'O'], ['3', '↑3', '↓3', '4', '6']];
const whoIs = s => !s.human ? 'AI' : Net.lock ? (s === meSlot() ? '你' : '朋友') : (s.i + 1) + 'P';
function hudPlayer(s) {
  const e = byId(s.eid), h = mainOf(s); if (!e || !h) return; const rt = s.i === 1, x = rt ? VW - 190 : 6, y = 6, d = h.d; panel(x, y, 184, 42, d.c); R(x + 3, y + 3, 36, 36, '#2a1c44'); portrait(e.d.look, x + 3, y + 3, 36, 36, 1);
  T(whoIs(s) + ' ' + e.d.name, x + 44, y + 2, { c: d.c }); if (Net.lock && s !== meSlot()) netBars(x + 166, y + 4); else T('属性·' + d.elem, x + 180, y + 2, { al: 'right', c: '#a79fc4', ol: null });
  const bar = (by, bh, v, m, c, c2) => { R(x + 43, by, 138, bh, '#120a20'); R(x + 44, by + 1, 136 * clamp(v / m, 0, 1), bh - 2, c); R(x + 44, by + 1, 136 * clamp(v / m, 0, 1), 1, c2); };
  s.lag = s.lag === undefined || s.lagE !== e.id ? e.hp : s.lag > e.hp ? Math.max(e.hp, s.lag - .7) : e.hp; s.lagE = e.id; bar(y + 17, 9, s.lag, e.maxhp, '#fff2d8', '#fff2d8'); R(x + 44, y + 18, 136 * clamp(e.hp / e.maxhp, 0, 1), 7, e.hp / e.maxhp < .3 && G.tick % 20 < 10 ? '#ff9a7a' : '#e8344a'); R(x + 44, y + 18, 136 * clamp(e.hp / e.maxhp, 0, 1), 2, '#ff8a90');
  bar(y + 27, 5, h.mp, 100, '#3f7fe8', '#8fc0ff'); bar(y + 33, 6, h.ult, 100, h.ult >= 100 ? (G.tick % 12 < 6 ? '#fff27a' : '#ffb347') : '#c8781e', '#ffe08a');
  // 技能栏
  if (!s.human || byTouch() || (Net.lock && s !== meSlot()) || (TK.k > 0 && G.phase !== 'fight' && G.phase !== 'tut')) return; const kn = Input.pad ? PADN : KEYN[!Net.lock && G.slots.filter(q => q.human).length > 1 && s.i ? 1 : 0], ks = s.home ? ['n', 'u', 'd'] : ['n', 'u', 'd', 'x']; let X = rt ? VW - 6 : 6; const cells = ks.map((k, i) => { const id = e.d.skills[k]; return id ? { k, id, key: kn[i], n: M[id].name || MNAME[id] || '招式' } : null; }).filter(Boolean); if (s.home) cells.push({ k: 'back', key: kn[3], n: '回到本体' });
  if (rt) cells.reverse(); for (const q of cells) {
    let n = q.n; if (q.id === 'lingUp') n = e.save ? '读档 ' + Math.ceil(e.save.t / 60) : '存档'; mx.font = `12px ${FONT}`; const w = Math.ceil(mx.measureText(q.key + ' ' + n).width) + 9; if (rt) X -= w; const cd = q.id ? e.cds[q.id] || 0 : 0, full = q.id ? Math.max(M[q.id].cd || 1, cd) : 1, er = s.erased && s.erased.k === q.k, ready = q.k === 'x' ? e.ult >= 100 : q.k === 'back' || (cd <= 0 && (!e.d.player || e.mp >= (M[q.id].cost || 0)));
    panel(X, VH - 20, w, 16, q.k === 'x' && ready ? (G.tick % 14 < 7 ? '#fff27a' : '#ff9a2e') : ready ? '#7a6ab0' : '#3a3050'); if (cd > 0) R(X + 1, VH - 19, (w - 2) * (cd / full), 14, 'rgba(120,100,170,.35)'); T(q.key, X + 4, VH - 18.5, { c: ready ? '#ffe08a' : '#6a6284', ol: null }); T(n, X + 4 + Math.ceil(mx.measureText(q.key + ' ').width), VH - 18.5, { c: ready ? '#ffffff' : '#7a7294', ol: null }); if (er) { R(X, VH - 14, w, 4, '#ffffff'); T('✕', X + w / 2, VH - 19, { al: 'center', c: '#e8344a' }); } if (!rt) X += w + 3; else X -= 3;
  }
}
function hud() {
  G.slots.forEach(hudPlayer);
  if (G.slots.length > 1) { const x = 226, w = 188, f = G.bond >= 100; T('默 契', 320, 4, { al: 'center', c: '#ff9ad5' }); R(x, 19, w, 7, '#1a1024'); R(x + 1, 20, (w - 2) * G.bond / 100, 5, f ? (G.tick % 10 < 5 ? '#ffffff' : '#ff7ac8') : '#c84a98'); const A = teamKey(mainOf(G.slots[0]), mainOf(G.slots[1])), t = TEAM[A[0].def + A[1].def] || (A[1].def === 'bian' ? TEAM.anybian : TEAM.same); if (G.teamReq) T(Net.lock ? (G.teamReq.i === Net.me ? '等朋友也按合体……' : `${pressTx()} ${keyName('O')} 一起放！`) : `${G.teamReq.i ? '1P 按 O' : '2P 按 6'} 一起放！`, 320, 28, { al: 'center', c: '#fff27a', z: 12 }); else T(f ? `${pressTx()} ${keyName('O')} 放合体技【${t.name}】` : `合体技 ${t.name}`, 320, 28, { al: 'center', c: f ? '#fff27a' : '#cbbfe0' }); }
  else if (!G.world.gym) { const f = G.bond >= 100; T('灵 感', 320, 4, { al: 'center', c: '#ffcf8a' }); R(226, 19, 188, 7, '#1a1024'); R(227, 20, 186 * G.bond / 100, 5, f ? (G.tick % 10 < 5 ? '#ffffff' : '#ffcf3e') : '#c8883a'); T(f ? `${pressTx()} ${keyName('O')} 让作者插一句` : '满了可以让作者插一句', 320, 28, { al: 'center', c: f ? '#fff27a' : '#cbbfe0' }); }
  if (minionsOf(0).length || G.slots.some(s => s.char === 'bian')) { const n = minionCost(); T('戏份', 14, 52, { c: '#f2c02e' }); for (let i = 0; i < CAP; i++) { R(42 + i * 9, 54, 7, 7, '#1a1024'); R(43 + i * 9, 55, 5, 5, i < n ? '#f2c02e' : '#4a3d5a'); } }
  const b = G.ents.find(e => e.team === 1 && e.d.tier >= 2 && alive(e)); if (b && b.st !== 'beg') { b.barK = Math.min(1, (b.barK || 0) + .03); const bk = EASE.o(b.barK), bt = b.d.tier > 2 ? 135 : 170; b.lag = Math.max(b.hp, (b.lag ?? b.hp) - 1.6); T(b.d.name, 320, 46, { al: 'center', c: '#ffffff' }); R(159, 61, 322, 9, '#1a1024'); R(160, 62, 320 * clamp(b.lag / b.maxhp, 0, 1) * bk, 7, '#fff2d8'); R(160, 62, 320 * clamp(b.hp / b.maxhp, 0, 1) * bk, 7, '#c8283c'); R(160, 62, 320 * clamp(b.hp / b.maxhp, 0, 1) * bk, 2, '#ff7a80'); R(159, 71, 322, 4, '#1a1024'); R(160, 72, 320 * (b.broken > 0 ? clamp(b.broken / bt, 0, 1) : clamp(b.poise / (b.pmax || b.d.poise), 0, 1)), 2, b.broken > 0 ? '#ffb347' : '#8fd0ff'); }
  if (G.combo >= 3) { const p = Math.min(1, G.comboT / 30), k = G.comboT > 114 ? 1.25 : 1; T(G.combo, VW - 58, 92, { al: 'right', z: 36, c: G.combo >= 40 ? '#ff7ac8' : G.combo >= 20 ? '#ffb347' : '#ffffff', a: p, k }); T('连击', VW - 16, 110, { al: 'right', c: '#ffe08a', a: p }); if (G.combo >= 6) T(rank(G.combo), VW - 16, 128, { al: 'right', c: '#ffe08a', a: p }); R(VW - 86, 124, 70 * G.comboT / 120, 2, '#ffe08a'); }
  if (G.phase === 'walk' && G.sec > 0 && G.tick % 50 < 32) T('GO →', VW - 24, 170, { al: 'right', z: 24, c: '#fff27a' });
  if (G.worldId === 'gym') { const h = G.slots[0], d = mainOf(h).d; T(byTouch() ? '练习场：资源无限' : '练习场：资源无限　Esc 返回', 320, 78, { al: 'center', c: '#8ff0e0' }); T(d.tip, 320, 94, { al: 'center', c: '#ffe08a' }); }
  if (G.world.endless) { T(`第 ${G.wave + 1} 话　最高纪录 ${Save.d.endless}`, 320, 80, { al: 'center', c: '#8ff0e0' }); }
  if (G.tstop > 0 && !G.team) T((G.tstop / 60).toFixed(1), 320, 96, { al: 'center', z: 36, c: '#ffcf3e' });
}
function drawBanner() {
  const b = G.banner; if (!b) return; const u = b.t / b.T, k = u > .85 ? (1 - u) / .15 : u < .15 ? u / .15 : 1; if (b.small) { drawShout(); return; }
  mx.globalAlpha = .8 * k; R(0, 118, VW, 74, '#12081e'); R(0, 118, VW, 2, '#e8344a'); R(0, 190, VW, 2, '#e8344a'); mx.globalAlpha = 1; const off = (1 - k) * 60; T(b.title || '', 60 - off, 124, { c: '#ff9aa4', a: k }); T(b.name, 60 - off, 138, { z: b.name.length > 8 ? 24 : 36, a: k }); T(`“${b.quote}”`, 580 + off, 166, { al: 'right', c: '#ffe08a', a: k });
}
function drawCine() {
  const c = G.cine; if (!c) return; const u = 1 - c.t / c.T, k = Math.min(1, u * 6), out = c.t < 8 ? c.t / 8 : 1, a = byId(c.a), b = c.b && byId(c.b);
  const band = (y, h, col, dir, ent) => { mx.save(); mx.globalAlpha = out; mx.beginPath(); const x0 = dir > 0 ? -VW * (1 - k) : VW * (1 - k); mx.moveTo(x0, y + 14); mx.lineTo(x0 + VW, y - 14); mx.lineTo(x0 + VW, y + h - 14); mx.lineTo(x0, y + h + 14); mx.closePath(); mx.clip(); R(0, y - 20, VW, h + 40, '#160c28'); mx.fillStyle = col; for (let i = 0; i < 16; i++) { mx.globalAlpha = .5 * out; mx.fillRect(((i * 97 + c.t * 34 * dir) % 760 + 760) % 760 - 100, y - 14 + (i * 37 % (h + 24)), 130, 2); } mx.globalAlpha = out; const X = dir > 0 ? 40 + u * 26 : VW - 240 - u * 26; portrait(ent.d.look, X, y - 14, 200, h + 28, 4, dir, 'shout'); mx.restore(); };
  if (c.team) { band(66, 92, a.d.c, 1, a); band(186, 92, b.d.c, -1, b); T(a.d.elem, 330, 82, { z: 36, c: a.d.c, a: k * out }); T(b.d.elem, 300, 212, { z: 36, c: b.d.c, al: 'right', a: k * out }); const z = u > .35 ? Math.min(1, (u - .35) * 8) : 0; if (z) T(c.name, 320, 146, { z: 48, al: 'center', c: '#fff27a', a: z * out, k: 1.8 - .8 * z }); }
  else { band(120, 104, a.d.c, a.face > 0 ? 1 : -1, a); T(c.name, a.face > 0 ? 600 : 40, 148, { z: 48, al: a.face > 0 ? 'right' : 'left', a: k * out }); }
}
const wrap = (s, n) => { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); if (o.length > 1 && /^[，。、！？）”]/.test(o[o.length - 1])) { o[o.length - 2] += o[o.length - 1][0]; o[o.length - 1] = o[o.length - 1].slice(1); } return o.filter(Boolean); };
function renderGame() {
  renderWorld(); blitWorld(); if (!G.intro) { overlayText(); armTips(); }
  if (!G.fade && !G.cine && !G.intro && G.phase !== 'ending') { hud(); drawRoll(); drawHold(); }
  drawEnding(); drawTut(); drawIntro(); drawBanner(); drawStamp(); drawNarr(); drawCine(); drawTalk(); drawPick(); drawUnlock(); drawFade();
}
