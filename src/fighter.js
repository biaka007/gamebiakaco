// ─────────────────────────────────────────────────────────────
// LUCHADOR: entrada con buffer, detección de comandos y máquina de estados.
//
//  idle ⇄ walk ⇄ crouch      → prejump → jump → land
//    ├→ dashF / dashB / rush (Drive Rush)
//    ├→ attack (normales, especiales, Drive Impact, Súper) ──cancel──┐
//    │      └────────────────────────────────────────────────────────┘
//    ├→ parry → parryRec
//    └→ [golpeado] blockstun · hitstun · crumple · air → knockdown → getup
//                  splat (pared) · thrown · cine (Súper 3) · ko / win
// ─────────────────────────────────────────────────────────────
import { B, BAR, DRIVE_MAX, SUPER_MAX, LEVEL, MOVES, SPECIALS, SUPERS, ROSTER, WALL, overdrive } from './data.js';
import { FRAMES } from './frames.js';

const FREE = new Set(['idle', 'walk', 'crouch']);
const GROUND_HURT = new Set(['idle', 'walk', 'crouch', 'blockstun']);
export const GRAV = .0095;

export class Fighter {
  constructor(id, side) {
    this.id = id; this.side = side; this.r = ROSTER[id];
    this.H = FRAMES[id].f[0][8]; this.k = this.H / 1.87;
    this.sup = 0; this.wins = 0; this.reset(side);
  }
  reset(side) {
    this.x = side ? 1.45 : -1.45; this.y = 0; this.vx = 0; this.vy = 0; this.dir = side ? -1 : 1;
    this.hp = this.maxHp = this.r.hp; this.drive = DRIVE_MAX; this.burnout = false;
    this.state = 'idle'; this.t = 0; this.stun = 0; this.move = null; this.hitN = 0; this.contact = 0; this.contactT = 0;
    this.combo = 0; this.comboDmg = 0; this.juggle = 0; this.inv = 0; this.armor = 0; this.armored = false;
    this.rushBonus = 0; this.driveDelay = 0; this.flash = 0; this.blockLow = false; this.pal = null;
    this.held = 0; this.ix = 0; this.iy = 0; this.buf = []; this.hist = []; this.tapDir = 0; this.tapT = -99; this.fr = 0; this.shake = 0;
    this.walkPh = 0; this.adv = null; this.dashWant = 0; this.landT = 0; this.trail = 0;
  }
  is(...s) { return s.includes(this.state); }
  get free() { return FREE.has(this.state); }
  get air() { return this.y > 0; }
  get crouching() { return this.state === 'crouch' || (this.state === 'attack' && this.move.cr) || (this.state === 'blockstun' && this.blockLow) || (this.state === 'hitstun' && this.blockLow); }
  set(state, t = 0) { this.state = state; this.t = t; if (state !== 'attack') { this.move = null; } }

  // ── Entrada ──────────────────────────────────────────────
  // in = { x:-1..1 (absoluto), y:1 arriba/-1 abajo, b: máscara de botones }
  input(inp) {
    this.fr++;
    const pressed = inp.b & ~this.held; this.held = inp.b;
    const px = this.ix; this.ix = inp.x; this.iy = inp.y;
    if (pressed) this.buf.push({ b: pressed, t: this.fr, held: inp.b });
    this.buf = this.buf.filter(e => this.fr - e.t < 9);
    const fx = inp.x * this.dir, n = 5 + fx + inp.y * 3, last = this.hist[this.hist.length - 1];
    if (!last || last.n !== n) { this.hist.push({ n, t: this.fr }); if (this.hist.length > 24) this.hist.shift(); }
    if (inp.y) this.tapDir = 0;                   // una diagonal anula el doble toque
    if (inp.x && inp.x !== px && !inp.y) {             // doble toque = dash
      if (this.tapDir === inp.x && this.fr - this.tapT < 15) this.dashWant = this.fr;
      this.tapDir = inp.x; this.tapT = this.fr;
    }
  }
  motion(seq, win) {                            // ¿las direcciones recientes contienen la secuencia?
    let i = seq.length - 1;
    for (let j = this.hist.length - 1; j >= 0 && i >= 0; j--) {
      const h = this.hist[j], end = j + 1 < this.hist.length ? this.hist[j + 1].t : this.fr;
      if (this.fr - end > win) break;
      if (h.n === seq[i]) i--;
    }
    return i < 0;
  }

  // Traduce el botón en una acción: {kind, move, cost}
  command(e) {
    const { b } = e, near = m => this.buf.reduce((a, q) => a | (this.fr - q.t < 5 ? q.b : 0), 0) & m || 0;
    const all = near(~0), P = b & 7, K = b & 56, two = (x, y) => (all & x) && (all & y);
    const fwd = this.ix * this.dir > 0, back = this.ix * this.dir < 0, down = this.iy < 0;
    if (b & B.SA || ((P || K) && !this.air && (this.motion([2, 3, 6, 2, 3, 6], 34) || (P && this.motion([2, 1, 4, 2, 1, 4], 34))))) {
      let lv = b & B.SA ? (down ? 3 : back ? 2 : 1) : K ? 3 : this.motion([2, 1, 4, 2, 1, 4], 34) ? 2 : 1;
      if (b & B.SA) while (lv > 1 && this.sup < lv * LEVEL) lv--;
      return { kind: 'super', lv, move: SUPERS[lv] };
    }
    if (b & B.DI || two(B.HP, B.HK)) return { kind: 'di' };
    if (b & B.TH || two(B.LP, B.LK)) return { kind: 'throw' };
    if (b & B.DR || (two(B.MP, B.MK) && fwd)) return { kind: 'rush' };
    if (b & B.SP || P || K) {
      let key = null;
      if (b & B.SP) key = fwd ? 'f' : back || down ? 'b' : 'n';
      else if (this.motion([6, 2, 3], 14) || this.motion([6, 3, 2, 3], 16)) key = 'f';
      else if (this.motion([2, 3, 6], 14)) key = 'n';
      else if (this.motion([2, 1, 4], 14)) key = 'b';
      if (key) {
        let m = SPECIALS[this.r.sp[key]];
        const pp = [1, 2, 4].filter(q => all & q).length > 1 || [8, 16, 32].filter(q => all & q).length > 1 || (b & B.SP && this.held & (B.HP | B.PA));
        if (pp && this.drive >= 2 * BAR && !this.burnout) m = overdrive(m);
        return { kind: 'special', move: m };
      }
      if (P || K) {
        const nm = b & 1 ? 'LP' : b & 2 ? 'MP' : b & 4 ? 'HP' : b & 8 ? 'LK' : b & 16 ? 'MK' : 'HK';
        return { kind: 'normal', move: MOVES[(this.air ? 8 : down ? 2 : 5) + nm] };
      }
    }
    return null;
  }

  tryActions(w) {
    if (this.state === 'thrown' || w.phase !== 'fight') return;
    const m = this.move, st = this.state;
    const cancelable = st === 'attack' && this.contact > 0 && this.t - this.contactT < 16;
    const dashCancel = st === 'rush' && this.t > 5;
    for (let i = 0; i < this.buf.length; i++) {
      const e = this.buf[i], c = this.command(e); if (!c) continue;
      const drop = () => { this.buf.splice(i, 1); };
      if (c.kind === 'super') {
        const ok = (this.free || dashCancel || (cancelable && m.c.includes('u'))) && !this.air;
        if (ok && this.sup >= c.lv * LEVEL) { this.sup -= c.lv * LEVEL; this.start(w, c.move); w.superStart(this, c.lv); this.buf = []; this.hist = []; return; }
        continue;
      }
      if (c.kind === 'di') {
        if (this.state === 'blockstun' && this.drive >= 2 * BAR && !this.burnout && this.t > 2) { this.spend(w, 2 * BAR); this.start(w, MOVES.REV); w.ev('reversal', this); this.buf = []; return; }
        if ((this.free || dashCancel) && !this.air && this.drive >= BAR && !this.burnout) { this.spend(w, BAR); this.start(w, MOVES.DI); w.ev('impactStart', this); this.buf = []; return; }
        continue;
      }
      if (c.kind === 'throw') { if (this.free || dashCancel) { this.start(w, MOVES.TH); this.buf = []; return; } continue; }
      if (c.kind === 'rush') {
        const neutral = (this.free || this.state === 'parry') && this.drive >= BAR, canc = cancelable && m.c.includes('s') && !m.k && this.drive >= 3 * BAR;
        if (!this.burnout && !this.air && (neutral || canc)) { this.spend(w, canc && !neutral ? 3 * BAR : BAR); this.set('rush'); this.rushBonus = 4; const o = w.other(this); if (canc && !neutral && o.state === 'hitstun') o.stun += 9; w.ev('rush', this); this.buf = []; return; }
        continue;
      }
      if (c.kind === 'special') {
        if ((this.free || dashCancel || (cancelable && m.c.includes('s') && !m.k)) && !this.air) {
          if (c.move.proj && w.projs.some(p => p.owner === this && !p.dead)) { drop(); i--; continue; }
          if (c.move.od) this.spend(w, 2 * BAR);
          this.start(w, c.move); this.hist = []; this.buf = []; return;
        }
        continue;
      }
      if (c.kind === 'normal') {
        if (this.free || dashCancel) { const rb = dashCancel ? 4 : 0; this.start(w, c.move); this.rushBonus = rb; drop(); return; }
        if (this.state === 'jump' && !this.airHit) { this.start(w, c.move); this.airHit = true; drop(); return; }
        if (cancelable && m.nx && m.nx.includes(c.move.id)) { const rb = this.rushBonus; this.start(w, c.move); this.rushBonus = rb; drop(); return; }
      }
    }
  }
  start(w, m) {
    if (!this.air) this.face(w); this.state = 'attack'; this.t = 0; this.move = m; this.hitN = 0; this.contact = 0; this.rushBonus = 0;
    this.armor = m.armor || 0; this.armored = false; this.adv = null; this.whiff = true;
    if (!m.air) this.vx *= .4;
    w.ev('attack', this, m);
  }
  face(w) { const o = w.other(this); if (Math.abs(o.x - this.x) > .02) this.dir = o.x > this.x ? 1 : -1; }
  spend(w, n) {
    this.drive -= n; this.driveDelay = 60;
    if (this.drive <= 0) { this.drive = 0; if (!this.burnout) { this.burnout = true; w.ev('burnout', this); } }
  }
  get total() { const m = this.move; return m ? m.s + m.a + m.r : 0; }

  // ── Máquina de estados (un tick = 1/60 s) ────────────────
  update(w) {
    this.t++; if (this.inv > 0) this.inv--; if (this.flash > 0) this.flash--; if (this.trail > 0) this.trail--;
    const spd = this.r.spd, fwd = this.ix * this.dir, live = w.phase === 'fight';
    if (this.free && live) {
      this.face(w);
      const want = this.held & (B.PA) || ((this.held & B.MP) && (this.held & B.MK));
      if (want && !this.burnout && this.drive > 0 && !this.air) { this.set('parry'); this.drive -= BAR * .25; w.ev('parryStart', this); }
      else if (this.dashWant && this.fr - this.dashWant < 6) { this.set(fwd > 0 ? 'dashF' : 'dashB'); this.dashWant = 0; w.ev('dash', this); }
      else if (this.iy > 0) { this.jx = this.ix; this.set('prejump'); }
      else if (this.iy < 0) { if (this.state !== 'crouch') this.set('crouch'); this.vx = 0; }
      else if (this.ix) { if (this.state !== 'walk') this.set('walk'); this.vx = this.dir * (fwd > 0 ? .046 : -.034) * spd; this.walkPh += Math.abs(this.vx) * (fwd > 0 ? 1 : -1); }
      else { if (this.state !== 'idle') this.set('idle'); this.vx = 0; }
    } else if (this.free) { this.vx = 0; if (this.state !== 'idle') this.set('idle'); }
    switch (this.state) {
      case 'dashF': this.vx = this.dir * .105 * spd * Math.max(0, 1 - this.t / 19); if (this.t >= 19) this.set('idle'); break;
      case 'dashB': this.vx = -this.dir * .10 * spd * Math.max(0, 1 - this.t / 22); this.inv = 0; if (this.t >= 23) this.set('idle'); break;
      case 'prejump': this.vx = 0; if (this.t >= 4) { this.set('jump'); this.airHit = false; this.vy = .14; this.y = .01; this.vx = this.jx * .066 * (.7 + .3 * spd); w.ev('jump', this); } break;
      case 'land': this.vx = 0; if (this.t >= this.landT) this.set('idle'); break;
      case 'rush': this.vx = this.dir * .125 * (this.t < 6 ? .6 : 1) * (this.t > 26 ? .5 : 1); this.trail = 6; if (this.t >= 34) this.set('idle'); break;
      case 'parry': this.vx = 0; this.face(w); this.drive -= 14; this.driveDelay = 40;
        if (this.drive <= 0) this.spend(w, 0);
        if (this.t > 6 && !(this.held & B.PA || ((this.held & B.MP) && (this.held & B.MK))) || this.burnout) this.set('parryRec'); break;
      case 'parryRec': if (this.t >= (this.parried ? 2 : 16)) { this.parried = false; this.set('idle'); } break;
      case 'attack': this.attackTick(w); break;
      case 'blockstun': case 'hitstun': this.vx *= .86; if (this.t >= this.stun) { this.set('idle'); this.endCombo(w); } break;
      case 'crumple': this.vx *= .85; if (this.t >= this.stun) { this.set('knock'); this.stun = 34; } break;
      case 'splat': this.vx = 0; if (this.t >= this.stun) { this.set('knock'); this.stun = 30; } break;
      case 'knock': this.vx *= .85; if (this.t >= this.stun) { this.endCombo(w); if (this.hp > 0) { this.set('getup'); this.inv = 22; } } break;
      case 'getup': this.vx = 0; if (this.t >= 20) { this.face(w); this.set('idle'); } break;
    }
    this.tryActions(w);
    // física vertical
    if (this.y > 0 || this.vy > 0) {
      this.vy -= GRAV * (this.state === 'air' ? .92 : this.state === 'jump' || this.move?.air ? .745 : 1); this.y += this.vy;
      if (this.y <= 0) {
        this.y = 0; const v = this.vy; this.vy = 0;
        if (this.state === 'air') {
          if (this.splatting) { this.splatting = 0; }
          w.ev('thud', this); this.set('knock'); this.stun = this.hp > 0 ? 38 : 99999; this.vx *= .4;
          if (v < -.13 && !this.bounced && this.hp > 0) { this.bounced = 1; }
        } else if (this.state === 'jump') { this.set('land'); this.landT = 3; w.ev('land', this); }
        else if (this.state === 'attack') { if (this.move.rise) { this.vx = 0; } else { this.set('land'); this.landT = 4; } w.ev('land', this); }
      }
    }
    this.x += this.vx;
    // Drive: regeneración pasiva / Burnout
    if (this.driveDelay > 0) this.driveDelay--;
    else if (live && !this.is('parry')) { this.drive += this.burnout ? 5.6 : this.state === 'walk' && fwd > 0 ? 7 : 4.2; }
    if (this.drive >= DRIVE_MAX) { this.drive = DRIVE_MAX; if (this.burnout) { this.burnout = false; w.ev('recover', this); } }
    this.sup = Math.min(SUPER_MAX, this.sup);
  }
  endCombo(w) { const o = w.other(this); if (o.combo) w.ev('comboEnd', o, { n: o.combo, dmg: o.comboDmg }); o.combo = 0; o.comboDmg = 0; this.juggle = 0; this.bounced = 0; }

  attackTick(w) {
    const m = this.move, t = this.t, o = w.other(this);
    if (m.inv && t <= m.inv) this.inv = Math.max(this.inv, 1);
    if (!m.air) this.vx *= .8;
    if (m.dash && t > m.s * .5 && t < m.s + m.a) this.vx = this.dir * ((o.x - this.x) * this.dir > .62 * this.k + .15 ? m.dash : m.hits ? .02 : 0);
    if (m.di) this.vx = t > 16 && t < 29 && (o.x - this.x) * this.dir > .7 ? this.dir * .055 : 0;
    if (m.lx && !m.di && t > m.s - 5 && t <= m.s) this.vx = this.dir * m.lx / 6;
    if (m.rise) { if (t === m.s) { this.vy = m.od ? .165 : .145; this.y = .02; this.vx = this.dir * .045; } if (this.y > 0) this.vx = this.dir * .028; }
    if (m.proj && t === m.s) w.spawnProj(this, m);
    if (this.rushBonus && t < m.s) this.vx = this.dir * .06;
    if (m.di || m.sup) this.trail = 4;
    if (t >= this.total && !(m.rise && this.y > 0) && !m.air) { this.set(this.iy < 0 && m.cr ? 'crouch' : 'idle'); }
    else if (m.air && t >= m.s + m.a + m.r + 30) this.set('jump');
  }

  // ── Cajas ────────────────────────────────────────────────
  hurtboxes() {
    const k = this.k, H = this.H, d = this.dir, y = this.y, st = this.state, out = [];
    const bx = (x0, y0, x1, y1, t) => out.push({ x0: this.x + Math.min(x0 * d, x1 * d), x1: this.x + Math.max(x0 * d, x1 * d), y0: y + y0, y1: y + y1, t });
    if (this.inv > 0 || st === 'knock' || st === 'getup' || st === 'thrown' || st === 'cine') return out;
    if (st === 'jump' || st === 'air' || (st === 'attack' && this.move.air)) { bx(-.26 * k, .18 * H, .30 * k, .92 * H, 'body'); }
    else if (this.crouching) { bx(-.32 * k, 0, .34 * k, .62 * H, 'body'); }
    else { bx(-.16 * k, .80 * H, .22 * k, .98 * H, 'head'); bx(-.28 * k, .42 * H, .30 * k, .80 * H, 'body'); bx(-.34 * k, 0, .36 * k, .42 * H, 'legs'); }
    if (st === 'attack' && !this.move.air && !this.move.proj) {      // la extremidad extendida también es vulnerable
      const m = this.move, hb = this.hitbox(true);
      if (hb && this.t >= m.s - 1 && this.t < m.s + m.a + m.r * .55) { const len = (hb.x1 - hb.x0) * .8; out.push({ x0: d > 0 ? hb.x0 : hb.x1 - len, x1: d > 0 ? hb.x0 + len : hb.x1, y0: hb.y0 + .05, y1: hb.y1 - .05, t: 'limb' }); }
    }
    return out;
  }
  // La hitbox sale del alcance real medido en cada dibujo (frames.js)
  hitbox(force) {
    if (this.state !== 'attack') return null;
    const m = this.move, t = this.t, k = this.k, d = this.dir;
    if (m.proj || (!force && !(t > m.s && t <= m.s + m.a))) return null;
    const F = FRAMES[this.id].f[m.pose]; let rx = F[6] * (m.rx || 1), ry = F[7] * (m.sy || 1), h = [.17, .20, .24][m.lv] * k;
    let x0 = .1 * k, y0 = ry - h, y1 = ry + h;
    if (m.throw) { rx = .70 * k + .12; y0 = .3; y1 = 1.2; }
    if (m.air) { rx = Math.max(rx, .55 * k); y0 = .12 * k; y1 = m.pose === 6 ? .75 * k : 1.05 * k; x0 = -.1; }
    if (m.up) { rx = Math.max(.45 * k, Math.min(rx, .75 * k)); y0 = .55 * k; y1 = this.H * 1.22; }
    if (m.pose === 10) { y0 = 0; y1 = .34 * k; }
    if (m.whirl || m.sup === 1) { y0 = .35 * k; y1 = 1.4 * k; }
    if (m.sup || m.di || m.id.startsWith('rush')) { rx = Math.max(rx, .85 * k); y0 = .4 * k; y1 = 1.5 * k; }
    rx += .04;
    return { x0: this.x + Math.min(x0 * d, rx * d), x1: this.x + Math.max(x0 * d, rx * d), y0: this.y + Math.max(0, y0), y1: this.y + y1 };
  }
  canBlock(m, fromX) {
    if (!(GROUND_HURT.has(this.state)) || this.air) return false;
    const away = this.ix && Math.sign(this.ix) === Math.sign(this.x - fromX || -this.dir);
    if (this.state !== 'blockstun' && !away && !this.autoBlock) return false;
    const low = this.autoBlock ? m.g === 'l' : this.iy < 0;
    if (m.g === 'l' && !low) return false; if (m.g === 'o' && low) return false;
    this.blockLow = low; return m.g !== 't';
  }
}
