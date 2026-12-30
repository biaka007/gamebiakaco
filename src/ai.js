// IA a nivel de entrada: pulsa los mismos botones que un jugador, con reacción y precisión según dificultad (0..1)
import { B, LEVEL, BAR } from './data.js';
export class AI {
  constructor(w, i, lvl) { this.w = w; this.i = i; this.lvl = lvl; this.in = { x: 0, y: 0, b: 0 }; this.plan = []; this.wait = 0; this.seenMove = null; }
  press(b, x = 0, y = 0, hold = 2, gap = 2) { this.plan.push({ b, x, y, n: hold }, { b: 0, x, y, n: gap }); }
  think() {
    const me = this.w.f[this.i], o = this.w.other(me), L = this.lvl, R = Math.random, fwd = me.dir, dx = Math.abs(o.x - me.x) - .3 * (me.k + o.k);
    const out = this.in; out.b = 0;
    if (this.w.phase !== 'fight' || this.w.cine) { out.x = out.y = 0; this.plan = []; return out; }
    // reacción: decide una sola vez por ataque rival si lo lee
    if (o.state === 'attack' && o.move !== this.seenMove && o.t > 4 + (1 - L) * 12) {
      this.seenMove = o.move; this.read = R() < .22 + L * .7;
      if (this.read && (me.free) && dx < 1.6) {
        if (o.move.di && me.drive > BAR && R() < L) { this.plan = []; this.press(B.DI); }
        else if (o.move.air && R() < L * .8) { this.plan = []; this.press(R() < .5 ? B.HP : B.SP, R() < .5 ? 0 : fwd, -1); }
        else if (R() < .14 + L * .12 && me.drive > 2 * BAR) { this.plan = [{ b: B.PA, x: 0, y: 0, n: 18 }]; }
      }
    }
    if (o.state !== 'attack') this.seenMove = null;
    const threat = (o.state === 'attack' && o.t < o.move.s + o.move.a + 2) || this.w.projs.some(p => p.owner === o && Math.abs(p.x - me.x) < 1.6);
    if (threat && this.read !== false && (me.free || me.state === 'blockstun') && !this.plan.length && dx < 2.4) { out.x = -fwd; const m = o.move; out.y = m && m.g === 'o' ? 0 : m && m.g === 'l' ? -1 : R() < .5 ? -1 : out.y; if (out.y > 0) out.y = 0; return out; }
    if (me.state === 'blockstun') { out.x = -fwd; out.y = -1; if (R() < L * .012 && me.drive > 3 * BAR) out.b = B.DI; return out; }
    // confirmar golpes en combo
    if (me.state === 'attack' && me.contact && !me.move.k && !me.move.sup && this.confirm !== me.move) {
      this.confirm = me.move; this.plan = []; const hitOK = o.is('hitstun', 'air', 'splat', 'crumple');
      if (R() < .15 + L * .8) {
        if (hitOK && me.sup >= 3 * LEVEL && me.move.c.includes('u') && R() < .7) this.press(B.SA, 0, -1);
        else if (hitOK && me.sup >= LEVEL && o.hp < 3200 && me.move.c.includes('u')) this.press(B.SA);
        else if (me.move.nx && R() < .75) this.press({ '5LP': B.MP, '5MP': B.HP, '5LK': B.MK, '5MK': B.HK, '2LP': B.MP, '2LK': B.MK, '2MP': B.HP }[me.move.id] || B.SP, 0, me.move.id[0] === '2' ? -1 : 0);
        else if (me.move.c.includes('s')) { if (hitOK && L > .55 && me.drive > 4 * BAR && R() < .25) this.press(B.DR); else this.press(B.SP, hitOK && R() < .5 ? fwd : 0); }
      }
    }
    if (me.state === 'rush' && !this.plan.length && dx < .75) this.press(R() < .5 ? B.MP : B.HP);
    if (me.state !== 'attack') this.confirm = null;
    if (this.plan.length) { const s = this.plan[0]; out.b = s.b; out.x = s.x; out.y = s.y; if (--s.n <= 0) this.plan.shift(); return out; }
    if (this.wait-- > 0 || !me.free) return out;
    // decisiones neutrales
    this.wait = 6 + R() * (26 - L * 18); const r = R(); out.x = out.y = 0;
    if (o.is('knock', 'getup')) { out.x = dx > .7 ? fwd : dx < .4 ? -fwd : 0; return out; }
    if (o.is('splat', 'crumple')) { if (dx > .5) { out.x = fwd; this.wait = 2; } else this.press(B.MP); return out; }
    if (dx > 1.7) {
      if (r < .16 + L * .1) this.press(B.SP); else if (r < .24 + L * .1 && me.drive > 3 * BAR) this.press(B.DR); else if (r < .34) { out.y = 1; out.x = fwd; this.wait = 3; }
      else if (r < .42 && me.sup >= 2 * LEVEL) this.press(B.SA, -fwd); else out.x = r < .85 ? fwd : -fwd;
    } else if (dx > .75) {
      if (r < .22) this.press(B.MK, 0, -1); else if (r < .32) this.press(B.HK); else if (r < .40) { out.y = 1; out.x = fwd; this.wait = 3; }
      else if (r < .46 && me.drive > 2 * BAR) this.press(B.DI); else if (r < .54) this.press(B.SP, fwd * (R() < .3 ? 1 : 0)); else if (r < .82) out.x = fwd; else out.x = -fwd;
    } else {
      if (r < .30) this.press(B.LP); else if (r < .45) this.press(B.LK, 0, -1); else if (r < .60) this.press(B.MP); else if (r < .66 + L * .06) this.press(B.TH);
      else if (r < .78) this.press(B.MK); else if (r < .82 && me.sup >= 3 * LEVEL) this.press(B.SA, 0, -1); else { out.x = -fwd; out.y = R() < .5 ? -1 : 0; }
    }
    if (R() > .35 + L * .65) this.wait += 10;
    // salto en el aire
    return out;
  }
  tick() { const o = this.think(), me = this.w.f[this.i]; if (me.state === 'jump' && me.vy < .02 && !me.airHit && Math.abs(this.w.other(me).x - me.x) < 1.5) o.b = Math.random() < .5 ? B.HK : B.HP; return o; }
}
