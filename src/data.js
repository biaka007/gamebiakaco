// ─────────────────────────────────────────────────────────────
// DATOS DE JUEGO: botones, luchadores, escenarios y frame data.
// Todo lo que quieras balancear está aquí.
// ─────────────────────────────────────────────────────────────
export const B = { LP: 1, MP: 2, HP: 4, LK: 8, MK: 16, HK: 32, SP: 64, SA: 128, DI: 256, PA: 512, DR: 1024, TH: 2048 };
export const BAR = 1000;             // una barra de Drive
export const DRIVE_MAX = 6 * BAR;
export const LEVEL = 1000;           // un nivel de Súper
export const SUPER_MAX = 3 * LEVEL;
export const WALL = 4.2;             // mitad del ancho del escenario (metros)
export const MAX_GAP = 5.3;          // separación máxima entre luchadores
export const SCALING = [1, 1, .8, .7, .6, .5, .45, .4, .35, .3, .25, .2];

// Elemento → color principal, secundario y luz
export const ELEMENTS = {
  wind:   { a: [.10, .86, .90], b: [.96, .98, 1.0], l: [.45, .95, 1.0] },
  bolt:   { a: [1.0, .84, .10], b: [.42, .20, .95], l: [1.0, .90, .45] },
  spirit: { a: [1.0, .62, .08], b: [.98, .22, .45], l: [1.0, .78, .35] },
  fire:   { a: [1.0, .27, .06], b: [1.0, .76, .10], l: [1.0, .50, .18] },
  water:  { a: [.12, .52, 1.0], b: [.55, .95, 1.0], l: [.40, .75, 1.0] },
  earth:  { a: [.86, .16, .14], b: [.98, .56, .16], l: [1.0, .45, .25] },
  storm:  { a: [.52, .28, 1.0], b: [.35, .92, 1.0], l: [.65, .55, 1.0] },
  jade:   { a: [.08, .80, .42], b: [.90, .95, .30], l: [.40, 1.0, .60] },
};

// Especiales: n = 236 (neutral), f = 623 (adelante), b = 214 (atrás/abajo)
// Tipos: proj (proyectil), dp (antiaéreo), rush (embestida), quake (onda baja), spin (giro multigolpe)
export const ROSTER = [
  { name: 'KITO',   el: 'wind',   hp: 9000,  pow: .94, spd: 1.18, sp: { n: 'proj', f: 'dp', b: 'spin' } },
  { name: 'OBASI',  el: 'bolt',   hp: 11200, pow: 1.12, spd: .86, sp: { n: 'rush', f: 'dp', b: 'quake' } },
  { name: 'AMARA',  el: 'spirit', hp: 9600,  pow: .98, spd: 1.10, sp: { n: 'proj', f: 'dp', b: 'spin' } },
  { name: 'NIA',    el: 'fire',   hp: 9700,  pow: 1.02, spd: 1.12, sp: { n: 'proj', f: 'dp', b: 'rush' } },
  { name: 'JABARI', el: 'fire',   hp: 11000, pow: 1.12, spd: .90, sp: { n: 'rush', f: 'dp', b: 'quake' } },
  { name: 'TAU',    el: 'water',  hp: 10200, pow: 1.02, spd: 1.00, sp: { n: 'proj', f: 'dp', b: 'rush' } },
  { name: 'SEFU',   el: 'fire',   hp: 9800,  pow: 1.05, spd: .98, sp: { n: 'proj', f: 'rush', b: 'dp' } },
  { name: 'DUMA',   el: 'earth',  hp: 10800, pow: 1.10, spd: .90, sp: { n: 'quake', f: 'dp', b: 'spin' } },
  { name: 'ZURI',   el: 'storm',  hp: 9900,  pow: 1.03, spd: 1.06, sp: { n: 'proj', f: 'dp', b: 'quake' } },
  { name: 'MOSI',   el: 'jade',   hp: 10000, pow: 1.04, spd: 1.02, sp: { n: 'proj', f: 'dp', b: 'spin' } },
];

// Escenarios. yb: línea donde empieza el suelo en la pintura; sun: posición del sol en la pintura
// flow: rectángulos de agua animada [x0,y0,x1,y1,vertical]
export const STAGES = [
  { id: 0, yb: .765, sun: [.80, .10], key: [1.0, .84, .62], sky: [.62, .70, .80], gnd: [.50, .28, .18], dir: [.55, .75, .55],  ray: .55, wet: .16, flow: [[.27, .30, .42, .60, 1], [.33, .60, .82, .73, 0]], props: ['grass', 'rocks', 'birds'], amb: 'dust' },
  { id: 1, yb: .765, sun: [.55, .38], key: [1.0, .82, .56], sky: [.62, .66, .80], gnd: [.55, .30, .18], dir: [-.5, .70, .60],  ray: .45, wet: 0, flow: [], props: ['grass', 'rocks', 'flags', 'birds'], amb: 'dust' },
  { id: 2, yb: .77,  sun: [.36, .02], key: [.95, 1.0, .72], sky: [.42, .60, .46], gnd: [.22, .28, .14], dir: [-.45, .85, .35], ray: 1.0, wet: .06, flow: [], props: ['grass', 'rocks', 'torch'], amb: 'leaf' },
  { id: 3, yb: .75,  sun: [.68, .14], key: [.95, .97, .86], sky: [.50, .64, .70], gnd: [.34, .30, .20], dir: [.5, .80, .45],   ray: .6, wet: .22, flow: [[.59, .40, .67, .62, 1], [.48, .60, .92, .73, 0]], props: ['grass', 'rocks', 'torch', 'birds'], amb: 'leaf' },
  { id: 4, yb: .735, sun: [.64, .10], key: [1.0, .92, .74], sky: [.60, .72, .90], gnd: [.62, .44, .26], dir: [-.5, .80, .50],  ray: .4, wet: 0, flow: [], props: ['rocks', 'flags', 'torch', 'birds'], amb: 'dust' },
  { id: 5, yb: .83,  sun: [.77, .30], key: [1.0, .60, .30], sky: [.52, .36, .46], gnd: [.45, .22, .12], dir: [.7, .50, .45],   ray: 1.1, wet: 0, flow: [], props: ['grass', 'rocks', 'torch', 'birds'], amb: 'ember' },
];

// ─── Frame data ───────────────────────────────────────────────
// s/a/r = inicio/activo/recuperación · hit/blk = ventaja en golpe/bloqueo
// g = guardia: m medio, l bajo, o por encima · lv = fuerza 0 ligera,1 media,2 fuerte
// c = cancelable en: c cadena, s especial, u súper (y Drive Rush)
const N = (id, pose, s, a, r, dmg, hit, blk, lv, g, c, x = {}) =>
  ({ id, pose, s, a, r, dmg, hit, blk, lv, g, c, push: [.040, .058, .075][lv], ...x });
export const MOVES = {
  '5LP': N('5LP', 8, 4, 3, 8, 300, 4, -1, 0, 'm', 'csu', { nx: ['5LP', '5MP', '2LP', '5LK'] }),
  '5MP': N('5MP', 9, 6, 4, 13, 600, 5, -1, 1, 'm', 'csu', { nx: ['5HP'], lx: .05 }),
  '5HP': N('5HP', 9, 10, 4, 19, 850, 3, -4, 2, 'm', 'su', { lx: .28, wind: 1 }),
  '5LK': N('5LK', 11, 5, 3, 10, 300, 2, -2, 0, 'm', 'csu', { nx: ['5MK', '2LK'], rx: .86 }),
  '5MK': N('5MK', 11, 8, 4, 15, 650, 4, -3, 1, 'm', 'csu', { nx: ['5HK'], lx: .06 }),
  '5HK': N('5HK', 11, 12, 4, 20, 950, 6, -4, 2, 'm', 'u', { lx: .26, spin: 1 }),
  '2LP': N('2LP', 8, 4, 2, 9, 280, 4, -1, 0, 'm', 'csu', { cr: 1, nx: ['2LP', '2LK', '2MP'], sy: .70 }),
  '2MP': N('2MP', 9, 6, 3, 13, 580, 5, -1, 1, 'm', 'csu', { cr: 1, nx: ['2HP'], sy: .74 }),
  '2HP': N('2HP', 12, 9, 5, 22, 850, 1, -10, 2, 'm', 'su', { cr: 1, up: 1, aa: 1 }),
  '2LK': N('2LK', 10, 5, 3, 10, 220, 2, -3, 0, 'l', 'c', { cr: 1, nx: ['2LK', '2LP', '2MK'], rx: .86 }),
  '2MK': N('2MK', 10, 8, 3, 17, 520, 1, -5, 1, 'l', 'su', { cr: 1 }),
  '2HK': N('2HK', 10, 10, 3, 24, 900, 0, -12, 2, 'l', '', { cr: 1, kd: 1, lx: .2, spin: 1 }),
  '8LP': N('8LP', 5, 4, 12, 4, 300, 6, 2, 0, 'o', '', { air: 1 }),
  '8MP': N('8MP', 5, 6, 8, 4, 550, 9, 4, 1, 'o', '', { air: 1 }),
  '8HP': N('8HP', 5, 8, 7, 4, 800, 12, 6, 2, 'o', '', { air: 1 }),
  '8LK': N('8LK', 6, 4, 12, 4, 300, 6, 2, 0, 'o', '', { air: 1 }),
  '8MK': N('8MK', 6, 6, 8, 4, 550, 9, 4, 1, 'o', '', { air: 1 }),
  '8HK': N('8HK', 6, 9, 7, 4, 800, 12, 6, 2, 'o', '', { air: 1 }),
  // Golpe Drive: acorazado, empuja a la pared
  DI: N('DI', 9, 26, 3, 34, 900, 0, -3, 2, 'm', '', { di: 1, armor: 2, lx: .55, wind: 1, push: .17 }),
  // Contragolpe Drive (en bloqueo, 2 barras)
  REV: N('REV', 9, 18, 3, 26, 500, 0, -6, 2, 'm', '', { kd: 1, inv: 20, push: .14, lx: .3 }),
  TH: N('TH', 13, 5, 3, 24, 1200, 0, 0, 2, 't', '', { throw: 1 }),
};
export const SPECIALS = {
  proj:  N('proj', 17, 14, 2, 30, 700, 0, -4, 1, 'm', 'u', { proj: { v: .085, hits: 1 }, k: 's' }),
  dp:    N('dp', 18, 5, 12, 34, 1300, 0, -26, 2, 'm', 'u', { kd: 2, inv: 8, aa: 1, up: 1, rise: 1, k: 's', push: .035 }),
  rush:  N('rush', 17, 13, 6, 20, 1050, 0, -7, 2, 'm', 'u', { kd: 1, dash: .115, k: 's', push: .10 }),
  quake: N('quake', 18, 18, 3, 26, 800, 0, -5, 2, 'l', 'u', { proj: { v: .070, hits: 1, low: 1 }, kd: 1, k: 's' }),
  spin:  N('spin', 17, 12, 20, 18, 1050, 0, -6, 1, 'm', 'u', { hits: 3, gap: 7, dash: .055, kd: 1, whirl: 1, k: 's', push: .03 }),
};
export const SUPERS = {
  1: N('SA1', 17, 9, 20, 34, 2000, 0, -18, 2, 'm', '', { sup: 1, hits: 4, gap: 5, dash: .10, inv: 12, kd: 1, push: .045 }),
  2: N('SA2', 18, 11, 3, 46, 2900, 0, -16, 2, 'm', '', { sup: 2, inv: 14, kd: 1, proj: { v: .115, hits: 5, big: 1 } }),
  3: N('SA3', 17, 11, 8, 48, 4300, 0, -30, 2, 'm', '', { sup: 3, inv: 24, dash: .16, kd: 1, cine: 1, push: .06 }),
};
// Versión Overdrive (2 barras de Drive): más daño, más rápida
export const overdrive = m => ({ ...m, id: m.id + 'OD', od: 1, dmg: m.dmg * 1.25, s: Math.max(4, m.s - 3), blk: m.blk + 3, dash: m.dash && m.dash * 1.25, hits: m.hits && m.hits + 1,
  proj: m.proj && { ...m.proj, v: m.proj.v * 1.35, hits: m.proj.hits + 1 }, inv: Math.max(m.inv || 0, m.id === 'dp' ? 14 : 0), kd: m.kd || 1 });
