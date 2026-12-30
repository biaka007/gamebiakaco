// ─────────────────────────────────────────────────────────────
// PUNTO DE ENTRADA: bucle a 60 Hz, modos de juego, menús y "director" de efectos
// ─────────────────────────────────────────────────────────────
import { World } from './world.js'; import { AI } from './ai.js'; import { Renderer } from './renderer.js'; import { Camera } from './camera.js'; import { VFX, CELL } from './vfx.js';
import { HUD } from './hud.js'; import { Sound } from './audio.js'; import { Input } from './input.js'; import { ROSTER, STAGES, ELEMENTS, B, WALL, SPECIALS, DRIVE_MAX, SUPER_MAX } from './data.js';
import { t, setLang, lang, LANGS, stageName, superName } from './i18n.js';

const $ = q => document.querySelector(q), url = p => (window.__EMBED && window.__EMBED[p]) || p, css = c => `rgb(${c.map(v => v * 255 | 0).join(',')})`;
const isTouch = matchMedia('(pointer:coarse)').matches || /[?&]touch/.test(location.search);
const cfg = { lang: 0, music: .7, sfx: .9, diff: 1, gfx: 'auto', size: 1, alpha: .75, shake: 1, vib: 1 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('savannah-fighters') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('savannah-fighters', JSON.stringify(cfg)); } catch (e) {} };
setLang(cfg.lang);

const snd = new Sound(url), cam = new Camera(), vfx = new VFX(), hud = new HUD($('#hud'), url), input = new Input($('#touch'));
let R = null, W = null, ais = [null, null], mode = 'arcade', running = false, paused = false, acc = 0, last = 0, time = 0, slow = 1, slowT = 0, stageId = 0, sel = [0, 1], ladder = [], rung = 0, p2cpu = true, resultT = 0, over = false;
const tr = { dummy: 0, box: true, data: true, inf: true };
// Las texturas pasan por fetch → blob para que WebGL las acepte también dentro de un iframe aislado
const imgs = {}, pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src.slice(0, 60))); i.src = src; });
const load = p => imgs[p] || (imgs[p] = (async () => { const u = url(p); if (u.startsWith('data:')) return pic(u); try { const r = await fetch(u); if (!r.ok) throw new Error(p); return await pic(URL.createObjectURL(await r.blob())); } catch (e) { return pic(u); } })().catch(e => { delete imgs[p]; throw e; }));

// ─── Pantallas ───────────────────────────────────────────────
let screen = '', backTo = null;
function show(id) { screen = id; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id)); $('#game').classList.toggle('on', id === '' || id === 'pause' || id === 'result'); setTimeout(() => { if (!isTouch) document.querySelector(`#${id || 'x'} button`)?.focus({ preventScroll: true }); }, 30); if (id && id !== 'pause' && id !== 'result' && id !== 'loading') snd.music('menu'); }
const btn = (label, fn, cls = '', sub = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.innerHTML = `<b>${label}</b>${sub ? `<small>${sub}</small>` : ''}`; b.onclick = () => { snd.unlock(); snd.ui(); fn(); }; return b; };
function menu() {
  const m = $('#menu nav'); m.innerHTML = '';
  m.append(btn(t('arcade'), () => { mode = 'arcade'; p2cpu = true; select(0); }, 'hot', t('arcadeD')), btn(t('versus'), () => { mode = 'versus'; select(0); }, '', t('versusD')), btn(t('training'), () => { mode = 'training'; p2cpu = true; select(0); }, '', t('trainingD')), btn(t('options'), () => options('menu'), '', t('optionsD')), btn(t('moves'), () => moves('menu'), 'thin'));
  show('menu');
}
let step = 0;
function select(n) {
  step = n; const s = $('#select'), g = s.querySelector('.grid'), st = s.querySelector('.stages'), f = s.querySelector('footer'); s.dataset.step = n; g.innerHTML = st.innerHTML = f.innerHTML = '';
  s.querySelector('h2').textContent = n === 0 ? t('pick1') : n === 1 ? (mode === 'versus' && !p2cpu ? t('pick2h') : t('pick2')) : t('stage');
  if (n < 2) ROSTER.forEach((r, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'card' + (sel[n] === i ? ' on' : ''); b.style.setProperty('--el', css(ELEMENTS[r.el].a)); b.innerHTML = `<img src="${url(`assets/portraits/p${i}.webp`)}" alt="${r.name}"><b>${r.name}</b>`; b.onclick = () => { snd.unlock(); if (sel[n] === i && b.classList.contains('on') && b.dataset.k) return go(); g.querySelectorAll('.card').forEach(q => { q.classList.remove('on'); delete q.dataset.k; }); b.classList.add('on'); b.dataset.k = 1; sel[n] = i; snd.ui(420 + i * 40); prev(); }; g.append(b); });
  else STAGES.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'stg' + (stageId === i ? ' on' : ''); b.innerHTML = `<img src="${url(`assets/stages/s${i}.jpg`)}" alt=""><b>${stageName(i)}</b>`; b.onclick = () => { snd.unlock(); stageId = i; snd.ui(); go(); }; st.append(b); });
  const go = () => { snd.ui(880); if (mode === 'arcade') { const boss = sel[0] === 9 ? 4 : 9; ladder = ROSTER.map((_, i) => i).filter(i => i !== sel[0] && i !== boss).sort(() => Math.random() - .5).slice(0, 7).concat(boss); rung = 0; arcadeNext(); } else if (n < 2) select(n + 1); else begin(); };
  f.append(btn(t('back'), () => n ? select(n - 1) : menu(), 'thin'));
  if (mode === 'versus' && n === 1) for (const [k, v] of [['human', false], ['cpu', true]]) { const b = btn(t(k), () => { p2cpu = v; select(1); }, 'thin' + (p2cpu === v ? ' on' : '')); f.append(b); }
  if (n < 2) f.append(btn(t('ok'), go, 'hot')); prev(); show('select');
}
function prev() { const s = $('#select'); [0, 1].forEach(i => { const e = s.querySelector('.pv' + i), vis = i === 0 || (step >= 1 && mode !== 'arcade'); e.classList.toggle('on', vis); if (!vis) return; const r = ROSTER[sel[i]]; e.style.setProperty('--el', css(ELEMENTS[r.el].a)); const bar = (l, v) => `<i style="--v:${v}"><u></u></i>`; e.innerHTML = `<img src="${url(`assets/portraits/p${sel[i]}.webp`)}" alt=""><div><h3>${r.name}</h3><p>${superName(sel[i])}</p></div>`; }); }
function row(label, nodes) { const d = document.createElement('div'); d.className = 'row'; d.innerHTML = `<span>${label}</span>`; const q = document.createElement('div'); q.className = 'seg'; q.append(...[].concat(nodes)); d.append(q); return d; }
function options(back) {
  backTo = back; const o = $('#options .body'); o.innerHTML = '';
  const seg = (key, list, fn) => list.map(([v, l]) => { const b = btn(l, () => { cfg[key] = v; save(); fn && fn(); options(back); }, 'opt' + (cfg[key] === v ? ' on' : '')); return b; });
  const rng = (key, a, b, st, fn) => { const i = document.createElement('input'); i.type = 'range'; i.min = a; i.max = b; i.step = st; i.value = cfg[key]; i.setAttribute('aria-label', key); i.oninput = () => { cfg[key] = +i.value; save(); fn && fn(); }; return i; };
  o.append(row(t('music'), rng('music', 0, 1, .05, () => snd.vol(cfg.music, cfg.sfx))), row(t('sfx'), rng('sfx', 0, 1, .05, () => { snd.vol(cfg.music, cfg.sfx); })), row(t('language'), seg('lang', LANGS.map((l, i) => [i, l]), () => setLang(cfg.lang))), row(t('diff'), seg('diff', [0, 1, 2, 3].map(i => [i, t('d' + i)]))), row(t('gfx'), seg('gfx', ['auto', 'low', 'med', 'high'].map(k => [k, t(k)]), gfx)), row(t('shake'), seg('shake', [[1, t('on')], [0, t('less')]])), row(t('size'), rng('size', .8, 1.25, .05, pads)), row(t('alpha'), rng('alpha', .25, 1, .05, pads)), row(t('vib'), seg('vib', [[1, t('on')], [0, t('off')]], pads)));
  const f = $('#options footer'); f.innerHTML = ''; f.append(btn(t('back'), () => back === 'pause' ? pause(true) : menu(), 'hot')); $('#options h2').textContent = t('options'); show('options');
}
function moves(back) {
  const id = back === 'pause' && W ? W.f[0].id : sel[0], sp = ROSTER[id].sp, k = (...a) => a.map(q => `<kbd>${q}</kbd>`).join(''), b = q => t('b_' + q);
  const rows = [[t('mv_move'), k('A', 'D', 'S', 'W'), '●'], [t('mv_dash'), k('D', 'D'), '● →→'], [t('mv_block'), k('A'), '● ←'], [t('mv_norm'), k('U', 'I', 'O') + ' / ' + k('J', 'K', 'L'), 'LP MP HP / LK MK HK'], [t('mv_chain'), k('U') + '›' + k('I') + '›' + k('O') + '›' + k('M') + '›' + k(','), `LP › MP › HP › ${b('SP')} › ${b('SA')}`],
    [t('sp_' + sp.n), k('M') + ' · ↓↘→ + ' + k('U'), b('SP')], [t('sp_' + sp.f), k('D', 'M') + ' · →↓↘ + ' + k('U'), '● → + ' + b('SP')], [t('sp_' + sp.b), k('S', 'M') + ' · ↓↙← + ' + k('U'), '● ↓ + ' + b('SP')], [t('mv_od'), k('U', 'I'), `${b('PA')} + ${b('SP')}`],
    [t('mv_di'), k('P'), b('DI')], [t('mv_rev'), k('P'), b('DI')], [t('mv_pa'), k('Ñ') + ' / ' + k('Space'), b('PA')], [t('mv_dr'), k('H'), b('DR')], [t('mv_throw'), k('N') + ' · ' + k('U', 'J'), b('TH')], [t('sa') + ' 1', k(',') + ' · ↓↘→↓↘→ + ' + k('U'), b('SA')], [t('sa') + ' 2', k('A', ',') + ' · ↓↙←↓↙← + ' + k('U'), '● ← + ' + b('SA')], [t('sa') + ' 3 · ' + superName(id), k('S', ',') + ' · ↓↘→↓↘→ + ' + k('J'), '● ↓ + ' + b('SA')]];
  $('#moves h2').textContent = `${t('moves')} · ${ROSTER[id].name}`; $('#moves .body').innerHTML = `<div class="mv hd"><span></span><span>${t('kb')}</span><span>${t('touch')}</span></div>` + rows.map(r => `<div class="mv"><span>${r[0]}</span><span>${r[1]}</span><span>${r[2]}</span></div>`).join('');
  const f = $('#moves footer'); f.innerHTML = ''; f.append(btn(t('back'), () => back === 'pause' ? pause(true) : menu(), 'hot')); show('moves');
}
function pause(force) { if (!W || over && !force) return; paused = true; const n = $('#pause nav'); n.innerHTML = ''; n.append(btn(t('resume'), resume, 'hot'), btn(t('moves'), () => moves('pause')), btn(t('options'), () => options('pause')), btn(t('quit'), quit, 'thin')); $('#pause h2').textContent = t('pause'); show('pause'); input.playing = false; }
function resume() { paused = false; last = performance.now(); show(''); input.playing = true; pads(); W && W.f.forEach(f => f.buf = []); }
function quit() { W = null; running = false; paused = false; over = false; input.playing = false; vfx.reset(); menu(); }

// ─── Preparar combate ────────────────────────────────────────
let autoQ = 'high', slowN = 0, fpsT = 0, fpsN = 0;
function gfx() { if (!R) return; const mem = navigator.deviceMemory || 8; autoQ = isTouch ? (mem <= 3 ? 'low' : 'med') : 'high'; const q = cfg.gfx === 'auto' ? autoQ : cfg.gfx; if (R.qn !== q || !R.qset) { R.setQuality(q); R.qset = 1; } vfx.q = R.q.q; slowN = 0; }
function pads() { const two = mode === 'versus' && !p2cpu; if (isTouch) input.build(two, cfg); else { input.root.innerHTML = ''; input.root.className = ''; input.pads = [null, null]; input.two = two; } document.body.classList.toggle('touch', isTouch); }
function arcadeNext() { sel[1] = ladder[rung]; stageId = [0, 1, 2, 3, 4, 5, 0, 4][rung % 8]; begin(); }
async function begin() {
  show('loading'); $('#loading b').textContent = t('loading') + '…'; const vs = $('#loading .vs'); vs.innerHTML = [0, 1].map(i => `<div class="v${i}" style="--el:${css(ELEMENTS[ROSTER[sel[i]].el].a)}"><img src="${url(`assets/portraits/p${sel[i]}.webp`)}" alt=""><h3>${ROSTER[sel[i]].name}</h3></div>`).join('') + '<em>VS</em>'; const pr = $('#loading u'); pr.style.transform = 'scaleX(.05)';
  if (mode === 'arcade') $('#loading b').textContent = `${t('stageN')} ${rung + 1} / ${ladder.length}`;
  try { if (!R) { R = new Renderer($('#gl')); gfx(); } } catch (e) { console.error(e); $('#loading b').textContent = e.message === 'WEBGL2' ? t('err3d') : e.message; vs.innerHTML = ''; const x = btn(t('back'), menu, 'thin'); vs.append(x); return; }
  const ps = [`assets/stages/s${stageId}.jpg`, ...new Set(sel.flatMap(i => [`assets/fighters/f${i}.webp`, `assets/fighters/n${i}.webp`, `assets/portraits/c${i}.webp`]))]; let n = 0; const T0 = performance.now();
  let im; try { im = await Promise.all(ps.map(p => load(p).then(i => { pr.style.transform = `scaleX(${++n / ps.length})`; return i; }))); } catch (e) { $('#loading b').textContent = 'Error: ' + e.message; vs.append(btn(t('back'), menu, 'thin')); return; }
  await new Promise(r => setTimeout(r, Math.max(0, 1100 - (performance.now() - T0)))); if (screen !== 'loading') return;
  R.dropFighters(sel); for (const i of sel) R.loadFighter(i, await load(`assets/fighters/f${i}.webp`), await load(`assets/fighters/n${i}.webp`)); R.setStage(stageId, im[0]);
  startMatch();
}
function startMatch() {
  W = new World(sel[0], sel[1], { training: mode === 'training' }); vfx.reset(); hud.start(W, mode === 'training'); over = false; paused = false; slow = 1; slowT = 0; acc = 0;
  const d = [.12, .42, .72, .95][cfg.diff]; const lv = mode === 'arcade' ? Math.min(1, d * .75 + rung * .045) : d; ais = [null, mode === 'versus' && !p2cpu ? null : new AI(W, 1, lv)]; if (window.__demo) ais[0] = new AI(W, 0, .8);
  if (mode === 'training') { W.phase = 'fight'; W.f.forEach(f => f.sup = SUPER_MAX); W.f[0].x = -.9; W.f[1].x = .9; } else roundIntro();
  show(''); input.playing = true; pads(); running = true; last = performance.now(); snd.music('stage' + (stageId % 5 + 1)); trainBar(); cam.reduce = !cfg.shake; hint();
}
function hint() { const h = $('#hint'); if (isTouch || mode === 'training' || mode === 'arcade' && rung) { h.textContent = ''; return; } h.innerHTML = '<kbd>WASD</kbd> · <kbd>U I O</kbd> <kbd>J K L</kbd> · <kbd>M</kbd> ' + t('b_SP') + ' · <kbd>,</kbd> ' + t('b_SA') + ' · <kbd>P</kbd> IMPACT · <kbd>Space</kbd> PARRY · <kbd>H</kbd> RUSH · <kbd>N</kbd> ' + t('b_TH') + ' · <kbd>Esc</kbd>'; h.className = 'on'; setTimeout(() => h.className = '', 9000); }
function roundIntro() { const last = W.f[0].wins === 1 && W.f[1].wins === 1; W._ann = 0; W._annT = last ? t('final') : `${t('round')} ${W.round}`; }
function trainBar() { const b = $('#trbar'); b.innerHTML = ''; b.classList.toggle('on', mode === 'training'); if (mode !== 'training') return; const add = (l, fn, on) => { const q = btn(l, () => { fn(); trainBar(); }, 'thin' + (on ? ' on' : '')); q.tabIndex = -1; b.append(q); }; add(`${t('tDummy')}: ${t('dm' + tr.dummy)}`, () => tr.dummy = (tr.dummy + 1) % 5); add(t('tBox'), () => tr.box = !tr.box, tr.box); add(t('tData'), () => tr.data = !tr.data, tr.data); add(t('tInf'), () => tr.inf = !tr.inf, tr.inf); add(t('tReset'), () => resetTr()); }
function resetTr() { W.newRound(); W.phase = 'fight'; W.f.forEach(f => f.sup = SUPER_MAX); W.f[0].x = -.9; W.f[1].x = .9; vfx.decals = []; W.f.forEach(f => f.wear = 0); }

// ─── Director: convierte eventos de la simulación en espectáculo ─
const vib = n => { if (isTouch && cfg.vib) navigator.vibrate?.(n); };
function director(w) {
  for (const { type, f, d } of w.events) {
    const i = f ? w.f.indexOf(f) : 0, el = f?.r.el, E = f && ELEMENTS[el];
    switch (type) {
      case 'fight': W.f.forEach(q => q.wear = q.wear || 0); if (mode !== 'training') hud.announce(t('fight'), 'go', 800); snd.drum(1.2); cam.kick(.05); break;
      case 'attack': f._sw = 0; break;
      case 'dash': vfx.dust(f.x, 5, .8); snd.whoosh(0); break; case 'jump': vfx.dust(f.x, 5, .7); snd.whoosh(0); break; case 'land': vfx.dust(f.x, 6, .8); break;
      case 'thud': vfx.dust(f.x, 14, 1.6); vfx.debris(f.x, 7, .8); vfx.shock(f.x, .1, .8, .010); cam.kick(.07); snd.osc(90, 35, .22, .8); snd.hiss('lowpass', 600, 120, .2, .5); break;
      case 'rush': hud.message(i, t('rush'), 'gr'); snd.rush(); vfx.dust(f.x, 10, 1.4); vfx.shock(f.x, 1 * f.k, .9, .014); vfx.ca = .006; break;
      case 'impactStart': hud.message(i, t('impact'), 'im'); snd.impact(); f._di = 1; break;
      case 'reversal': hud.message(i, t('reversal'), 'im'); snd.impact(); vfx.flash = .2; break;
      case 'parryStart': vfx.shock(f.x + f.dir * .2, 1.05 * f.k, .6, .008, .22); break;
      case 'proj': snd.whoosh(2); snd.osc(400, 90, .3, .4, 'sawtooth'); vfx.star(d.m.proj ? f.x + f.dir * .8 : f.x, 1.05 * f.k, d.m.sup ? 1.6 : .8, E.l); vfx.light(f.x + f.dir, 1.1, .6, E.l, 3, .3); break;
      case 'clash': vfx.impact(d.x, d.y, 1, 2); vfx.sparks(d.x, d.y, -1, [1, .8, .52], 16); cam.kick(.06); snd.parry(0); break;
      case 'block': vfx.star(d.x, d.y, .20 + d.m.lv * .07, [.86, .92, 1], .08); vfx.sparks(d.x, d.y, -d.a.dir, [.88, .93, 1], 5 + d.m.lv * 4, 4); vfx.shock(d.x, d.y, .4 + d.m.lv * .2, .006 + d.m.lv * .004, .2); cam.kick(.012 + d.m.lv * .014); snd.block(); if (d.m.di) { vfx.impact(d.x, d.y, d.a.dir, 2); vfx.debris(f.x, 8); snd.hit(2); } vib(8); break;
      case 'parry': vfx.star(d.x, d.y, d.perfect ? .9 : .45, [.75, .92, 1], .16); vfx.shock(d.x, d.y, d.perfect ? 2 : 1, d.perfect ? .03 : .014, .35); snd.parry(d.perfect); if (d.perfect) { hud.message(i, t('perfectP'), 'pa'); vfx.flash = .35; vfx.lines = .3; vfx.lineC = [.9, .96, 1]; vfx.ca = .01; cam.kick(.04, .1); slow = .35; slowT = .35; } break;
      case 'armor': vfx.impact(d.x, d.y, -f.dir, 1); snd.hit(1); cam.kick(.05); break;
      case 'hit': hitFX(w, f, d, i); break;
      case 'grab': snd.whoosh(1); break; case 'tech': vfx.impact(d.x, d.y, 1, 1); snd.block(); hud.message(0, t('tech')); hud.message(1, t('tech')); break;
      case 'burnout': hud.message(i, t('burnout'), 'bu'); snd.osc(300, 40, .7, .5, 'sawtooth'); break;
      case 'wallsplat': { const o = w.other(f); hud.message(w.f.indexOf(o), t('splat'), 'im'); vfx.impact(f.x + d.side * .15, 1.1, -d.side, 2, 1.3); vfx.shock(f.x, 1.1, 2.4, .034, .42); vfx.decal(f.x, 0, .85, [.10, .07, .05], CELL.CRACK); vfx.debris(f.x, 18, 1.2); cam.kick(.2, .1); vfx.ca = .014; vfx.flash = .12; vfx.dust(f.x, 20, 1.8); snd.hit(2); snd.osc(80, 30, .3, .9); vib([30, 30, 60]); break; }
      case 'super': { const lv = d.lv; vfx.darkT = 1; vfx.acc = E.l; vfx.lines = .10; vfx.linesHold = 1; vfx.lineC = [1, .95, .86]; vfx.flash = .5; vfx.ca = .015; vfx.rad = .12; snd.super(); snd.duck = 1; snd.vol(); hud.cutin(f, i, lv); vfx.shock(f.x, 1.1 * f.k, 1.8, .03, .5); vfx.debris(f.x, 10); vfx.dust(f.x, 10, 1.4); vfx.light(f.x + f.dir * .5, 1.2, 1.1, E.l, 3.2, lv === 3 ? 1.6 : 1); f._sup = 1; vib([20, 40, 80]); break; }
      case 'cine': vfx.darkT = 1; vfx.acc = E.l; vfx.flash = .5; vfx.lines = .10; vfx.linesHold = 1; vfx.lineC = [1, .95, .86]; vfx.shock(d.x, d.y, 1.6, .03); cam.kick(.12); snd.hit(2); break;
      case 'cineHit': { const a = d.a; vfx.impact(d.x, d.y, a.dir, 2, d.last ? 1.8 : .9); if (d.last) { vfx.shock(d.x, d.y, 3.4, .05, .55); vfx.debris(d.x, 22, 1.3); vfx.dust(d.x, 16, 2); vfx.decal(d.x, 0, .9, [.10, .07, .05], CELL.CRACK); vfx.rad = .16; } vfx.flash = d.last ? .5 : .06; vfx.ca = d.last ? .018 : .008; cam.kick(d.last ? .32 : .09, .06); f.wear = Math.min(1, (f.wear || 0) + .12); snd.hit(2); if (d.last) { snd.osc(70, 28, .4, 1); snd.drum(1.2); } vib(d.last ? 120 : 25); break; }
      case 'cineEnd': endSuper(); break;
      case 'roundEnd': roundEnd(w, f, d); break;
    }
  }
  w.events.length = 0;
  for (const f of w.f) {   // estelas y auras continuas
    const m = f.move, el = f.r.el, E = ELEMENTS[el];
    if (m && w.freeze <= 0 && w.hitstop <= 0) {
      if (!m.proj && !m.throw && !f._sw && f.t >= m.s - 2) { f._sw = 1; vfx.swoosh(f, m, el); snd.whoosh(m.lv); if (m.di) { vfx.shock(f.x + f.dir * .8, 1.2 * f.k, 1.1, .018); vfx.dust(f.x, 10, 1.6); cam.kick(.05); } if (m.k || m.sup) vfx.light(f.x + f.dir * .5, 1.1, .6, E.l, 2, .35); }
      if (m.di && f.t < 27 && f.t % 5 === 0) vfx.dust(f.x, 2, .9);
      if ((m.k || m.sup) && f.t < m.s + m.a + 4) vfx.elem(el, f.x + f.dir * .35, f.y + (m.up ? 1.5 : 1.0) * f.k, m.sup ? .5 : .3, m.sup ? 4 : 2);
      if (m.whirl && f.t % 4 === 0 && f.t > m.s) vfx.add({ x: f.x, y: f.y + .3 + Math.random() * 1.2, z: .1, s: .6, s1: .8, life: .2, cell: CELL.SWOOSH, c: E.l, a: .8, rot: Math.random() * 6 });
    }
    if (w.freeze > 0 && w.freezeBy === f) vfx.elem(el, f.x, .8 * f.k, .7, 4, 0, 1);
    if (w.cine && w.cine.a === f && w.cine.t < 150) vfx.elem(el, f.x + f.dir * .2, 1.0 * f.k, .45, w.cine.t > 110 ? 5 : 2, 0, 1);
  }
  for (const p of w.projs) { const big = p.m.proj.big; vfx.elem(p.el, p.x, p.y, p.r * .8, big ? 9 : p.m.proj.low ? 4 : 3, p.dir * p.v * 30); if (p.t % 3 === 0) { vfx.add({ x: p.x, y: p.y, z: .25, s: p.r * 1.5, s1: p.r * 1.1, life: .09, cell: CELL.SPARK, c: ELEMENTS[p.el].l, a: 1.1 }); vfx.add({ x: p.x, y: p.y, z: .2, s: p.r * 2.6, life: .1, cell: CELL.GLOW, c: ELEMENTS[p.el].a, a: .9 }); } if (big && p.t % 4 === 0) { vfx.shock(p.x, p.y, 1, .012, .2); vfx.dust(p.x, 4, 1.4); cam.kick(.04); } if (p.m.proj.low && p.t % 4 === 0) { vfx.decal(p.x, 0, .3, [.10, .07, .05], CELL.CRACK); vfx.debris(p.x, 3, .7); } }
  if (vfx.darkT && !w.cine && w.freeze <= 0 && !w.f.some(f => f.move?.cine && f.t <= f.move.s + f.move.a) && !w.projs.some(p => p.m.sup)) if (!w.f.some(f => f.move?.sup && f.t < f.move.s + f.move.a)) endSuper();
  if (w.freeze <= 0 && vfx.linesHold && !w.cine) vfx.linesHold = 0;
}
function endSuper() { vfx.darkT = 0; vfx.linesHold = 0; snd.duck = 0; snd.vol(); }
function hitFX(w, f, d, i) {
  const a = d.a, lv = d.m.lv, big = d.big;
  vfx.impact(d.x, d.y, a.dir, lv, d.m.sup || d.m.di ? 1.35 : 1);
  if (big) { vfx.ca = .007; vfx.flash = Math.max(vfx.flash, .05); if (R.VP) { const p = R.project(d.x, d.y); vfx.center = [p[0], 1 - p[1]]; } if (d.m.di) { vfx.rad = .08; vfx.debris(f.x, 10); } if (!f.air) vfx.dust(f.x, 5, 1); }
  cam.kick([.014, .03, .075][lv] * (d.m.di ? 1.8 : 1), big ? .05 : 0); snd.hit(lv); vib([10, 18, 38][lv]);
  f.wear = Math.min(1, (f.wear || 0) + d.dmg / 9000);
  if (d.kind && a.combo === 1) hud.message(1 - i, t(d.kind), d.kind === 'punish' ? 'im' : '');
}
function roundEnd(w, f, d) {
  over = true; if (d.why === 'ko') { slow = .28; slowT = 1.1; vfx.flash = .8; vfx.lines = .35; vfx.lineC = [1, 1, 1]; vfx.rad = .14; cam.kick(.2, .12); snd.hit(2); snd.drum(1.3); hud.announce(t('ko'), 'ko', 1900); vib([60, 40, 120]); } else hud.announce(t(w.winner === 2 ? 'draw' : 'time'), 'ko', 1700);
  if (w.winner < 2) setTimeout(() => { if (W === w && over) hud.announce(d.perfect ? t('perfect') : `${w.f[w.winner].r.name} ${t('wins')}`, '', 1700); }, 2300);
  resultT = 4.6;
}
function afterRound() {
  const [a, b] = W.f; over = false; const done = a.wins >= 2 || b.wins >= 2;
  if (!done) { W.round++; W.newRound(); W.f.forEach(f => { f.wear = (f.wear || 0) * .5; }); vfx.p = []; roundIntro(); return; }
  over = true; running = true; const win = a.wins > b.wins, n = $('#result nav'); n.innerHTML = ''; const champ = mode === 'arcade' && win && rung === ladder.length - 1;
  $('#result h2').textContent = champ ? t('champion') : a.wins === b.wins ? t('draw') : `${W.f[win ? 0 : 1].r.name} ${t('wins')}`; $('#result p').textContent = mode === 'arcade' ? `${t('stageN')} ${rung + 1} / ${ladder.length}` : '';
  if (mode === 'arcade' && win && !champ) n.append(btn(t('next'), () => { rung++; arcadeNext(); }, 'hot')); else if (!champ) n.append(btn(mode === 'arcade' ? t('retry') : t('again'), startMatch, 'hot')); n.append(btn(t('quit'), quit, 'thin')); input.playing = false; show('result');
}

// ─── Bucle principal: simulación fija a 60 Hz, render libre ──
const dummyIn = () => { const f = W.f[1], a = W.f[0]; f.autoBlock = tr.dummy === 3; if (tr.dummy === 4) return ais[1].tick(); return { x: 0, y: tr.dummy === 1 ? -1 : tr.dummy === 2 && f.free ? 1 : 0, b: 0 }; };
let nav0 = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(0, raw)); time += dt;
  if (input.start()) { if (screen === '' && W && !over) pause(); else if (screen === 'pause') resume(); } if (screen && now - nav0 > 170) padNav(now);
  if (!W || !running || !R || $('#game').classList.contains('on') === false) return;
  if (!paused) {
    if (slowT > 0) { slowT -= dt; if (slowT <= 0) slow = 1; } acc += dt * slow; let n = 0;
    while (acc >= 1 / 60 && n++ < 4) {
      acc -= 1 / 60; const i0 = ais[0] ? ais[0].tick() : input.read(0), i1 = mode === 'training' ? dummyIn() : ais[1] ? ais[1].tick() : input.read(1); W.step(i0, i1); director(W); if (!W) return;
      if (W.phase === 'intro') { if (W.pt >= 74 && !W._ann) { W._ann = 1; hud.announce(W._annT, 'rd', 1050); snd.drum(); } }
      if (mode === 'training') { hud.meter(W); for (const f of W.f) { if (tr.inf) { f.sup = SUPER_MAX; if (f.free) { f.drive = DRIVE_MAX; f.burnout = false; } } } const f = W.f[1], a = W.f[0]; if (f.free && f.t > 24) f.hp = f.maxHp; if (a.free && a.t > 40) a.hp = a.maxHp; }
    } if (n >= 4) acc = 0;
    if (over && screen === '' && (resultT -= dt) <= 0) afterRound();
  }
  const vdt = paused ? 0 : W.hitstop > 0 && !W.cine ? dt * .4 : dt * slow; vfx.update(vdt, STAGES[stageId].amb, time, paused ? 0 : dt); const cv = R.cv; const asp = cv.clientWidth / Math.max(1, cv.clientHeight); W.maxGap = Camera.gap(asp); cam.update(W, paused ? 0 : dt * (slow < 1 ? .6 : 1), asp);
  if (!paused) for (const q of R.fires) if (Math.random() < .7 * vfx.q + .2) vfx.add({ x: q[0] + (Math.random() - .5) * .22, y: q[1], z: q[2], vx: .1, vy: .5 + Math.random() * .7, life: .3 + Math.random() * .35, s: .13 + Math.random() * .08, s1: .02, cell: CELL.FLAME, rot: (Math.random() - .5) * .4, c: Math.random() < .5 ? [1, .36, .05] : [1, .70, .14], a: .75 });
  const koG = W.phase === 'over' && slowT > 0; R.render(W, cam, vfx, time, vdt, { sat: koG ? .35 : .98, tint: koG ? [1.05, 1, .95] : null }); hud.update(W, dt, mode === 'training'); if (mode === 'training') hud.training(W, tr, R);
  // calidad automática
  if (cfg.gfx === 'auto' && !paused && raw < .5) { fpsT += raw; fpsN++; if (fpsT > 1.5) { const ms = fpsT / fpsN * 1000; fpsT = fpsN = 0; if (ms > 21) { if (++slowN >= 2) { slowN = 0; if (R.scale > .72) R.scale *= .85; else if (R.qn !== 'low') { const q = R.qn === 'high' ? 'med' : 'low'; R.setQuality(q); vfx.q = R.q.q; } } } else slowN = 0; } }
}
function moveFocus(dx, dy) { const s = document.querySelector('.scr.on'); if (!s) return; const a = [...s.querySelectorAll('button,input')].filter(e => e.offsetParent), c = document.activeElement; if (!a.includes(c)) return a[0]?.focus(); const r = c.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; let best = null, bs = 1e9; for (const e of a) { if (e === c) continue; const q = e.getBoundingClientRect(), ex = q.x + q.width / 2 - x, ey = q.y + q.height / 2 - y, al = ex * dx + ey * dy, off = Math.abs(ex * dy) + Math.abs(ey * dx); if (al < 6) continue; const sc = al + off * 2.2; if (sc < bs) { bs = sc; best = e; } } if (best) { best.focus(); snd.ui(500); } }
function padNav(now) { const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return; const b = n => g.buttons[n]?.pressed, x = (b(15) || g.axes[0] > .6) - (b(14) || g.axes[0] < -.6), y = (b(13) || g.axes[1] > .6) - (b(12) || g.axes[1] < -.6); if (x || y) { nav0 = now; moveFocus(x, x ? 0 : y); } else if (b(0) || b(9)) { if (!padNav.d) { padNav.d = 1; document.activeElement?.click?.(); } } else if (b(1)) { if (!padNav.d) { padNav.d = 1; esc(); } } else padNav.d = 0; }
function esc() { if (screen === '' && W && !over) pause(); else if (screen === 'pause') resume(); else document.querySelector('.scr.on footer .btn')?.click(); }
addEventListener('keydown', e => { if (e.code === 'Escape') return esc(); if (screen) { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (d && !(e.target.type === 'range' && d[0])) { e.preventDefault(); moveFocus(...d); } if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); $('#title').click(); } } else if (e.code === 'Backspace' && mode === 'training') resetTr(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (W && screen === '' && !over) pause(); snd.m.pause(); snd.ac?.suspend(); } else if (snd.on) { snd.ac?.resume(); snd.m.play().catch(() => {}); } });
$('#pauseB').onclick = () => { snd.ui(); pause(); };
// Pantalla completa: al girar el teléfono a horizontal entra sola; si el navegador exige un toque, entra con el siguiente
const root = document.documentElement, fsReq = root.requestFullscreen || root.webkitRequestFullscreen, fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, wide = matchMedia('(orientation:landscape)');
let wantFS = isTouch && wide.matches;
const goFull = lock => { if (!fsReq || fsOn()) return; try { Promise.resolve(fsReq.call(root, { navigationUI: 'hide' })).then(() => { wantFS = false; if (lock) window.screen.orientation?.lock?.('landscape').catch(() => {}); }).catch(() => {}); } catch (e) {} };
const refit = () => { scrollTo(0, 0); if (R) { R.scale = 1; slowN = 0; R.size = ''; } };
const turned = () => { refit(); setTimeout(refit, 350); if (isTouch) { wantFS = wide.matches; if (wantFS) goFull(); } };
wide.addEventListener('change', turned); addEventListener('orientationchange', turned); document.addEventListener('fullscreenchange', () => setTimeout(refit, 60));
for (const n of ['touchend', 'pointerup', 'click']) addEventListener(n, e => { if (wantFS && wide.matches && !e.target.closest?.('#fullB')) goFull(); }, { capture: true, passive: true });
$('#fullB').onclick = () => { const d = document; wantFS = false; if (fsOn()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else goFull(true); };
if (!fsReq) $('#fullB').style.display = 'none';
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault()); $('#game').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ─── Arranque ────────────────────────────────────────────────
for (const [s, p] of [['#title', 'title'], ['#menu', 'menu']]) document.querySelectorAll(s + ' .bg').forEach(e => e.style.backgroundImage = `url(${url(`assets/ui/${p}.jpg`)})`);
$('#loading').style.setProperty('--art', `url(${url('assets/stages/s5.jpg')})`); $('#select').style.setProperty('--art', `url(${url('assets/stages/s5.jpg')})`); document.querySelectorAll('#options,#moves').forEach(e => e.style.setProperty('--art', `url(${url('assets/stages/s5.jpg')})`));
snd.vol(cfg.music, cfg.sfx); const tl = $('#title'), go = () => { snd.unlock(); if (sp >= 2) { snd.ui(880); snd.drum(); menu(); } else splash(); };
let sp = -1, spT; function splash() { clearTimeout(spT); sp++; tl.dataset.s = sp; $('#title p').textContent = t('tap'); if (sp < 2) spT = setTimeout(splash, 2100); }
$('#title .i0').src = url('assets/ui/intro1.jpg'); $('#title .i1').src = url('assets/ui/intro2.jpg'); tl.onclick = go; show('title'); splash(); requestAnimationFrame(frame);
// Consola de depuración: SF.sim(n, {x,y,b}) avanza n ticks exactos y dibuja
window.SF = { sim(n, a = {}, b = {}) { const z = { x: 0, y: 0, b: 0 }; for (let i = 0; i < n && W; i++) { time += 1 / 60; W.step({ ...z, ...a }, { ...z, ...b }); director(W); const h = W.hitstop > 0 && !W.cine; vfx.update(h ? .007 : 1 / 60, STAGES[stageId].amb, time, 1 / 60); cam.update(W, 1 / 60, R.cv.clientWidth / R.cv.clientHeight); hud.update(W, 1 / 60, mode === 'training'); if (mode === 'training') hud.meter(W); } }, get W() { return W; }, get R() { return R; }, cam, vfx, tr, start(m, a, b, s, cpu = true) { mode = m; sel = [a, b]; stageId = s; p2cpu = cpu; ladder = [b]; rung = 0; return begin(); }, B, set paused(v) { paused = v; }, snd };
