// 演出画面的耗时：登场、翻页、对白、教学卡、过关章、三选一。用法：node test/perf-show.mjs
import { launch } from './browser.mjs';
const b = await launch();
const r = await b.ev(`(() => { window.__hold = 1; UI.scr = 'help'; const out = [];
 const run = (name, make, n) => { FX = []; newGame({ seed: 4, diff: 1, players: [{ char: 'lie', bot: 1 }, { char: 'man', bot: 1 }] }); G.talk = []; make(); const T = []; for (let i = 0; i < n; i++) { tick([0, 0]); if (!G.pick) stepFx(); const t = performance.now(); mx.setTransform(S, 0, 0, S, 0, 0); renderGame(); mx.getImageData(0, 0, 1, 1); if (i > 4) T.push(performance.now() - t); } T.sort((a, b) => a - b); out.push(name + '  平均 ' + (T.reduce((a, b) => a + b) / T.length).toFixed(1) + 'ms  95% ' + T[T.length * .95 | 0].toFixed(1) + 'ms  最慢 ' + T[T.length - 1].toFixed(1) + 'ms'); };
 const boss = d => () => { const e = spawn(d, 1, G.cam + 670, 44, {}); G.phase = 'hold'; G.pt = -9999; G.intro = { t: 0, T: 156, id: e.id, x0: e.x }; };
 for (const d of ['dean', 'gen', 'stick', 'period']) run('登场 ' + d, boss(d), 150);
 run('翻页', () => fadeTo('ink'), 158); run('对白', () => { G.phase = 'hold'; G.pt = -9999; talk(['man', '这山是我八岁画的。我没跑，是没人接着往下写了。'], ['dean', '他那张假条，我批了八年。']); }, 120);
 run('教学', () => { G.tut = 1; startTut(); }, 150); run('过关章', () => { G.phase = 'clear'; G.sec = 2; G.cam = 1280; G.pt = 90; G.stampT = 1; }, 125); run('三选一', () => { G.phase = 'hold'; G.pt = -9999; openPick(); G.slots[0].human = 1; }, 90);
 return out.join('\\n'); })()`);
console.log(r); console.log(b.errs.length ? 'ERRORS ' + b.errs.slice(0, 4).join('\n') : 'ok'); await b.close(); process.exit(b.errs.length ? 1 : 0);
