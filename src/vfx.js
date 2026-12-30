// Efectos: impactos, ondas de aire, chispas, polvo, elementos y ambiente. Partículas en CPU, dibujadas con instancias.
import { ELEMENTS } from './data.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), PI2 = Math.PI * 2;
export const CELL = { DROP: 6, GLOW: 7, SPARK: 8, RING: 9, SMOKE: 10, BRUSH: 11, SWOOSH: 12, CRACK: 13, LEAF: 14, FLAME: 15 };
export const MAXP = 1400;
const WARM = [1, .93, .80], DUST = [.80, .72, .62];
export function makeAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff';
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, cell = (i, fn) => { g.save(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); g.beginPath(); g.rect(-126, -126, 252, 252); g.clip(); g.beginPath(); fn(); g.restore(); };
  const circ = (x, y, q) => { g.beginPath(); g.arc(x, y, q, 0, PI2); g.fill(); };
  const soft = (q, a = 1, p = .5) => { const s = g.createRadialGradient(0, 0, 0, 0, 0, q); s.addColorStop(0, `rgba(255,255,255,${a})`); s.addColorStop(p, `rgba(255,255,255,${a * .35})`); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(-128, -128, 256, 256); g.fillStyle = '#fff'; };
  cell(6, () => { g.shadowColor = '#fff'; g.shadowBlur = 8; g.beginPath(); g.ellipse(0, 0, 84, 62, 0, 0, PI2); g.fill(); });
  cell(7, () => soft(124, 1, .35));
  cell(8, () => { soft(70, .9, .3); for (let k = 0; k < 9; k++) { const a = k / 9 * PI2 + r() * .4, L = 60 + r() * 62; g.beginPath(); g.moveTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a + 1.57) * 7, Math.sin(a + 1.57) * 7); g.lineTo(Math.cos(a - 1.57) * 7, Math.sin(a - 1.57) * 7); g.fill(); } });
  cell(9, () => { const s = g.createRadialGradient(0, 0, 78, 0, 0, 122); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(.72, 'rgba(255,255,255,.9)'); s.addColorStop(.85, 'rgba(255,255,255,1)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(-128, -128, 256, 256); });
  cell(10, () => { for (let k = 0; k < 26; k++) { const a = r() * PI2, q = r() * 62; g.save(); g.translate(Math.cos(a) * q, Math.sin(a) * q); g.globalAlpha = .28; soft(34 + r() * 26, 1, .5); g.restore(); } });
  cell(11, () => { g.lineCap = 'round'; for (let k = 0; k < 34; k++) { const y = -46 + k * 2.8 + r() * 3, x0 = -116 + r() * 26 + Math.abs(y) * .3, x1 = 118 - r() * 46 - Math.abs(y) * .5; g.globalAlpha = .55 + r() * .45; g.lineWidth = 2.5 + r() * 3; g.beginPath(); g.moveTo(x0, y * .8); g.quadraticCurveTo(0, y - 12, x1, y * .7); g.stroke(); } });
  cell(12, () => { for (let k = 0; k < 24; k++) { g.globalAlpha = .12 + k / 26; g.lineWidth = 4; g.beginPath(); g.arc(-20, 10, 66 + k * 1.9, -1.45 + k * .012, 1.15 - (24 - k) * .05); g.stroke(); } });
  cell(13, () => { g.lineCap = 'round'; for (let k = 0; k < 9; k++) { let a = k / 9 * PI2 + r() * .5, x = 0, y = 0, w = 9; for (let j = 0; j < 5; j++) { const nx = x + Math.cos(a) * 23, ny = y + Math.sin(a) * 23; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += rr(-.5, .5); w *= .62; } } });
  cell(14, () => { g.beginPath(); g.moveTo(-100, 0); g.quadraticCurveTo(0, -62, 100, 0); g.quadraticCurveTo(0, 62, -100, 0); g.fill(); });
  cell(15, () => { for (let k = 0; k < 44; k++) { const q = k / 44, w = Math.sin(q * 5 + 1) * 16 * q; g.save(); g.translate(w + (r() - .5) * 54 * (1 - q), 62 - q * 150); g.globalAlpha = .20 * (1 - q * .7); soft(48 * (1 - q * .75), 1, .45); g.restore(); } });   // llama difusa
  return c;
}
export class VFX {
  constructor() { this.p = []; this.decals = []; this.lights = []; this.q = 1; this.lens = []; this.reset(); }
  reset() { this.p = []; this.decals = []; this.lights = []; this.shocks = []; this.flash = 0; this.lines = 0; this.lineC = [1, 1, 1]; this.ca = 0; this.rad = 0; this.dark = 0; this.darkT = 0; this.acc = [1, .8, .6]; this.center = [.5, .5]; }
  add(o) { if (this.p.length > MAXP - 260) return; this.p.push({ x: 0, y: 1, z: .3, vx: 0, vy: 0, vz: 0, g: 0, dr: 0, life: .5, t: 0, s: .2, s1: null, asp: 1, rot: R() * PI2, vr: 0, cell: 7, mode: 0, add: 1, gloss: 0, c: [1, 1, 1], a: 1, ...o }); }
  light(x, y, z, c, i, life) { this.lights.push({ x, y, z, c, i, life, t: 0 }); if (this.lights.length > 8) this.lights.shift(); }
  decal(x, z, s, c, cell = null, wall = 0, y = 0) { this.decals.push({ x, y: wall ? y : .012 + (this.decals.length % 24) * .0004, z, s: 0, S: s, c, rot: wall ? 0 : R() * PI2, cell: cell ?? CELL.CRACK, wall, t: 0 }); if (this.decals.length > 46) this.decals.shift(); }
  // ── Impacto físico: chispa, aire desplazado, polvo y escombro. Nunca usa el color del luchador ──
  impact(x, y, dir, lv, k = 1) {
    this.star(x, y, [.24, .36, .52][lv] * k, WARM, [.07, .09, .11][lv]);
    this.sparks(x, y, dir, [1, .80, .52], [4, 9, 18][lv] * k, [5, 7, 10][lv]);
    for (let i = 0, n = [2, 4, 8][lv] * k * this.q; i < n; i++) this.add({ x: x + rr(-.06, .06), y: y + rr(-.08, .08), z: rr(.05, .3), vx: dir * rr(.4, 2.6) * (.6 + lv * .3), vy: rr(-.5, .9), dr: 4.5, life: rr(.22, .5), s: rr(.06, .11), s1: rr(.2, .36) * (.8 + lv * .25), cell: 10, add: 0, c: DUST, a: .14, vr: rr(-1.5, 1.5) });
    this.shock(x, y, [.45, .75, 1.35][lv] * k, [.007, .014, .026][lv]); this.light(x, y, .7, WARM, [.6, 1.1, 1.9][lv] * k, .16);
  }
  // Onda de aire: el postproceso refracta la imagen (no pinta nada)
  shock(x, y, s, amt, life = .30) { this.shocks.push({ x, y, s, amt, life, t: 0 }); if (this.shocks.length > 3) this.shocks.shift(); }
  debris(x, n = 8, v = 1) { for (let i = 0; i < n * this.q; i++) this.add({ x: x + rr(-.25, .25), y: .05, z: rr(-.3, .5), vx: rr(-2.2, 2.2) * v, vy: rr(1.2, 3.8) * v, vz: rr(-.6, .8), g: 9.8, dr: .5, life: 1.1, s: rr(.012, .032), asp: .9, cell: 14, add: 0, c: R() < .5 ? [.40, .29, .20] : [.55, .43, .32], vr: rr(-14, 14) }); }
  sparks(x, y, dir, c, n, v = 6) { for (let i = 0; i < n * this.q; i++) { const a = rr(-1.4, 1.4); this.add({ x, y, z: .35, vx: Math.cos(a) * dir * rr(.4, 1) * v, vy: Math.sin(a) * rr(.4, 1) * v, vz: rr(-1, 2), g: 6, dr: 3, life: rr(.14, .36), s: rr(.014, .03), cell: 7, c, stretch: 2.4, a: 1.6 }); } }
  star(x, y, s, c, l = .13) { this.add({ x, y, z: .42, s: s * .5, s1: s, life: l, cell: 8, c, a: .6 }); this.add({ x, y, z: .4, s: s * .6, s1: s, life: l * 1.4, cell: 7, c, a: .16 }); }
  ring(x, y, s, c, l = .28, mode = 0) { this.add({ x, y, z: .3, s: s * .2, s1: s, life: l, cell: 9, c, a: .55, mode }); }
  dust(x, n = 6, v = 1, c = [.72, .55, .40]) { for (let i = 0; i < n * this.q; i++) this.add({ x: x + rr(-.2, .2), y: rr(.03, .14), z: rr(-.2, .4), vx: rr(-1, 1) * v, vy: rr(.1, .6) * v, vz: rr(-.3, .5), dr: 2.6, life: rr(.4, .9), s: rr(.10, .18), s1: rr(.3, .5), cell: 10, add: 0, c, a: .34, vr: rr(-1, 1) }); }
  swoosh(f, m, el) { const E = m.k || m.sup ? ELEMENTS[el] : { l: [.96, .95, .92] }, F = f.dir, k = f.k, kick = m.pose === 11 || m.pose === 10 || m.pose === 6, low = m.pose === 10; const s = [.42, .58, .85][m.lv] * k * (kick ? 1.2 : 1);
    if (kick || m.up) this.add({ x: f.x + F * .38 * k, y: f.y + (low ? .25 : m.up ? 1.35 : 1.05) * k, z: .22, s, s1: s * 1.12, asp: F, rot: F * (m.up ? .9 : low ? -.9 : .15), life: .17, cell: 12, c: E.l, a: [.12, .20, .30][m.lv], mode: 2, flat: low }); }
  // Emisión por elemento (proyectiles y auras)
  elem(el, x, y, r, n, vx = 0, back = 0) {
    const E = ELEMENTS[el]; for (let i = 0; i < n; i++) { if (R() > this.q) continue; const o = { x: x + rr(-r, r), y: y + rr(-r, r), z: back ? rr(-.5, -.15) : rr(-.1, .35), vx: vx + rr(-.5, .5), vy: rr(-.2, .6), life: rr(.18, .42), c: R() < .6 ? E.a : E.b };
      if (el === 'fire' || el === 'earth') Object.assign(o, back && R() < .7 ? { cell: 7, s: rr(.010, .022), vy: rr(.8, 2.4), vx: rr(-.6, .6), life: rr(.4, .9), a: 1.5 } : { cell: 15, s: rr(.14, .30) * (.6 + r), s1: .04, vy: rr(.6, 2), rot: rr(-.4, .4), a: back ? .28 : .6 });
      else if (el === 'bolt' || el === 'storm') Object.assign(o, { cell: 8, s: rr(.10, .28) * (.6 + r), life: rr(.05, .14), a: .8, c: E.l });
      else if (el === 'water') Object.assign(o, R() < .5 ? { cell: 7, s: rr(.010, .024), g: 5, vy: rr(.4, 2.2), stretch: 1, life: .45, a: 1.2, c: E.l } : { cell: 10, s: rr(.08, .16), s1: rr(.2, .32) * (.6 + r), life: rr(.2, .4), a: .5, c: E.l });
      else if (el === 'jade' || el === 'wind') Object.assign(o, { cell: R() < .4 ? 14 : 12, s: rr(.05, .22) * (.7 + r), vr: rr(6, 14), a: .7 });
      else Object.assign(o, back ? { cell: 7, s: rr(.012, .026), vy: rr(.8, 2.2), life: rr(.4, .9), a: 1.5, c: E.l } : { cell: 7, s: rr(.08, .2), s1: .01, a: .9 });
      this.add(o); } }
  update(dt, amb, time, real = dt) {
    for (const p of this.p) {
      p.t += dt; const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
      if (p.g && p.y < .02) { p.t = 9; }
    }
    this.p = this.p.filter(p => p.t < p.life);
    for (const d of this.decals) { d.t += dt; d.s = d.S * Math.min(1, d.t * 14); }
    this.decals = this.decals.filter(d => d.t < (d.wall ? 12 : 26));
    for (const s of this.shocks) s.t += dt; this.shocks = this.shocks.filter(s => s.t < s.life);
    for (const l of this.lights) l.t += dt; this.lights = this.lights.filter(l => l.t < l.life);
    const dec = r => Math.pow(r, dt); const rl = r => Math.pow(r, real); this.flash *= rl(1e-7); this.lines *= this.linesHold ? 1 : rl(.0008); this.ca *= rl(.0008); this.rad *= rl(.00002); this.dark += (this.darkT - this.dark) * (1 - dec(this.darkT ? 1e-6 : .002));
    // ambiente del escenario
    const n = this.p.length < 700 ? this.q : 0;
    if (amb && R() < dt * 16 * n) {
      if (amb === 'dust') this.add({ x: rr(-7, 7), y: rr(.1, 3), z: rr(-3, 2.6), vx: rr(.1, .5), vy: rr(-.05, .12), life: rr(3, 6), s: rr(.008, .022), cell: 7, c: [1, .86, .6], a: .7, soft: 1 });
      if (amb === 'leaf') this.add({ x: rr(-6, 6), y: rr(2.4, 4), z: rr(-3, 2.4), vx: rr(-.5, .3), vy: rr(-.5, -.25), life: 6, s: rr(.03, .06), asp: .5, cell: 14, add: 0, c: R() < .6 ? [.45, .62, .18] : [.80, .60, .20], vr: rr(-3, 3), a: .9, soft: 1 });
      if (amb === 'ember') this.add({ x: rr(-6, 6), y: rr(0, 1), z: rr(-3, 2.4), vx: rr(-.2, .5), vy: rr(.3, .9), life: rr(2, 4), s: rr(.010, .024), cell: 7, c: [1, .45, .12], a: 1.6, soft: 1 });
    }
  }
  // Empaqueta en buffers: [pos+?, color, tamaño, meta]
  pack(buf, list) {
    let i = 0; for (const p of list) { if (i >= MAXP) break; const o = i * 16;
      if (p.S != null) { const f = Math.min(1, ((p.wall ? 12 : 26) - p.t) / 3); buf.set([p.x, p.y, p.z, 0, ...p.c, .55 * f, p.s, p.s, p.rot, 0, p.cell, p.wall ? (p.face ? 3 : 2) : 1, 0, 0], o); i++; continue; }
      const q = p.t / p.life, s = p.s1 == null ? p.s : p.s + (p.s1 - p.s) * (1 - (1 - q) * (1 - q)); let sx = s, sy = s * p.asp, rot = p.rot;
      if (p.cell === 12 && p.mode === 2) { sx = s * p.asp; sy = s; if (p.flat) sy *= .6; }
      if (p.stretch) { const v = Math.hypot(p.vx, p.vy); sx = s * (1 + v * .42 * p.stretch); sy = s * .8; rot = Math.atan2(p.vy, p.vx); }
      const al = p.a * (p.soft ? Math.min(1, q * 5) * Math.min(1, (1 - q) * 3) : p.gloss ? Math.min(1, (1 - q) * 4) : 1 - q * q);
      buf.set([p.x, p.y, p.z, 0, ...p.c, al, sx, sy, rot, 0, p.cell, p.mode, p.add, p.gloss], o); i++; }
    return i;
  }
}
