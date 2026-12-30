// Motor de render WebGL2: sombras, escenario proyectado en 3D, luchadores en relieve PBR, partículas y postproceso.
import { M4, V, program, texture, target, vao } from './gl.js';
import * as S from './shaders.js';
import { FRAMES } from './frames.js';
import { ELEMENTS, STAGES, WALL } from './data.js';
import { pose } from './anim.js';
import { WORLD_W } from './camera.js';
import { makeAtlas, MAXP, CELL } from './vfx.js';
const HEXS = { p0: [.35, .70, 1.0], p1: [1.0, .42, .35] };
export const QUALITY = {
  low: { px: 7.5e5, shadow: 512, dof: 0, rays: 0, ao: 0, mb: 0, fog: 0, grass: 300, relief: 24, q: .45 },
  med: { px: 1.3e6, shadow: 1024, dof: 0, rays: 0, ao: 0, mb: 0, fog: 0, grass: 800, relief: 34, q: .75 },
  high: { px: 2.3e6, shadow: 2048, dof: 0, rays: 1, ao: 0, mb: 0, fog: 0, grass: 1800, relief: 52, q: 1 },
};
export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WEBGL2');
    this.cv = canvas; this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    const P = (v, f, n) => program(gl, v, f, n);
    this.pF = P(S.FIGHTER_VS, S.FIGHTER_FS, 'fighter'); this.pFS = P(S.FIGHTER_VS, S.FSHADOW_FS, 'fshadow'); this.pS = P(S.STAGE_VS, S.STAGE_FS, 'stage'); this.pC = P(S.STAGE_VS, S.CATCH_FS, 'catch'); this.pP = P(S.PROP_VS, S.PROP_FS, 'prop'); this.pPS = P(S.PROP_VS, S.PSHADOW_FS, 'pshadow');
    this.pX = P(S.PART_VS, S.PART_FS, 'part'); this.pD = P(S.QUAD_VS, S.DOWN_FS, 'down'); this.pB = P(S.QUAD_VS, S.BLUR_FS, 'blur'); this.pR = P(S.QUAD_VS, S.RAYS_FS, 'rays'); this.pZ = P(S.QUAD_VS, S.FINAL_FS, 'final'); this.pAO = P(S.QUAD_VS, S.AO_FS, 'ao'); this.pAB = P(S.QUAD_VS, S.AOB_FS, 'aoblur'); this.pK = P(S.QUAD_VS, S.BOKEH_FS, 'bokeh'); this.pAA = P(S.QUAD_VS, S.AA_FS, 'fxaa'); this.white = texture(gl, new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1));
    this.empty = gl.createVertexArray(); this.atlas = texture(gl, makeAtlas(), { mip: 1 }); this.tex = {}; this.scale = 1; this.setQuality('high');
    this.pbuf = new Float32Array(MAXP * 16); const v = gl.createVertexArray(); gl.bindVertexArray(v); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.pbuf.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i + 1, 1); } this.partV = v; gl.bindVertexArray(null);
    this.ghosts = []; this.ground();
  }
  setQuality(n) {
    const gl = this.gl; this.qn = n; const q = this.q = QUALITY[n]; this.scale = 1;
    const N = q.relief, M = Math.round(N * 1.25), pos = [], idx = []; for (const s of [-1, 1]) { const b = pos.length / 3; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) pos.push(i / N, j / M, s); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = b + j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
    this.relief = vao(gl, [[0, 3, new Float32Array(pos)]], new Uint16Array(idx));
    if (this.sh) this.sh.free(); this.sh = target(gl, q.shadow, q.shadow, { shadow: 1 }); this.size = ''; if (this.stage) this.setStage(this.stage.id, this.stageImg);
  }
  resize(force) {
    const gl = this.gl, cw = this.cv.clientWidth || 1, ch = this.cv.clientHeight || 1, dpr = Math.min(window.devicePixelRatio || 1, 2), k = Math.min(dpr, Math.sqrt(this.q.px / (cw * ch))) * this.scale, w = Math.max(64, cw * k | 0), h = Math.max(64, ch * k | 0), id = w + 'x' + h;
    if (id === this.size) return; this.size = id; this.cv.width = w; this.cv.height = h; for (const t of this.rts || []) t.free();
    const o = { hdr: this.hdr }; this.main = target(gl, w, h, { ...o, depth: 1 }); if (!this.main.ok && this.hdr) { this.hdr = false; this.main.free(); this.main = target(gl, w, h, { depth: 1 }); o.hdr = false; }
    const T = d => target(gl, Math.max(1, w / d | 0), Math.max(1, h / d | 0), o); this.h1 = T(2); this.h2 = T(2); this.b1 = T(4); this.b2 = T(4); this.c1 = T(12); this.c2 = T(12); this.r1 = T(5); this.a1 = target(gl, w >> 1, h >> 1, {}); this.a2 = target(gl, w >> 1, h >> 1, {}); this.ldr = target(gl, w, h, {}); this.rts = [this.a1, this.a2, this.ldr, this.main, this.h1, this.h2, this.b1, this.b2, this.c1, this.c2, this.r1];
  }
  loadFighter(id, col, nor) { if (!this.tex[id]) this.tex[id] = { c: texture(this.gl, col), n: texture(this.gl, nor) }; }
  dropFighters(keep) { for (const k in this.tex) if (!keep.includes(+k)) { this.gl.deleteTexture(this.tex[k].c); this.gl.deleteTexture(this.tex[k].n); delete this.tex[k]; } }
  ground() { // plano de suelo subdividido
    const p = [], ix = [], A = 24, B = 26; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) p.push(-26 + 52 * i / A, 0, 6.6 - 10.8 * j / B); this.gA = A; this.gB = B; for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; ix.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); } this.gIdx = new Uint16Array(ix);
  }
  setStage(id, img) {
    const gl = this.gl, st = this.stage = STAGES[id]; if (img && img !== this.stageImg) { if (this.stTex) gl.deleteTexture(this.stTex); this.stTex = texture(gl, img, { mip: 1 }); this.stageImg = img; }
    const v0 = this.v0 = st.yb - .22, d0 = 1.586 * 1.6 / .22, zEnd = 7.5 - d0, A = this.gA, B = this.gB, p = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) p.push(-44 + 88 * i / A, 0, 6.6 + (zEnd - 6.6) * j / B); this.gnd = vao(gl, [[0, 3, new Float32Array(p)]], this.gIdx);
    this.zEnd = zEnd; this.back = vao(gl, [[0, 3, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0])]], new Uint16Array([0, 1, 2, 1, 3, 2]));
    this.key = V.norm(st.dir); this.props(st);
  }
  props(st) {
    const gl = this.gl; let sd = 11 + st.id * 97; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, has = k => k === 'birds' && st.props.includes(k)   /* piso 2D: pasto, rocas y banderas ya están en la pintura */; this.pr = []; this.fires = [];
    const mesh = (kind, pos, nor, idx, inst, cast) => { const P = [], C = []; for (const o of inst) { P.push(o[0], o[1], o[2], o[3]); C.push(o[4], o[5], o[6], o[7]); } if (inst.length) this.pr.push({ kind, cast, cnt: inst.length, ...vao(gl, [[0, 3, new Float32Array(pos)], [1, 3, new Float32Array(nor)], [2, 4, new Float32Array(P), 1], [3, 4, new Float32Array(C), 1]], new Uint16Array(idx)) }); };
    const zE = -3.6;
    if (has('grass')) { const G = { 0: [.68, .57, .28], 1: [.78, .60, .30], 2: [.34, .44, .18], 3: [.42, .50, .22], 5: [.82, .52, .20] }[st.id], I = [], n = this.q.grass; for (let i = 0; i < n; i++) { const front = r() < .30, cl = Math.floor(r() * 9), x = front ? -7 + cl * 1.75 + (r() - .5) * 1.1 : (r() - .5) * 17, z = front ? 2.15 + r() * .5 : zE + r() * r() * 1.5, v = .75 + r() * .5; if (front && cl > 2 && cl < 6 && r() < .8) continue; I.push([x, 0, z, front ? .26 + r() * .16 : .24 + r() * .3, G[0] * v, G[1] * v, G[2] * v, r()]); }
      mesh(0, [-.030, 0, 0, .030, 0, 0, -.024, .4, 0, .024, .4, 0, -.013, .75, 0, .013, .75, 0, 0, 1, 0], Array(7).fill([0, 0, 1]).flat(), [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6], I); }
    if (has('rocks')) { const p = [], ix = [], A = 16, B = 10; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = j / B * Math.PI, f = i / A * 2 * Math.PI; p.push(Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; ix.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
      const c = [[.66, .50, .40], [.72, .52, .38], [.42, .45, .34], [.48, .48, .40], [.74, .58, .40], [.50, .34, .28]][st.id], I = []; for (let i = 0; i < 20; i++) { const f = i < 5; I.push([f ? [-5.6, -4.6, 4.7, 5.7, 6.6][i] : (r() - .5) * 17, 0, f ? 2.0 + r() * .5 : zE + .1 + r() * .8, f ? .22 + r() * .22 : .08 + r() * r() * .36, c[0], c[1], c[2], r()]); } mesh(1, p, p, ix, I, 1); }
    if (has('flags')) { const p = [], n = [], ix = [], box = (x0, y0, x1, y1) => { for (let s = 0; s < 6; s++) { const a = s / 6 * 6.283, b = (s + 1) / 6 * 6.283, k = p.length / 3, q = .022; p.push(Math.cos(a) * q, y0, Math.sin(a) * q, Math.cos(b) * q, y0, Math.sin(b) * q, Math.cos(a) * q, y1, Math.sin(a) * q, Math.cos(b) * q, y1, Math.sin(b) * q); for (let t = 0; t < 4; t++) n.push(Math.cos(a), 0, Math.sin(a)); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }; box(0, 0, 0, 2.6);
      const b = p.length / 3, W = 14, H = 6; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { p.push(i / W * 1.1 + .02, 1.45 + j / H * 1.1 - .0, .9); n.push(0, 0, 1); } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = b + j * (W + 1) + i; ix.push(k, k + 1, k + W + 1, k + 1, k + W + 2, k + W + 1); }
      const C = [[.86, .20, .14], [.10, .50, .48], [.93, .58, .10], [.42, .22, .58]]; mesh(2, p, n, ix, [-6.6, -4.4, 4.5, 6.8].map((x, i) => [x, 0, zE + .25 + (i % 2) * .3, 1.02, ...C[i], r()]), 1); }
    if (has('torch')) { const p = [], n = [], ix = [], prof = [[.16, 0], [.09, .08], [.06, .3], [.055, .72], [.10, .80], [.23, .92], [.25, 1.0], [.20, .98], [.05, .94]], A = 12; prof.forEach((q, j) => { for (let i = 0; i <= A; i++) { const a = i / A * 6.283; p.push(q[0] * Math.cos(a), q[1], q[0] * Math.sin(a)); n.push(Math.cos(a), j > 4 ? -.5 : .2, Math.sin(a)); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; ix.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); } const T = [[-3.7, -2.7], [3.9, -2.7]]; mesh(3, p, n, ix, T.map(q => [q[0], 0, q[1], 1.05, .5, .35, .25, 0]), 1); this.fires = T.map(q => [q[0], 1.12, q[1]]); }
    if (has('birds')) mesh(4, [0, 0, -.12, 0, 0, .12, 1, .1, .05, -1, .1, .05], Array(4).fill([0, 1, 0]).flat(), [0, 1, 2, 1, 0, 3], Array.from({ length: 9 }, () => [(r() - .5) * 26, 4.6 + r() * 3.2, -16 - r() * 9, .20 + r() * .14, 0, 0, 0, r()]));
  }
  drawProps(p, u, cast) { const gl = this.gl; p.use(); p.set(u); for (const o of this.pr) { if (cast && !o.cast) continue; p.set({ uKind: o.kind }); gl.bindVertexArray(o.v); gl.drawElementsInstanced(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0, o.cnt); } }
  frameU(f, ps) { const m = FRAMES[f.id], F = m.f[ps.p]; return { uFr: [F[0], F[1], F[2], F[3]], uAt: [m.w, m.h], uAx: [F[4], F[5]], uPos: [f.x + (ps.ox || 0) * f.dir + (f.jit || 0), f.y + (ps.oy || 0), ps.z || 0], uDir: f.dir, uRot: ps.rot, uYaw: ps.yaw, uLean: ps.lean, uScl: [ps.sx, ps.sy], uThick: .45, uTex: this.tex[f.id].c, uNor: this.tex[f.id].n }; }
  parts(list, vfx, view, u) { const gl = this.gl, n = vfx.pack(this.pbuf, list); if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pbuf, 0, n * 16); this.pX.use(); this.pX.set({ ...u, uR: view.r, uU: view.u, uTex: this.atlas }); gl.bindVertexArray(this.partV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  quad(p, t, u) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : this.cv.width, t ? t.h : this.cv.height); p.use(); p.set(u); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // Escenario 2D a escala fija. Un metro de piso mide siempre lo mismo que un metro de luchador,
  // y la pintura se desliza exactamente a la par de los pies: nadie patina ni cambia de tamaño.
  backdrop(cam, asp) {
    const yb = this.stage.yb, w = cam.vw / WORLD_W, h = w * 16 / 9 / asp, ft = 1 - this.project(cam.at[0], 0, 0)[1] * 2, feet = Math.min(yb + (1 - yb) * .60, .998 - h * .14);
    const bot = feet + (ft + 1) * .5 * h; return [.5 + cam.at[0] / WORLD_W, w, -1 + (bot - yb) / (.5 * h), 0];
  }
  // Suaviza la deformación entre poses (el dibujo cambia al instante; el cuerpo se acomoda con inercia)
  smooth(f, p, dt) {
    const o = f._sm, k = 1 - Math.exp(-dt * 34); if (o && Math.abs(f.x - o.x) < .8) for (const q of ['rot', 'lean', 'sx', 'sy', 'oy']) p[q] = o[q] + (p[q] - o[q]) * k;
    f._sm = { x: f.x, rot: p.rot, lean: p.lean, sx: p.sx, sy: p.sy, oy: p.oy }; return p;
  }
  render(w, cam, vfx, time, dt, opt) {
    const gl = this.gl, st = this.stage; this.resize(); if (!this.tex[w.f[0].id] || !this.tex[w.f[1].id]) return;
    const W = this.main.w, H = this.main.h, asp = W / H, near = .1, far = 90;
    // en vertical el combate ocupa la parte alta y deja sitio a los botones
    const proj = M4.persp(cam.fov, asp, near, far); if (opt.shiftY) proj[9] = opt.shiftY;
    const view = M4.look(cam.eye, cam.at, cam.rollNow), VP = this.VP = M4.mul(proj, view), vb = { r: [view[0], view[4], view[8]], u: [view[1], view[5], view[9]] };
    const K = this.key, sx = cam.cx, SM = M4.mul(M4.ortho(-6.2, 6.2, -2.4, 4.2, .1, 24), M4.look([sx + K[0] * 11, K[1] * 11, K[2] * 11], [sx, 0, 0]));
    const freeze = w.freeze > 0, ps = w.f.map(f => { const P_ = p => { if (!f.move?.spin && !f.move?.whirl && !f.move?.rise && f.state !== 'air' && f.state !== 'thrown') { const c = cam.yaw * f.dir, rel = p.yaw - c; p.yaw = Math.max(-.12, Math.min(.12, rel)) + c; } return p; }; f.jit = w.hitstop > 0 && f.is('hitstun', 'air', 'crumple', 'splat', 'cine', 'blockstun') && w.hitstop < 30 ? Math.sin(time * 95) * .022 : 0; return this.smooth(f, P_(pose(f, w, time)), dt); });
    // orden: quien ataca, delante
    const ord = w.f[1].is('attack', 'throwing') && !w.f[0].is('attack', 'throwing') ? [0, 1] : w.f[0].is('attack', 'throwing') ? [1, 0] : [1, 0]; ps[ord[0]].z = -.07; ps[ord[1]].z = .07;
    // luces puntuales
    const L = []; for (const l of vfx.lights) L.push([l.x, l.y, l.z, l.i * .36 * (1 - l.t / l.life), ...l.c]); for (const f of this.fires) L.push([...f, 1.0 * (.85 + .15 * Math.sin(time * 13 + f[0]) * Math.sin(time * 7.3)), 1.0, .48, .16]); for (const p of w.projs) L.unshift([p.x, p.y, .6, p.m.proj.big ? 1.2 : .7, ...ELEMENTS[p.el].l]); while (L.length < 4) L.push([0, 0, 0, 0, 0, 0, 0]);
    const dk = vfx.dark, dim = 1 - dk * .45, lu = { uKeyDir: K, uKey: st.key.map(v => v * dim * 1.02), uSky: st.sky.map(v => v * (1 - dk * .5)), uGnd: st.gnd.map(v => v * (1 - dk * .5)), uEye: cam.eye, uSM: SM, uShadow: this.sh.depth, uShadowOn: 1, uLP: new Float32Array(L.slice(0, 4).flatMap(l => l.slice(0, 4))), uLC: new Float32Array(L.slice(0, 4).flatMap(l => l.slice(4))), uTime: time };
    gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    // 1 · mapa de sombras
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sh.fb); gl.viewport(0, 0, this.sh.w, this.sh.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    this.pFS.use(); gl.bindVertexArray(this.relief.v); w.f.forEach((f, i) => { this.pFS.set({ uVP: SM, uMir: 0, ...this.frameU(f, ps[i]) }); gl.drawElements(gl.TRIANGLES, this.relief.n, gl.UNSIGNED_SHORT, 0); }); this.drawProps(this.pPS, { uVP: SM, uTime: time }, 1); gl.disable(gl.POLYGON_OFFSET_FILL);
    // 2 · escena HDR
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fl = new Float32Array(8); st.flow.forEach((f, i) => fl.set(f.slice(0, 4), i * 4)); const su = { ...lu, uVP: VP, uTex: this.stTex, uV0: this.v0, uWet: st.wet, uDark: dk, uFlow: fl, uFV: [st.flow[0]?.[4] || 0, st.flow[1]?.[4] || 0], uAO: [w.f[0].x, w.f[0].y, w.f[1].x, w.f[1].y], uAcc: vfx.acc };
    const bg = this.backdrop(cam, asp), zf = 2 * far * near / (near - far) / 30 + (far + near) / (far - near);
    this.pS.use(); this.pS.set({ ...su, uGround: 0, uBg: bg, uFarZ: zf, uAsp: asp, uYB: st.yb, uZEnd: this.zEnd }); gl.bindVertexArray(this.back.v); gl.drawElements(gl.TRIANGLES, this.back.n, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.pC.use(); this.pC.set({ ...su, uGround: 1, uZEnd: this.zEnd }); gl.bindVertexArray(this.gnd.v); gl.drawElements(gl.TRIANGLES, this.gnd.n, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
    this.drawProps(this.pP, { ...lu, uVP: VP, uDark: dk }, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const neu = c => { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; return c.map(v => v + (l - v) * .45); };   // luz casi neutra: la piel no se tiñe
    const hideOther = freeze && w.freezeBy, fu = (f, i) => { const E = ELEMENTS[f.r.el], sup = f.move?.sup || (w.cine && w.cine.a === f), pose_ = ps[i].p; return { ...lu, uVP: VP, uKeyDir: K, uKey: neu(lu.uKey), uSky: neu(lu.uSky), uGnd: neu(lu.uGnd), ...this.frameU(f, ps[i]), uAlpha: hideOther && f !== hideOther ? .0 : 1, uFlash: f.flash > 3 ? .55 : 0, uWear: Math.min(1, f.wear || 0), uEmis: pose_ >= 16 && pose_ < 19 && !f.move?.di ? 1 : 0, uAura: E.l, uRimC: st.key.map((v, k) => v * .55 + HEXS['p' + i][k] * .45), uArmor: f.state === 'attack' && f.move.di && f.t < 30 ? .95 : 0, uParry: f.state === 'parry' ? .75 : 0, uSil: sup ? .30 : f.move?.od ? .35 : dk * .15, uGhost: 0, uMir: 0, uDark: dk }; };
    // reflejo en suelo mojado
    if (st.wet > .1 && dk < .5 && this.q.rays) { gl.disable(gl.DEPTH_TEST); this.pF.use(); gl.bindVertexArray(this.relief.v); ord.forEach(i => { this.pF.set({ ...fu(w.f[i], i), uMir: 1, uAlpha: .16 * (1 - dk) }); gl.drawElements(gl.TRIANGLES, this.relief.n / 2, gl.UNSIGNED_SHORT, this.relief.n); }); gl.enable(gl.DEPTH_TEST); }
    gl.depthMask(false); this.parts(vfx.decals, vfx, vb, { uVP: VP, uKey: lu.uKey });
    // estelas
    this.gt = (this.gt || 0) + dt; w.f.forEach((f, i) => { if (f.trail > 0 && !freeze && this.gt > .032) this.ghosts.push({ f: { id: f.id, x: f.x, y: f.y, dir: f.dir }, ps: { ...ps[i] }, t: 0 }); }); if (this.gt > .032) this.gt = 0;
    this.pF.use(); gl.bindVertexArray(this.relief.v); for (const g of this.ghosts) { g.t += dt; this.pF.set({ uVP: VP, ...this.frameU(g.f, g.ps), uGhost: 1, uMir: 0, uAlpha: Math.max(0, .26 * (1 - g.t / .24)) }); gl.drawElements(gl.TRIANGLES, this.relief.n / 2, gl.UNSIGNED_SHORT, this.relief.n); } this.ghosts = this.ghosts.filter(g => g.t < .24);
    gl.depthMask(true); this.pF.use(); gl.bindVertexArray(this.relief.v); ord.forEach(i => { const u = fu(w.f[i], i); if (u.uAlpha <= 0) return; this.pF.set(u); gl.drawElements(gl.TRIANGLES, this.relief.n, gl.UNSIGNED_SHORT, 0); });
    gl.depthMask(false); this.parts(vfx.p, vfx, vb, { uVP: VP, uKey: lu.uKey }); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    // 3 · postproceso
    const px = t => [1 / t.w, 1 / t.h]; this.quad(this.pD, this.h1, { uTex: this.main.tex, uPx: px(this.main), uTh: 0 });
    this.quad(this.pD, this.b1, { uTex: this.h1.tex, uPx: px(this.h1), uTh: .82 }); this.quad(this.pB, this.b2, { uTex: this.b1.tex, uD: [1 / this.b1.w, 0] }); this.quad(this.pB, this.b1, { uTex: this.b2.tex, uD: [0, 1 / this.b1.h] });
    this.quad(this.pD, this.c1, { uTex: this.b1.tex, uPx: px(this.b1), uTh: 0 }); this.quad(this.pB, this.c2, { uTex: this.c1.tex, uD: [1.6 / this.c1.w, 0] }); this.quad(this.pB, this.c1, { uTex: this.c2.tex, uD: [0, 1.6 / this.c1.h] });
    if (this.q.dof) this.quad(this.pK, this.h2, { uTex: this.h1.tex, uD: [5.5 / this.h1.h / asp, 5.5 / this.h1.h] });
    const kx = asp / (.5 * bg[1]), qx = (st.sun[0] - bg[0]) * kx, qy = (st.yb - st.sun[1]) * kx * 9 / 16, cr = Math.cos(bg[3]), sr = Math.sin(bg[3]), sun = [(qx * cr - qy * sr) / asp * .5 + .5, (qx * sr + qy * cr + bg[2]) * .5 + .5];
    if (this.q.rays) this.quad(this.pR, this.r1, { uTex: this.h1.tex, uDep: this.main.depth, uSun: sun, uAmt: st.ray * .42 * (1 - dk) });
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, this.r1.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    const fd = Math.hypot(cam.eye[0] - cam.cx, cam.eye[2]), tn = Math.tan(cam.fov / 2), dep = { uDep: this.main.depth, uNear: near, uFar: far, uEye: cam.eye, uCR: vb.r, uCU: vb.u, uCF: [-view[2], -view[6], -view[10]], uTan: [tn * asp, tn] };
    if (this.q.ao) { this.quad(this.pAO, this.a1, { ...dep, uPx: px(this.main), uN: this.q.ao }); this.quad(this.pAB, this.a2, { ...dep, uTex: this.a1.tex, uD: [1 / this.a1.w, 0] }); this.quad(this.pAB, this.a1, { ...dep, uTex: this.a2.tex, uD: [0, 1 / this.a1.h] }); }
    // desenfoque de movimiento de cámara; se anula en los cortes de plano
    const pe = this.pe || cam.eye, jump = Math.hypot(pe[0] - cam.eye[0], pe[1] - cam.eye[1], pe[2] - cam.eye[2]) > .45, prev = jump || !this.pVP ? VP : this.pVP; this.pVP = VP; this.pe = [...cam.eye];
    const sh = new Float32Array(12); vfx.shocks.forEach((s, i) => { const q = s.t / s.life, p = this.project(s.x, s.y); sh.set([p[0], 1 - p[1], s.s * (1 - (1 - q) ** 3) / (2 * tn * fd), s.amt * (1 - q) ** 1.5], i * 4); });
    this.quad(this.pZ, this.ldr, { ...dep, uTex: this.main.tex, uBlur: this.h2.tex, uB1: this.b1.tex, uB2: this.c1.tex, uRay: this.r1.tex, uAOT: this.q.ao ? this.a1.tex : this.white, uFocus: fd, uDof: this.q.dof * (dk > .5 ? .5 : 1), uTime: time, uBloom: .46, uCA: vfx.ca, uFlash: vfx.flash, uLines: vfx.lines, uLineC: vfx.lineC, uRad: vfx.rad, uSat: opt.sat ?? 1.08, uAsp: asp, uC: vfx.center, uTint: opt.tint || [1, 1, 1], uMB: this.q.mb, uPrev: prev, uShock: sh, uFog: this.q.fog, uFogC: st.key.map((v, i) => v * .36 + st.sky[i] * .22), uDark: dk });
    this.quad(this.pAA, null, { uTex: this.ldr.tex, uPx: px(this.ldr), uTime: time });
  }
  project(x, y, z = 0) { const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5]; }
}
