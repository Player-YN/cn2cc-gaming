'use strict';
// ───────── 声音：全部实时合成，没有任何音频文件 ─────────
const Snd = {
  ac: null, bus: null, mbus: null, noise: null, cur: '', step: 0, next: 0, last: {}, timer: 0,
  unlock() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC(), comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    this.master = ac.createGain(); this.master.gain.value = Save.d.mute ? 0 : .8; this.master.connect(comp);
    this.bus = ac.createGain(); this.bus.gain.value = .55; this.bus.connect(this.master); this.mbus = ac.createGain(); this.mbus.gain.value = .2; this.mbus.connect(this.master);
    const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    this.next = ac.currentTime + .1; this.timer = setInterval(() => this.seq(), 40);
  },
  mute() { Save.put({ mute: !Save.d.mute }); if (this.master) this.master.gain.value = Save.d.mute ? 0 : .8; },
  tone(f0, f1, dur, type = 'square', vol = .3, at = 0, bus) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(bus || this.bus); o.start(t); o.stop(t + dur + .02);
  },
  nz(dur, freq, q = 1, vol = .4, at = 0, type = 'bandpass', f1, bus) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(bus || this.bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  },
  music(n) { if (this.cur !== n) { this.cur = n; this.step = 0; } },
  seq() {
    const ac = this.ac, S = SONGS[this.cur]; if (!ac || !S) { if (ac) this.next = ac.currentTime + .05; return; }
    if (this.next < ac.currentTime - .3) this.next = ac.currentTime + .05;
    while (this.next < ac.currentTime + .16) { const at = this.next - ac.currentTime; this.play(S, this.step, at); this.step++; this.next += 60 / S.bpm / 4; }
  },
  play(S, i, at) {
    const N = n => 440 * Math.pow(2, (n - 69) / 12), bar = Math.floor(i / 16), s = i % 16, ch = S.ch[bar % S.ch.length], m = this.mbus;
    if (S.bass && S.bass[s]) { const n = N(ch[0] - 24 + (S.bass[s] - 1)); this.tone(n, n, .2, 'triangle', .9, at, m); }
    if (S.arp && s % S.arp === 0) { const n = N(ch[(i / S.arp) % ch.length | 0] + (S.oct || 0)); this.tone(n, n, S.len || .12, S.type || 'square', .16, at, m); }
    const mel = S.mel && S.mel[bar % S.mel.length]; if (mel && mel[s]) { const n = N(mel[s]); this.tone(n, n * (S.bend || 1), S.ml || .24, S.mt || 'square', .3, at, m); }
    if (S.dr) { const k = S.dr[s]; if (k & 1) { this.tone(140, 40, .14, 'sine', 1.3, at, m); } if (k & 2) this.nz(.12, 1800, .7, .8, at, 'bandpass', 900, m); if (k & 4) this.nz(.04, 8000, .8, .4, at, 'highpass', 0, m); }
  },
};
const _ = 0, SONGS = {
  title: { bpm: 96, ch: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]], arp: 2, len: .3, type: 'triangle', mel: [[76, _, _, 79, _, _, 83, _, _, _, 79, _, 76, _, _, _], [72, _, _, 76, _, _, 79, _, _, _, _, _, 74, _, 72, _], [69, _, _, 72, _, _, 76, _, _, _, 72, _, 69, _, _, _], [71, _, _, 74, _, _, 77, _, 74, _, 71, _, _, _, _, _]], ml: .4, mt: 'triangle' },
  school: { bpm: 142, ch: [[60, 64, 67, 72], [67, 71, 74, 79], [57, 60, 64, 69], [65, 69, 72, 77]], arp: 2, bass: [1, _, _, 1, _, _, 1, _, 1, _, _, 1, _, _, 8, _], dr: [5, _, 4, _, 6, _, 4, _, 5, 1, 4, _, 6, _, 4, 4], mel: [[79, _, 76, _, 79, _, _, 84, _, _, 83, _, 79, _, _, _], [74, _, 71, _, 74, _, _, 79, _, _, 78, _, 74, _, _, _], [76, _, 72, _, 76, _, _, 81, _, _, 79, _, 76, _, 72, _], [77, _, 76, _, 74, _, 72, _, 74, _, _, _, 71, _, 74, _]], ml: .16 },
  ink: { bpm: 104, ch: [[57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [52, 57, 59, 64]], arp: 4, len: .5, type: 'triangle', bass: [1, _, _, _, _, _, 1, _, _, _, 1, _, _, _, _, _], dr: [1, _, _, 4, _, _, 1, _, 2, _, _, 4, 1, _, _, 4], mel: [[76, _, _, 74, 72, _, 69, _, _, _, 72, _, 74, _, _, _], [74, _, _, 72, 69, _, 67, _, _, _, _, _, 69, _, 72, _], [72, _, _, 69, 67, _, 65, _, _, _, 69, _, 72, _, _, _], [71, _, 69, _, 64, _, _, _, 69, _, _, _, _, _, _, _]], ml: .5, mt: 'sawtooth', bend: .985 },
  boss: { bpm: 164, ch: [[52, 55, 59, 64], [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62]], arp: 1, len: .07, oct: 12, bass: [1, _, 1, 1, _, 1, 1, _, 1, _, 1, 1, _, 1, 8, 7], dr: [5, _, 4, _, 6, _, 4, 1, 5, _, 5, _, 6, _, 4, 2], mel: [[76, _, _, _, 79, _, 78, _, 76, _, _, _, 71, _, _, _], [76, _, _, _, 83, _, 81, _, 79, _, 78, _, 76, _, _, _], [72, _, _, _, 76, _, 79, _, 84, _, _, _, 83, _, 79, _], [81, _, 78, _, 74, _, 78, _, 81, _, _, _, 78, _, 75, _]], ml: .2, mt: 'sawtooth' },
  zero: { bpm: 80, ch: [[48, 54, 60, 66], [47, 53, 59, 65]], arp: 3, len: .06, oct: 24, type: 'square', dr: [_, _, _, 4, _, _, _, _, _, _, 2, _, _, _, _, _], bass: [1, _, _, _, _, _, _, _, _, _, _, _, _, _, 2, _] },
  quiet: { bpm: 72, ch: [[60, 64, 67, 71], [53, 57, 60, 64]], arp: 4, len: .9, type: 'sine', mel: [[_, _, _, _, 79, _, _, _, 76, _, _, _, _, _, _, _], [_, _, _, _, 77, _, _, _, 72, _, _, _, _, _, _, _]], ml: .9, mt: 'triangle' },
};
const SFX = {
  swing: s => s.nz(.09, 1200, 1.2, .22, 0, 'bandpass', 3200), swingB: s => s.nz(.16, 700, 1, .34, 0, 'bandpass', 2600),
  hit: s => { s.nz(.07, 1600, .7, .6, 0, 'lowpass', 300); s.tone(210, 70, .09, 'square', .28); }, hitB: s => { s.nz(.16, 2200, .5, .8, 0, 'lowpass', 160); s.tone(170, 38, .2, 'sine', .9); s.tone(320, 60, .1, 'square', .25); },
  cut: s => { s.nz(.1, 5200, 2, .5, 0, 'bandpass', 1800); s.tone(900, 240, .07, 'sawtooth', .16); }, slash: s => s.nz(.2, 6500, 2, .5, 0, 'bandpass', 900), wave: s => { s.nz(.28, 800, 1.4, .45, 0, 'bandpass', 4200); s.tone(300, 700, .16, 'triangle', .2); },
  slam: s => { s.tone(110, 28, .4, 'sine', 1.1); s.nz(.3, 900, .4, .7, 0, 'lowpass', 80); }, boom: s => { s.tone(90, 24, .55, 'sine', 1.2); s.nz(.5, 2600, .3, .8, 0, 'lowpass', 70); }, thud: s => s.tone(90, 40, .1, 'sine', .5), crash: s => { s.nz(.25, 3000, .6, .5); s.tone(200, 50, .14, 'square', .2); },
  portal: s => { s.tone(220, 880, .16, 'triangle', .35); s.tone(330, 1320, .18, 'sine', .25, .03); }, rift: s => { s.tone(500, 60, .6, 'sawtooth', .22); s.nz(.6, 300, 3, .4, 0, 'bandpass', 90); }, jump: s => s.tone(240, 520, .1, 'square', .13), roll: s => s.nz(.14, 500, 1, .26, 0, 'bandpass', 1500),
  block: s => { s.tone(420, 300, .06, 'square', .25); s.nz(.05, 3000, 2, .3); }, parry: s => { s.tone(1500, 2100, .22, 'triangle', .5); s.tone(2250, 3100, .3, 'sine', .35, .02); s.nz(.08, 7000, 1, .4); }, break: s => { s.nz(.35, 5000, .8, .7, 0, 'highpass', 900); s.tone(700, 90, .3, 'sawtooth', .35); },
  train: s => { for (const i of [0, .22]) { s.tone(880, 880, .16, 'square', .24, i); s.tone(660, 660, .16, 'square', .2, i); } s.nz(1.4, 300, .6, .9, .2, 'lowpass', 900); }, rumble: s => s.nz(.9, 120, .7, 1, 0, 'lowpass', 300), grab: s => s.tone(140, 260, .1, 'square', .25), throw: s => { s.nz(.2, 600, 1, .5, 0, 'bandpass', 2400); s.tone(180, 420, .14, 'triangle', .3); },
  sheathe: s => { s.nz(.12, 7000, 4, .35, 0, 'bandpass', 3500); s.tone(2600, 2500, .5, 'sine', .22, .1); }, ink: s => { s.nz(.22, 700, 1, .7, 0, 'lowpass', 160); s.tone(300, 90, .16, 'sine', .4); }, paper: s => s.nz(.13, 4200, 1.4, .3, 0, 'bandpass', 2400), clock: s => { for (let i = 0; i < 4; i++) s.tone(i % 2 ? 900 : 1300, i % 2 ? 880 : 1280, .04, 'square', .22, i * .09); },
  save: s => [660, 880, 1320].forEach((f, i) => s.tone(f, f, .09, 'square', .2, i * .06)), load: s => [1320, 880, 660, 1320].forEach((f, i) => s.tone(f, f, .08, 'square', .22, i * .05)), stop: s => { s.tone(1200, 40, .7, 'sawtooth', .35); s.nz(.5, 4000, .5, .3, 0, 'lowpass', 60); }, resume: s => { s.tone(60, 900, .25, 'sawtooth', .3); s.nz(.2, 200, .5, .5, .1, 'lowpass', 4000); }, tick: s => s.tone(1700, 1600, .03, 'square', .14),
  shout: s => { s.tone(320, 520, .1, 'sawtooth', .3); s.tone(480, 260, .22, 'sawtooth', .3, .1); }, convert: s => [523, 659, 784, 1046].forEach((f, i) => s.tone(f, f, .14, 'triangle', .35, i * .07)), bell: s => { for (let i = 0; i < 8; i++) s.tone(1500, 1450, .06, 'square', .2, i * .07); }, puff: s => s.nz(.2, 900, .8, .5, 0, 'lowpass', 200), pop: s => s.tone(300, 800, .07, 'sine', .4), erase: s => { for (let i = 0; i < 4; i++) s.nz(.09, 1800 + i * 300, 2, .4, i * .1); }, charge: s => s.tone(80, 420, .5, 'sawtooth', .22), tele: s => s.tone(1100, 1400, .05, 'triangle', .13),
  ult: s => { s.tone(110, 880, .45, 'sawtooth', .35); s.nz(.5, 400, .8, .5, 0, 'bandpass', 5000); s.tone(1320, 1320, .4, 'triangle', .35, .4); }, team: s => { [392, 523, 659, 784, 1046].forEach((f, i) => { s.tone(f, f, .3, 'square', .2, i * .07); s.tone(f / 2, f / 2, .3, 'triangle', .4, i * .07); }); s.nz(.7, 500, .7, .5, 0, 'bandpass', 6000); }, ready: s => [784, 1046, 1568].forEach((f, i) => s.tone(f, f, .16, 'triangle', .35, i * .08)),
  kill: s => { s.tone(500, 60, .22, 'square', .22); s.nz(.14, 1200, .6, .4, 0, 'lowpass', 200); }, last: s => { s.tone(80, 30, .8, 'sine', 1.2); s.nz(.7, 3000, .4, .6, 0, 'lowpass', 90); }, ko: s => { s.tone(400, 60, .5, 'sawtooth', .4); }, revive: s => [440, 554, 659, 880].forEach((f, i) => s.tone(f, f, .14, 'triangle', .35, i * .07)), over: s => [392, 370, 349, 262].forEach((f, i) => s.tone(f, f * .98, .34, 'square', .25, i * .28)),
  eat: s => [520, 700, 940].forEach((f, i) => s.tone(f, f, .06, 'square', .2, i * .05)), go: s => [880, 1175].forEach((f, i) => s.tone(f, f, .1, 'square', .22, i * .1)), boss: s => { s.tone(65, 60, 1.1, 'sawtooth', .5); s.tone(98, 92, 1.1, 'sawtooth', .35); s.nz(.9, 200, .6, .6, 0, 'lowpass', 60); }, pick: s => [523, 784, 1046, 1318].forEach((f, i) => s.tone(f, f, .18, 'triangle', .3, i * .08)), unlock: s => [523, 659, 784, 1046, 1318].forEach((f, i) => s.tone(f, f, .22, 'square', .2, i * .08)), ui: s => s.tone(660, 760, .05, 'square', .2), ok: s => { s.tone(660, 660, .06, 'square', .22); s.tone(990, 990, .12, 'square', .22, .06); }, no: s => s.tone(170, 130, .12, 'square', .22), crack: s => { s.nz(.12, 2600, 1, .7); s.nz(.2, 700, 1, .5, .06); },
};
function snd(n) {
  if (!Snd.ac || Save.d.mute || !SFX[n]) return; const t = Snd.ac.currentTime; if (t - (Snd.last[n] || -1) < .035) return; Snd.last[n] = t; SFX[n](Snd);
}
