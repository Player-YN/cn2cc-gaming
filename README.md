# CN2CC Gaming

免费、开源的小游戏合集。打开网页就能玩，不用注册，没有广告。

**在线玩：<https://games.cn2cc.com>**

## 游戏

### 未完待续，（To Be Continued）

![标题画面](docs/tbc-title.png)

原创横版像素格斗。四个主角来自不同的宇宙，从放学路上打到最后一页。

- 电脑和手机能一起联机：开个房间，把六位号码发给朋友
- 每个角色有自己的连招、技能和大招，两个人还有合体技
- 地上的扫帚、折凳、篮球能捡起来打，也能扔
- 人物、场景、特效、声音全部由代码生成

| 电脑、安卓 | 苹果手机 |
|---|---|
| [在线玩](https://games.cn2cc.com/tbc/)，或者[下载一个文件](https://github.com/Player-YN/cn2cc-gaming/releases/download/to-be-continued-v0.1/to-be-continued.html)双击打开 | [在线玩](https://games.cn2cc.com/tbc/)，再“添加到主屏幕” |

还在开发中，欢迎提意见。[操作说明](to-be-continued/README.md)

| | |
|---|---|
| ![放学路上](docs/tbc-school.png) | ![水墨世界](docs/tbc-ink.png) |

## 目录

- `to-be-continued/`：《未完待续，》的全部源码。纯 JavaScript，没有依赖，双击 `index.html` 就能运行
- `site/`：把游戏打包成网站和单个文件的脚本，还有联机用的房间服务（Cloudflare Workers）

以后每个新游戏放在自己的文件夹里。

## 开发

```sh
# 自动测试（Node 22 以上）
node to-be-continued/test/sim.test.mjs
node to-be-continued/test/net.test.mjs
node to-be-continued/test/arms.test.mjs

# 打包（还需要 Python，以及 pip install fonttools brotli）
node site/build.mjs                          # 网站 → site/public/
node site/single.mjs to-be-continued.html    # 单个 HTML 文件
```

要部署成自己的网站，先把 `site/wrangler.jsonc` 里的域名和 `to-be-continued/js/net.js` 里的 `SITE` 换成你自己的。

## 许可

代码和画面用 [MIT](LICENSE) 许可，随便改、随便用。中文像素字体是 [Fusion Pixel](https://github.com/TakWolf/fusion-pixel-font)，按 [OFL](to-be-continued/assets/pixel-font-OFL.txt) 许可。

---

**English:** CN2CC Gaming is a small collection of free, open-source browser games. *To Be Continued* is an original pixel-art beat 'em up with cross-play between desktop and mobile: open a room and share the six-digit code. [Play online](https://games.cn2cc.com/tbc/) or [download a single HTML file](https://github.com/Player-YN/cn2cc-gaming/releases/download/to-be-continued-v0.1/to-be-continued.html). The in-game text is in Chinese.
