# 未完待续，（试玩版）

网页版：<https://games.cn2cc.com/tbc/>，电脑和手机点开就能玩。

下载版：下载 [to-be-continued.html](https://github.com/Player-YN/cn2cc-gaming/releases/download/to-be-continued-v0.1/to-be-continued.html)，双击就能玩（Chrome / Edge）。从源码玩就双击 `index.html`。不用安装；一个人玩不需要网络。

## 和朋友联机

1. 一个玩网页版、一个玩下载版也能连。连不上时，先看看下载版是不是旧的。
2. 一个人点“和朋友联机”→“开个房间”，把六位号码发给朋友。
3. 朋友点“和朋友联机”→“输入号码”。
4. 各自选好人，都点“好了”就开打。

朋友掉线了可以让电脑先替他打；他从“回到刚才的房间”进来，会接上原来那一局。

## 按键

| 动作 | 1P | 2P（同一键盘） | 手柄 |
|---|---|---|---|
| 移动（双击方向 = 跑） | WASD | 方向键 | 左摇杆 |
| 攻击 | J | 小键盘 1 或 `,` | X |
| 跳 | K 或空格 | 小键盘 2 或 `.` | A |
| 技能（配合 ↑ ↓ 是不同的招） | L | 小键盘 3 或 `/` | Y |
| 大招 | U | 小键盘 4 或 `;` | RB |
| 格挡；方向 + 格挡 = 翻滚 | I | 小键盘 5 或 `'` | B |
| 合体技（默契条满） | O | 小键盘 6 或右 Shift | LB |

手机：左边摇杆（推到底是跑），右边的按钮和键盘一样是 J K L U I O；J 往上划 = 挑空，往下划 = 扔东西，L 往上 / 往下划 = 另外两招。菜单都可以直接点。

Esc 暂停（里面有出招表），M 静音。

## 连招基础

- `J J J J` 收尾打飞；`↑+J` 挑空 → `K` 跳 → `J J` 空中连打 → `↓+J` 砸地。
- 技能可以接在普攻后面。
- 敌人闪红光就是要出手，这时按 `I` 弹反。
- 大块头头上有蓝色架势条，打空就“破防”，之后才能击飞和抓取。
- 地上有扫帚、折凳、篮球这些东西：空手的角色（阿裂、铁柱）走到旁边按 `J` 捡起来，`↓+J` 扔出去；自带武器的角色能把它打飞。

## 目录

- `js/moves.js`：所有招式、角色、敌人、强化的数据，改数值就改这里
- `js/sim.js` `js/ai.js` `js/stage.js`：战斗、AI、关卡
- `js/arms.js` `js/armsart.js`：捡起来能打、能扔的东西；加一件只要各加一行
- `js/net.js` `js/lobby.js`：联机的连线部分、开房和掉线的界面
- `js/touch.js`：鼠标点击和手机触屏
- `js/cast.js` `js/foes.js` `js/anim.js` `js/bg.js` `js/fx.js` `js/render.js` `js/paper.js`：画面，全部由代码绘制
- `js/audio.js`：音效和音乐，全部实时合成
- `test/sim.test.mjs` `test/net.test.mjs`：自动测试，`node test/sim.test.mjs`

游戏代码和画面用 MIT 许可（见 `LICENSE`），随便改、随便用。中文像素字体为 Fusion Pixel，另按 OFL 许可（见 `assets/pixel-font-OFL.txt`）。

游戏里藏了入口，请自己找。
