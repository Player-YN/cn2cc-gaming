'use strict';
// ───────── 让网页用起来像手机 App ─────────
// 和游戏内容无关，整个文件可以原样拿给别的网页游戏用。配套样式写在 index.html 开头的 <style> 里。
// 用法：Shell.init({ back, hide, show })
//   back()  按了手机的返回：处理掉了就返回 true，返回 false 表示真的要退出
//   hide() / show()  切到后台 / 切回来
const Shell = {
  ios: false, android: false, app: false, ask: null, armed: false, h: {},
  init(h = {}) {
    this.h = h; const n = navigator, w = window, d = document, stop = (t, f) => w.addEventListener(t, f, { passive: false, capture: true });
    this.ios = /iP(hone|ad|od)/.test(n.userAgent) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1); this.android = /Android|HarmonyOS|OpenHarmony/i.test(n.userAgent);
    this.app = n.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches); // 是不是从桌面图标打开的
    // 真要打字、点链接的地方不拦
    const free = e => e.target && e.target.closest && e.target.closest('input,textarea,select,a,button,[data-free]'), no = e => { if (!free(e) && e.cancelable) e.preventDefault(); };
    stop('touchstart', no); stop('touchmove', no);                                   // 橡皮筋回弹、下拉刷新、长按放大镜、侧滑
    for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) stop(t, no); // 双指缩放、双击放大（iPhone 会无视网页里写的“禁止缩放”）
    stop('selectstart', no); stop('dragstart', no);                                  // 选中文字、拖走图片
    stop('contextmenu', e => { if (e.pointerType !== 'mouse') no(e); });             // 长按弹菜单；电脑右键不管
    // 转屏后手机要过一会儿才报对尺寸，多量两次
    const again = () => [120, 400].forEach(t => setTimeout(() => w.dispatchEvent(new Event('resize')), t)); w.addEventListener('orientationchange', again); if (this.ios && w.visualViewport) w.visualViewport.addEventListener('resize', again);
    // 切后台：有的手机只发其中一个信号，都听着，但只处理一次
    let away = false; const go = v => { if (v === away) return; away = v; const f = v ? this.h.hide : this.h.show; if (f) f(); };
    d.addEventListener('visibilitychange', () => go(d.hidden)); w.addEventListener('pagehide', () => go(true)); w.addEventListener('pageshow', () => go(d.hidden));
    // 安卓的返回：先问游戏要不要处理，不会一碰就退出
    w.addEventListener('popstate', () => { if (!this.armed) return; this.armed = false; if (!(this.h.back && this.h.back())) history.back(); });
    w.addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.ask = e; }); w.addEventListener('appinstalled', () => { this.ask = null; this.app = true; });
  },
  // 每次手指抬起时调一下：有些事浏览器只许在用户点过之后做
  touched() {
    if (this.android && !this.armed) { this.armed = true; history.pushState({ shell: 1 }, ''); }
    if (this.app && !this.kept && navigator.storage && navigator.storage.persist) { this.kept = true; navigator.storage.persist().catch(() => {}); } // 请系统别清掉存档
  },
  // 能不能“放到桌面”：'ask' 可以直接弹系统的安装框；'tip' 只能教他怎么点；'' 不用管
  canInstall() { return this.app || !/^https?:$/.test(location.protocol) ? '' : this.ask ? 'ask' : this.ios ? 'tip' : ''; },
  async install() { const q = this.ask; if (!q) return; this.ask = null; q.prompt(); try { await q.userChoice; } catch (e) { /* 他关掉了 */ } },
};
