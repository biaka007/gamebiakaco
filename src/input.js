// Entrada: teclado (2 jugadores), mandos y pantalla táctil → {x,y,b}
import { B } from './data.js'; import { t } from './i18n.js';
const K1 = { KeyU: B.LP, KeyI: B.MP, KeyO: B.HP, KeyJ: B.LK, KeyK: B.MK, KeyL: B.HK, KeyP: B.DI, Semicolon: B.PA, Space: B.PA, KeyH: B.DR, KeyN: B.TH, KeyM: B.SP, Comma: B.SA };
const D1 = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' }, DA = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
const K2 = { Numpad4: B.LP, Numpad5: B.MP, Numpad6: B.HP, Numpad1: B.LK, Numpad2: B.MK, Numpad3: B.HK, NumpadAdd: B.DI, NumpadEnter: B.PA, Numpad7: B.DR, Numpad9: B.TH, Numpad0: B.SP, NumpadDecimal: B.SA };
const PAD = [B.LK, B.MK, B.LP, B.MP, B.PA, B.HP, B.DI, B.HK, 0, 0, B.TH, B.SP];
const empty = () => ({ x: 0, y: 0, b: 0 });
export class Input {
  constructor(root) {
    this.keys = new Set(); this.pads = [null, null]; this.root = root; this.two = false; this.used = 'kb';
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; this.keys.add(e.code); if (this.playing && /^(Arrow|Space|Numpad|Tab)/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.pads.forEach(p => p && p.clear()); });
  }
  build(two, opt) { this.two = two; this.root.innerHTML = ''; this.root.className = two ? 'two' : 'one'; this.pads = [new TouchPad(this.root, 0, two, opt), two ? new TouchPad(this.root, 1, true, opt) : null]; }
  read(i) {
    const o = empty(), k = this.keys, dir = m => { let l = 0, r = 0, u = 0, d = 0; for (const c in m) if (k.has(c)) { if (m[c] === 'l') l = 1; if (m[c] === 'r') r = 1; if (m[c] === 'u') u = 1; if (m[c] === 'd') d = 1; } return [r - l, u - d]; }, add = m => { for (const c in m) if (k.has(c)) o.b |= m[c]; };
    const put = (x, y) => { if (x) o.x = x; if (y) o.y = y; };
    if (i === 0) { put(...dir(D1)); add(K1); if (!this.two) put(...dir(DA)); } else { put(...dir(DA)); add(K2); }
    const gp = [...(navigator.getGamepads?.() || [])].filter(Boolean), g = this.two ? (gp.length > 1 ? gp[i] : i === 1 ? gp[0] : null) : i === 0 ? gp[0] : null;
    if (g) { const b = n => g.buttons[n]?.pressed; put((g.axes[0] > .45) - (g.axes[0] < -.45), (g.axes[1] < -.5) - (g.axes[1] > .45)); put(!!b(15) - !!b(14), !!b(12) - !!b(13)); PAD.forEach((v, n) => { if (v && b(n)) o.b |= v; }); if (g.axes[2] > .6) o.b |= B.SA; if (g.axes[2] < -.6) o.b |= B.DR; }
    const p = this.pads[i]; if (p) { put(p.x, p.y); o.b |= p.b; } return o;
  }
  start() { const g = [...(navigator.getGamepads?.() || [])].find(Boolean), s = !!g?.buttons[9]?.pressed, r = s && !this.ps; this.ps = s; return r; }
}
const ROWS = [['TH', 'DR', 'SP', 'SA'], ['LP', 'MP', 'HP', 'DI'], ['LK', 'MK', 'HK', 'PA']];
const FIST = '<svg viewBox="0 0 24 24"><path d="M5 9.5c0-1 .8-1.8 1.8-1.8.5 0 1 .2 1.3.6.1-1 .9-1.7 1.9-1.7.7 0 1.300.4 1.600.9.3-.5.9-.8 1.500-.8 1 0 1.700.7 1.900 1.600.3-.2.600-.3 1-.3 1 0 1.800.8 1.800 1.800v4.700c0 2.900-2.300 5-5.200 5H11c-3.300 0-6-2.200-6-5.500z"/></svg>', FOOT = '<svg viewBox="0 0 24 24"><path d="M8 3h5l.4 8.200c1.300 1.500 3.200 2.300 5.300 2.700 1.500.3 2.300 1.300 2.300 2.700V19H8.500C7.300 17 7 15 7.200 12.500z"/></svg>';
class TouchPad {
  constructor(root, i, small, opt) {
    this.x = this.y = this.b = 0; this.hold = new Map();
    const el = this.el = document.createElement('div'); el.className = 'pad p' + i + (small ? ' small' : ''); el.style.setProperty('--k', opt.size); el.style.setProperty('--o', opt.alpha);
    el.innerHTML = `<div class="stick"><i class="arr"></i><b></b></div><div class="keys">${ROWS.map(r => r.map(k => `<button type="button" data-k="${k}" class="k ${k} ${k.length === 2 && 'LMH'.includes(k[0]) ? 'n' + 'LMH'.indexOf(k[0]) : 'x'}" aria-label="${k}">${k[1] === 'P' && 'LMH'.includes(k[0]) ? FIST + `<span>${k}</span>` : k[1] === 'K' ? FOOT + `<span>${k}</span>` : `<span>${t('b_' + k)}</span>`}</button>`).join('')).join('')}</div>`;
    root.append(el); this.opt = opt;
    const st = el.querySelector('.stick'), kn = st.querySelector('b'); let id = null, cx = 0, cy = 0;
    const mv = e => { if (e.pointerId !== id) return; const R = st.offsetWidth / 2, dx = e.clientX - cx, dy = e.clientY - cy, l = Math.hypot(dx, dy), m = Math.min(1, R * .62 / (l || 1)); kn.style.transform = `translate(${dx * m}px,${dy * m}px)`; const dead = R * .26; let x = 0, y = 0; if (l > dead) { const a = Math.atan2(-dy, dx) / Math.PI * 180; if (a > -67 && a < 58) x = 1; if (a > 122 || a < -113) x = -1; if (a > 34 && a < 146) y = 1; if (a < -23 && a > -157) y = -1; } this.x = x; this.y = y; };
    const up = e => { if (e.pointerId !== id) return; id = null; this.x = this.y = 0; kn.style.transform = ''; st.classList.remove('on'); };
    st.onpointerdown = e => { e.preventDefault(); id = e.pointerId; try { st.setPointerCapture(id); } catch (x) {} const r = st.getBoundingClientRect(); cx = r.x + r.width / 2; cy = r.y + r.height / 2; st.classList.add('on'); mv(e); }; st.onpointermove = mv; st.onpointerup = st.onpointercancel = st.onlostpointercapture = up;
    // botones: se puede deslizar el dedo de uno a otro
    const ks = el.querySelector('.keys'), at = e => { const q = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.k'); return q && ks.contains(q) ? q : null; };
    const upd = () => { this.b = 0; ks.querySelectorAll('.k').forEach(q => q.classList.remove('on')); for (const q of this.hold.values()) if (q) { this.b |= B[q.dataset.k]; q.classList.add('on'); } };
    ks.onpointerdown = e => { e.preventDefault(); const q = at(e); if (q) { try { ks.setPointerCapture(e.pointerId); } catch (x) {} this.hold.set(e.pointerId, q); upd(); if (opt.vib) navigator.vibrate?.(8); } };
    ks.onpointermove = e => { if (this.hold.has(e.pointerId)) { const q = at(e); if (q && q !== this.hold.get(e.pointerId)) { this.hold.set(e.pointerId, q); upd(); } } };
    ks.onpointerup = ks.onpointercancel = ks.onlostpointercapture = e => { if (this.hold.delete(e.pointerId)) upd(); };
    this.clear = () => { this.hold.clear(); upd(); this.x = this.y = 0; id = null; kn.style.transform = ''; };
  }
}
