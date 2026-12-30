// HUD en DOM: vida con daño retardado, Drive de 6 segmentos, rondas, tiempo, combos, súper y datos de entrenamiento
import { DRIVE_MAX, BAR, LEVEL, ELEMENTS } from './data.js'; import { t, superName, lang } from './i18n.js';
const css = c => `rgb(${c.map(v => v * 255 | 0).join(',')})`, $ = (r, q) => r.querySelector(q);
export class HUD {
  constructor(root, url) {
    this.root = root; this.url = url;
    root.innerHTML = [0, 1].map(i => `<div class="side s${i}"><div class="port"><img alt=""></div><div class="bars"><div class="nm"><b></b><span class="pips"><i></i><i></i></span></div><div class="hp"><u class="gh"></u><u class="fl"></u></div><div class="drv">${'<i><u></u></i>'.repeat(6)}</div></div></div>`).join('') + `<div class="clock"><b>99</b></div><div class="combo c0"><b></b><span></span></div><div class="combo c1"><b></b><span></span></div><div class="msg m0"></div><div class="msg m1"></div><div class="sa a0"><b>0</b><i><u></u></i></div><div class="sa a1"><b>0</b><i><u></u></i></div><div class="cut"><div class="stroke"></div><img alt=""><h2></h2></div><div class="big"><h1></h1></div><canvas class="boxes"></canvas><div class="tr"><table><tbody></tbody></table><canvas class="fm" width="600" height="44"></canvas></div>`;
    this.s = [0, 1].map(i => { const e = $(root, '.s' + i); return { e, img: $(e, 'img'), nm: $(e, '.nm b'), pips: e.querySelectorAll('.pips i'), hp: $(e, '.fl'), gh: $(e, '.gh'), drv: [...e.querySelectorAll('.drv i')], du: [...e.querySelectorAll('.drv u')], sa: $(root, '.a' + i), combo: $(root, '.c' + i), msg: $(root, '.m' + i), g: 1, ct: 0, mt: 0 }; });
    this.clock = $(root, '.clock b'); this.big = $(root, '.big'); this.cut = $(root, '.cut'); this.box = $(root, '.boxes'); this.tr = $(root, '.tr'); this.fm = $(root, '.fm'); this.cells = [];
  }
  start(w, tr) { this.box.style.display = 'none'; this.root.classList.toggle('training', !!tr); w.f.forEach((f, i) => { const s = this.s[i]; s.img.src = this.url(`assets/portraits/p${f.id}.webp`); s.nm.textContent = f.r.name; s.g = 1; s.ct = s.mt = 0; s.combo.className = 'combo c' + i; s.msg.className = 'msg m' + i; s.e.style.setProperty('--el', css(ELEMENTS[f.r.el].a)); s.sa.style.setProperty('--el', css(ELEMENTS[f.r.el].a)); }); this.cells = []; this.big.className = 'big'; this.cut.className = 'cut'; this.last = null; }
  announce(txt, cls = '', ms = 1100) { const b = this.big; b.className = 'big'; void b.offsetWidth; $(b, 'h1').textContent = txt; b.className = 'big on ' + cls; clearTimeout(this.bt); this.bt = setTimeout(() => b.className = 'big', ms); }
  message(i, txt, cls = '') { const s = this.s[i]; s.msg.className = 'msg m' + i; void s.msg.offsetWidth; s.msg.textContent = txt; s.msg.className = `msg m${i} on ${cls}`; s.mt = 1.1; }
  cutin(f, i, lv) { const c = this.cut, E = ELEMENTS[f.r.el]; c.className = 'cut'; void c.offsetWidth; c.style.setProperty('--a', css(E.a)); c.style.setProperty('--b', css(E.b)); $(c, 'img').src = this.url(`assets/portraits/c${f.id}.webp`); $(c, 'h2').textContent = lv === 3 ? superName(f.id) : `${t('sa')} ${lv}`; c.className = `cut on l${lv} d${f.dir > 0 ? 0 : 1}`; clearTimeout(this.cT); this.cT = setTimeout(() => c.className = 'cut', lv === 3 ? 1080 : 900); }
  update(w, dt, tr) {
    this.root.classList.toggle('cine', w.freeze > 0 || !!w.cine || (w.phase === 'intro' && w.pt < 100));
    w.f.forEach((f, i) => {
      const s = this.s[i], o = w.other(f), h = f.hp / f.maxHp; s.hp.style.transform = `scaleX(${h})`; s.hp.classList.toggle('low', h <= .25);
      if (!f.is('hitstun', 'air', 'splat', 'crumple', 'knock', 'cine', 'thrown') || s.g < h) s.g = Math.max(h, s.g - dt * .55); s.gh.style.transform = `scaleX(${s.g})`;
      s.du.forEach((u, n) => u.style.transform = `scaleX(${Math.max(0, Math.min(1, f.drive / BAR - n))})`); s.e.classList.toggle('burn', f.burnout);
      const lv = Math.floor(f.sup / LEVEL); if (s.lv !== lv) { s.lv = lv; $(s.sa, 'b').textContent = lv; s.sa.classList.toggle('max', lv >= 3); s.sa.classList.toggle('rdy', lv > 0); } $(s.sa, 'u').style.transform = `scaleX(${lv >= 3 ? 1 : f.sup / LEVEL - lv})`;
      s.pips.forEach((p, n) => p.className = n < f.wins ? 'on' : '');
      if (f.combo > 1) { s.ct = 1.1; const k = f.combo + '|' + f.comboDmg; if (s.ck !== k) { s.ck = k; $(s.combo, 'b').textContent = f.combo; $(s.combo, 'span').innerHTML = `${t('hits')}<em>${f.comboDmg}</em>`; s.combo.className = 'combo c' + i; void s.combo.offsetWidth; s.combo.className = `combo c${i} on`; } }
      else if (s.ct > 0 && (s.ct -= dt) <= 0) { s.combo.className = 'combo c' + i; s.ck = ''; } if (s.mt > 0 && (s.mt -= dt) <= 0) s.msg.className = 'msg m' + i;
    });
    const T = tr ? '∞' : String(Math.ceil(w.time / 60)).padStart(2, '0'); if (this.ct !== T) { this.ct = T; this.clock.textContent = T; this.clock.classList.toggle('hot', !tr && w.time < 600); }
  }
  // ── Entrenamiento ──
  meter(w) { const st = f => { if (f.state === 'attack') { const m = f.move; return f.t <= m.s ? 1 : f.t <= m.s + m.a ? 2 : 3; } if (f.is('hitstun', 'crumple', 'splat', 'air', 'knock', 'getup', 'thrown')) return 4; if (f.state === 'blockstun') return 5; if (f.is('parry', 'rush', 'dashF', 'dashB', 'prejump', 'land', 'parryRec')) return 6; return 0; }; const c = w.f.map(st); if (c[0] || c[1]) { if (this.idleN > 24) this.cells = []; this.idleN = 0; } else this.idleN = (this.idleN || 0) + 1; if (this.idleN < 6) { this.cells.push(c); if (this.cells.length > 75) this.cells.shift(); } }
  training(w, cfg, R) {
    this.tr.style.display = cfg.data ? '' : 'none'; const a = w.f[0], m = a.move || this.last; if (a.move) this.last = a.move;
    if (cfg.data) {
      const ad = a.lastAdv, key = (m?.id || '') + ad + a.comboDmg + lang(); if (key !== this.tk) { this.tk = key; const row = [[t('move'), m ? m.id : '–'], [t('startup'), m ? m.s + 1 : '–'], [t('active'), m ? m.a : '–'], [t('recov'), m ? m.r : '–'], [t('adv'), ad == null ? '–' : ad === 'KD' ? 'KD' : (ad > 0 ? '+' : '') + Math.round(ad), typeof ad === 'number' ? (ad >= 0 ? 'pos' : 'neg') : ''], [t('dmg'), m ? Math.round(m.dmg) : '–']]; $(this.tr, 'tbody').innerHTML = '<tr>' + row.map(r => `<th>${r[0]}</th>`).join('') + '</tr><tr>' + row.map(r => `<td class="${r[2] || ''}">${r[1]}</td>`).join('') + '</tr>'; }
      const g = this.fm.getContext('2d'), C = ['#2a2530', '#27c46b', '#ff3b4e', '#3f8cff', '#ffc21a', '#b07cff', '#8b93a7']; g.clearRect(0, 0, 600, 44); for (let i = 0; i < 75; i++) { const c = this.cells[i] || [0, 0]; for (let j = 0; j < 2; j++) { g.fillStyle = C[c[j]]; g.fillRect(i * 8, j * 23, 7, 20); } }
    }
    const b = this.box, on = cfg.box; b.style.display = on ? 'block' : 'none'; if (!on) return; const W = b.clientWidth, H = b.clientHeight; if (b.width !== W || b.height !== H) { b.width = W; b.height = H; } const g = b.getContext('2d'); g.clearRect(0, 0, W, H); g.lineWidth = 2;
    const q = (r, f, s) => { const p = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(v => R.project(...v)); g.beginPath(); p.forEach(v => g.lineTo(v[0] * W, v[1] * H)); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = s; g.stroke(); };
    for (const f of w.f) { q({ x0: f.x - .30 * f.k, x1: f.x + .30 * f.k, y0: f.y, y1: f.y + f.H * .9 }, '#ffe14a14', '#ffe14a88'); for (const h of f.hurtboxes()) q(h, h.t === 'limb' ? '#3fa9ff30' : '#2fe07a30', h.t === 'limb' ? '#3fa9ff' : '#2fe07a'); const h = f.hitbox(); if (h) q(h, '#ff304a66', '#ff304a'); } for (const p of w.projs) q({ x0: p.x - p.r, x1: p.x + p.r, y0: p.y - p.r, y1: p.y + p.r }, '#ff304a55', '#ff304a');
  }
}
