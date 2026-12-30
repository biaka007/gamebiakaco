// Animación: traduce el estado del luchador en una pose del atlas + deformación 3D (giro, inclinación, estirado).
// Es una función pura: no altera la simulación.
const ease = x => 1 - (1 - x) * (1 - x), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function pose(f, w, time) {
  const p = { p: 0, rot: 0, yaw: 0, lean: 0, sx: 1, sy: 1, ox: 0, oy: 0, snap: 0 }, t = f.t, st = f.state;
  const br = Math.sin(time * 4.2 + f.id * 1.7);
  switch (st) {
    case 'idle': p.sy = 1 + br * .011; p.sx = 1 - br * .006; p.lean = Math.sin(time * 2.1 + f.id) * .012; p.yaw = Math.sin(time * 2.1 + f.id) * .10; break;
    case 'walk': { const c = Math.floor(f.walkPh / .24) & 1; p.p = c; p.oy = Math.abs(Math.sin(f.walkPh / .24 * Math.PI)) * .03; p.lean = Math.sign(f.vx * f.dir) * .03; p.yaw = Math.sin(f.walkPh / .24 * Math.PI) * .16; break; }
    case 'crouch': p.p = 3; p.sy = (t < 4 ? .94 : 1) + br * .008; break;
    case 'prejump': p.p = 7; p.sy = .86; p.sx = 1.08; break;
    case 'jump': p.p = f.vy > .05 ? 4 : 5; p.rot = -cl(f.vx * f.dir * 1.6, -.14, .14); p.sy = 1 + cl(Math.abs(f.vy) * .35, 0, .06); break;
    case 'land': p.p = 7; p.sy = .90; p.sx = 1.05; break;
    case 'dashF': p.p = t < 15 ? 2 : 0; p.rot = -.08; p.sx = 1.05; break;
    case 'dashB': p.p = 5; p.rot = .10; p.oy = Math.sin(cl(t / 20) * Math.PI) * .12; break;
    case 'rush': p.p = 2; p.rot = -.16; p.sx = 1.08; p.sy = .96; break;
    case 'parry': case 'parryRec': p.p = 3; p.sy = 1.04; p.yaw = -.25; p.lean = -.03; break;
    case 'blockstun': p.p = f.blockLow ? 3 : 0; p.lean = f.blockLow ? -.03 : -.09; p.yaw = -.35; p.sy = .975; break;
    case 'hitstun': { p.p = 13; const q = cl(1 - t / 10); p.rot = q * .16; p.lean = -.05 * q; p.yaw = q * .45; if (f.blockLow) { p.sy = .8; } break; }
    case 'crumple': if (t < 34) { p.p = 13; p.rot = .12 * Math.sin(t * .15); p.sy = 1 - t * .003; } else { p.p = 7; p.rot = -.10; p.sy = .95; } break;
    case 'splat': p.p = 13; p.rot = -.12; p.yaw = .5; p.sx = .92; break;
    case 'air': { p.p = 13; p.rot = cl(.35 + (.12 - f.vy) * 4, .2, 1.35); p.oy = .1; p.yaw = Math.sin(t * .2) * .4; if (f.vy < -.10) { p.p = 14; p.rot = .1; } break; }
    case 'knock': p.p = 14; p.sy = t < 6 ? .85 : 1; p.sx = t < 6 ? 1.05 : 1; break;
    case 'getup': p.p = 7; p.rot = -.1 * cl(1 - t / 16); break;
    case 'thrown': p.p = 13; p.rot = f.y > 0 ? 1.0 : .15; p.yaw = f.y > 0 ? t * .1 : 0; break;
    case 'throwing': p.p = t < 14 ? 9 : 12; p.sx = .92; p.yaw = t < 14 ? .2 : (t - 14) * .03; break;
    case 'win': p.p = 15; p.oy = Math.abs(Math.sin(t * .09)) * .06; p.sy = 1 + Math.sin(t * .18) * .015; break;
    case 'cine': cine(p, f, w); break;
    case 'attack': attack(p, f, w); break;
  }
  p.sx = 1; p.sy = st === 'idle' ? 1 + br * .003 : 1;   // proporción fija: el cuerpo nunca se estira ni se aplasta
  return p;
}
function attack(p, f, w) {
  const m = f.move, t = f.t, s = Math.max(1, m.s), q = cl(t / s), act = t > s - 2, R = t - m.s - m.a, end = cl(R / Math.max(1, m.r));
  const base = m.cr ? 3 : m.air ? 5 : 0, sp = m.k || m.sup || m.di;
  if (m.throw) { p.p = t < 5 ? 0 : 13; p.p = t < 12 ? 8 : 0; p.lean = .06; return; }
  if (!act) {                                             // anticipación
    p.p = sp ? 16 : m.air ? 5 : base;
    if (m.di) p.p = 16;
    const k = [.5, .8, 1.25][m.lv]; p.rot = .10 * k * ease(q); p.yaw = -.45 * k * ease(q); p.lean = -.035 * k * ease(q); p.sy = 1 - .035 * k * q; p.sx = 1 + .02 * k * q;
    if (m.spin && q > .35) { p.p = m.pose; p.yaw = -Math.PI * 2 * (1 - (q - .35) / .65) * .9; p.rot = 0; }
  } else if (R < 0 || end < .45) {                        // activo + inicio de recuperación
    p.p = m.pose; const o = cl(1 - (t - s) / 7) * [.4, .8, 1.2][m.lv];
    p.sx = 1 + .10 * o; p.sy = 1 - .04 * o; p.lean = .045 * o; p.rot = -.05 * o; p.yaw = .22 * o; p.snap = 1;
    if (m.hits > 1 && !m.proj && R < 0) { const hq = ((t - s) % m.gap) / m.gap; p.p = [m.pose, 9, 11, m.pose][Math.max(0, Math.floor((t - s) / m.gap)) % 4]; if (m.whirl) p.yaw = (t - s) / m.a * Math.PI * 6; else p.yaw = .3 - hq * .5; }
    if (m.rise) { p.yaw = (t - s) * .22; if (f.vy < 0) { p.p = 5; p.yaw = 0; } }
    if (m.air && m.pose === 5) { p.rot = -.55; p.p = 9; p.sy = .9; }
  } else { p.p = sp && !m.di ? 19 : base; p.lean = .02 * (1 - end); p.sy = .985; }
  if (m.sy && (p.p === 8 || p.p === 9)) p.p = 10;   // golpe agachado: usa un dibujo agachado de verdad, sin aplastar el de pie
  if (m.pose === 10 && p.p === 10) p.oy = 0;
}
function cine(p, f, w) {
  const C = w.cine; if (!C) return; const t = C.t, at = f === C.a;
  if (at) {
    if (t < 60) { p.p = 16; p.sy = 1 + Math.sin(t * .7) * .012; p.yaw = Math.sin(t * .05) * .2; }
    else if (t < 110) { p.p = [17, 9, 11, 17][Math.floor((t - 60) / 12) % 4]; const q = cl(1 - ((t - 60) % 12) / 7); p.sx = 1 + .12 * q; p.lean = .05 * q; p.yaw = .35 * q; p.ox = .15 * q; }
    else if (t < 146) { p.p = 16; p.sy = .95 - Math.sin((t - 110) / 36 * Math.PI) * .03; p.yaw = -.5; p.lean = -.04; }
    else if (t < 184) { p.p = 18; const q = cl(1 - (t - 146) / 14); p.sx = 1 + .14 * q; p.lean = .06 * q; p.yaw = .3 * q; }
    else p.p = 19;
  } else {
    if (t < 60) { p.p = 0; p.lean = -.05; p.yaw = -.2; }
    else if (t < 150) { p.p = 13; const q = cl(1 - ((t - 62 + 120) % 12) / 9) * (t < 112 ? 1 : 0); p.rot = .05 + .18 * q; p.yaw = .5 * q; p.ox = -.08 * q; }
    else { p.p = 13; p.rot = .9 + (t - 150) * .012; p.yaw = (t - 150) * .06; }
  }
}
