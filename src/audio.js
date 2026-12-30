// Audio: golpes sintetizados (WebAudio) + tu música original
export class Sound {
  constructor(url) { this.url = url; this.mv = .7; this.sv = .9; this.m = new Audio(); this.m.loop = true; this.track = ''; this.on = false; }
  unlock() {
    if (!this.ac) { try { const A = window.AudioContext || window.webkitAudioContext; this.ac = new A(); const c = this.ac.createDynamicsCompressor(); this.bus = this.ac.createGain(); this.bus.connect(c).connect(this.ac.destination); this.nz = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate); const d = this.nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      fetch(this.url('assets/music/super.mp3')).then(r => r.arrayBuffer()).then(b => this.ac.decodeAudioData(b)).then(b => this.sup = b).catch(() => {}); } catch (e) { return; } }
    this.ac.resume(); this.on = true; this.vol(); if (this.track) this.m.play().catch(() => {});
  }
  vol(m = this.mv, s = this.sv) { this.mv = m; this.sv = s; this.m.volume = Math.min(1, m * .62 * (this.duck ? .35 : 1)); if (this.bus) this.bus.gain.value = s * 1.1; }
  music(n) { if (n === this.track) { if (this.on && this.m.paused && n) this.m.play().catch(() => {}); return; } this.track = n; this.m.pause(); if (!n) return; this.m.src = this.url('assets/music/' + n + '.mp3'); this.vol(); if (this.on) this.m.play().catch(() => {}); }
  osc(f, f2, d, v, type = 'sine', w = 0) { if (!this.on || !this.sv) return; const t = this.ac.currentTime + w, o = this.ac.createOscillator(), a = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(this.bus); o.start(t); o.stop(t + d); }
  hiss(type, f, f2, d, v, w = 0) { if (!this.on || !this.sv) return; const t = this.ac.currentTime + w, o = this.ac.createBufferSource(), q = this.ac.createBiquadFilter(), a = this.ac.createGain(); o.buffer = this.nz; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(.001, t); a.gain.exponentialRampToValueAtTime(v, t + Math.min(.012, d / 4)); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(q).connect(a).connect(this.bus); o.start(t, Math.random() * .4, d + .05); }
  hit(lv) { const r = .9 + Math.random() * .2, big = lv > 1; this.osc((big ? 170 : 210 + (1 - lv) * 50) * r, 38, [.13, .2, .36][lv], [.7, .9, 1.1][lv]); this.hiss('lowpass', [4600, 4000, 3200][lv], 200, [.08, .12, .24][lv], .9); this.hiss('highpass', 2500, 4000, .04, .6); if (big) { this.hiss('bandpass', 1400, 300, .3, .6, .015); this.osc(60, 28, .55, .9, 'sine', .02); this.hiss('bandpass', 900, 380, .22, .5, .05); } }
  block() { const r = .9 + Math.random() * .2; this.osc(900 * r, 500, .07, .3, 'square'); this.osc(180, 90, .12, .6, 'triangle'); this.hiss('bandpass', 2600, 1200, .08, .5); }
  whoosh(lv) { this.hiss('bandpass', [900, 600, 300][lv], [3200, 2600, 1700][lv], [.09, .13, .22][lv], [.14, .2, .34][lv]); }
  parry(p) { this.osc(p ? 1760 : 1320, p ? 1750 : 900, p ? .8 : .22, .3, 'triangle'); this.osc(p ? 2637 : 1980, p ? 2630 : 1400, p ? .6 : .14, .16); this.hiss('highpass', 5000, 8000, .12, .4); if (p) this.osc(80, 30, .5, .8); }
  splash(k = 1) { this.hiss('lowpass', 1500, 260, .28 * k, .7); this.osc(320, 70, .16, .35); }
  splat() { this.hit(2); this.splash(1.6); this.osc(48, 24, .8, 1.1); this.hiss('lowpass', 700, 90, .6, .9, .02); }
  impact() { this.osc(70, 210, .42, .55, 'sawtooth'); this.hiss('bandpass', 240, 1900, .42, .5); }
  rush() { this.hiss('bandpass', 500, 4200, .3, .45); this.osc(260, 900, .16, .15, 'triangle'); }
  super() { if (!this.on) return; if (this.sup) { const s = this.ac.createBufferSource(); s.buffer = this.sup; s.connect(this.bus); s.start(); } this.osc(55, 220, .7, .4, 'sawtooth'); this.hiss('bandpass', 200, 3000, .7, .4); }
  drum(k = 1) { this.osc(130, 40, .5, 1 * k); this.hiss('lowpass', 900, 100, .3, .5 * k); }
  ui(f = 620) { this.osc(f, f * .7, .07, .16, 'triangle'); this.hiss('highpass', 3000, 5000, .03, .12); }
}
