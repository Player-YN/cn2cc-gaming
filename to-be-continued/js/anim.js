'use strict';
// ───────── 动作系统：关键姿势 + 动力链插值 + 过渡融合 + 二次运动 ─────────
// le 前倾 cu 弓背 hd 低头(+)抬头(-) tw 拧身(近侧肩向前为正) A/B 近/远手 L/R 近(后)/远(前)腿 w 武器
// an 钉脚(-1 后脚 / +1 前脚) up 离地 sk 拉伸(+)压扁(-) rot 全身翻转(正 = 向后) sq 躯干下压
const P0 = { le: 6, cu: 0, hd: 0, tw: 0, A: [20, 110], B: [46, 112], L: [-20, -32], R: [24, -4], w: 60, rot: 0, hy: 0, air: 0, sq: 0, hx: 0, up: 0, sk: 0, an: 0, face: 0 };
const K_ = (le, tw, A, B, L, R, w, o) => Object.assign({}, P0, { le, tw, A, B, L, R }, w === undefined || w === null ? {} : { w }, o);
const mkP = o => Object.assign({}, P0, o);

// ── 每个人站着的样子就不一样 ──
const STY = {
  lie:   { idle: K_(11, -.2, [-6, 118], [34, 142], [-25, -44], [33, 0], 60, { cu: 6, hd: -8 }), hop: 1.6, sp: .15, arms: .95 },
  man:   { idle: K_(2, .3, [-16, 10], [14, 44], [-14, -20], [17, 0], 52, { hd: -2 }), hop: 0, sp: .055, arms: .35 },
  zhu:   { idle: K_(12, .1, [-18, 58], [26, 92], [-34, -30], [39, 11], 60, { cu: 10, hd: -12 }), hop: 0, sp: .07, arms: .9, heavy: 1 },
  ling:  { idle: K_(-2, .28, [30, 88], [-30, 26], [-9, -34], [18, 0], 126, { hd: 2 }), hop: 2.2, sp: .2, arms: .5 },
  bian:  { idle: K_(9, .1, [34, 66], [2, 34], [-10, -18], [15, -4], 9, { cu: 14, hd: -9, sq: 1 }), hop: 0, sp: .06, arms: .25 },
  thug:  { idle: K_(-5, .1, [4, 34], [12, 52], [-17, -18], [20, 4], 40, { cu: 10, hd: 2 }), hop: 0, sp: .09, arms: 1 },
  broom: { idle: K_(5, 0, [38, 74], [44, 96], [-14, -20], [18, 2], 14, { cu: 5 }), hop: 0, sp: .08, arms: .1 },
  chalk: { idle: K_(8, 0, [18, 150], [6, 52], [-8, -20], [12, -8], 60, { cu: 10, hd: 3 }), hop: 0, sp: .13, arms: .3 },
  fat:   { idle: K_(-5, 0, [-20, 22], [30, 40], [-26, -22], [28, 8], 60, { cu: 4 }), hop: 0, sp: .08, arms: .7, heavy: 1 },
  dean:  { idle: K_(-3, -.2, [30, 84], [-34, -70], [-14, -16], [16, 2], 146, { hd: 4 }), hop: 0, sp: .05, arms: .15 },
  ninja: { idle: K_(24, -.3, [-34, -56], [60, 96], [-34, -64], [50, -14], -74, { cu: 10, hd: -20 }), hop: .4, sp: .1, arms: .2 },
  archer:{ idle: K_(2, .2, [52, 84], [30, 70], [-15, -20], [18, 2], 90, {}), hop: 0, sp: .06, arms: .2 },
  monk:  { idle: K_(4, 0, [34, 134], [30, 132], [-26, -24], [30, 8], 60, { cu: 3 }), hop: 0, sp: .045, arms: .3, heavy: 1 },
  gen:   { idle: K_(-2, .2, [30, 74], [-6, 26], [-20, -18], [24, 4], 177, { hd: 3 }), hop: 0, sp: .05, arms: .1, heavy: 1 },
  shield:{ idle: K_(8, -.5, [-18, 60], [54, 96], [-24, -34], [30, -4], 70, { cu: 6, hd: -6 }), hop: 0, sp: .07, arms: .15 },
  thief: { idle: K_(20, .1, [-10, 80], [30, 110], [-26, -50], [38, -8], 60, { cu: 10, hd: -14 }), hop: 1, sp: .17, arms: 1 },
  stick: { idle: K_(14, 0, [10, 30], [24, 20], [-16, -26], [20, -2], 60, { cu: 12, hd: -8 }), hop: .8, sp: .17, arms: 1 },
  wire:  { idle: K_(4, 0, [14, 80], [36, 96], [-16, -24], [20, 0], 60, {}), hop: 0, sp: .1, arms: .7 },
  passer:{ idle: K_(6, 0, [6, 20], [10, 40], [-8, -12], [10, 0], 40, { cu: 8, hd: 6 }), hop: 0, sp: .06, arms: 1 },
};
const styleOf = id => STY[id] || STY.wire;

const POSE = {
  guard: K_(9, -.12, [22, 122], [50, 114], [-22, -38], [28, -6], 60, { cu: 5, hd: -5 }),
  // ── 拳脚 ──
  j1w: K_(3, .35, [24, 124], [18, 138], [-20, -36], [24, -12], 60, { cu: 4, an: -1, sq: 1 }),
  j1c: K_(16, -.85, [14, 130], [91, 90], [-34, -50], [42, 6], 60, { an: -1, hd: -9, face: 4 }),
  j1f: K_(13, -.65, [16, 128], [84, 78], [-31, -46], [38, 4], 60, { an: -1, hd: -7, face: 4 }),
  j2w: K_(1, -.8, [-38, 74], [62, 104], [-18, -34], [26, -10], 60, { cu: 6, an: 1, sq: 1, hd: -3 }),
  j2c: K_(25, 1, [93, 91], [6, 126], [-50, -76], [48, 2], 60, { an: 1, hd: -16, face: 4 }),
  j2f: K_(28, 1, [84, 70], [2, 122], [-48, -72], [49, 0], 60, { an: 1, hd: -17, face: 4 }),
  k3w: K_(-4, .5, [30, 118], [44, 118], [92, -24], [6, -12], 60, { cu: 10, an: 1, sq: 1 }),
  k3c: K_(-34, .7, [-44, 24], [36, 116], [96, 93], [-4, -10], 60, { an: 1, hd: 26, face: 4 }),
  k3f: K_(-29, .6, [-38, 30], [38, 112], [90, 84], [-3, -9], 60, { an: 1, hd: 22, face: 4 }),
  k3r: K_(-8, .3, [0, 90], [44, 114], [74, -10], [4, -12], 60, { an: 1 }),
  k4w: K_(24, -1, [-24, 62], [70, 60], [-30, -78], [30, -26], 60, { cu: 10, an: 1, sq: 2 }),
  k4c: K_(-40, 1, [-70, -30], [56, 116], [128, 132], [-12, -13], 60, { an: 1, up: 1, hx: 4, hd: 26, face: 2, sk: .05 }),
  k4f: K_(-37, .95, [-62, -22], [56, 116], [126, 120], [-12, -13], 60, { an: 1, hx: 4, hd: 23, face: 4 }),
  k4r: K_(6, .6, [-10, 80], [40, 110], [24, -36], [6, -18], 60, { an: 1, cu: 8, sq: 2 }),
  upW: K_(34, -.7, [-26, 48], [54, 110], [40, -74], [74, -36], 60, { cu: 12, hd: -22, sq: 2, sk: -.05, face: 4 }),
  upC: K_(-16, 1, [160, 178], [-30, 66], [-22, -44], [18, -46], 60, { cu: -8, up: 5, hd: -14, sk: .1, face: 2 }),
  upF: K_(-20, .9, [174, 192], [-24, 58], [-16, -40], [20, -50], 60, { cu: -8, up: 4, hd: -12, sk: .05, face: 2 }),
  dashC: K_(-26, .6, [-56, 10], [36, 112], [98, 95], [66, -56], 60, { up: 9, hd: 18, rot: 6, face: 2 }),
  dashF: K_(-18, .5, [-40, 30], [40, 110], [84, 74], [60, -60], 60, { up: 7, hd: 14, rot: 2, face: 4 }),
  // 空中
  jumpS: K_(20, 0, [-30, 20], [-14, 40], [38, -56], [58, -42], 20, { cu: 12, sk: -.14, hd: -14, sq: 2 }),
  jumpU: K_(6, .2, [30, 128], [74, 140], [-8, -62], [54, -34], 70, { air: 1, sk: .08, hd: -10 }),
  jumpA: K_(10, 0, [60, 120], [80, 128], [20, -70], [56, -40], 90, { air: 1, cu: 10 }),
  jumpD: K_(6, .1, [-62, -24], [92, 122], [-24, -58], [34, -10], 40, { air: 1, sk: .04, hd: 8 }),
  landS: K_(24, 0, [10, 50], [40, 80], [42, -58], [62, -40], 30, { cu: 12, sk: -.16, sq: 3, hd: -12 }),
  a1c: K_(28, 1, [74, 80], [0, 100], [-18, -78], [48, -50], 84, { air: 1, hd: -14, face: 4 }),
  a1w: K_(2, -.7, [-40, 60], [70, 110], [10, -60], [50, -44], -30, { air: 1 }),
  a2w: K_(12, -.4, [20, 100], [50, 110], [60, -50], [30, -60], 40, { air: 1, cu: 14 }),
  a2c: K_(-24, .8, [-50, 20], [50, 110], [88, 84], [40, -76], 20, { air: 1, hd: 16, face: 4 }),
  a3w: K_(-26, -.6, [178, 214], [160, 196], [-20, -86], [40, -60], 216, { air: 1, cu: -12, hd: -8, sk: .06 }),
  a3c: K_(52, .8, [46, 26], [56, 36], [-30, -96], [34, -80], 30, { air: 1, cu: 14, hd: -20, sk: -.04, face: 2 }),
  a3f: K_(58, .7, [20, 2], [34, 16], [-34, -100], [30, -84], 2, { air: 1, cu: 14, hd: -20, face: 4 }),
  axeW: K_(-20, -.4, [-30, 30], [60, 100], [150, 164], [10, -40], 20, { air: 1, hd: 10, sk: .06 }),
  axeC: K_(26, .4, [-60, -20], [-20, 40], [62, 58], [-20, -80], 20, { air: 1, cu: 10, hd: -8, face: 2 }),
  axeF: K_(34, .4, [-66, -30], [-26, 30], [30, 20], [-26, -90], 20, { air: 1, cu: 12, hd: -10, face: 4 }),
  // ── 剑（毛笔）──
  m1w: K_(-8, -.8, [152, 196], [66, 96], [-16, -30], [22, -10], 238, { hd: -2, an: -1, sq: 1 }),
  m1c: K_(18, .7, [92, 86], [-20, 20], [-36, -50], [44, 2], 76, { an: -1, hd: -9, face: 4 }),
  m1f: K_(26, 1, [36, 8], [-46, -20], [-42, -58], [50, -2], 4, { an: -1, hd: -13, face: 4 }),
  m2w: K_(28, .9, [14, -34], [-40, -10], [-40, -58], [52, -8], -48, { an: -1, hd: -14, cu: 6 }),
  m2c: K_(6, .4, [94, 104], [-30, 10], [-30, -46], [38, 2], 104, { an: -1, hd: -4, face: 4 }),
  m2f: K_(-12, -.3, [150, 170], [-46, -10], [-22, -34], [28, 0], 200, { an: -1, hd: 6, face: 4 }),
  m3w: K_(-12, -.9, [-66, 58], [84, 88], [-10, -40], [20, -20], 88, { an: -1, hd: 6, sq: 1 }),
  m3c: K_(34, 1, [91, 90], [-78, -84], [-58, -62], [64, -6], 90, { an: -1, hd: -20, hx: 5, face: 4 }),
  m3f: K_(32, 1, [88, 88], [-74, -80], [-56, -60], [62, -6], 89, { an: -1, hd: -19, hx: 4, face: 4 }),
  m4a: K_(10, .9, [84, 80], [-60, -40], [-30, -44], [38, 0], 64, { hd: -5, face: 4 }),
  m4b: K_(4, -1, [-60, -100], [60, 60], [16, -30], [-10, -34], -120, { cu: 6, hd: 0 }),
  m4w: K_(-20, -1, [176, 210], [120, 150], [-24, -44], [34, -20], 250, { up: 3, hd: 2, sk: .07, cu: -6 }),
  m4c: K_(44, .9, [66, 52], [-60, -70], [-54, -66], [68, -16], 42, { hd: -26, cu: 10, an: 1, sk: -.05, face: 2 }),
  m4f: K_(48, .9, [36, 14], [-70, -84], [-56, -68], [70, -18], 6, { hd: -28, cu: 10, an: 1, face: 4 }),
  mUw: K_(34, .6, [6, -40], [-30, 10], [30, -76], [70, -34], -66, { cu: 10, hd: -20, sk: -.05, sq: 2 }),
  mUc: K_(-14, -.4, [128, 142], [-40, 0], [-24, -40], [20, -36], 150, { up: 4, hd: -6, sk: .09, face: 2 }),
  mUf: K_(-22, -.8, [166, 188], [-50, -20], [-18, -36], [18, -40], 214, { up: 3, hd: -4, sk: .04, face: 4 }),
  mDw: K_(46, -.8, [-52, -96], [70, 80], [-46, -84], [66, -30], -104, { cu: 8, hd: -30, face: 4 }),
  mDc: K_(38, .9, [90, 92], [-60, -70], [-58, -74], [70, -14], 92, { hd: -26, hx: 3, face: 4 }),
  mDf: K_(22, .4, [138, 150], [-60, -60], [-52, -66], [62, -10], 166, { hd: -16, face: 4 }),
  mAw: K_(-14, -.7, [160, 200], [60, 90], [0, -70], [50, -40], 236, { air: 1, hd: -4 }),
  mAc: K_(26, .9, [86, 80], [-40, -10], [-20, -80], [40, -56], 70, { air: 1, hd: -14, face: 4 }),
  mAf: K_(36, 1, [30, 2], [-50, -30], [-26, -86], [36, -60], -8, { air: 1, hd: -18, face: 4 }),
  mBc: K_(4, .2, [100, 112], [-50, -20], [-16, -70], [44, -50], 116, { air: 1, face: 4 }),
  mBf: K_(-18, -.4, [156, 176], [-60, -30], [-10, -66], [46, -48], 206, { air: 1, hd: 4, face: 4 }),
  sheW: K_(8, .4, [70, 100], [30, 70], [-26, -40], [34, 0], 150, { hd: -6 }),
  sheC: K_(20, -.5, [-6, -62], [-14, 36], [-36, -52], [44, -4], -94, { cu: 6, hd: -14, face: 3, sq: 1 }),
  // ── 铁柱 ──
  z1w: K_(-14, -1, [-74, 24], [58, 80], [-14, -30], [28, -10], 60, { hd: 6, an: -1, sq: 2 }),
  z1c: K_(28, 1, [84, 104], [-30, 40], [-48, -62], [52, 4], 60, { an: -1, hd: -16, hx: 3, face: 2 }),
  z1f: K_(34, 1, [64, 118], [-40, 30], [-50, -64], [55, 2], 60, { an: -1, hd: -18, hx: 3, face: 4 }),
  z2w: K_(6, 1, [40, 90], [-60, 40], [-24, -36], [34, -4], 60, { an: 1, sq: 2 }),
  z2c: K_(26, -1, [-40, 30], [88, 100], [-44, -56], [50, 6], 60, { an: 1, hd: -15, hx: 4, face: 2 }),
  z2f: K_(30, -1, [-50, 20], [70, 118], [-46, -58], [52, 4], 60, { an: 1, hd: -16, hx: 4, face: 4 }),
  z3w: K_(-26, 0, [186, 214], [176, 206], [-26, -34], [30, -6], 60, { cu: -10, hd: 4, sk: .08, up: 4, face: 2 }),
  z3c: K_(58, 0, [58, 34], [66, 42], [-56, -64], [76, -30], 60, { cu: 14, hd: -34, sk: -.1, sq: 2, face: 2, an: 1 }),
  z3f: K_(52, 0, [54, 36], [62, 44], [-54, -60], [72, -26], 60, { cu: 12, hd: -30, sk: -.03, face: 4, an: 1 }),
  zUw: K_(44, -.4, [-20, 20], [-10, 34], [44, -70], [76, -44], 60, { cu: 14, hd: -30, sk: -.09, sq: 3 }),
  zUc: K_(-18, .2, [158, 172], [150, 166], [-28, -34], [30, -10], 60, { cu: -8, hd: -10, sk: .09, up: 3, face: 2 }),
  zUf: K_(-24, .2, [178, 196], [170, 188], [-24, -30], [26, -8], 60, { cu: -10, hd: -6, sk: .04, face: 4 }),
  tackle: K_(56, .9, [40, 100], [-40, 30], [-60, -92], [66, -40], 60, { cu: 6, hd: -36, face: 4 }),
  // ── 零点 ──
  l1w: K_(0, -.5, [-34, 84], [58, 116], [-8, -44], [20, -20], 92, { an: -1 }),
  l1c: K_(26, 1, [90, 90], [-34, 40], [-46, -70], [50, -4], 90, { an: -1, hd: -16, face: 4 }),
  l2w: K_(24, .9, [10, -20], [-30, 40], [-34, -60], [46, -10], -30, { an: -1, hd: -14 }),
  l2c: K_(-4, .2, [128, 138], [-40, 10], [-22, -44], [28, -6], 150, { an: -1, hd: 0, face: 4 }),
  l2f: K_(-12, 0, [152, 166], [-46, 0], [-16, -40], [22, -10], 196, { an: -1, face: 4 }),
  l3w: K_(10, -1, [-20, 60], [60, 90], [40, -80], [4, -16], -20, { an: 1, cu: 8 }),
  l3c: K_(-36, .8, [-60, -10], [44, 110], [100, 98], [-6, -14], -30, { an: 1, hd: 26, face: 4 }),
  l4w: K_(-6, -.9, [140, 188], [50, 100], [-10, -40], [16, -20], 226, { an: -1 }),
  l4c: K_(22, .9, [80, 74], [-40, 0], [-42, -62], [46, 0], 64, { an: -1, hd: -12, face: 4 }),
  l4f: K_(28, 1, [28, 4], [-50, -20], [-44, -66], [48, -2], -6, { an: -1, hd: -14, face: 4 }),
  f1: K_(26, 0, [-40, 0], [-30, 10], [40, -76], [62, -56], -20, { cu: 12, sk: -.12, hd: -16 }),
  f2: K_(-30, 0, [150, 160], [146, 160], [60, 40], [20, -20], 170, { air: 1, hy: 4, cu: -14, rot: 60, face: 2 }),
  f3: K_(-24, 0, [160, 170], [150, 164], [100, 90], [70, 50], 170, { air: 1, hy: 12, cu: -10, rot: 170, face: 2 }),
  f4: K_(10, 0, [100, 120], [90, 120], [70, -60], [80, -50], 110, { air: 1, hy: 7, cu: 14, rot: 300, face: 4 }),
  f5: K_(24, 0, [10, 50], [40, 80], [38, -58], [58, -44], 40, { cu: 12, sk: -.1, rot: 360, hd: -12 }),
  // ── 阿编 ──
  b1w: K_(-6, -.8, [-46, 66], [40, 80], [-8, -34], [18, -16], 86, { cu: 8, an: -1, sq: 1 }),
  b1c: K_(30, 1, [88, 89], [-60, -20], [-48, -60], [52, -6], 90, { an: -1, hd: -20, face: 2 }),
  b2w: K_(26, .8, [6, -30], [30, 60], [-28, -50], [40, -12], -40, { cu: 8, an: -1, hd: -14 }),
  b2c: K_(-10, -.2, [130, 142], [-20, 30], [-20, -36], [26, -2], 152, { an: -1, face: 2 }),
  b3w: K_(-28, -.4, [188, 220], [170, 206], [-30, -46], [26, -20], 236, { cu: -8, up: 3, sk: .07, face: 2 }),
  b3c: K_(54, .4, [60, 40], [62, 48], [-46, -70], [66, -26], 44, { cu: 14, hd: -30, sk: -.07, an: 1, face: 1 }),
  b3f: K_(62, .4, [40, 14], [44, 24], [-50, -90], [60, -30], 14, { cu: 16, hd: -30, an: 1, face: 1 }),
  // ── 通用 ──
  castW: K_(-8, -.8, [-50, 70], [70, 96], [-18, -36], [26, -10], 40, { an: -1, sq: 1 }),
  cast: K_(20, .9, [92, 90], [-40, -8], [-40, -54], [46, 0], 116, { an: -1, hd: -12, face: 2 }),
  castU: K_(-14, 0, [156, 170], [146, 162], [-22, -30], [24, -4], 172, { cu: -8, sk: .06, face: 2 }),
  raise: K_(-6, 0, [204, 184], [156, 172], [-20, -24], [22, 0], 180, { cu: -4, face: 4 }),
  slam: K_(50, 0, [56, 34], [64, 42], [-50, -62], [70, -26], 40, { cu: 14, hd: -28, sk: -.07, an: 1, face: 2 }),
  stompW: K_(-18, .2, [74, 126], [64, 118], [98, 6], [2, -10], 140, { an: 1, sk: .05, hd: 6, face: 4 }),
  stomp: K_(30, -.2, [20, -30], [36, -10], [30, -24], [40, -20], 10, { cu: 10, sk: -.12, sq: 3, hd: -18, face: 2 }),
  carry: K_(-6, 0, [160, 188], [152, 182], [-22, -26], [26, 2], 180, { cu: -3, sq: 1, face: 4 }),
  throwW: K_(-24, 0, [186, 212], [178, 206], [-28, -40], [34, -10], 200, { cu: -8, face: 4 }),
  throwP: K_(42, .3, [92, 78], [100, 84], [-52, -66], [60, -8], 90, { hd: -24, an: 1, face: 2 }),
  bowA: K_(-6, -.7, [90, 90], [-20, 96], [-18, -28], [26, 0], 90, { an: -1, face: 4 }),
  bowR: K_(0, -.4, [92, 92], [-60, 10], [-20, -30], [28, 0], 92, { an: -1 }),
  snapW: K_(6, .3, [60, 130], [20, 60], [-14, -24], [18, 0], 120, { sq: 1 }),
  snap: K_(-6, .5, [136, 152], [-30, 40], [-12, -18], [16, 0], 160, { hd: -4, face: 2 }),
  shout: K_(18, .2, [70, 150], [60, 140], [-26, -36], [34, 0], 150, { cu: -6, hd: -8, sk: .03, face: 2 }),
  shoutB: K_(-14, .1, [40, 120], [36, 116], [-20, -28], [24, -4], 120, { cu: 6, sq: 2 }),
  charge: K_(48, .3, [-34, 26], [-56, 4], [-56, -88], [66, -30], -20, { cu: 4, hd: -34, face: 4 }),
  // ── 受击 ──
  hHi: K_(-32, -.6, [-34, 10], [-10, 40], [-16, -40], [34, 6], 0, { cu: -14, hd: -22, face: 1, an: 1 }),
  hHi2: K_(-20, .5, [-20, 40], [30, 70], [-26, -40], [28, 0], 20, { cu: -8, hd: -14, face: 1, an: 1 }),
  hLo: K_(46, .3, [40, 4], [54, 20], [-8, -46], [40, -26], 10, { cu: 20, hd: 12, face: 1, an: 1, sq: 2 }),
  dizzy: K_(20, 0, [10, -4], [20, 6], [-14, -28], [22, -6], 6, { cu: 18, hd: 14, face: 1 }),
  fly: K_(-24, -.4, [128, 150], [104, 130], [34, 6], [58, 22], 130, { air: 1, cu: -14, hd: -16, rot: 58, face: 1 }),
  flyD: K_(-12, .3, [160, 178], [140, 164], [60, 30], [84, 40], 150, { air: 1, cu: -6, rot: 118, hy: -4, face: 1 }),
  splat: K_(14, 0, [140, 146], [160, 166], [48, 14], [66, 30], 130, { air: 1, rot: 88, gr: 1, sk: -.08, hd: 14, face: 1 }),
  down: K_(0, 0, [156, 166], [174, 180], [26, -8], [12, 4], 156, { air: 1, rot: 83, gr: 1, face: 1 }),
  up1: K_(40, .2, [-14, 4], [46, 62], [88, 12], [70, -8], 60, { air: 1, rot: 44, gr: 1, cu: 10, hd: 8, face: 1 }),
  up2: K_(44, 0, [36, 10], [50, 20], [72, -56], [34, -76], 20, { cu: 14, hd: -12, sq: 2 }),
  block: K_(-4, .2, [62, 158], [74, 164], [-26, -40], [32, -2], 164, { cu: 12, hd: 10, sq: 2, face: 4 }),
  tuck: K_(56, 0, [66, 116], [74, 124], [120, -28], [126, -20], 60, { air: 1, cu: 34, hd: 34, gr: 1, face: 3 }),
  ko: K_(44, 0, [16, 0], [30, 8], [74, -88], [64, -96], 40, { cu: 20, hd: 16, face: 1 }),
  win: K_(-10, .4, [206, 186], [-30, 66], [-14, -18], [16, 0], 186, { cu: -5, hd: -4, face: 2, sk: .03 }),
  skid: K_(-26, -.2, [40, 90], [-20, 40], [-10, -40], [52, 24], 40, { cu: 10, an: 1, sq: 2 }),
  // ── 敌人预备姿势（要一眼看懂）──
  tH: K_(-14, -1, [-70, 44], [50, 90], [-12, -30], [26, -8], 40, { hd: 4, sq: 1, face: 4, an: -1 }),
  tHc: K_(26, 1, [90, 92], [-30, 60], [-46, -64], [48, 2], 60, { an: -1, hd: -14, face: 2 }),
  tK: K_(18, -.8, [-20, 70], [50, 90], [-34, -88], [26, -16], 40, { cu: 8, face: 4, an: 1 }),
  bW: K_(-10, -.9, [-60, 40], [60, 90], [-14, -30], [22, -10], 82, { an: -1, face: 4 }),
  bC: K_(28, 1, [84, 86], [40, 90], [-48, -58], [52, 0], 86, { an: -1, hd: -14, face: 2 }),
  bSw: K_(10, -1, [-80, -110], [60, 80], [-20, -40], [34, -6], -128, { an: 1, sq: 1, face: 4 }),
  bSc: K_(26, 1, [80, 80], [-20, 40], [-46, -60], [50, 0], 78, { an: 1, hd: -14, face: 2 }),
  bSf: K_(24, 1, [130, 150], [-40, 20], [-44, -58], [48, 0], 150, { an: 1, hd: -12, face: 4 }),
  ftW: K_(-24, 0, [150, 150], [146, 146], [-20, -30], [24, -8], 60, { cu: -12, hd: 4, sk: .06, face: 2 }),
  ftC: K_(34, 0, [-50, -20], [-60, -30], [-46, -60], [54, -10], 60, { cu: -16, hd: -24, an: -1, hx: 4, face: 4 }),
  dn3w: K_(-24, -.6, [184, 216], [150, 190], [-24, -34], [30, -10], 236, { cu: -8, hd: 0, sk: .06, face: 4 }),
  dn3c: K_(48, .7, [64, 48], [40, 60], [-54, -66], [66, -18], 46, { cu: 10, hd: -26, an: 1, sk: -.06, face: 2 }),
  plant: K_(-5, .25, [66, 106], [-30, -74], [-26, -24], [30, 6], 180, { hd: 3, face: 4 }),
  point: K_(6, -.8, [-22, 112], [92, 92], [-16, -20], [20, 0], 236, { hd: -4, face: 2 }),
  g1w: K_(-14, -1, [-56, 50], [70, 80], [-16, -36], [24, -14], 88, { an: -1, hd: 6, face: 4 }),
  g1c: K_(30, 1, [90, 90], [56, 88], [-54, -60], [60, -4], 90, { an: -1, hd: -18, hx: 4, face: 2 }),
  g2w: K_(4, -1, [-70, -100], [30, 60], [-20, -34], [30, -6], -116, { sq: 1, hd: 0, face: 4 }),
  g2c: K_(24, 1, [86, 84], [-40, 10], [-48, -58], [52, 0], 80, { an: 1, hd: -14, face: 2 }),
  g2f: K_(16, 1, [130, 146], [-60, -20], [-44, -54], [48, 0], 152, { an: 1, hd: -10, face: 4 }),
  g3w: K_(-30, -.3, [186, 218], [174, 206], [-26, -40], [28, -14], 240, { cu: -10, up: 3, sk: .08, face: 2 }),
  g3c: K_(56, .5, [60, 38], [66, 48], [-58, -70], [74, -28], 36, { cu: 12, hd: -34, an: 1, sk: -.09, face: 2 }),
};
const ALIAS = { sheathe: 'sheC', airS: 'a3c', airP: 'a1c', sw1: 'm1f', sw2: 'm2f', sw3: 'm4f', thr: 'm3c', roll: 'tuck', hurt1: 'hHi', hurt2: 'hLo' };

// ── 插值 ──
const EASE = { l: u => u, i: u => u * u * u, o: u => 1 - Math.pow(1 - u, 3), s: u => u * u * (3 - 2 * u), b: u => { const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); } };
const ARR = ['A', 'B', 'L', 'R'], NUM = ['le', 'cu', 'hd', 'tw', 'w', 'rot', 'hy', 'air', 'sq', 'hx', 'up', 'sk', 'an', 'gr'];
function mixPose(a, b, t, out = {}) {
  let ra = a.rot || 0; const rb = b.rot || 0; if (ra - rb > 300) ra -= 360; else if (rb - ra > 300) ra += 360;
  for (const k of ARR) out[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t]; for (const k of NUM) out[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * t; out.rot = ra + (rb - ra) * t; out.face = t < .5 ? a.face : b.face; return out;
}
const poseRef = (n, look) => typeof n === 'object' ? n : n === 'guard' ? styleOf(look).idle : POSE[n] || POSE[ALIAS[n]] || styleOf(look).idle;
function keyAt(m, t, look, from) {
  const K = m.keys; if (t <= K[0][0]) return poseRef(K[0][1], look); let i = 0; while (i < K.length - 1 && K[i + 1][0] <= t) i++; if (i >= K.length - 1) return poseRef(K[i][1], look);
  const a = K[i], b = K[i + 1]; return mixPose(i === 0 && from ? from : poseRef(a[1], look), poseRef(b[1], look), EASE[b[2] || 'o']((t - a[0]) / (b[0] - a[0])));
}
// 动力链：腿和髋先动，躯干跟上，手最后甩出去，武器和头再晚一点点
const hold = (m, t) => { for (const h of m.hit) if (t > h.a && t < h.a + 5) return t < h.a + 2.4 ? h.a + (t - h.a) * .12 : h.a + .29 + (t - h.a - 2.4) * 1.81; return t; };
function movePose(m, t, look, from) {
  t = hold(m, t);
  const leg = keyAt(m, t + .9, look, from), bod = keyAt(m, t + .45, look, from), arm = keyAt(m, t, look, from), tip = keyAt(m, t - .3, look, from), hd = keyAt(m, t - .8, look, from);
  let xA = 1, xB = 1, xL = 1, xR = 1, str = 0; const l = m.lim; if (l && l !== 'w' && !m.vxOnly) for (const h of m.hit) { const u = t - h.a, k = u > -1.2 && u < 3.4 ? 1 - Math.abs(u - .1) / 3.4 : 0; if (k > 0) { const x = 1 + (m.sx || .3) * k; if (l === 'A') xA = x; if (l === 'B') xB = x; if (l === 'L') xL = x; if (l === 'R') xR = x; } }
  if (m.tele) { const a = m.hit[0] ? m.hit[0].a : m.ev.length ? m.ev[m.ev.length - 1][0] : 0; if (t > 4 && t < a - 3) str = (t / a) * Math.sin(t * 2.4) * 1.6; }
  return { xA, xB, xL, xR, le: bod.le + str, cu: bod.cu, tw: bod.tw, sq: bod.sq, hd: hd.hd, A: [arm.A[0], tip.A[1]], B: [arm.B[0], tip.B[1]], L: leg.L, R: leg.R, an: leg.an, hx: leg.hx, up: leg.up, w: tip.w, rot: arm.rot, hy: arm.hy, air: arm.air, sk: arm.sk, face: arm.face };
}

// ── 走 / 跑：按真实步态曲线，步幅和位移对得上，脚不打滑 ──
const curve = (T, u) => { u = ((u % 1) + 1) % 1 * T.length; const i = Math.floor(u), f = u - i, g = f * f * (3 - 2 * f); return lerp(T[i], T[(i + 1) % T.length], g); };
const WT = [27, 18, 6, -8, -20, -23, -2, 20], WF = [3, 13, 7, 4, 10, 34, 56, 28], RT = [36, 20, -4, -26, -30, -4, 34, 50], RF = [14, 32, 24, 14, 46, 98, 112, 62];
const STRIDE = { walk: 52, run: 88 };
function walkPose(u, run, look = 'lie') {
  const S = styleOf(look), I = S.idle, a = curve(run ? RT : WT, u), b = curve(run ? RT : WT, u + .5), fa = curve(run ? RF : WF, u), fb = curve(run ? RF : WF, u + .5), h = S.heavy ? 1.12 : 1, ar = run ? 1 : S.arms;
  const swA = run ? [-a * 1.3 - 4, -a * 1.3 + 90] : [-a * 1.05, -a * .85 + 22], swB = run ? [-b * 1.3 - 4, -b * 1.3 + 94] : [-b * 1.05, -b * .85 + 26], armed = S.armed || (LOOK[look] && LOOK[look].weapon), carry = run && S.carry;
  const A = armed && !run ? [I.A[0] - a * .3, I.A[1] - a * .25] : [lerp(I.A[0] - a * .25, swA[0], ar), lerp(I.A[1] - a * .2, swA[1], ar)], B = [lerp(I.B[0] - b * .25, swB[0], ar), lerp(I.B[1] - b * .2, swB[1], ar)];
  const bob = Math.cos(u * TAU * 2);
  return mkP({ le: run ? 27 : I.le + 3, cu: run ? 4 : I.cu, hd: run ? -16 : I.hd + bob * 1.4, tw: (a / 46) * (run ? -.75 : -.45), A: carry ? [I.A[0] - a * .12, I.A[1] - a * .1] : run && armed ? [-34 - a * .3, -50 - a * .2] : A, B: S.carry ? [I.B[0] - a * .12, I.B[1] - a * .1] : B, L: [a * h, (a - fa) * 1], R: [b * h, (b - fb) * 1], w: armed ? (run && !carry ? -78 - a * .15 : I.w - a * .12) : 40, up: run ? Math.max(0, Math.sin(u * TAU * 2 + 2.2)) * 4.2 : 0, sq: run ? (bob > .4 ? 1.4 : 0) : bob * .5, sk: run ? -bob * .018 : 0, face: 0 });
}
function idlePose(t, look = 'lie', seed = 0) {
  const S = styleOf(look), I = S.idle, a = (t + seed * 31) * S.sp, s = Math.sin(a), c = Math.sin(a - .7), d = Math.sin(a * .5 + 1), hop = S.hop ? Math.max(0, Math.sin(a)) * S.hop : 0, blink = (t + seed * 53) % 190 < 7;
  return mkP({ ...I, le: I.le + c * 1.3, cu: I.cu + s * 1.6, hd: I.hd - c * 1.8, tw: I.tw + d * .06, A: [I.A[0] + c * 2.6, I.A[1] + s * 4.5], B: [I.B[0] - c * 2.6, I.B[1] - s * 4.5], L: [I.L[0] - s * (S.hop ? 3 : 1), I.L[1] - s * (S.hop ? 5 : 1.4)], R: [I.R[0] + s * (S.hop ? 3 : 1), I.R[1] - s * (S.hop ? 4 : 1)], w: I.w + c * 3, up: hop, sq: .9 - s * .9, sk: s * .012, face: blink ? 3 : 0 });
}

const breathe = (p, t) => { const s = Math.sin(t * .09), c = Math.sin(t * .09 - .7); return Object.assign({}, p, { le: p.le + c * 1.1, cu: (p.cu || 0) + s * 1.5, hd: (p.hd || 0) - c * 1.4, A: [p.A[0] + c * 1.6, p.A[1] + s * 2.4], B: [p.B[0] - c * 1.6, p.B[1] - s * 2.4], sk: (p.sk || 0) + s * .01 }); };
// ── 根据状态给出“应该摆的姿势” ──
function poseOf(e, dt = 0) {
  const d = e.d, look = e.arm ? armLook(e) : d.look, now = (typeof G !== 'undefined' && G ? G.tick : 0) + dt, t = (e.t || 0) + dt;
  if (LOOK[d.look].ball) return ballPose(e, t);
  switch (e.st) {
    case 'free': {
      const r = e.r, p = e.moving ? walkPose(r ? r.gait : e.walk * .16, e.running, look) : idlePose(now, look, e.id || 0);
      if (e.hold) return Object.assign(p, { A: POSE.carry.A, B: POSE.carry.B, le: -5, cu: -3, tw: 0, hd: -4, face: 4 }); return p;
    }
    case 'air': { const v = e.vy; return v > 3 ? mixPose(POSE.jumpU, POSE.jumpA, clamp((7 - v) / 4, 0, 1)) : v > -2 ? mixPose(POSE.jumpA, POSE.jumpD, clamp((3 - v) / 5, 0, 1)) : mixPose(POSE.jumpD, Object.assign({}, POSE.jumpD, { L: [-14, -30], R: [26, 4], sk: .08 }), clamp((-2 - v) / 5, 0, 1)); }
    case 'move': return movePose(M[e.mv], e.mt + dt, look, e.r && e.r.mvFrom);
    case 'roll': { const u = clamp(t / 18, 0, 1), b = u < .16 ? mixPose(POSE.jumpS, POSE.tuck, u / .16) : u > .82 ? mixPose(POSE.tuck, POSE.landS, (u - .82) / .18) : Object.assign({}, POSE.tuck); b.rot = -360 * EASE.s(u); b.gr = u > .82 ? 1 - (u - .82) / .18 : 1; if (u > .82) b.air = 1 - (u - .82) / .18; return b; }
    case 'block': return t < 5 ? mixPose(styleOf(look).idle, POSE.block, EASE.o(Math.min(1, t / 3))) : Object.assign({}, POSE.block, { sq: 2 + Math.sin(now * .3) * .3 });
    case 'hurt': {
      if (e.broken > 0 && e.hst > 60) { const s = Math.sin(t * .13); return Object.assign({}, POSE.dizzy, { le: 18 + s * 12, hd: 14 - s * 12, tw: s * .4, A: [10 + s * 14, -4 + s * 20], B: [20 - s * 14, 6 - s * 20] }); }
      const u = clamp(t / Math.max(8, e.hst || 16), 0, 1), X = e.hurtAlt ? POSE.hLo : POSE.hHi; return u < .16 ? mixPose(e.hurtAlt ? POSE.hHi2 : POSE.hLo, X, .6 + u * 2.5) : mixPose(X, styleOf(look).idle, EASE.s(clamp((u - .3) / .7, 0, 1)));
    }
    case 'fly': { const v = e.vy || 0, u = clamp((5 - v) / 11, 0, 1), f = Math.sin(now * .7) * 9, p = mixPose(POSE.fly, POSE.flyD, u); p.rot = lerp(24, e.slammed ? 150 : 112, u); p.A = [p.A[0] + f, p.A[1] + f * 1.6]; p.B = [p.B[0] - f, p.B[1] - f * 1.4]; p.L = [p.L[0] - f * .6, p.L[1] - f]; p.sk = clamp(Math.abs(v) * .008, 0, .1); p.gr = 0; p.fl = e.y; return p; }
    case 'thrown': return Object.assign({}, POSE.fly, { rot: (t * 26) % 360, fl: e.y });
    case 'held': { const f = Math.sin(t * .9) * 16; return Object.assign({}, POSE.down, { hy: -16, gr: 0, rot: 88 + f * .3, A: [146 + f, 116 + f], B: [166 - f, 146 - f], L: [8 + f, 2 + f], R: [22 - f, -14 - f] }); }
    case 'down': case 'dead': return t < 5 ? mixPose(POSE.splat, POSE.down, EASE.o(t / 5)) : POSE.down;
    case 'up': return t < 7 ? mixPose(POSE.down, POSE.up1, EASE.s(t / 7)) : t < 11 ? mixPose(POSE.up1, POSE.up2, EASE.s((t - 7) / 4)) : mixPose(POSE.up2, styleOf(look).idle, EASE.s(clamp((t - 11) / 4, 0, 1)));
    case 'ko': { const s = Math.sin(t * .06); return Object.assign({}, POSE.ko, { le: 44 + s * 3, hd: 16 + s * 4 }); }
    case 'script': return e.sp === 'spin' ? Object.assign({}, POSE.tuck, { rot: -(now * 40) % 360 }) : e.sp === 'guard' ? idlePose(now, look) : breathe(poseRef(e.sp || 'guard', look), now);
  }
  return styleOf(look).idle;
}
function ballPose(e, t) {
  const m = e.st === 'move' ? e.mv : '', now = G ? G.tick : 0, lx = 0, blink = now % 170 < 7; let sk = Math.sin(now * .07) * .03, rot = 0, face = 0, up = 0;
  if (e.st === 'free' && e.moving) { sk = Math.sin(e.walk * 1.4) * .07; up = Math.max(0, Math.sin(e.walk * 1.4)) * 3; }
  if (e.y > 4) sk = clamp(.06 + Math.abs(e.vy || 0) * .012, 0, .2);
  if (m === 'perRec') { sk = -.34 * Math.exp(-e.mt * .09) * Math.cos(e.mt * .45); face = e.mt < 60 ? 5 : 0; } else if (m === 'perRoll') { face = 1; if (e.mt < 34) sk = -.05 - e.mt * .004 + Math.sin(e.mt * 1.3) * .03; else rot = -(e.mt - 34) * 17; } else if (m === 'perSlam') { face = 4; if (e.mt < 22) sk = -.012 * e.mt; } else if (m === 'dotHop') { face = 4; if (e.mt < 14) sk = -.02 * e.mt; } else if (m) face = 2; else if (e.broken > 0) { face = 5; sk = Math.sin(t * .25) * .06; } else if (e.st === 'hurt') face = 1;
  let tail = 0; if (e.st === 'beg') { const E = G.end || {}; face = E.kind === 'true' ? 0 : 5; sk = -.04 + Math.sin(now * .04) * .02; if (E.kind === 'true') { const u = clamp((E.k - 60) / 50, 0, 1); tail = EASE.b(u) * (u > 0 ? 1 : 0); sk = Math.sin(E.k * .16) * .05; } } if (e.flash > 0) sk -= .08;
  return mkP({ sk, rot, up, lx, blink, face, tail });
}

// ── 每帧推进一次“看得见的身体”：过渡融合、步态、拖影、布料 ──
const CLOTH_G = .42;
function stepAnim(e) {
  const r = e.r || (e.r = { pose: null, st: '', mv: '', seq: -1, bl: 1, gait: (e.id % 7) / 7, px: e.x, pz: e.z, trail: [], ch: null }), dist = Math.hypot(e.x - r.px, (e.z - r.pz) * 1.2); r.cl = lerp(r.cl || 0, clamp((e.x - r.px) * e.face * 1.6, -7, 7), .2); r.px = e.x; r.pz = e.z;
  if (r.pose && r.pose.arm && !e.arm) r.pose = armOff(r.pose);
  if (e.stop > 0 && r.pose) { r.trail.forEach(q => q.a++); stepChains(e, r, .25); return; }
  if (e.st === 'free' && e.moving) r.gait += Math.min(dist, 9) / (e.running ? STRIDE.run : STRIDE.walk) / (LOOK[e.d.look].s || 1) * sgn((e.x - (r.lx ?? e.x)) * e.face || 1); r.lx = e.x;
  if (G && G.tstop > 0 && e.team === 1 && r.pose && e.st !== 'script') return;
  const key = e.st + (e.st === 'move' ? e.seq : '') + (e.sp || '') + (e.moving ? (e.running ? 'r' : 'w') : ''); if (key !== r.key) { r.from = r.pose || null; r.bt = 0; r.bn = BLEND(r.st, e.st, e); r.mvFrom = e.st === 'move' && r.pose ? r.pose : null; if (r.st === 'air' && e.st === 'free') r.land = 7; r.key = key; r.st = e.st; }
  let p = poseOf(e); if (r.from && r.bt < r.bn && e.st !== 'move') { p = mixPose(unwrap(r.from, p), p, EASE.s((r.bt + 1) / (r.bn + 1))); } r.bt++;
  if (r.land > 0) { r.land--; if (e.st === 'free') p = mixPose(p, POSE.landS, r.land / 7 * (e.moving ? .5 : .9)); }
  if (LOOK[e.d.look].ball && G) { const v = nearest(e, 900, { any: 1 }); if (v) p.lx = clamp((v.x - e.x) * e.face / 60, -1.5, 1.5); }
  r.pose = e.arm ? armTag(e, r, p) : p; trailStep(e, r); stepChains(e, r, 1);
}
const BLEND = (a, b, e) => b === 'hurt' ? 1 : b === 'fly' ? 3 : b === 'move' ? 0 : b === 'air' ? 4 : b === 'down' || b === 'dead' ? 1 : b === 'roll' ? 2 : b === 'script' ? 8 : 6;
const unwrap = (a, b) => { if (Math.abs((a.rot || 0) - (b.rot || 0)) < 181 && Math.abs(a.w - b.w) < 200) return a; const q = Object.assign({}, a); while (q.rot - b.rot > 180) q.rot -= 360; while (q.rot - b.rot < -180) q.rot += 360; while (q.w - b.w > 180) q.w -= 360; while (q.w - b.w < -180) q.w += 360; return q; };

// 拖影：真的沿着武器 / 拳脚划过的路径，而不是贴一张刀光
function limbOf(m, h, look) { if (m.lim) return m.lim; if (LOOK[look].weapon && (h.fx === 'slash' || m.wtr)) return 'w'; return 'auto'; }
function trailStep(e, r) {
  for (const q of r.trail) q.a++; while (r.trail.length && r.trail[0].a > 7) r.trail.shift(); if (e.st !== 'move' || LOOK[e.d.look].ball) return;
  const m = M[e.mv]; for (const h of m.hit) if (e.mt >= h.a - 1 && e.mt <= Math.min(h.b, h.a + 6) + 1) {
    const lim = limbOf(m, h, e.d.look), sc = e.sc || 1, N = lim === 'w' ? 8 : 5; for (let i = N - 1; i >= 0; i--) {
      const P = movePose(m, Math.max(0, e.mt - i / N), e.arm ? armLook(e) : e.d.look, r.mvFrom); if (e.arm && m.arm) P.arm = armKeyOf(e); const O = solve(e.d.look, P, sc).O; let a, b; if (lim === 'w') { const u = P.arm ? .7 : .5, v = P.arm ? 1.12 : 1; a = [lerp(O.haA[0], O.tip[0], u), lerp(O.haA[1], O.tip[1], u)]; b = [lerp(O.haA[0], O.tip[0], v), lerp(O.haA[1], O.tip[1], v)]; } else { let n = lim; if (lim === 'auto') { n = 'A'; let far = -1e9; for (const [k, v] of [['A', O.haA], ['B', O.haB], ['L', O.fL], ['R', O.fR]]) { const q = v[0] - Math.abs(v[1] + 34) * .2; if (q > far) { far = q; n = k; } } r.lim = n; } b = { A: O.haA, B: O.haB, L: O.fL, R: O.fR }[n]; const c = { A: O.elA, B: O.elB, L: O.kL, R: O.kR }[n]; a = [lerp(c[0], b[0], .58), lerp(c[1], b[1], .58)]; b = [b[0] + (b[0] - c[0]) * .2, b[1] + (b[1] - c[1]) * .2]; }
      r.trail.push({ a: i / N, ax: e.x + a[0] * e.face, ay: a[1] - e.y, bx: e.x + b[0] * e.face, by: b[1] - e.y, z: e.z, s: e.seq, c: h.tc || (e.d.c && e.team === 0 ? e.d.c : '#ffd9a0'), d: e.def === 'man' ? '#1b1826' : e.d.c && e.team === 0 ? shade(e.d.c, .5) : '#8a4a3a', big: h.big, w: lim === 'w' });
    } break;
  }
}
function triFill(c, x0, y0, x1, y1, x2, y2) {
  const ya = Math.ceil(Math.min(y0, y1, y2)), yb = Math.floor(Math.max(y0, y1, y2)); for (let y = ya; y <= yb; y++) { let a = 1e9, b = -1e9; for (const [p, q, u, v] of [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]]) { if ((q <= y && v >= y) || (v <= y && q >= y)) { if (q === v) { a = Math.min(a, p, u); b = Math.max(b, p, u); } else { const x = p + (u - p) * (y - q) / (v - q); if (x < a) a = x; if (x > b) b = x; } } } if (b >= a) c.fillRect(Math.round(a), y, Math.max(1, Math.round(b) - Math.round(a) + 1), 1); }
}
function drawTrail(c, e) {
  const T = e.r && e.r.trail; if (!T || T.length < 2) return; const life = 6.5;
  for (const [k, col, in0, al] of [[0, 1, .06, .85], [1, 0, .4, 1], [2, '#ffffff', .76, 1]]) for (let i = 1; i < T.length; i++) {
    const p = T[i - 1], q = T[i]; if (p.s !== q.s) continue; const u = q.a / life; if (u >= 1) continue; const cut = k === 2 ? u * 2.6 : k === 1 ? u * 1.5 : u * 1.05; if (cut >= 1) continue; const m = lerp(in0, 1, cut * .8), n = lerp(in0, 1, Math.min(1, cut * .8 + .1)), Z = FY + q.z;
    c.globalAlpha = al; c.fillStyle = col === 1 ? q.d : col || q.c; const X = v => v - G.cam, P = (t, z) => [X(lerp(t.ax, t.bx, z)), Z + lerp(t.ay, t.by, z)], a = P(p, n), b = P(p, 1), g = P(q, m), h = P(q, 1); triFill(c, ...a, ...b, ...h); triFill(c, ...a, ...h, ...g);
  }
  c.globalAlpha = 1;
}

// 布料 / 头发：真的在算物理，跟着人甩
function stepChains(e, r, k) {
  const C = LOOK[e.d.look].chains; if (!C || !r.pose) return; const O = solve(e.d.look, r.pose, e.sc || 1).O, s = CH * (LOOK[e.d.look].s || 1) * (e.sc || 1);
  if (!r.ch) r.ch = C.map(() => null); C.forEach((q, i) => {
    const b = q.at === 'head' ? O.hd : q.at === 'hip' ? O.hip : O.chest, rot = (r.pose.rot || 0) * RAD, ox = q.off[0] * s, oy = q.off[1] * s, x = e.x + (b[0] + ox * Math.cos(rot) + oy * Math.sin(rot)) * e.face, y = FY + e.z - e.y + b[1] - ox * Math.sin(rot) + oy * Math.cos(rot); let P = r.ch[i];
    if (!P || Math.abs(P[0].x - x) + Math.abs(P[0].y - y) > 90) P = r.ch[i] = Array.from({ length: q.n }, (_, j) => ({ x: x - e.face * j * q.len * s * .7, y: y + j * q.len * s * .6, ox: x - e.face * j * q.len * s * .7, oy: y + j * q.len * s * .6 }));
    P[0].x = x; P[0].y = y; const wind = (G && G.world.wind || .12) * (1 + Math.sin(G.tick * .05 + e.id) * .8), g = (q.g ?? 1) * CLOTH_G, fl = FY + e.z - 1;
    for (let j = 1; j < P.length; j++) { const n = P[j], vx = (n.x - n.ox) * .9, vy = (n.y - n.oy) * .9; n.ox = n.x; n.oy = n.y; n.x += (vx - wind * (1 + j * .18) + Math.sin(G.tick * .16 + j * 1.1 + e.id) * .07) * k; n.y += (vy + g) * k; if (n.y > fl) n.y = fl; }
    for (let it = 0; it < 3; it++) for (let j = 1; j < P.length; j++) { const a = P[j - 1], n = P[j], dx = n.x - a.x, dy = n.y - a.y, d = Math.hypot(dx, dy) || .01, L = q.len * s, f = (d - L) / d; if (j === 1) { n.x -= dx * f; n.y -= dy * f; } else { n.x -= dx * f * .6; n.y -= dy * f * .6; a.x += dx * f * .4; a.y += dy * f * .4; } }
    const back = (P[1].x - P[0].x) * e.face; if (q.back && back > 1) P[1].x -= back * e.face * .6; // 别穿到脸前面
  });
}
function drawChains(c, e, front, tint) {
  const C = LOOK[e.d.look].chains, r = e.r; if (!C || !r || !r.ch || (!V3.off && BODY[e.d.look])) return; /* 新画法里飘带已经并进人物 */ const env = ENV[G.world.id] || ENV.none, s = CH * (LOOK[e.d.look].s || 1) * (e.sc || 1);
  C.forEach((q, i) => {
    const P = r.ch[i]; if (!P || !!q.front !== !!front) return; const w = j => Math.max(1, lerp(q.r0, q.r1, j / (P.length - 1)) * s * 2), pts = P.map(p => [p.x - G.cam, p.y]), n = pts.length;
    const base = tint || relCol(q.c, env), dk = tint || relCol(shade(q.c, .68), env), hi = tint || relCol(q.h || q.c, env), ol = tint || '#1a1022'; if (0) { softChain(c, pts, w, base, dk, hi, ol, q.hair); return; }
    for (let j = 1; j < n; j++) pxLine(c, ...pts[j - 1], ...pts[j], w(j - 1) + 2, w(j) + 2, ol); for (let j = 1; j < n; j++) pxLine(c, ...pts[j - 1], ...pts[j], w(j - 1), w(j), j % 2 && q.fold !== 0 ? dk : base); for (let j = 1; j < n - 1; j++) pxLine(c, pts[j - 1][0], pts[j - 1][1] - w(j) * .3, pts[j][0], pts[j][1] - w(j) * .3, Math.max(1, w(j) * .4), 1, hi);
  });
}
