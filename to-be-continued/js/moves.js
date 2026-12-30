'use strict';
// ───────── 招式表：主角、小兵、Boss 全部共用同一种格式 ─────────
// dur 总帧数 | can 从第几帧起可以取消到下一招 | hit 判定（范围按人物放大倍率 CH 自动换算）| 关键姿势在 keys.js | ev 事件 | vx 前冲
// hit: a..b 有效帧, x/y 范围, z 纵深, dmg, kx/ky 击退/击飞, st 硬直, every 多段间隔
const M = {};
const mv = (id, o) => { M[id] = Object.assign({ id, dur: 20, can: 12, keys: [[0, 'guard']], hit: [], ev: [], vx: [] }, o); };
const H = (a, b, x0, x1, dmg, kx, ky, o) => Object.assign({ a, b, x: [x0, x1], y: [0, 62], z: 15, dmg, kx, ky: ky || 0, st: 18, stop: 5, fx: 'punch' }, o);

// ══ 阿裂 · 空间 ══
mv('lie1', { dur: 17, can: 8, hit: [H(4, 6, 0, 34, 6, 1.2)], vx: [[2, 2.6]] });
mv('lie2', { dur: 17, can: 8, hit: [H(4, 6, 0, 36, 6, 1.2)], vx: [[2, 2.6]] });
mv('lie3', { dur: 20, can: 11, hit: [H(5, 8, 0, 42, 8, 1.6)], vx: [[3, 3]] });
mv('lie4', {
  dur: 28, can: 18, 
  hit: [H(7, 10, 0, 44, 13, 5.5, 4, { stop: 9, big: 1 })], vx: [[4, 3.4]],
});
mv('lieU', { dur: 26, can: 12, launch: 1, hit: [H(6, 9, -4, 34, 9, .6, 8.2, { stop: 8, big: 1 })], vx: [[4, 2]] });
mv('lieA1', { dur: 15, can: 8, air: 1, hit: [H(3, 7, -4, 34, 6, .8, 3.4, { y: [-24, 56] })] });
mv('lieA2', { dur: 15, can: 8, air: 1, hit: [H(3, 7, -4, 38, 6, .8, 3.4, { y: [-24, 56] })] });
mv('lieA3', { dur: 22, can: 20, air: 1, hit: [H(6, 10, -4, 40, 12, 5, -4, { y: [-30, 56], stop: 8, big: 1 })] });
mv('lieDash', { dur: 26, can: 16, hit: [H(4, 14, 0, 42, 11, 5, 3.4, { stop: 7 })], vx: [[0, 7]] });

mv('lieN', {
  name: '隔空拳', cost: 16, cd: 24, dur: 30, can: 18, 
  ev: [[8, e => {
    const v = nearest(e, 320, { front: 1, dz: 88 }), x = v ? v.x : e.x + e.face * 120, z = v ? v.z : e.z;
    fx('portal', { x: e.x + e.face * 26, y: 40, z: e.z, rx: 6, ry: 16, life: 20, c: '#27e0d0' });
    proj('pfist', { x, z, y: 0, team: e.team, owner: e.id, face: e.face, ttl: 30 }); snd('portal');
  }]],
});
mv('lieUp', {
  name: '任意门', cost: 14, cd: 40, dur: 15, can: 9, air: 1, inv: [0, 14], 
  ev: [[6, e => {
    const v = nearest(e, 380, { any: 1 }), ox = e.x, oy = e.y;
    fx('portal', { x: ox, y: oy + 36, z: e.z, rx: 11, ry: 38, life: 22, c: '#27e0d0' });
    if (v) { const side = v.x > e.x ? 1 : -1; e.x = v.x + side * 26; e.z = v.z; e.y = Math.max(0, v.y > 14 ? v.y : 0); e.face = -side; }
    else e.x += e.face * 150;
    clampX(e); if (e.y > 0) e.vy = 3;
    fx('portal', { x: e.x, y: e.y + 36, z: e.z, rx: 11, ry: 38, life: 22, c: '#c07bff' });
    hitArea(e, e.x, e.z, 34, 16, { dmg: 6, kx: .5, ky: v && v.y > 14 ? 4 : 0, st: 26, fx: 'punch', stop: 3 }); snd('portal');
  }]],
});
mv('lieDn', {
  name: '裂缝', cost: 28, cd: 240, dur: 28, can: 18, 
  ev: [[10, e => { proj('rift', { x: e.x + e.face * 95, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 105 }); snd('rift'); }]],
});
mv('lieX', {
  name: '末班车', ult: 1, dur: 60, can: 60, inv: [0, 60], 
  ev: [[14, e => { proj('train', { x: e.face > 0 ? G.cam - 330 : G.cam + VW + 330, z: 44, y: 0, vx: e.face * 13, team: e.team, owner: e.id, ttl: 110, face: e.face }); snd('train'); say(e, '让一让，末班车！'); }]],
});

// ══ 小满 · 水墨 ══（命中会留下“留白”，收剑时一起结算）
const INK = '#1b1826', INKR = '#d8354a';
mv('man1', { dur: 18, can: 9, hit: [H(4, 7, 0, 52, 5, 1, 0, { fx: 'slash', mark: 1 })], vx: [[3, 2.6]] });
mv('man2', { dur: 18, can: 9, hit: [H(4, 7, 0, 52, 5, 1, 0, { fx: 'slash', mark: 1 })], vx: [[3, 2.6]] });
mv('man3', { dur: 21, can: 12, hit: [H(6, 9, 0, 66, 7, 1.6, 0, { fx: 'slash', mark: 1 })], vx: [[4, 4]] });
mv('man4', { dur: 34, can: 24, hit: [H(6, 9, -20, 54, 6, .6, 0, { fx: 'slash', mark: 1 }), H(18, 22, -10, 58, 11, 5, 4.2, { fx: 'slash', mark: 1, stop: 9, big: 1 })], vx: [[4, 2], [16, 3]] });
mv('manU', { dur: 26, can: 12, launch: 1, hit: [H(6, 9, -6, 48, 8, .5, 8, { fx: 'slash', mark: 1, stop: 8, big: 1 })] });
mv('manA1', { dur: 15, can: 8, air: 1, hit: [H(3, 7, -6, 48, 5, .7, 3.4, { fx: 'slash', mark: 1, y: [-26, 60] })] });
mv('manA2', { dur: 15, can: 8, air: 1, hit: [H(3, 7, -6, 48, 5, .7, 3.6, { fx: 'slash', mark: 1, y: [-26, 60] })] });
mv('manA3', { dur: 24, can: 22, air: 1, hit: [H(6, 11, -8, 50, 11, 4.4, -5, { fx: 'slash', mark: 1, y: [-30, 60], stop: 8, big: 1 })] });
mv('manDash', { dur: 28, can: 17, hit: [H(4, 13, 0, 62, 10, 3.4, 3.4, { fx: 'slash', mark: 1, stop: 7 })], vx: [[0, 8]] });

mv('manN', {
  name: '飞白', cost: 15, cd: 20, dur: 26, can: 16, airOk: 1, 
  ev: [[8, e => { proj('inkwave', { x: e.x + e.face * 26, y: e.y + 10, z: e.z, vx: e.face * 7.5, face: e.face, team: e.team, owner: e.id, ttl: 60, pierce: 1, hit: { dmg: 13, kx: 2, ky: 0, st: 22, fx: 'slash', mark: 2, stop: 4 } }); snd('wave'); }]],
});
mv('manUp', {
  name: '一笔挑山', cost: 18, cd: 50, dur: 34, can: 24, air: 1, inv: [0, 10], 
  hit: [H(3, 20, -14, 44, 7, .4, 7.6, { fx: 'slash', mark: 1, every: 6, y: [-20, 70], stop: 4 })], ev: [[3, e => { e.vy = 8.4; e.vx = e.face * 1.6; snd('wave'); }]],
});
mv('manDn', {
  name: '收剑·落款', cost: 8, cd: 60, dur: 34, can: 24, 
  ev: [[14, e => detonate(e, 1)]],
});
mv('manX', {
  name: '泼墨八方', ult: 1, dur: 92, can: 92, inv: [0, 92], 
  ev: [[6, e => { G.inkT = 80; }], ...[10, 15, 20, 25, 30, 35, 40, 45].map((t, i) => [t, e => {
    for (const v of foes(e)) if (onScreen(v)) hurt(v, { dmg: 6, kx: .2, ky: v.y > 0 ? 3 : 0, st: 30, fx: 'none', mark: 1, stop: 0 }, e);
    fx('stroke', { x: G.cam + 320 + (i * 97 % 200) - 100, y: 60 + (i % 3 - 1) * 46, z: 40, ang: [-12, 24, -34, 8, 40, -20, 14, -4][i], len: 560, c: i % 3 === 2 ? INKR : INK, w: 13 - (i % 3) * 2, bend: i % 2 ? 1.1 : -1.1, life: 74 - t }); snd('slash'); shake(3);
  }]), [66, e => detonate(e, 1.6)]],
});

// ══ 铁柱 · 力量 ══
mv('zhu1', { dur: 25, can: 13, hit: [H(8, 10, 0, 42, 10, 2, 0, { stop: 9 })], vx: [[5, 3]] });
mv('zhu2', { dur: 25, can: 13, hit: [H(8, 10, 0, 44, 10, 2, 0, { stop: 9 })], vx: [[5, 3]] });
mv('zhu3', { dur: 38, can: 26, hit: [H(13, 16, -8, 54, 18, 3, 5.5, { stop: 11, big: 1, z: 24 })], ev: [[13, e => { fx('ring', { x: e.x + e.face * 32, z: e.z, r: 46, c: '#ffd27a' }); shake(6); snd('slam'); }]] });
mv('zhuU', { dur: 32, can: 16, launch: 1, hit: [H(9, 12, -4, 42, 14, .6, 9, { stop: 10, big: 1 })], vx: [[6, 2]] });
mv('zhuA1', { dur: 20, can: 12, air: 1, hit: [H(5, 9, -4, 40, 9, 1, 3.6, { y: [-26, 60], stop: 6 })] });
mv('zhuA2', { dur: 40, can: 40, air: 1, hit: [H(8, 30, -10, 40, 16, 3, -6, { y: [-30, 60], stop: 9, big: 1 })], ev: [[8, e => { e.vy = -7; }]], onLand: e => { fx('ring', { x: e.x, z: e.z, r: 50, c: '#ffd27a' }); shake(5); snd('slam'); hitArea(e, e.x, e.z, 50, 22, { dmg: 8, kx: 2, ky: 5, st: 20, fx: 'blunt', stop: 4 }); } });
mv('zhuDash', { dur: 32, can: 22, armor: 1, hit: [H(3, 20, 0, 40, 14, 6, 4.4, { stop: 8, big: 1 })], vx: [[0, 6.5], [10, 5]] });

const PROPS = ['desk', 'vend', 'bike', 'lion'];
mv('zhuN', {
  name: '万物皆可扔', cost: 12, cd: 20, dur: 22, can: 22, armor: 1, 
  ev: [[9, e => {
    const v = foes(e).filter(v => Math.abs(v.z - e.z) < 24 && (v.x - e.x) * e.face > -14 && (v.x - e.x) * e.face < 58 && v.y < 40 && !v.d.noGrab && (v.d.tier === 0 || v.broken > 0) && !v.held).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
    if (v) { v.st = 'held'; v.t = 0; v.held = e.id; v.mv = null; e.hold = { eid: v.id }; if (rnd() < .5) say(v, pick(['放我下来！', '我恐高！', '救命啊！'])); }
    else { e.hold = { prop: pick(PROPS) }; fx('dust', { x: e.x + e.face * 20, z: e.z, n: 8 }); }
    snd('grab');
  }]],
});
mv('zhuT', { dur: 24, can: 14, ev: [[6, e => throwHeld(e)]] });
mv('zhuPile', {
  dur: 120, can: 120, air: 1, armor: 1, keepHold: 1, ev: [[1, e => { e.vy = 9.5; e.vx = e.face * 2.4; snd('jump'); }]],
  onLand: e => {
    const h = e.hold; e.hold = null; const x = e.x + e.face * 20;
    if (h && h.eid) { const v = byId(h.eid); if (v) { v.held = 0; v.st = 'free'; v.y = 2; v.x = x; hurt(v, { dmg: 34, kx: 2, ky: 6, st: 30, fx: 'blunt', big: 1, stop: 10 }, e); } }
    hitArea(e, x, e.z, 74, 30, { dmg: 20, kx: 3, ky: 7, st: 30, fx: 'blunt', stop: 6, big: 1 });
    fx('ring', { x, z: e.z, r: 80, c: '#ffd27a' }); fx('dust', { x, z: e.z, n: 16 }); shake(11); snd('slam'); startMove(e, 'zhuRec');
  },
});
mv('zhuRec', { dur: 14, can: 8, });
mv('zhuUp', {
  name: '旱地拔葱', cost: 20, cd: 50, dur: 120, can: 120, air: 1, armor: 1, ev: [[5, e => { e.vy = 9.6; e.vx = e.face * 3.8; snd('jump'); }]],
  hit: [H(5, 14, -6, 38, 8, .5, 8.5, { y: [-10, 66] })],
  onLand: e => { hitArea(e, e.x, e.z, 78, 32, { dmg: 20, kx: 2.4, ky: 6.4, st: 26, fx: 'blunt', stop: 7, big: 1 }); fx('ring', { x: e.x, z: e.z, r: 84, c: '#ffb347' }); fx('dust', { x: e.x, z: e.z, n: 16 }); shake(9); snd('slam'); startMove(e, 'zhuRec'); },
});
mv('zhuDn', {
  name: '震地', cost: 22, cd: 90, dur: 34, can: 22, armor: 1, 
  ev: [[13, e => { hitArea(e, e.x, e.z, 125, 46, { dmg: 20, kx: .2, ky: 8, st: 30, fx: 'blunt', stop: 5, big: 1 }); fx('ring', { x: e.x, z: e.z, r: 130, c: '#ffb347' }); fx('ring', { x: e.x, z: e.z, r: 80, c: '#ffffff' }); fx('dust', { x: e.x, z: e.z, n: 22 }); shake(10); snd('slam'); }]],
});
mv('zhuX', {
  name: '搬家', ult: 1, dur: 96, can: 96, inv: [0, 96], 
  ev: [[4, e => { proj('house', { x: e.x, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 130, face: e.face }); shake(8); snd('rumble'); say(e, '这栋楼，我要了！'); }]],
});

// ══ 零点 · 时间 ══
const TC = '#ffcf3e';
mv('ling1', { dur: 13, can: 6, hit: [H(3, 5, 0, 42, 4, .8, 0, { fx: 'slash', stop: 3 })], vx: [[1, 2.6]] });
mv('ling2', { dur: 13, can: 6, hit: [H(3, 5, 0, 40, 4, .8, 0, { fx: 'slash', stop: 3 })], vx: [[1, 2.6]] });
mv('ling3', { dur: 14, can: 7, hit: [H(4, 6, 0, 40, 5, .8, 0, { stop: 4 })], vx: [[1, 2.8]] });
mv('ling4', { dur: 15, can: 8, hit: [H(4, 6, 0, 42, 5, 1, 0, { fx: 'slash', stop: 4 })], vx: [[1, 2.8]] });
mv('ling5', { dur: 26, can: 16, hit: [H(6, 9, 0, 44, 11, 5, 4.2, { stop: 9, big: 1 })], vx: [[3, 3.6]] });
mv('lingU', { dur: 22, can: 10, launch: 1, hit: [H(5, 8, -4, 38, 7, .5, 8, { stop: 7, big: 1 })] });
mv('lingA1', { dur: 12, can: 6, air: 1, hit: [H(3, 6, -4, 40, 4, .7, 3.2, { y: [-26, 58], fx: 'slash', stop: 3 })] });
mv('lingA2', { dur: 12, can: 6, air: 1, hit: [H(3, 6, -4, 40, 4, .7, 3.2, { y: [-26, 58], stop: 3 })] });
mv('lingA3', { dur: 12, can: 6, air: 1, hit: [H(3, 6, -4, 42, 5, .7, 4.2, { y: [-26, 58], fx: 'slash', stop: 3 })] });
mv('lingA4', { dur: 22, can: 20, air: 1, hit: [H(6, 10, -6, 44, 9, 4.6, -5, { y: [-30, 58], stop: 8, big: 1 })] });
mv('lingDash', { dur: 24, can: 14, hit: [H(3, 13, 0, 46, 8, 3.4, 3.4, { fx: 'slash', stop: 6 })], vx: [[0, 8.5]] });
mv('lingN', {
  name: '慢放领域', cost: 22, cd: 200, dur: 26, can: 15, 
  ev: [[9, e => { proj('clock', { x: e.x + e.face * 100, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 260 }); snd('clock'); }]],
});
mv('lingUp', {
  name: '存档 / 读档', cost: 0, cd: 14, dur: 18, can: 10, airOk: 1, inv: [0, 16], 
  ev: [[5, e => {
    if (!e.save) { e.save = { x: e.x, z: e.z, y: 0, hp: e.hp, t: 480 }; fx('text', { x: e.x, y: HEAD, z: e.z, s: '已存档', c: TC }); fx('ring', { x: e.x, z: e.z, r: 24, c: TC }); snd('save'); return; }
    const s = e.save, ox = e.x, oz = e.z; e.save = null; e.cds.lingUp = 300;
    for (let i = 0; i <= 5; i++) { const x = lerp(ox, s.x, i / 5), z = lerp(oz, s.z, i / 5); fx('ghost', { e, x, z, y: e.y * (1 - i / 5), life: 16 + i * 4, tint: TC }); hitArea(e, x, z, 40, 18, { dmg: 6, kx: 1, ky: 3.6, st: 26, fx: 'slash', stop: 2 }); }
    hitArea(e, ox, oz, 60, 26, { dmg: 16, kx: 3, ky: 6, st: 26, fx: 'boom', stop: 6, big: 1 }); fx('boom', { x: ox, y: 24, z: oz, r: 40, c: TC });
    e.x = s.x; e.z = s.z; e.y = 0; e.vy = 0; clampX(e);
    if (s.hp > e.hp) { fx('num', { x: e.x, y: 66, z: e.z, v: '+' + Math.round(s.hp - e.hp), c: '#7dff9a' }); e.hp = s.hp; }
    fx('text', { x: e.x, y: HEAD, z: e.z, s: '读档成功', c: TC }); snd('load'); shake(6);
  }]],
});
mv('lingDn', {
  name: '昨日残影', cost: 28, cd: 380, dur: 20, can: 12, 
  ev: [[8, e => { G.projs = G.projs.filter(p => !(p.k === 'echo' && p.owner === e.id)); proj('echo', { x: e.x, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 360, hs: {} }); snd('clock'); fx('text', { x: e.x, y: HEAD, z: e.z, s: '刚才的我，来帮忙', c: TC }); }]],
});
mv('lingX', {
  name: '暂停键', ult: 1, dur: 30, can: 24, inv: [0, 30], 
  ev: [[10, e => { G.tstop = 250; G.tstopBy = e.id; snd('stop'); shake(8); fx('flash', { c: '#ffffff', life: 14 }); }]],
});

// ══ 阿编 · 剧情 ══
mv('bian1', { dur: 19, can: 10, hit: [H(5, 7, 0, 48, 6, 1.2)], vx: [[3, 2]] });
mv('bian2', { dur: 19, can: 10, hit: [H(5, 7, 0, 46, 6, 1.2)], vx: [[3, 2]] });
mv('bian3', { dur: 30, can: 20, hit: [H(9, 12, 0, 50, 13, 4, 4, { stop: 8, big: 1 })], vx: [[5, 2]] });
mv('bianU', { dur: 26, can: 13, launch: 1, hit: [H(6, 9, -4, 44, 7, .5, 7.8, { stop: 7, big: 1 })] });
mv('bianA1', { dur: 18, can: 12, air: 1, hit: [H(5, 9, -6, 44, 7, 1.6, 3, { y: [-28, 58] })] });
mv('bianDash', { dur: 28, can: 18, hit: [H(4, 14, 0, 50, 8, 3.6, 3.4)], vx: [[0, 6.6]] });
mv('bianN', {
  name: '改剧本', cost: 18, cd: 120, dur: 26, can: 17, 
  ev: [[8, e => { proj('script', { x: e.x + e.face * 24, y: 36, z: e.z, vx: e.face * 7, face: e.face, team: e.team, owner: e.id, ttl: 70, hit: { dmg: 5, kx: 1, ky: 0, st: 24, fx: 'paper', stop: 4, script: 1 } }); snd('paper'); }]],
});
mv('bianUp', { name: '亲自上场', cost: 10, cd: 60, dur: 20, can: 14, ev: [[9, e => possess(e)]] });
mv('bianDn', {
  name: '催稿', cost: 24, cd: 420, dur: 30, can: 18, 
  ev: [[8, e => {
    const ms = minionsOf(e.team); say(e, ms.length ? '今晚十二点前！！' : '群演呢？来一个！'); snd('shout'); fx('ring', { x: e.x, z: e.z, r: 120, c: '#f2c02e' });
    if (!ms.length) { const m = spawnMinion(e, 'thug'); if (m) m.x = e.x + e.face * 40; }
    for (const m of minionsOf(e.team)) { m.hp = Math.min(m.maxhp, m.hp + m.maxhp * .45); m.buff = 420; fx('text', { x: m.x, y: HEAD, z: m.z, s: '在赶了在赶了', c: '#f2c02e' }); }
  }]],
});
mv('bianX', {
  name: '全员加戏', ult: 1, dur: 60, can: 60, inv: [0, 60], 
  ev: [[16, e => {
    snd('shout'); fx('flash', { c: '#fff2c0', life: 12 });
    for (const v of foes(e)) if (onScreen(v)) { if (v.d.tier === 0 && v.hp < v.maxhp * .7) convert(v, e, true); else hurt(v, { dmg: 26, kx: 3, ky: 5, st: 30, fx: 'paper', stop: 4 }, e); }
    for (let i = 0; i < 2; i++) { const m = spawnMinion(e, pick(['thug', 'broom', 'ninja']), true); if (m) { m.x = e.x + (i ? -40 : 40); m.z = clamp(e.z + rr(-20, 20), 4, ZMAX - 4); } }
    for (const m of minionsOf(e.team)) { m.buff = 600; m.hp = m.maxhp; }
  }]],
});

// ══ 敌人（tele = 出手前会闪光预警）══
mv('thug1', { tele: 1, dur: 40, can: 34, hit: [H(18, 20, 0, 34, 7, 1.6)], vx: [[16, 2.4]] });
mv('thug2', { tele: 1, dur: 48, can: 40, hit: [H(22, 25, 0, 42, 10, 4, 3)], vx: [[19, 3.6]] });
mv('broom1', { tele: 1, dur: 46, can: 38, hit: [H(21, 24, 6, 60, 8, 2)], vx: [[19, 2.4]] });
mv('broom2', { tele: 1, dur: 54, can: 46, hit: [H(26, 29, -4, 56, 11, 4.4, 3.4, { z: 20 })], vx: [[24, 2]] });
mv('chalkT', { tele: 1, dur: 48, can: 40, ev: [[24, e => { proj('chalk', { x: e.x + e.face * 18, y: 40 + clamp((byId(e.ai.tgt) || { y: 0 }).y * .75, 0, 70), z: e.z, vx: e.face * 5.2, vz: aimZ(e, 5.2), team: e.team, owner: e.id, ttl: 90, face: e.face, hit: { dmg: 6, kx: 1.5, ky: 0, st: 16, fx: 'punch', stop: 3 } }); snd('swing'); }]] });
mv('fat1', { tele: 1, dur: 50, can: 42, armor: 1, hit: [H(22, 28, -4, 44, 12, 5, 3.4, { z: 18, big: 1 })], vx: [[20, 5]] });
mv('fatC', { tele: 1, dur: 92, can: 84, armor: 1, hit: [H(27, 74, -4, 34, 14, 6, 4.6, { z: 16, big: 1 })], ev: [[2, e => say(e, pick(['让开！我刹不住！', '食堂冲啊——']))], ...[28, 38, 48, 58, 68].map(t => [t, e => { e.vx = e.face * 5.6; fx('dust', { x: e.x, z: e.z, n: 3 }); }])] });
mv('dean1', { tele: 1, dur: 38, can: 22, hit: [H(16, 19, 0, 60, 9, 1.4, 0, { y: [0, 80] })], vx: [[14, 3]] });
mv('dean2', { tele: 1, dur: 34, can: 20, hit: [H(12, 15, 0, 60, 9, 1.4, 0, { y: [0, 80] })], vx: [[10, 3]] });
mv('dean3', { tele: 1, dur: 56, can: 46, armor: 1, hit: [H(24, 28, -6, 66, 16, 5, 4.6, { big: 1, z: 22, y: [0, 90] })], vx: [[21, 4]], ev: [[25, e => { shake(6); fx('ring', { x: e.x + e.face * 46, z: e.z, r: 40, c: '#fff2c0' }); snd('slam'); }]] });
mv('deanFan', { tele: 1, dur: 58, can: 48, ev: [[4, e => say(e, '看黑板！')], [27, e => { for (const k of [-1, 0, 1]) proj('chalk', { x: e.x + e.face * 22, y: 52, z: e.z, vx: e.face * 5.4, vz: k * 1.1 + aimZ(e, 5.4), team: e.team, owner: e.id, ttl: 100, face: e.face, big: 1, hit: { dmg: 8, kx: 2, ky: 0, st: 18, fx: 'punch', stop: 3 } }); snd('swing'); }]] });
mv('deanRush', { tele: 1, dur: 90, can: 80, armor: 1, hit: [H(30, 70, -4, 42, 15, 6, 5, { big: 1, z: 18, y: [0, 80] })], ev: [[2, e => say(e, '不许跑——！')], ...[30, 38, 46, 54, 62].map(t => [t, e => { e.vx = e.face * 6.8; fx('dust', { x: e.x, z: e.z, n: 3 }); }])] });
mv('deanCall', { name: '叫家长', cd: 900, dur: 64, can: 56, armor: 1, ev: [[4, e => say(e, '值日生！过来！')], [34, e => { snd('bell'); for (const s of [-1, 1]) summon(e, 'broom', e.x + s * 60, clamp(e.z + s * 16, 6, ZMAX - 6)); }]] });
mv('deanRoll', { tele: 1, cd: 1500, dur: 176, can: 170, armor: 1, ev: [...['一号！', '二号！', '三号！', '四号！'].map((s, i) => [8 + i * 20, e => { say(e, s, 26); snd('shout'); }]), [92, e => say(e, '……五号？', 80)], [94, e => { const v = pick(players().filter(alive)); if (v) { G.rollcall = { id: v.id, by: e.id, t: 230, x: v.x, z: v.z }; fx('text', { x: v.x, y: HEAD + 14, z: v.z, s: '点到你了，别动！', c: '#ff8a94', big: 1 }); snd('bell'); } }]] });
mv('shd1', { tele: 1, dur: 46, can: 38, hit: [H(24, 27, 0, 40, 8, 6, 0, { st: 22, fx: 'blunt' })], vx: [[21, 5]] });
mv('shd2', { tele: 1, dur: 50, can: 42, hit: [H(25, 28, 0, 58, 10, 2, 0, { fx: 'slash' })], vx: [[23, 3]] });
mv('nin1', { tele: 1, dur: 46, can: 38, hit: [H(20, 28, 0, 44, 9, 2.4, 2.6, { fx: 'slash' })], vx: [[19, 9.5]] });
mv('nin2', { tele: 1, dur: 34, can: 24, hit: [H(16, 19, 0, 44, 7, 1.4, 0, { fx: 'slash' })], vx: [[14, 3]] });
mv('ninS', { dur: 40, can: 34, inv: [6, 26], ev: [[7, e => { fx('puff', { x: e.x, z: e.z, y: 26, c: INK, n: 12 }); e.hide = 14; snd('puff'); }], [20, e => { const v = nearest(e, 900, { any: 1 }); if (v) { e.x = v.x - v.face * 34; e.z = v.z; e.face = v.face; clampX(e); } fx('puff', { x: e.x, z: e.z, y: 26, c: INK, n: 12 }); }]] });
mv('arc1', { tele: 1, dur: 60, can: 50, ev: [[30, e => { proj('arrow', { x: e.x + e.face * 18, y: 40, z: e.z, vx: e.face * 8, vz: aimZ(e, 8), team: e.team, owner: e.id, ttl: 90, face: e.face, hit: { dmg: 8, kx: 2, ky: 0, st: 18, fx: 'slash', stop: 3 } }); snd('swing'); }]] });
mv('arcRain', { tele: 1, dur: 60, can: 50, ev: [[24, e => { const v = nearest(e, 900, { any: 1 }); if (v) for (const k of [-1, 0, 1]) proj('drop', { x: v.x + k * 34, z: clamp(v.z + rr(-8, 8), 4, ZMAX - 4), y: 230, vy: -7, team: e.team, owner: e.id, ttl: 90, wait: 26, r: 18, look: 'arrow', hit: { dmg: 8, kx: 1, ky: 3, st: 18, fx: 'slash', stop: 3 } }); }]] });
mv('monk1', { tele: 1, dur: 52, can: 42, armor: 1, hit: [H(24, 27, 0, 48, 13, 5, 3.6, { big: 1, fx: 'blunt' })], vx: [[22, 4]] });
mv('monk2', { tele: 1, dur: 70, can: 58, armor: 1, ev: [[35, e => { proj('wave', { x: e.x, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 34, r: 10, vr: 5, c: '#c8ccd4', hit: { dmg: 12, kx: 3, ky: 5, st: 20, fx: 'blunt', stop: 4, low: 1 } }); shake(7); snd('slam'); }]] });
mv('gen1', { tele: 1, dur: 38, can: 22, hit: [H(17, 21, 0, 86, 11, 2, 0, { fx: 'slash', y: [0, 90] })], vx: [[15, 3.4]] });
mv('gen2', { tele: 1, dur: 42, can: 26, hit: [H(18, 22, -20, 84, 12, 2.4, 0, { fx: 'slash', z: 24, y: [0, 90] })], vx: [[15, 3]] });
mv('gen3', { tele: 1, dur: 62, can: 52, armor: 1, hit: [H(26, 30, -8, 88, 17, 5, 5, { fx: 'slash', big: 1, z: 24, y: [0, 100] })], ev: [[27, e => { shake(9); snd('slam'); proj('wave', { x: e.x + e.face * 60, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 26, r: 8, vr: 5, c: INK, hit: { dmg: 9, kx: 2, ky: 4, st: 18, fx: 'ink', stop: 3, low: 1 } }); }]] });
mv('genT', { tele: 1, dur: 70, can: 60, armor: 1, hit: [H(32, 52, 0, 80, 15, 6, 4.6, { fx: 'slash', big: 1, y: [0, 90] })], ev: [[4, e => say(e, '一笔——穿心！')], ...[31, 38, 45].map(t => [t, e => { e.vx = e.face * 11; fx('puff', { x: e.x, z: e.z, y: 20, c: INK, n: 4 }); }])] });
mv('genR', { tele: 1, cd: 420, dur: 80, can: 70, armor: 1, ev: [[6, e => say(e, '落墨成雨。')], [24, e => { for (let i = 0; i < 9; i++) proj('drop', { x: G.cam + 40 + rnd() * 560, z: rr(6, ZMAX - 6), y: 260, vy: -7, team: e.team, owner: e.id, ttl: 190, wait: 30 + i * 9, r: 26, look: 'ink', hit: { dmg: 11, kx: 1.5, ky: 4, st: 20, fx: 'ink', stop: 3 } }); for (const v of foes(e)) proj('drop', { x: v.x, z: v.z, y: 260, vy: -7, team: e.team, owner: e.id, ttl: 120, wait: 36, r: 28, look: 'ink', hit: { dmg: 11, kx: 1.5, ky: 4, st: 20, fx: 'ink', stop: 3 } }); }]] });
mv('genS', { cd: 1300, dur: 70, can: 62, armor: 1, inv: [0, 62], ev: [[6, e => say(e, '墨分五色，影分两身！')], [40, e => { for (const s of [-1, 1]) summon(e, 'ninja', e.x + s * 70, clamp(e.z + s * 18, 6, ZMAX - 6)); snd('puff'); fx('flash', { c: INK, life: 10 }); }]] });
// 句号
mv('perRoll', { tele: 1, dur: 150, can: 140, armor: 1, spin: 1, hit: [H(34, 136, -26, 26, 14, 6, 5, { big: 1, z: 22, every: 40, y: [0, 56], fx: 'blunt' })], ev: [[2, e => snd('charge')], ...Array.from({ length: 25 }, (_, i) => [34 + i * 4, e => { if (i === 0) e.rollDir = e.face; if (e.x < G.cam + 34) e.rollDir = 1; if (e.x > G.cam + VW - 34) e.rollDir = -1; e.face = e.rollDir; e.vx = e.rollDir * 8.2; if (i % 3 === 0) fx('dust', { x: e.x, z: e.z, n: 3 }); }])] });
mv('perSlam', {
  tele: 1, dur: 200, can: 200, air: 1, armor: 1, 
  ev: [[22, e => { e.vy = 13; snd('jump'); }], ...Array.from({ length: 22 }, (_, i) => [24 + i, e => { const v = nearest(e, 900, { any: 1 }); if (v) { e.x += clamp(v.x - e.x, -9, 9); e.z += clamp(v.z - e.z, -4, 4); } }])],
  onLand: e => { if (e.mt < 24) return; hitArea(e, e.x, e.z, 48, 24, { dmg: 18, kx: 4, ky: 6, st: 24, fx: 'blunt', big: 1, stop: 7 }); proj('wave', { x: e.x, z: e.z, y: 0, team: e.team, owner: e.id, ttl: 50, r: 30, vr: 5, c: '#15121e', hit: { dmg: 10, kx: 2, ky: 5, st: 18, fx: 'ink', stop: 3, low: 1 } }); shake(14); snd('slam'); fx('dust', { x: e.x, z: e.z, n: 20 }); startMove(e, 'perRec'); },
});
mv('perRec', { dur: 70, can: 70, });
mv('perErase', { tele: 1, cd: 620, dur: 70, can: 60, armor: 1, ev: [[4, e => say(e, '这个，也不需要了。')], [34, e => { snd('erase'); fx('flash', { c: '#ffffff', life: 16 }); for (const s of G.slots) { const u = s.use || {}, k = ['n', 'u', 'd'].sort((a, b) => (u[b] || 0) - (u[a] || 0))[0]; s.erased = { k, t: 480 }; s.use = {}; } G.eraseFx = 40; if (!G.said.er) { G.said.er = 1; talk(['zhu', '你怎么知道我最常按哪个键？'], ['period', '……看得多了。']); } }]] });
mv('perDots', { cd: 780, dur: 60, can: 50, armor: 1, ev: [[4, e => say(e, '……')], [28, e => { snd('pop'); for (let i = -1; i <= 1; i++) summon(e, 'dot', e.x + i * 40, clamp(e.z + i * 14, 6, ZMAX - 6)); }]] });
mv('perStamp', { tele: 1, cd: 420, dur: 90, can: 80, armor: 1, ev: [[4, e => say(e, '完。完。完。')], ...[20, 34, 48, 62].map((t, i) => [t, e => { const vs = foes(e); const v = vs[i % Math.max(1, vs.length)]; if (v) proj('drop', { x: v.x + v.vx * 10, z: v.z, y: 280, vy: -8, team: e.team, owner: e.id, ttl: 130, wait: 34, r: 34, look: 'wan', hit: { dmg: 14, kx: 2, ky: 5, st: 22, fx: 'blunt', big: 1, stop: 5 } }); }])] });
mv('dotHop', { tele: 1, dur: 120, can: 120, air: 1, ev: [[14, e => { e.vy = 6; e.vx = e.face * 3.6; }]], hit: [H(14, 60, -10, 14, 6, 2, 2.4, { y: [-4, 24] })], onLand: e => { if (e.mt > 16) { e.st = 'free'; e.mv = null; } } });

// ══ 角色与敌人定义 ══
const DEF = {
  lie: { name: '阿裂', player: 1, elem: '空间', c: '#27e0d0', hp: 130, spd: 2, run: 3.7, chain: ['lie1', 'lie2', 'lie3', 'lie4'], launch: 'lieU', air: ['lieA1', 'lieA2', 'lieA3'], slam: 'lieA3', dash: 'lieDash', skills: { n: 'lieN', u: 'lieUp', d: 'lieDn', x: 'lieX' }, line: '门在哪儿，由我说了算。', tip: '隔空拳把人打上天 → 任意门追上去空中连打', stat: [3, 4, 4] },
  man: { name: '小满', player: 1, elem: '水墨', c: '#e8455a', hp: 115, spd: 2.1, run: 3.8, chain: ['man1', 'man2', 'man3', 'man4'], launch: 'manU', air: ['manA1', 'manA2', 'manA3'], slam: 'manA3', dash: 'manDash', skills: { n: 'manN', u: 'manUp', d: 'manDn', x: 'manX' }, line: '还差一笔。', tip: '每一剑都会留下“留白”，攒够了收剑一次引爆', stat: [4, 4, 3] },
  zhu: { name: '铁柱', player: 1, elem: '力量', c: '#ff9a2e', hp: 180, spd: 1.65, run: 3.1, chain: ['zhu1', 'zhu2', 'zhu3'], launch: 'zhuU', air: ['zhuA1', 'zhuA2'], slam: 'zhuA2', dash: 'zhuDash', skills: { n: 'zhuN', u: 'zhuUp', d: 'zhuDn', x: 'zhuX' }, line: '这个能扔。那个也能扔。', tip: '抓住敌人按攻击扔出去，按跳则抱着他一起砸地', stat: [5, 2, 5] },
  ling: { name: '零点', player: 1, elem: '时间', c: '#ffcf3e', hp: 110, spd: 2.3, run: 4.2, chain: ['ling1', 'ling2', 'ling3', 'ling4', 'ling5'], launch: 'lingU', air: ['lingA1', 'lingA2', 'lingA3', 'lingA4'], slam: 'lingA4', dash: 'lingDash', skills: { n: 'lingN', u: 'lingUp', d: 'lingDn', x: 'lingX' }, line: '等一下，我先存个档。', tip: '先存档再冲进去乱打，快死时读档：血和位置都回来', stat: [3, 5, 2] },
  bian: { name: '阿编', player: 1, elem: '剧情', c: '#f2c02e', hp: 105, spd: 2, run: 3.5, chain: ['bian1', 'bian2', 'bian3'], launch: 'bianU', air: ['bianA1', 'bianA1'], slam: 'bianA1', dash: 'bianDash', skills: { n: 'bianN', u: 'bianUp', d: 'bianDn', x: 'bianX' }, line: '从现在起，你演好人。', tip: '把敌人打到残血再“改剧本”，他就成了你的人', stat: [1, 3, 5] },
  // 敌人
  thug: { name: '逃课仔', tier: 0, hp: 66, spd: 1.35, chain: ['thug1', 'thug2'], skills: { n: 'thug2' }, wait: [35, 75], pref: 30, ai: [{ m: 'thug1', r: [0, 38], w: 3 }, { m: 'thug2', r: [10, 46], w: 2 }], say: ['借点钱花花？', '老师不在！', '你哪个班的？'] },
  broom: { name: '值日生', tier: 0, hp: 78, spd: 1.2, chain: ['broom1', 'broom2'], skills: { n: 'broom2' }, wait: [42, 84], pref: 52, ai: [{ m: 'broom1', r: [16, 64], w: 3 }, { m: 'broom2', r: [0, 56], w: 2 }], say: ['刚拖的地！', '别踩！！'] },
  chalk: { name: '课代表', tier: 0, hp: 52, spd: 1.25, chain: ['chalkT'], skills: { n: 'chalkT' }, wait: [58, 105], pref: 190, shy: 1, ai: [{ m: 'chalkT', r: [70, 330], w: 3, dz: 40 }, { m: 'thug1', r: [0, 34], w: 1 }], say: ['作业交一下。', '就差你没交了。'] },
  fat: { name: '体育课代表', tier: 1, hp: 270, spd: 1.05, w: 18, h: 66, poise: 42, weight: 1.6, chain: ['fat1'], skills: { n: 'fatC', d: 'zhuDn' }, wait: [50, 100], pref: 40, ai: [{ m: 'fat1', r: [0, 50], w: 3 }, { m: 'fatC', r: [90, 420], w: 3, cd: 260 }], say: ['跑圈！都给我跑圈！'] },
  dean: { name: '教导主任', tier: 2, hp: 1150, spd: 1.3, w: 16, h: 74, poise: 95, weight: 1.8, chain: ['dean1', 'dean2', 'dean3'], skills: { n: 'deanFan', u: 'deanRush', d: 'deanCall' }, wait: [36, 80], pref: 52, combo: { dean1: 'dean2', dean2: 'dean3' }, ai: [{ m: 'dean1', r: [0, 70], w: 5 }, { m: 'dean3', r: [0, 74], w: 2 }, { m: 'deanFan', r: [110, 460], w: 3, dz: 60, cd: 200 }, { m: 'deanRush', r: [100, 420], w: 3, cd: 260 }, { m: 'deanCall', r: [0, 600], w: 3, dz: 99, below: .75 }, { m: 'deanRoll', r: [0, 600], w: 9, dz: 99, below: .5 }], title: '放学后不许走', quote: '作业呢？' },
  ninja: { name: '墨影', tier: 0, hp: 86, spd: 1.8, chain: ['nin2', 'nin1'], skills: { n: 'nin1', u: 'ninS' }, wait: [36, 78], pref: 40, ai: [{ m: 'nin2', r: [0, 46], w: 3 }, { m: 'nin1', r: [60, 170], w: 3 }, { m: 'ninS', r: [80, 400], w: 1, dz: 99, cd: 300 }], say: ['……', '嘘。'] },
  archer: { name: '纸弓手', tier: 0, hp: 68, spd: 1.2, chain: ['arc1'], skills: { n: 'arc1', u: 'arcRain' }, wait: [80, 140], pref: 230, shy: 1, ai: [{ m: 'arc1', r: [80, 420], w: 3, dz: 40 }, { m: 'arcRain', r: [60, 420], w: 1, dz: 99, cd: 320 }, { m: 'thug2', r: [0, 40], w: 1 }], say: ['别过来，我是纸做的。'] },
  monk: { name: '石狮和尚', tier: 1, hp: 330, spd: .95, w: 17, h: 66, poise: 55, weight: 2, chain: ['monk1'], skills: { n: 'monk2', d: 'zhuDn' }, wait: [50, 110], pref: 42, ai: [{ m: 'monk1', r: [0, 54], w: 3 }, { m: 'monk2', r: [0, 170], w: 2, dz: 60, cd: 240 }], say: ['施主，留步。'] },
  gen: { name: '墨将军', tier: 3, hp: 1900, spd: 1.35, w: 17, h: 80, poise: 130, weight: 2, chain: ['gen1', 'gen2', 'gen3'], skills: { n: 'genT', u: 'genR', d: 'zhuDn' }, wait: [30, 70], pref: 70, combo: { gen1: 'gen2', gen2: 'gen3' }, ai: [{ m: 'gen1', r: [0, 96], w: 5 }, { m: 'gen3', r: [0, 96], w: 2 }, { m: 'genT', r: [110, 460], w: 4, cd: 200 }, { m: 'genR', r: [0, 600], w: 3, dz: 99, below: .75 }, { m: 'genS', r: [0, 600], w: 3, dz: 99, below: .5 }], lines: [[.5, '画我的人说，结尾会有人来写。我等到墨都干了。']], title: '没画完的将军', quote: '我的披风……还差一笔。' },
  wire: { name: '线框人', tier: 0, hp: 60, spd: 1.2, chain: ['thug1', 'thug2'], skills: { n: 'thug2' }, wait: [50, 120], pref: 32, ai: [{ m: 'thug1', r: [0, 38], w: 3 }, { m: 'thug2', r: [10, 46], w: 2 }], say: ['TODO：台词', 'undefined', '[缺失文本 #404]'] },
  stick: { name: '未命名_最终版_真的最终版2', tier: 2, hp: 900, spd: 1.9, w: 12, h: 64, poise: 70, weight: 1.3, chain: ['lie1', 'man2', 'zhu3'], skills: { n: 'manN', u: 'zhuUp', d: 'zhuDn' }, wait: [22, 60], pref: 44, ai: [{ m: 'lie4', r: [0, 48], w: 2 }, { m: 'man4', r: [0, 58], w: 2 }, { m: 'zhu3', r: [0, 56], w: 2 }, { m: 'manN', r: [80, 420], w: 3 }, { m: 'zhuUp', r: [80, 240], w: 2, cd: 160 }, { m: 'zhuDn', r: [0, 110], w: 1, cd: 300 }, { m: 'lingDash', r: [70, 200], w: 2 }, { m: 'deanFan', r: [120, 460], w: 1, cd: 300 }, { m: 'genT', r: [140, 460], w: 1, cd: 300 }], lines: [[.3, '我有五套招式……第五套没人填。']], title: '策划说这版就上线', quote: '我也不知道我会什么。' },
  dot: { name: '省略号', tier: 0, hp: 34, spd: 1, w: 9, h: 18, noGrab: 0, chain: ['dotHop'], skills: { n: 'dotHop' }, wait: [30, 90], pref: 50, ai: [{ m: 'dotHop', r: [0, 120], w: 3, dz: 20 }], say: ['…'] },
  period: { name: '句号', tier: 3, hp: 2300, spd: 1.2, w: 24, h: 54, poise: 150, weight: 2.6, noGrab: 1, last: 1, chain: ['perRoll'], skills: {}, wait: [34, 80], pref: 120, ai: [{ m: 'perRoll', r: [60, 700], w: 4, dz: 60, cd: 200 }, { m: 'perSlam', r: [0, 600], w: 4, dz: 99, cd: 170 }, { m: 'perErase', r: [0, 600], w: 2, dz: 99 }, { m: 'perDots', r: [0, 600], w: 2, dz: 99, below: .85 }, { m: 'perStamp', r: [0, 600], w: 4, dz: 99, below: .6 }], lines: [[.5, '你们后来又通关了三个游戏。我数着的。'], [.3, '停在这儿不好吗？停在这儿，就没有人要搬走。']], title: '全剧终', quote: '故事到这里就可以了。' },
  shield: { name: '纸盾兵', tier: 0, hp: 96, spd: 1.05, shield: 1, chain: ['shd1', 'shd2'], skills: { n: 'shd1' }, wait: [55, 100], pref: 38, ai: [{ m: 'shd1', r: [0, 46], w: 3 }, { m: 'shd2', r: [16, 68], w: 2 }], say: ['盾是纸糊的，别说出去。', '正面来啊！'] },
  thief: { name: '偷剧本的人', tier: 0, hp: 84, spd: 2.3, thief: 1, chain: ['thug1', 'thug2'], skills: { n: 'thug2' }, wait: [50, 100], pref: 34, ai: [{ m: 'thug1', r: [0, 38], w: 3 }], say: ['借我抄抄。'] },
  dummy: { name: '木桩', look: 'thug', tier: 0, hp: 9999, spd: 0, chain: ['thug1'], skills: {}, wait: [9999, 9999], pref: 30, ai: [], dummy: 1 },
};
for (const k in DEF) { const d = DEF[k]; d.id = k; d.look = d.look || k; d.w = Math.round((d.w || 11) * 1.12); d.h = Math.round((d.h || 54) * CH); d.weight = d.weight || 1; if (d.pref < 100) d.pref *= 1.15; for (const m of d.ai || []) if (m.r[1] < 130) m.r = [m.r[0] * CH, m.r[1] * CH]; }
const ROSTER = ['lie', 'man', 'zhu', 'ling', 'bian'];

// ══ 整队共享的强化 ══
const UPG = { // 名字、说明、类别（atk 进攻 / live 保命 / fun 改玩法）
  comic: ['连环画', '每打满 12 连击，目标身上爆一下', 'atk'], power: ['主角光环', '全队伤害 +20%', 'atk'], crit: ['特写镜头', '18% 概率暴击，伤害翻倍', 'atk'], boom: ['炸裂退场', '敌人倒下时爆炸', 'atk'], domino: ['多米诺', '被打飞的敌人会砸伤别的敌人', 'atk'],
  leech: ['稿费到账', '造成伤害的 5% 变成生命', 'live'], heart: ['加更', '生命上限 +35，并立刻回满', 'live'], parry: ['剧情杀', '弹反时震飞周围所有人', 'live'], decoy: ['替身演员', '翻滚时留下一个会爆炸的替身', 'live'], mana: ['灵感泉涌', '技能条恢复速度 +80%', 'live'],
  djump: ['二段跳', '空中能再跳一次，起跳无敌，踩人有伤害', 'fun'], float: ['失重', '敌人浮空更久，空中伤害 +35%', 'fun'], danmu: ['弹幕护体', '连续打人时弹幕绕身，擦到敌人就打', 'fun'], ult: ['高光时刻', '大招充能 +60%', 'fun'], bond: ['老搭档', '默契条增长 ×2', 'fun'],
};
