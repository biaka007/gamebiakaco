// ─────────────────────────────────────────────────────────────
// MUNDO: simulación determinista a 60 Hz. No sabe nada de gráficos;
// emite eventos (this.events) que consumen render, audio y HUD.
// ─────────────────────────────────────────────────────────────
import { Fighter } from './fighter.js';
import { BAR, WALL, MAX_GAP, SCALING, MOVES } from './data.js';

const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
export const CINE_LEN = 210;                     // duración de la cinemática de SA3
const CINE_HITS = [[62, .12], [74, .12], [86, .12], [98, .14], [150, .5]];

export class World {
  constructor(a, b, opt = {}) {
    this.f = [new Fighter(a, 0), new Fighter(b, 1)]; this.opt = opt; this.events = [];
    this.round = 1; this.newRound();
  }
  other(f) { return this.f[f === this.f[0] ? 1 : 0]; }
  ev(type, f, d) { this.events.push({ type, f, d }); }
  newRound() {
    this.f.forEach((f, i) => f.reset(i)); this.projs = []; this.time = 99 * 60; this.hitstop = 0; this.freeze = 0; this.cine = null; this.throw = null;
    this.phase = 'intro'; this.pt = 0; this.frame = 0; this.winner = -1;
  }
  superStart(f, lv) { this.freeze = lv === 3 ? 62 : lv === 2 ? 50 : 40; this.freezeBy = f; this.freezeLen = this.freeze; f.flash = 8; this.ev('super', f, { lv }); }

  step(i0, i1) {
    this.frame++; this.f[0].input(i0); this.f[1].input(i1);
    if (this.freeze > 0 || this.hitstop > 0) for (const f of this.f) if (f.flash > 0) f.flash--;
    if (this.freeze > 0) { this.freeze--; return; }
    if (this.hitstop > 0) { this.hitstop--; return; }
    this.pt++;
    if (this.phase === 'intro' && this.pt >= 150) { this.phase = 'fight'; this.pt = 0; this.ev('fight'); }
    if (this.cine) return this.cineTick();
    const [a, b] = this.f;
    if (this.phase === 'fight' && !this.opt.training && --this.time <= 0) this.endRound(a.hp / a.maxHp > b.hp / b.maxHp ? 0 : a.hp / a.maxHp < b.hp / b.maxHp ? 1 : 2, 'time');
    if (this.throw) this.throw.tick();
    a.update(this); b.update(this);
    this.separate(); this.projectiles();
    this.contacts(a, b); this.contacts(b, a);
    if (this.phase === 'over' && this.pt === 70) { const w = this.f[this.winner]; if (w && w.free) w.set('win'); }
  }
  separate() {
    const [a, b] = this.f, solid = f => !f.is('thrown', 'cine') && !(f.state === 'knock');
    const mn = .30 * (a.k + b.k);
    if (solid(a) && solid(b) && Math.abs(a.y - b.y) < 1.15) {
      let dx = b.x - a.x; if (Math.abs(dx) < mn) { const s = dx === 0 ? (a.dir > 0 ? 1 : -1) : Math.sign(dx), p = (mn - Math.abs(dx)) / 2; a.x -= s * p; b.x += s * p; }
    }
    const mid = (a.x + b.x) / 2;
    for (const f of this.f) {
      const o = this.other(f);
      const G = this.maxGap || MAX_GAP; if (Math.abs(f.x - o.x) > G) f.x = mid + Math.sign(f.x - mid) * G / 2;
      const lim = WALL;
      if (Math.abs(f.x) > lim) {
        const over = Math.abs(f.x) - lim, s = Math.sign(f.x); f.x = s * lim;
        if (f.splatting) { f.splatting = 0; f.y = Math.max(f.y, .25); f.vy = 0; f.vx = 0; f.set('splat'); f.stun = f.burnout ? 96 : 72; f.dir = -s; f.y = 0; this.hitstop = 14; this.ev('wallsplat', f, { side: s }); }
        else if (f.is('hitstun', 'blockstun', 'air') && over > 0 && !this.projHit) o.x -= s * Math.min(over, .07);
        if (solid(o) && solid(f) && Math.abs(o.x - f.x) < mn && Math.abs(a.y - b.y) < 1.15) o.x = f.x - s * mn;
      }
    }
  }
  spawnProj(f, m) {
    const p = m.proj, low = p.low;
    this.projs.push({ owner: f, m, x: f.x + f.dir * .75 * f.k, y: low ? .28 : p.big ? .95 * f.k : 1.02 * f.k, dir: f.dir, v: p.v, hits: p.hits, r: p.big ? .75 : low ? .34 : .27, t: 0, cd: 0, el: f.r.el });
    this.ev('proj', f, { m });
  }
  projectiles() {
    for (const p of this.projs) {
      p.t++; if (p.cd > 0) { p.cd--; if (p.m.proj.big) p.x += p.dir * p.v * .12; } else p.x += p.dir * p.v;
      if (Math.abs(p.x) > WALL + 1.6 || p.t > 150) p.dead = 1;
      if (p.dead) continue;
      const box = { x0: p.x - p.r, x1: p.x + p.r, y0: p.y - p.r, y1: p.y + p.r }, o = this.other(p.owner);
      for (const q of this.projs) if (q !== p && !q.dead && q.owner !== p.owner && Math.abs(q.x - p.x) < q.r + p.r && !q.cd && !p.cd) { q.hits--; p.hits--; q.cd = p.cd = 4; this.ev('clash', p.owner, { x: (p.x + q.x) / 2, y: p.y }); if (q.hits <= 0) q.dead = 1; if (p.hits <= 0) p.dead = 1; }
      if (!p.cd && !p.dead && o.hurtboxes().some(h => hit(box, h))) {
        const n = p.m.proj.hits, last = p.hits <= 1;
        this.resolve(p.owner, o, { ...p.m, dmg: p.m.dmg / n, kd: last ? p.m.kd : 0, hit: last ? p.m.hit : 14 }, { x: (p.x + o.x) / 2, y: p.y, proj: p, last });
        p.hits--; p.cd = 5; if (p.hits <= 0) p.dead = 1;
      }
    }
    this.projs = this.projs.filter(p => !p.dead);
  }
  contacts(a, d) {
    const m = a.move, hb = a.hitbox(); if (!hb) return;
    const n = m.hits || 1; if (a.hitN >= n || (a.hitN && a.t - a.lastHit < (m.gap || 99))) return;
    if (m.throw) {
      const ok = !d.air && !d.is('hitstun', 'blockstun', 'prejump', 'air', 'knock', 'getup', 'crumple', 'splat', 'thrown', 'cine') && d.inv <= 0;
      if (ok && Math.abs(d.x - a.x) < .30 * (a.k + d.k) + .28 && (d.x - a.x) * a.dir > 0) { a.hitN = 1; this.doThrow(a, d); }
      return;
    }
    const hurt = d.hurtboxes().find(h => hit(hb, h)); if (!hurt) return;
    if (d.is('air', 'splat', 'crumple') && d.juggle >= (m.sup ? 9 : 5)) return;
    a.hitN++; a.lastHit = a.t; const last = a.hitN >= n;
    const x = a.dir > 0 ? Math.min(hb.x1, (hurt.x0 + hurt.x1) / 2) : Math.max(hb.x0, (hurt.x0 + hurt.x1) / 2);
    this.resolve(a, d, n > 1 ? { ...m, dmg: m.dmg / n, kd: last ? m.kd : 0, hit: last ? m.hit : 0, multi: !last } : m, { x, y: Math.max(hurt.y0, Math.min(hurt.y1, (hb.y0 + hb.y1) / 2)), last });
  }

  // ── Resolución de impacto: parry → armadura → bloqueo → golpe ─
  resolve(a, d, m, c) {
    const remain = c.proj ? 0 : Math.max(0, m.s + m.a + m.r - a.t), stop = m.sup ? 9 : [8, 10, 13][m.lv];
    const live = this.phase === 'fight';
    if (!c.proj) { a.contact = 1; a.contactT = a.t; }
    a.whiff = false;
    if (d.state === 'parry') {
      const perfect = d.t <= 4; d.drive = Math.min(6 * BAR, d.drive + (perfect ? .8 : .5) * BAR); d.parried = true;
      this.hitstop = perfect ? 26 : stop; if (!c.proj) { a.vx = -a.dir * .06; if (perfect) { a.contact = 0; a.c0 = 1; a.t = Math.min(a.t, m.s + 1); } }
      if (perfect) { d.set('idle'); d.inv = 6; }
      return this.ev('parry', d, { ...c, perfect });
    }
    if (d.state === 'attack' && d.armor > 0 && d.t <= d.move.s + 1 && !m.sup) {
      d.armor--; d.armored = true; this.damage(a, d, m.dmg * .5, false, false); this.hitstop = stop + 4; if (d.hp <= 0) d.hp = 1;
      return this.ev('armor', d, c);
    }
    if (d.canBlock(m, c.proj ? c.proj.x - c.proj.dir * 2 : a.x)) {
      const bs = Math.max(8, m.blk + remain + (c.proj ? 24 : 0)) + (a.rushBonus || 0) + (d.burnout ? 4 : 0);
      d.set('blockstun'); d.stun = bs; d.vx = -Math.sign(a.x - d.x || -a.dir) * m.push * 1.15; this.hitstop = stop;
      if (d.burnout || m.k || m.sup) { const chip = m.dmg * (d.burnout ? .25 : .06); d.hp = Math.max(d.burnout || m.sup ? 0 : 1, d.hp - chip); d.flash = 3; }
      if (!d.burnout) d.spend(this, m.di ? BAR : m.sup ? .5 * BAR : [.12, .28, .45][m.lv] * BAR);
      a.sup += m.sup ? 0 : m.dmg * .08; d.sup += m.dmg * .04; a.adv = d.adv = null; a.lastAdv = bs - remain;
      this.ev('block', d, { ...c, m, a });
      if (m.di && Math.abs(d.x) > WALL - 1.5 && Math.sign(d.x) === a.dir) { d.set('air'); d.splatting = 1; d.y = .02; d.vy = .05; d.vx = a.dir * .2; }
      if (d.hp <= 0 && live) this.ko(a, d, c);
      return;
    }
    // golpe limpio
    const wasAttack = d.state === 'attack', rec = wasAttack && d.t > d.move.s + d.move.a, kind = wasAttack ? (rec ? 'punish' : 'counter') : 0;
    const airborne = d.air || d.is('air'), splat = d.is('splat', 'crumple');
    a.combo++; const bonus = kind && a.combo === 1 ? 1.2 : 1;
    const minS = m.sup ? [.3, .4, .5][m.sup - 1] : .1;
    if (m.cine && !c.proj && !airborne && live) { a.comboScale = Math.max(minS, SCALING[Math.min(a.combo - 1, 11)]); return this.startCine(a, d, m, c); }
    const dmg = m.dmg * a.r.pow * bonus * Math.max(minS, SCALING[Math.min(a.combo - 1, 11)]);
    this.damage(a, d, dmg, true, m.sup);
    const big = m.lv === 2 || m.sup; this.hitstop = m.multi ? 6 : stop + (kind === 'punish' && big ? 6 : 0);
    const push = a.dir * m.push * (Math.sign(d.x - a.x) || 1) * a.dir;
    d.blockLow = d.crouching; d.rushBonus = 0; d.flash = 5;
    if (m.di) {
      if (a.armored || kind === 'punish') { d.set('crumple'); d.stun = 78; d.vx = push * .3; d.y = 0; d.vy = 0; }
      else { d.set('air'); d.splatting = 1; d.y = Math.max(d.y, .02); d.vy = .085; d.vx = a.dir * .16; }
      if (!d.burnout) d.spend(this, BAR);
    } else if (m.kd || airborne || splat) {
      d.juggle++; d.set('air'); d.y = Math.max(d.y, .02); d.vy = m.kd === 2 ? .165 : m.multi ? .06 : airborne ? .10 : .10; d.vx = push * (m.kd === 2 ? .9 : 1);
      if (splat && !m.kd) { d.vy = .11; d.vx = push * .5; }
    } else {
      const st = Math.max(10, m.hit + remain + (c.proj ? 34 : 0)) + (kind ? (kind === 'punish' ? 4 : 2) : 0) + (a.rushBonus || 0);
      d.set('hitstun'); d.stun = st; d.vx = push; a.lastAdv = st - remain;
    }
    if (m.kd) a.lastAdv = 'KD';
    a.comboT = 0; this.ev('hit', d, { ...c, m, a, kind, big, dmg });
    if (d.hp <= 0) this.ko(a, d, c);
  }
  damage(a, d, n, combo) {
    if (this.phase !== 'fight') n = 0; n = Math.round(n);
    d.hp = Math.max(0, d.hp - n); if (combo) a.comboDmg += n;
    a.sup += n * .13; d.sup += n * .09; d.driveDelay = Math.max(d.driveDelay, 20);
  }
  doThrow(a, d) {
    this.ev('grab', a); a.set('throwing'); d.set('thrown'); a.throwT = d.throwT = 0; this.throw = { a, d, t: 0 };
    const back = a.ix * a.dir < 0; this.throw.back = back; this.hitstop = 4;
    const tick = () => {
      const T = this.throw; T.t++; d.x = a.x + a.dir * .62 * (1 - 0) * a.k; d.y = T.t > 16 ? Math.sin(Math.min(1, (T.t - 16) / 14) * Math.PI) * .7 : 0; d.dir = -a.dir;
      if (T.t < 9 && d.buf.some(e => { const c = d.command(e); return c && c.kind === 'throw'; })) { this.throw = null; for (const f of [a, d]) { f.set('hitstun'); f.stun = 18; f.blockLow = false; f.vx = -f.dir * .11; f.y = 0; f.buf = []; } a.combo = 0; this.ev('tech', a, { x: (a.x + d.x) / 2, y: 1.2 }); return; }
      if (T.t === 16 && back) a.dir *= -1;
      if (T.t >= 30) { this.throw = null; a.combo++; this.damage(a, d, 1200 * a.r.pow, true); d.y = .1; d.set('air'); d.vy = .06; d.vx = a.dir * .09; a.set('attack'); a.move = { ...MOVES.TH, s: 0, a: 0, r: 20, throw: 0 }; a.t = 0; a.hitN = 9; this.hitstop = 10; this.ev('hit', d, { x: d.x, y: .4, m: MOVES.TH, a, big: 1, dmg: 1200 }); if (d.hp <= 0) this.ko(a, d, { x: d.x, y: .5 }); }
    };
    this.throw.tick = tick;
  }
  startCine(a, d, m, c) { this.cine = { a, d, m, t: 0, ca: a.hp < a.maxHp * .25 }; a.set('cine'); d.set('cine'); a.y = d.y = 0; a.vx = d.vx = 0; this.hitstop = 14; const mid = Math.max(-2.6, Math.min(2.6, (a.x + d.x) / 2)); a.x = mid - a.dir * .5; d.x = mid + a.dir * .5; d.dir = -a.dir; this.projs = []; this.ev('cine', a, c); }
  cineTick() {
    const C = this.cine, { a, d, m } = C; C.t++;
    for (const [t, p] of CINE_HITS) if (C.t === t) {
      this.damage(a, d, (m.dmg + (C.ca ? 500 : 0)) * p * a.r.pow * a.comboScale, true); if (t < 150 && d.hp <= 0) d.hp = 1;
      if (t !== 62) a.combo++; this.hitstop = t === 150 ? 20 : 5; d.flash = 6; this.ev('cineHit', d, { a, last: t === 150, x: d.x, y: 1.15 * d.k });
    }
    if (C.t === 150) { d.vx = a.dir * .05; }
    if (C.t > 150) { d.x = Math.max(-WALL, Math.min(WALL, d.x + a.dir * .03)); d.y = Math.max(0, Math.sin((C.t - 150) / 60 * Math.PI) * .9); }
    if (C.t >= CINE_LEN) { this.cine = null; d.y = 0; d.set('knock'); d.stun = 46; a.set('idle'); a.face(this); d.vx = 0; this.ev('cineEnd', a); if (d.hp <= 0) this.ko(a, d, { x: d.x, y: .4, cine: 1 }); }
  }
  ko(a, d, c) {
    if (this.opt.training) { d.hp = 1; return; }
    if (this.phase !== 'fight') return;
    if (!c.cine) { d.set('air'); d.y = Math.max(d.y, .02); d.vy = .115; d.vx = a.dir * .055; d.splatting = 0; this.hitstop = 24; }
    else d.stun = 99999;
    this.endRound(this.f.indexOf(a), 'ko');
  }
  endRound(w, why) { this.phase = 'over'; this.pt = 0; this.winner = w; if (w < 2) this.f[w].wins++; else { this.f[0].wins++; this.f[1].wins++; } this.ev('roundEnd', this.f[w], { why, perfect: w < 2 && this.f[w].hp >= this.f[w].maxHp }); }
}
