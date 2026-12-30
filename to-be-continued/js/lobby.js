'use strict';
// ───────── 和朋友联机：开房 → 发号码 → 选人 → 开打；以及掉线时的提示 ─────────
const onWeb = () => /^https?:$/.test(location.protocol);
const roomFresh = () => /^\d{6}$/.test(Save.d.room) && Date.now() - Save.d.roomT < 40 * 60000;
function openLobby(note) { UI.scr = 'net'; UI.step = 'menu'; UI.nsel = 0; UI.t = 0; UI.typed = ''; UI.go = 0; UI.netNote = note || ''; }
function openRoom() { UI.step = 'open'; UI.t = 0; UI.copied = 0; Net.start(String(100000 + rid() % 900000), true); }
function joinRoom(code) { UI.step = 'join'; UI.t = 0; UI.typed = code || ''; if (code) Net.start(code, false); }
function typeNum(d) {
  if (Net.st === 'finding') return; if (Net.st === 'err') { Net.stop(); UI.typed = ''; } if (d === '<') { UI.typed = UI.typed.slice(0, -1); snd('ui'); return; }
  if (UI.typed.length < 6) { UI.typed += d; snd('type'); if (UI.typed.length === 6) { snd('ok'); Net.start(UI.typed, false); } }
}
function pasteCode(s) { const m = /(?:^|\D)(\d{6})(?!\d)/.exec(s || ''); if (!m || UI.scr !== 'net' || (UI.step !== 'menu' && UI.step !== 'join')) return; if (Net.st !== 'off') Net.stop(); joinRoom(m[1]); }
function inviteText() { const c = Net.code, at = onWeb() ? location.origin + location.pathname : SITE ? SITE + '/tbc/' : ''; return at ? `来和我一起打《未完待续，》！点开就能玩：${at}#r=${c}\n（没直接进房间的话，点“和朋友联机”，输入 ${c}）` : `来和我一起打《未完待续，》！打开游戏，点“和朋友联机”→“输入号码”，输入 ${c}`; }
async function sendInvite() {
  const s = inviteText(); UI.copied = 1; if (byTouch() && navigator.share) { try { await navigator.share({ text: s }); UI.copied = 150; return; } catch (e) { if (e && e.name === 'AbortError') { UI.copied = 0; return; } } }
  try { await navigator.clipboard.writeText(s); UI.copied = 150; } catch (e) { const t = document.createElement('textarea'); t.value = s; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); UI.copied = document.execCommand('copy') ? 150 : -150; t.remove(); }
}

// ── 操作 ──
function lobbyDo(a, code) {
  const ok = a === 'OK' || a === 'START', st = UI.step;
  if (st === 'menu') {
    const n = roomFresh() ? 3 : 2; if (a === 'L' || a === 'U') { UI.nsel = (UI.nsel + n - 1) % n; snd('ui'); } if (a === 'R' || a === 'D') { UI.nsel = (UI.nsel + 1) % n; snd('ui'); } if (a === 'ESC') { snd('ui'); goTitle(); return; }
    if (ok) { snd('ok'); if (UI.nsel === 0) openRoom(); else if (UI.nsel === 1) joinRoom(''); else joinRoom(Save.d.room); } return;
  }
  if (st === 'open') { if (ok && Net.st === 'wait') { snd('ok'); sendInvite(); } if (a === 'ESC') { snd('ui'); Net.leave(); openLobby(); } return; }
  if (st === 'join') { const d = /^(?:Digit|Numpad)(\d)$/.exec(code); if (d) typeNum(d[1]); else if (code === 'Backspace') typeNum('<'); else if (a === 'ESC') { snd('ui'); Net.leave(); openLobby(); } return; }
  const me = Net.mine, n = ROSTER.length; if (!me) return; if (a === 'ESC') { snd('ui'); if (me.ready) { me.ready = 0; Net.lobby(); } else { Net.leave(); openLobby(); } return; }
  if (me.ready) { if (ok) { me.ready = 0; snd('ui'); Net.lobby(); } return; } const rows = Net.host ? 3 : 1; UI.row = Math.min(UI.row || 0, rows - 1);
  if (a === 'U') { UI.row = (UI.row + rows - 1) % rows; snd('ui'); } if (a === 'D') { UI.row = (UI.row + 1) % rows; snd('ui'); }
  if (a === 'L' || a === 'R') { const d = a === 'L' ? -1 : 1; if (UI.row === 0) UI.p1 = me.char = (me.char + n + d) % n; else if (UI.row === 1) me.mode = me.mode === 'story' ? 'endless' : 'story'; else me.diff = (me.diff + 3 + d) % 3; snd('ui'); Net.lobby(); }
  if (ok) { if (locked(me.char)) { snd('no'); UI.deny = 40; return; } me.ready = 1; snd('stampS'); Net.lobby(); }
}
const bothReady = () => Net.st === 'room' && Net.mine.ready && Net.his && Net.his.at === 'room' && Net.his.ready;
function lobbyStep() {
  if (UI.copied > 1) UI.copied--; else if (UI.copied < 0) UI.copied++; if (UI.step !== 'room') return; if (!bothReady()) { UI.go = 0; return; } if (++UI.go === 12) snd('go'); if (Net.host && UI.go >= 50) { UI.go = 0; hostStart(); }
}
function hostStart() {
  const a = Net.mine, b = Net.his; FX = []; newGame({ mode: a.mode, diff: a.diff, seed: rid() & 0x7fffffff || 7, knowBian: a.bian || b.bian ? 1 : 0, tut: a.mode === 'story' && !(a.tut && b.tut) ? 1 : 0, players: [{ char: ROSTER[a.char] }, { char: ROSTER[b.char] }] });
  G.fade = { t: 34, to: G.worldId }; UI.paused = false; snd('team'); Net.begin();
}

// 苹果不让网页自己放到桌面，只能教他点哪儿
function drawTip() {
  TAPS.length = 0; tapArea(0, 0, VW, VH, () => { UI.tip = 0; }); mx.globalAlpha = .7; R(0, 0, VW, VH, '#0c0618'); mx.globalAlpha = 1; sheet(150, 70, 340, 200, { ln: 22, ear: 1, mg: 14 }); Tn('放到桌面，像 App 一样打开', 320, 86, PA.r, { al: 'center' });
  ['1　点浏览器的“分享”按钮（方框里一个向上的箭头）', '2　往下找到“添加到主屏幕”', '3　点“添加”'].forEach((s, i) => Tn(s, 180, 118 + i * 24, PA.k)); Tn('以后从桌面图标打开，就没有上下两条浏览器的栏了。', 320, 200, PA.d, { al: 'center' }); Tn('（桌面版的存档是另外一份）', 320, 218, PA.d, { al: 'center' }); Tn('点一下关掉', 320, 246, PA.b, { al: 'center' });
}

// ── 画面 ──
const dots = () => '…'.repeat(1 + (UI.t / 24 | 0) % 2);
function digitBox(x, y, w, h, s, on) { sheet(x, y, w, h, { c: on ? '#fff3b0' : PA.p }); if (s) Tn(s, x + w / 2 + .5, y + (h - 36) / 2 - 1, PA.k, { z: 36, al: 'center' }); else if (on && UI.t % 40 < 24) R(x + w / 2 - 8, y + h - 9, 16, 2, PA.r); }
function drawLobby() {
  menuBg(.62); backBtn(UI.step === 'open' ? '关掉' : UI.step === 'room' ? '离开' : '返回'); if (UI.step === 'room' && Net.mine) drawRoom(); else if (UI.step === 'open') drawOpen(); else if (UI.step === 'join') drawJoin(); else drawNetMenu();
}
function drawNetMenu() {
  tornStrip(200, 26, 240, 42, 3); Tn('和朋友联机', 320, 35, PA.k, { z: 24, al: 'center' }); const go = i => () => { UI.nsel = i; lobbyDo('OK', ''); }, hv = i => () => { UI.nsel = i; };
  [['开个房间', '会得到一个六位号码', '发给朋友就行', PA.r], ['输入号码', '朋友已经开好了房间', '把他给的号码填进来', PA.b]].forEach(([t, a, b, c], i) => {
    const on = UI.nsel === i, x = 86 + i * 246, y = on ? 88 : 94; sheet(x, y, 222, 140, { ln: 20, ear: 1, c: on ? '#fffdf0' : PA.p }); Tn(t, x + 111, y + 24, c, { z: 36, al: 'center' }); if (on) scrib(x + 40, y + 66, x + 182, y + 64, 3, c, 1, i + 2, 1); Tn(a, x + 111, y + 82, PA.k, { al: 'center' }); Tn(b, x + 111, y + 102, PA.d, { al: 'center' }); tapArea(x, y, 222, 140, go(i), hv(i));
  });
  if (roomFresh()) uiBtn(220, 252, 200, 24, `回到刚才的房间 ${Save.d.room}`, go(2), { on: UI.nsel === 2, hover: hv(2) });
  if (UI.netNote) T(UI.netNote, 320, 286, { al: 'center', c: '#ff9a9a' }); T('电脑和手机能一起玩。不用注册，也不用设置。', 320, 308, { al: 'center', c: '#e8e0ff' }); if (!byTouch()) T('A/D 选择　J 确认　K 或 Esc 返回', 320, 336, { al: 'center', c: '#d8c8e8' });
}
function drawOpen() {
  const w = Net.st === 'wait'; tornStrip(210, 26, 220, 36, 4); Tn('把这个号码告诉朋友', 320, 38, PA.k, { al: 'center' }); [...Net.code].forEach((d, i) => digitBox(140 + i * 60 + (i > 2 ? 8 : 0), 80, 52, 62, w ? d : '', false));
  if (w) uiBtn(230, 164, 180, 30, UI.copied > 1 ? '已复制，发给朋友吧' : UI.copied < 0 ? '没复制成，直接念给他听' : byTouch() && navigator.share ? '发给朋友' : '复制邀请　J', () => lobbyDo('OK', ''), { on: UI.copied > 1 });
  const r = ROSTER[UI.p1], P = walkPose(UI.t * 1.1 / STRIDE.walk, false, r); bigSprite(r, w ? idlePose(UI.t, r) : P, 270, 284, 1); if (w) { const k = (UI.t % 150) / 150; mx.globalAlpha = .55; bigSprite(ROSTER[(UI.p1 + 1) % 4], idlePose(UI.t, 'lie'), 370, 284, 1, -1, '#0c0618'); mx.globalAlpha = 1; T('？', 370, 206 + Math.sin(k * TAU) * 3, { z: 24, al: 'center', c: '#fff27a' }); }
  T(Net.note || (w ? `等朋友进来${dots()}` : `正在开房${dots()}`), 320, 300, { al: 'center', c: Net.note ? '#ffb0a0' : '#ffffff' }); T('房间一直开着，朋友中途进来也行。别关这个窗口。', 320, 322, { al: 'center', c: '#a79fc4' });
}
function drawJoin() {
  tornStrip(210, 26, 220, 36, 4); Tn('朋友给你的六位号码', 320, 38, PA.k, { al: 'center' }); const find = Net.st === 'finding', er = Net.st === 'err'; for (let i = 0; i < 6; i++) digitBox(140 + i * 60 + (i > 2 ? 8 : 0), 76, 52, 56, UI.typed[i] || '', !find && !er && i === UI.typed.length);
  if (find) { T(Net.note || `正在找房间${dots()}`, 320, 160, { al: 'center', c: Net.note ? '#ffb0a0' : '#fff27a' }); const r = ROSTER[UI.p1]; bigSprite(r, walkPose(UI.t * 2.6 / STRIDE.run, true, r), 320, 280, 1); uiBtn(270, 298, 100, 24, '换个号码', () => { Net.leave(); joinRoom(''); }); return; }
  if (er) T(Net.note, 320, 146, { al: 'center', c: '#ff9a9a' }); ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'].forEach((d, i) => { if (d) uiBtn(224 + (i % 3) * 66, 168 + (i / 3 | 0) * 36, 60, 30, d === '<' ? '删' : d, () => typeNum(d), { z: d === '<' ? 12 : 24 }); });
  if (!byTouch()) T('直接敲数字键，或者 Ctrl+V 粘贴朋友发来的整段话', 320, 336, { al: 'center', c: '#d8c8e8' });
}
const netBars = (x, y) => { const ok = Net.alive(2500), ms = Net.lock ? Net.lock.rtt : Net.rtt, n = !ok ? 0 : ms < 90 && Net.p2p() ? 3 : ms < 200 ? 2 : 1, c = ['#ff6a6a', '#ff9a5a', '#ffcf3e', '#7dff9a'][n]; for (let i = 0; i < 3; i++) { R(x + i * 4 - 1, y + 5 - i * 3, 4, 5 + i * 3, '#1a1024'); R(x + i * 4, y + 6 - i * 3, 2, 3 + i * 3, i < n ? c : '#4a3d6a'); } };
function drawRoom() {
  const me = Net.mine, he = Net.his, go = bothReady(), st = Net.host ? me : he; T(`房间 ${Net.code}`, 320, 10, { al: 'center', c: '#cbbfe0' }); netBars(372, 13); T(Net.p2p() ? '两台设备已直接连上' : '正在尝试直连，先走公共线路', 320, 26, { al: 'center', c: Net.p2p() ? '#7dff9a' : '#a79fc4' });
  [[me, 24, '你', 1], [he, 330, '朋友', 0]].forEach(([p, x, who, mine]) => {
    const y = 46, w = 286, h = 166; sheet(x, y, w, h, { ln: 20, ear: mine, mg: 12 }); Tn(who, x + 22, y + 7, mine ? PA.r : PA.b); if (!p) { Tn(`正在进来${dots()}`, x + w / 2, y + 78, PA.d, { al: 'center' }); return; }
    const id = ROSTER[p.char], d = DEF[id], lk = mine && locked(p.char), X = x + 78; mx.globalAlpha = .9; pxOval(mx, X, y + 148, 34, 8, '#d3c9ae'); mx.globalAlpha = 1; bigSprite(id, p.ready ? POSE.win : idlePose(UI.t + x, id), X, y + 148, 1.5, mine ? 1 : -1, lk ? '#2a2238' : undefined);
    Tn(lk ? '？？？' : d.name, x + 146, y + 26, lk ? PA.d : shade(d.c, .62), { z: 36 }); if (lk) wrap('稀有角色，还没解锁', 11).forEach((l, i) => Tn(l, x + 148, y + 74 + i * 18, UI.deny > 0 ? PA.r : PA.d)); else { Tn('属性　' + d.elem, x + 148, y + 72, PA.d); wrap(d.line, 10).slice(0, 2).forEach((l, i) => Tn(l, x + 148, y + 92 + i * 18)); }
    if (mine && !me.ready) { uiBtn(x + 16, y + 74, 22, 34, '‹', () => { UI.row = 0; lobbyDo('L', ''); }, { z: 24, on: UI.row === 0 || !UI.row }); uiBtn(x + 118, y + 74, 22, 34, '›', () => { UI.row = 0; lobbyDo('R', ''); }, { z: 24, on: UI.row === 0 || !UI.row }); }
    if (p.ready) { const k = mine ? 'rs1' : 'rs2'; UI[k] = Math.min(60, (UI[k] || 0) + 1); seal('好了', x + 238, y + 138, 24, UI[k]); } else UI[mine ? 'rs1' : 'rs2'] = 0;
  });
  if (st) { const can = Net.host && !me.ready, row = (i, y, n, v, f) => { const on = can && UI.row === i; T(n, 128, y + 5, { c: on ? '#fff27a' : '#cbbfe0' }); v.forEach(([s, sel], j) => { const X = 172 + j * 92; R(X, y, 86, 21, on && sel ? '#fff27a' : '#4a3d6a'); R(X + 1, y + 1, 84, 19, sel ? '#e8344a' : '#1c1230'); T(s, X + 43, y + 4, { al: 'center', c: sel ? '#ffffff' : '#8a7aa4' }); if (can) tapArea(X, y, 86, 21, () => { UI.row = i; f(j); snd('ui'); Net.lobby(); }); }); };
    row(1, 220, '玩法', [['剧情', st.mode !== 'endless'], ['加更', st.mode === 'endless']], j => { me.mode = j ? 'endless' : 'story'; }); row(2, 246, '难度', [0, 1, 2].map(i => [DIFF[i].n, st.diff === i]), j => { me.diff = j; }); if (!Net.host) T('（房主来定）', 456, 251, { c: '#8a7aa4' }); }
  if (he) { const a = [ROSTER[me.char], ROSTER[he.char]].sort((x, y) => ROSTER.indexOf(x) - ROSTER.indexOf(y)), t = TEAM[a[0] + a[1]] || (a[1] === 'bian' ? TEAM.anybian : TEAM.same); T(`你们的合体技：【${t.name}】`, 320, 275, { al: 'center', c: '#ff9ad5' }); }
  uiBtn(230, 296, 180, 30, go ? '开打！' : me.ready ? `等朋友也点“好了”${dots()}` : '好了', () => lobbyDo('OK', ''), { z: go || !me.ready ? 24 : 12, on: !me.ready || go }); if (!byTouch()) T(me.ready ? 'J 或 K　我再改改' : Net.host ? 'A/D 换　W/S 换一行　J 好了' : 'A/D 换人　J 好了', 320, 338, { al: 'center', c: '#d8c8e8' });
}

// ── 对局中：等人、掉线、朋友可以回来 ──
const netStuck = () => !!Net.lock && !!G && !G.result && (Net.st === 'lost' || Net.st === 'back' || Net.wait > 200);
function lostDo(a, ok) { if ((UI.lt || 0) < 40) return; if (a === 'U' || a === 'D' || a === 'L' || a === 'R') { UI.lsel = 1 - (UI.lsel || 0); snd('ui'); } if (ok) { snd('ok'); if (UI.lsel) goTitle(); else Net.takeOver(); } }
function drawNet() {
  if (Net.st === 'off' || !G || G.result) return;
  if (netStuck()) {
    UI.lt = (UI.lt || 0) + 1; const back = Net.st === 'back', t = Net.bye ? '朋友离开了' : back ? '朋友回来了' : Net.away && Net.alive() ? '朋友切出去了' : '和朋友断开了', s = Net.bye ? '房间还开着，他随时能再进来。' : back ? `正在把进度传过来${dots()}` : `正在等他回来${dots()}　回来就接着打`; mx.globalAlpha = .6; R(0, 0, VW, VH, '#0c0618'); mx.globalAlpha = 1; sheet(164, 100, 312, 150, { ln: 22, ear: 1, mg: 14 }); Tn(t, 320, 116, PA.r, { z: 24, al: 'center' }); Tn(s, 320, 148, PA.k, { al: 'center' });
    ['电脑先替他打', '回到标题'].forEach((q, i) => uiBtn(194 + i * 130, 178, 122, 28, q, () => { UI.lsel = i; UI.lt = 99; lostDo('OK', true); }, { on: (UI.lsel || 0) === i, hover: () => { UI.lsel = i; } })); Tn(`房间号 ${Net.code}`, 320, 220, PA.d, { al: 'center' }); return;
  }
  UI.lt = 0; if (Net.lock && Net.wait > 24) { tornStrip(262, 46, 116, 22, 5); Tn(`等朋友${dots()}`, 320, 51, PA.k, { al: 'center' }); }
  if (Net.st === 'solo' && !UI.paused && !G.fade) T(`房间 ${Net.code} 还开着，朋友随时能回来`, meSlot().i ? 8 : VW - 8, VH - 17, { al: meSlot().i ? 'left' : 'right', c: '#cbbfe0', a: .8 });
}
