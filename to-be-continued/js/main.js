'use strict';
// ───────── 标题 / 选人 / 暂停 / 主循环 ─────────
const UI = { scr: 'title', sel: 0, t: 0, paused: false, psel: 0, step: 0, p1: 0, p2: 1, mate: 0, diff: 1, mode: 'story' };
const MENU = [['story', '剧情模式', '从放学后打到最后一页'], ['net', '和朋友联机', '电脑、手机都行，一个号码就能一起玩'], ['endless', '加更模式', '一波接一波，看你能撑到第几话'], ['gym', '练习场', '资源无限，随便试招'], ['help', '操作说明', ''], ['mute', '声音', '']];
const MATE = ['AI 队友', '真人 2P', '不要搭档'];
const locked = i => ROSTER[i] === 'bian' && !Save.d.bian;

function start() {
  const ps = [{ char: ROSTER[UI.p1] }]; if (UI.mate < 2) ps.push({ char: ROSTER[UI.p2], bot: UI.mate === 0 });
  FX = []; newGame({ mode: UI.mode, diff: UI.diff, players: ps, seed: (Date.now() & 0x7fffffff) || 7, knowBian: Save.d.bian ? 1 : 0, tut: UI.mode === 'story' && !Save.d.tut ? 1 : 0 }); G.fade = { t: 34, to: G.worldId }; UI.scr = 'game'; UI.paused = false; for (const c of G.slots) c.ctl.buf = {};
}
// 从暂停回来：此刻按着的键不算新按下，免得确认键变成出拳或选牌
function resumeGame() { UI.paused = false; const hs = G.slots.filter(s => s.human), m = Input.poll(hs.length); hs.forEach((s, i) => { s.ctl.now = s.ctl.prev = m[i]; s.ctl.buf = {}; }); }
function goTitle() { if (Net.st !== 'off') Net.leave(); UI.paused = false; UI.scr = 'title'; UI.t = 0; UI.sel = 0; G = null; Snd.music('title'); }

function menuStep() { for (const e of Input.menuEvents()) menuDo(e); }
function menuDo(e) {
  const a = e.a || '', ok = a === 'OK' || a === 'START'; if (UI.scr === 'net') { lobbyDo(a, e.code || ''); return; } if (!a) return; if (a === 'M') { Snd.mute(); return; }
  if (UI.scr === 'title') {
    if (a === 'U' || a === 'D') { UI.sel = (UI.sel + (a === 'U' ? MENU.length - 1 : 1)) % MENU.length; snd('ui'); }
    if (ok) { const k = MENU[UI.sel][0]; snd('ok'); if (locked(UI.p1)) UI.p1 = 0; if (locked(UI.p2)) UI.p2 = 1; if (k === 'mute') Snd.mute(); else if (k === 'help') UI.scr = 'help'; else if (k === 'net') openLobby(); else { UI.mode = k; UI.scr = 'select'; UI.step = 0; UI.t = 0; } }
  } else if (UI.scr === 'help') { if (ok || a === 'ESC') { UI.scr = 'title'; snd('ui'); } } else if (UI.scr === 'select') selectStep(a); else if (UI.scr === 'game') gameMenu(e, a, ok);
}
// 联机时，暂停、继续、重来都走“按键”那条路，两边才会同时生效
const unpause = () => { if (Net.lock) Net.cmd |= CMD.RESUME; else resumeGame(); };
function redo() { if (Net.lock) { Net.cmd |= CMD.RETRY; return; } G.pick = null; G.cine = null; if (G.phase === 'tut') endTut(); else retry(); resumeGame(); }
function gameMenu(e, a, ok) {
  if (!G) return; if (netStuck()) { lostDo(a, ok); return; }
  if (UI.paused) { if (a === 'U' || a === 'D') { UI.psel = (UI.psel + (a === 'U' ? 3 : 1)) % 4; snd('ui'); } if (a === 'ESC' || a === 'START') unpause(); else if (a === 'OK') { snd('ok'); [unpause, redo, () => Snd.mute(), goTitle][UI.psel](); } return; }
  if (G.result) { if (G.endT > 120 && (ok || a === 'ESC')) { if (Net.lock) Net.toRoom(); else goTitle(); } return; }
  if (G.over) { if (G.endT > 50) { if (ok) { redo(); snd('go'); } else if (e.code === 'Escape') goTitle(); } return; }
  if (e.code === 'Escape' || a === 'START' || a === 'TAB') { if (Net.lock) Net.cmd |= CMD.PAUSE; else UI.paused = true; UI.psel = 0; snd('ui'); }
}
function selectStep(a) {
  const n = ROSTER.length; if (a === 'ESC') { snd('ui'); if (UI.step === 0) { UI.scr = 'title'; UI.t = 0; } else UI.step = UI.step === 3 && UI.mate === 2 ? 1 : UI.step - 1; return; }
  if (UI.step === 0 || UI.step === 2) { const k = UI.step ? 'p2' : 'p1'; if (a === 'L') { UI[k] = (UI[k] + n - 1) % n; snd('ui'); } if (a === 'R') { UI[k] = (UI[k] + 1) % n; snd('ui'); } if (a === 'OK' || a === 'START') { if (locked(UI[k])) { snd('no'); UI.deny = 40; return; } snd('ok'); if (UI.step === 0) { UI.step = 1; if (UI.p2 === UI.p1) UI.p2 = (UI.p1 + 1) % 4; } else UI.step = 3; } }
  else if (UI.step === 1) { if (a === 'L') { UI.mate = (UI.mate + 2) % 3; snd('ui'); } if (a === 'R') { UI.mate = (UI.mate + 1) % 3; snd('ui'); } if (a === 'OK' || a === 'START') { snd('ok'); UI.step = UI.mate === 2 ? 3 : 2; } }
  else { if (a === 'L') { UI.diff = (UI.diff + 2) % 3; snd('ui'); } if (a === 'R') { UI.diff = (UI.diff + 1) % 3; snd('ui'); } if (a === 'OK' || a === 'START') { snd('team'); start(); } }
}

// ── 菜单画面 ──
const fakeG = () => ({ cam: (UI.t * .35) % 1280, time: UI.t, tick: UI.t, pt: 0, wt: UI.t, wall: 0, sec: 0, ents: [], world: WORLDS.school, stains: [], end: null, phase: '' });
function menuBg(dark = .35) { const keep = G; G = fakeG(); drawBg(wx, 'school'); G = keep; mx.imageSmoothingEnabled = false; mx.drawImage(wcv, 0, 0); mx.globalAlpha = dark; R(0, 0, VW, VH, '#120826'); mx.globalAlpha = 1; }
function bigSprite(look, pose, x, y, k, face = 1, tint) { const s = getSprite(look, pose, { tint, env: tint ? null : ENV.none }); mx.save(); mx.translate(x, y); mx.scale(k * face, k); mx.drawImage(s.cv, -s.ox, -s.oy); mx.restore(); }
function drawTitle() {
  menuBg(.28); const b = Math.sin(UI.t * .04) * 3; T('未完待续', 214, 34 + b, { z: 72, al: 'center', c: '#fff6e0' }); T('，', 366, 34 + b, { z: 72, c: '#e8344a' }); T('T O   B E   C O N T I N U E D', 218, 116 + b, { al: 'center', c: '#ffcf8a' });
  MENU.forEach((m, i) => { const on = i === UI.sel, y = 148 + i * 28; tapArea(52, y - 3, 300, 28, () => { UI.sel = i; menuDo({ a: 'OK' }); }, () => { UI.sel = i; }); if (on) { mx.globalAlpha = .75; R(52, y - 3, 300, 26, '#e8344a'); mx.globalAlpha = 1; } T(m[0] === 'mute' ? `声音：${Save.d.mute ? '关' : '开'}` : m[1], 66, y, { z: on ? 24 : 24, c: on ? '#ffffff' : '#c8b8d8', a: on ? 1 : .85 }); if (on && m[2]) T(m[2], 184, y + 7, { c: '#ffe9c8' }); });
  ROSTER.forEach((r, i) => { if (locked(i)) return; const p = i === (UI.t / 90 | 0) % 4 ? POSE.win : idlePose(UI.t + i * 30, r); bigSprite(r, p, 410 + i * 48, 296 - (i % 2) * 16, 1, -1); });
  T(byTouch() ? '点一下就进' : 'W/S 选择　J 或 回车 确认　M 静音', 320, 336, { al: 'center', c: '#d8c8e8' }); if (Save.d.trueEnd) T('★ 第五个手柄已接入', 626, 8, { al: 'right', c: '#ffcf3e' });
  if (byTouch() && Shell.canInstall()) uiBtn(530, 26, 96, 26, '放到桌面', () => { if (Shell.canInstall() === 'ask') Shell.install(); else UI.tip = 1; }); if (UI.tip) drawTip();
}
function drawSelect() {
  menuBg(.62); const two = UI.step === 2, cur = two ? UI.p2 : UI.p1, title = ['选择你的角色', '和谁一起打？', UI.mate ? '2P 选择角色' : '选择 AI 队友', '难度'][UI.step]; T(title, 320, 10, { z: 24, al: 'center', c: '#fff27a' });
  backBtn(); const pickI = (k, i) => () => { if (UI[k] === i) menuDo({ a: 'OK' }); else { UI[k] = i; snd('ui'); } };
  ROSTER.forEach((r, i) => { if (UI.step === 0 || two) tapArea(14 + i * 124, 42, 116, 118, pickI(two ? 'p2' : 'p1', i)); const d = DEF[r], x = 14 + i * 124, on = i === cur, lk = locked(i), y = on ? 42 : 48; panel(x, y, 116, 118, on ? (two ? '#5ab0ff' : '#ff5a78') : '#4a3d6a', on ? 'rgba(62,40,104,.95)' : 'rgba(24,16,42,.88)'); if (lk) { bigSprite(r, styleOf(r).idle, x + 58, y + 94, 1, 1, '#0c0618'); T('？？？', x + 58, y + 98, { al: 'center', c: '#8a7aa4' }); } else { bigSprite(r, on && UI.step % 2 === 0 ? (UI.t % 80 < 40 ? idlePose(UI.t, r) : movePose(M[d.chain[(UI.t / 80 | 0) % d.chain.length]], UI.t % 40, r)) : idlePose(UI.t + i * 20, r), x + 54, y + 94, 1); T(`${d.name}　${d.elem}`, x + 58, y + 98, { al: 'center', c: d.c }); } if (UI.step > 0 && i === UI.p1) T('1P', x + 6, y + 4, { c: '#ff8aa0' }); if (UI.step === 3 && UI.mate < 2 && i === UI.p2) T(UI.mate ? '2P' : 'AI', x + 94, y + 4, { c: '#8fc8ff' }); });
  if (UI.step === 0 || UI.step === 2) {
    const r = ROSTER[cur], d = DEF[r]; panel(14, 174, 612, 142, '#5a4a80'); if (locked(cur)) { T('稀有角色 · 未解锁', 320, 206, { z: 24, al: 'center', c: UI.deny > 0 ? '#ff6a6a' : '#f2c02e' }); T('“所有人都告诉你往右走。你就真的往右走了？”', 320, 242, { al: 'center', c: '#e8e0ff' }); T('（通关一次剧情模式也能解锁）', 320, 264, { al: 'center', c: '#8a7aa4' }); }
    else { T(d.name, 28, 180, { z: 24, c: d.c }); T(`“${d.line}”`, 92, 188, { c: '#ffffff' }); [['威力', 0], ['速度', 1], ['难度', 2]].forEach(([n, i]) => { T(n, 330 + i * 98, 188, { c: '#a79fc4', ol: null }); for (let k = 0; k < 5; k++) R(358 + i * 98 + k * 11, 191, 9, 7, k < d.stat[i] ? d.c : '#3a2e58'); }); const ds = SKTXT[r]; [['L', 'n'], ['↑ L', 'u'], ['↓ L', 'd'], ['U', 'x']].forEach(([k, q], i) => { const y = 214 + i * 19; T(k, 28, y, { c: '#ffe08a' }); T(M[d.skills[q]].name, 62, y, { c: '#ffffff' }); T(ds[i], 146, y, { c: '#cfc4ea', ol: null }); }); T('连招思路：' + d.tip, 28, 294, { c: '#8ff0e0' }); }
  } else if (UI.step === 1) { MATE.forEach((m, i) => { const on = i === UI.mate, x = 60 + i * 178; tapArea(x, 186, 164, 104, pickI('mate', i)); panel(x, 186, 164, 104, on ? '#fff27a' : '#4a3d6a', on ? 'rgba(62,40,104,.95)' : 'rgba(24,16,42,.88)'); T(m, x + 82, 200, { z: 24, al: 'center', c: on ? '#fff27a' : '#c8b8d8' }); wrap(['电脑帮你打，会扶你起来，也能一起放合体技', '同一键盘：方向键 + 小键盘，或接一个手柄', '一个人闯，没有合体技，倒下就结束'][i], 12).forEach((l, j) => T(l, x + 82, 234 + j * 16, { al: 'center', c: '#e8e0ff', ol: null })); }); }
  else {
    [0, 1, 2].forEach(i => { const on = i === UI.diff, x = 60 + i * 178; tapArea(x, 186, 164, 60, pickI('diff', i)); panel(x, 186, 164, 60, on ? '#fff27a' : '#4a3d6a', on ? 'rgba(62,40,104,.95)' : 'rgba(24,16,42,.88)'); T(DIFF[i].n, x + 82, 194, { z: 24, al: 'center', c: on ? '#fff27a' : '#c8b8d8' }); T(['来看剧情的', '刚刚好', '你确定？'][i], x + 82, 224, { al: 'center', c: '#e8e0ff', ol: null }); });
    if (UI.mate < 2) { const a = [ROSTER[UI.p1], ROSTER[UI.p2]].sort((x, y) => ROSTER.indexOf(x) - ROSTER.indexOf(y)), t = TEAM[a[0] + a[1]] || (a[1] === 'bian' ? TEAM.anybian : TEAM.same); T(`你们的合体技：【${t.name}】`, 320, 266, { z: 24, al: 'center', c: '#ff9ad5' }); T(t.desc, 320, 296, { al: 'center', c: '#ffffff' }); }
  }
  T(byTouch() ? '点一下选中，再点一下确定' : 'A/D 选择　J 确认　K 或 Esc 返回', 320, 336, { al: 'center', c: '#d8c8e8' });
}
const SKTXT = {
  lie: ['拳头从敌人脚下的门里打出来，自动找最近的人，命中即挑飞', '瞬移到敌人背后；敌人在天上，就直接追到天上', '丢一道裂缝，把周围的人全吸成一团再炸开', '叫来一班地铁，把整条街撞过去'],
  man: ['飞出一道墨刃，穿透一路，附带 2 层留白', '拔地而起连砍，把敌人一路带上天', '收剑！身上的留白越多，这一下越疼', '满屏泼墨，最后一笔全部结算'],
  zhu: ['抓起面前的敌人；没人就从地里拔出课桌、贩卖机……', '跳起来砸下去，震飞一圈', '跺脚，周围的人全部弹上天', '把一整栋楼拔起来扔过去'],
  ling: ['放一块慢放领域，里面的敌人和子弹都变慢', '先存档；再按一次读档，血和位置一起回来，沿路带伤害', '叫出 0.7 秒前的自己，把你的攻击再打一遍', '时间暂停 4 秒，这期间的伤害最后一起结算'],
  bian: ['扔出剧本。残血的敌人会变成你的人（精英、Boss 也行）', '亲自操控一个手下，用它的招式战斗 15 秒', '给手下回血加速；一个都没有就现场叫一个', '残血敌人集体反水，外加两名临时群演'],
};
function drawHelp() {
  menuBg(.72); backBtn(); T('操作说明', 320, 12, { z: 24, al: 'center', c: '#fff27a' }); const rows = [['', '1P', '2P', '手柄'], ['移动（双击跑）', 'W A S D', '方向键', '左摇杆'], ['攻击', 'J', '小键盘1 或 ,', 'X'], ['跳', 'K', '小键盘2 或 .', 'A'], ['技能（配合 ↑ ↓）', 'L', '小键盘3 或 /', 'Y'], ['大招', 'U', '小键盘4 或 ;', 'RB'], ['格挡 / 方向+翻滚', 'I', "小键盘5 或 '", 'B'], ['合体技', 'O', '小键盘6 或 右Shift', 'LB']];
  rows.forEach((r, i) => { const y = 46 + i * 19; if (i % 2) { mx.globalAlpha = .3; R(60, y - 2, 520, 18, '#5a4a80'); mx.globalAlpha = 1; } r.forEach((c, j) => T(c, [72, 230, 330, 500][j], y, { c: i === 0 ? '#ff9ad5' : j === 0 ? '#ffe08a' : '#ffffff' })); });
  ['连招：J J J J 收尾　/　↑+J 挑空 → K 跳 → J J → ↓+J 砸下来', '技能可以接在任何一下普攻后面；翻滚能取消后摇', '敌人闪红光 = 要出手了。这时按 I 弹反，能打崩他的架势', '大块头有蓝色架势条，打空就“破防”，这时才能击飞、抓取', '两个人轮流打同一个敌人，默契涨得更快', byTouch() ? '空手的人站到东西旁边点 J 捡起来，J 往下划扔出去；自带武器的人能把它打飞' : '空手的人站到东西旁边按 J 捡起来，↓+J 扔出去；自带武器的人能把它打飞'].forEach((s, i) => T(s, 72, 212 + i * 17, { c: ['#8ff0e0', '#e8e0ff', '#ffb0a0', '#9fd0ff', '#ff9ad5', '#ffcf8a'][i] })); T('手机：左边摇杆，推到底是跑；右边也是 J K L U I O，J 往上划 = 挑空', 320, 318, { al: 'center', c: '#ffe08a' }); if (!byTouch()) T('J 返回', 320, 338, { al: 'center', c: '#d8c8e8' });
}
function drawPause() {
  TAPS.length = 0; mx.globalAlpha = .78; R(0, 0, VW, VH, '#0c0618'); mx.globalAlpha = 1; if (Net.lock) T(G.pausedBy === Net.me ? '你按的暂停' : '朋友按了暂停', 120, 82, { al: 'center', c: '#cbbfe0' }); if (Net.st !== 'off') T(`房间 ${Net.code}${Net.lock ? `　${Net.p2p() ? '直连' : '中转'} ${Math.round(Net.lock.rtt)}ms` : ''}`, 120, 246, { al: 'center', c: '#8ff0e0' }); T('暂停', 120, 40, { z: 36, al: 'center', c: '#fff27a' }); ['继续', G.phase === 'tut' ? '跳过教学' : '从这一段重来', `声音：${Save.d.mute ? '关' : '开'}`, '回到标题'].forEach((s, i) => { tapArea(30, 99 + i * 32, 184, 30, () => { UI.psel = i; menuDo({ a: 'OK' }); }, () => { UI.psel = i; }); if (i === UI.psel) R(30, 101 + i * 32, 184, 26, '#e8344a'); T(s, 122, 104 + i * 32, { z: 24, al: 'center', c: i === UI.psel ? '#ffffff' : '#a79fc4' }); });
  const s = meSlot(), d = mainOf(s).d, id = d.id; panel(236, 30, 390, 292, d.c); const tk = byTouch() ? ['J J J', 'J 往上划', '空中 J J', '跑着 J', 'L', 'L 往上划', 'L 往下划', 'U', '脚边 J'] : 0; T(`${d.name} · 出招表`, 248, 36, { z: 24, c: d.c }); [['J J J', '普通连招'], ['↑ J', '挑空'], ['空中 J J', '空中连打（↓J 下砸）'], ['跑 J', '冲刺攻击'], ['L', M[d.skills.n].name], ['↑ L', M[d.skills.u].name], ['↓ L', M[d.skills.d].name], ['U', M[d.skills.x].name], ['脚边 J', BARE[id] ? `捡起地上的东西，${tk ? 'J 往下划' : '↓J'} 扔出去` : '把地上的东西打飞，砸人']].forEach(([k, n], i) => { const y = 70 + i * 16; T(tk ? tk[i] : k, 250, y, { c: '#ffe08a' }); T(n, 316, y, {}); if (i > 3 && i < 8) T(SKTXT[id][i - 4].slice(0, 19) + (SKTXT[id][i - 4].length > 19 ? '…' : ''), 388, y, { c: '#a79fc4', ol: null }); });
  T('已有设定', 250, 214, { c: '#ff9ad5' }); const ks = Object.keys(G.up); if (!ks.length) T('还没有。每清完一段路就能选一个。', 250, 232, { c: '#8a7aa4' }); ks.slice(0, 10).forEach((k, i) => T(`${UPG[k][0]}${G.up[k] > 1 ? ' ×' + G.up[k] : ''}`, 250 + (i % 3) * 124, 232 + (i / 3 | 0) * 18, { c: '#ffffff' })); T(`最高连击 ${G.maxCombo}　击败 ${G.kills}　收编 ${G.recruits}　合体技 ${G.teams}`, 250, 302, { c: '#8ff0e0' });
}
function drawOver() { const k = Math.min(1, G.endT / 40); mx.globalAlpha = .7 * k; R(0, 0, VW, VH, '#0c0618'); mx.globalAlpha = 1; T('全员倒下', 320, 104, { z: 48, al: 'center', c: '#ff6a78', a: k }); T('可是故事还没讲完。', 320, 170, { al: 'center', a: k }); if (G.world.endless) T(`撑到了第 ${G.wave + 1} 话`, 320, 190, { al: 'center', c: '#8ff0e0', a: k }); if (G.endT > 50) { T((byTouch() ? '' : 'J　') + '从这一波继续', 320, 220, { z: 24, al: 'center', c: '#fff27a' }); T((byTouch() ? '' : 'Esc　') + '回到标题', 320, 256, { al: 'center', c: '#c8b8d8' }); tapArea(220, 214, 200, 34, () => menuDo({ a: 'OK' })); tapArea(250, 250, 140, 28, () => menuDo({ a: 'ESC', code: 'Escape' })); } }
function drawResult() {
  const t = G.endT, tr = G.result.kind === 'true', k = Math.min(1, t / 50); mx.globalAlpha = k; R(0, 0, VW, VH, tr ? '#fbf6e8' : '#0a0812'); mx.globalAlpha = 1; const ink = tr ? '#1a1722' : '#e8e0ff', o = { ol: null, al: 'center', a: k };
  if (tr) { T('未完待续', 292, 50, { ...o, z: 72, c: ink }); T('，', 442, 50, { ...o, al: 'left', z: 72, c: '#e8344a' }); T('第五个手柄，接上了。句号往上翘了一点点，变成了逗号。', 320, 126, { ...o, c: ink }); ROSTER.forEach((r, i) => bigSprite(r, (t >> 4) % 5 === i ? POSE.win : idlePose(t + i * 20, r), 150 + i * 66, 236, 1)); bigSprite('period', mkP({ sk: Math.sin(t * .1) * .05 }), 500, 238, 1, -1); }
  else { T('完。', 320, 60, { ...o, z: 72, c: ink }); T('故事停在了最合适的地方。只是……好像少了一个人。', 320, 150, { ...o, c: ink }); if (t > 100) T('（如果那时候，按的不是 J 呢？）', 320, 176, { ...o, c: '#8a7aa4' }); }
  const s = Math.floor(G.time / 60); T(`用时 ${Math.floor(s / 60)} 分 ${s % 60} 秒　最高连击 ${G.maxCombo}　击败 ${G.kills}　收编 ${G.recruits}　合体技 ${G.teams}`, 320, 262, { ...o, c: ink }); if (!G.recruits && !tr) T('“阿编”已解锁：下一次，试试把反派拉到你这边。', 320, 284, { ...o, c: '#f2c02e' }); else T('“阿编”已可使用。还有一个入口，你可能没走进去过。', 320, 284, { ...o, c: tr ? '#b0801a' : '#f2c02e' }); if (t > 120) tapArea(0, 0, VW, VH, () => menuDo({ a: 'OK' })); if (t > 120) T((byTouch() ? '' : 'J　') + (Net.lock ? '回到房间' : '回到标题'), 320, 316, { ...o, c: tr ? '#7a6a5a' : '#a79fc4' });
}

let last = 0, acc = 0;
function step() {
  UI.t++; if (UI.deny > 0) UI.deny--; menuStep(); if (UI.scr === 'net') lobbyStep(); if (UI.scr !== 'game') { Input.latched.clear(); return; } if (Net.lock && G) { if (!G.result) { Net.step(); return; } Net.linger(); } if (UI.paused || !G) { Input.latched.clear(); return; }
  tick(Input.poll(G.slots.filter(s => s.human).length)); if (!G.pick) stepFx();
}
function draw() {
  TAPS.length = 0; mx.setTransform(S, 0, 0, S, 0, 0); if (UI.scr === 'title') drawTitle(); else if (UI.scr === 'net') drawLobby(); else if (UI.scr === 'select') drawSelect(); else if (UI.scr === 'help') drawHelp(); else if (G) { renderGame(); if (G.result) drawResult(); else if (G.over) drawOver(); if (UI.paused) drawPause(); drawNet(); }
  Pad.draw();
}
const FT = 1000 / 60;
function frame(now) { requestAnimationFrame(frame); let d = now - last; last = now; if (Math.abs(d - FT) < 1.8) d = FT; acc += Math.min(100, d) * (Net.lock ? Net.lock.pace() : 1); let n = 0; while (acc >= FT - .01 && n < 5) { step(); acc -= FT; n++; } if (n === 5) acc = 0; if (n) { const t = performance.now(); draw(); Qual.tick(d, performance.now() - t); } }
async function boot() {
  Save.load(); if (location.search.includes('unlock')) Save.put({ bian: true });
  try { await Promise.race([document.fonts.load('12px Pix', '未完待续'), new Promise(r => setTimeout(r, 4000))]); } catch (e) { /* 用系统字体兜底 */ }
  document.fonts.load('12px Pix', '未完待续').then(() => txtCache.clear()).catch(() => {}); // 网慢、字体来晚了：把先用系统字体写的字重写一遍
  if (coarse()) Input.ptr = 'touch';
  Shell.init({
    back() { if (UI.tip) { UI.tip = 0; return true; } if (UI.scr === 'title') return false; if (UI.scr === 'game') { if (!UI.paused && !G.over && !G.result && !netStuck()) menuDo({ a: 'ESC', code: 'Escape' }); } else menuDo({ a: 'ESC', code: 'Escape' }); return true; },
    hide() { Pad.reset(); if (Snd.ac) Snd.ac.suspend().catch(() => {}); if (UI.scr === 'game' && G && !G.result && !Net.lock && !window.__test) UI.paused = true; },
    show() { Pad.reset(); Pad.awake(); if (Snd.ac) Snd.ac.resume().catch(() => {}); },
  });
  initRender(); Input.init(); Pad.init(); resize(); addEventListener('paste', e => pasteCode(e.clipboardData && e.clipboardData.getData('text'))); Snd.music('title'); document.getElementById('load').remove(); addEventListener('blur', () => { if (UI.scr === 'game' && G && !G.result && !Net.lock && !window.__test) UI.paused = true; });
  const inv = /r=(\d{6})/.exec(location.hash); if (inv) { history.replaceState(null, '', location.pathname + location.search); openLobby(); joinRoom(inv[1]); } requestAnimationFrame(t => { last = t; frame(t); });
}
if (typeof document !== 'undefined') boot();
