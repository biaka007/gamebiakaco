// Utilidades mínimas de WebGL2 y matrices (columna mayor)
export const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
};
export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  look(e, c, roll = 0) {
    const z = V.norm(V.sub(e, c)); let x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x);
    if (roll) { const cs = Math.cos(roll), sn = Math.sin(roll), X = x.map((v, i) => v * cs + y[i] * sn); y = y.map((v, i) => v * cs - x[i] * sn); x = X; }
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
};
export function program(gl, vs, fs, name) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n' + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('Shader ' + name + ': ' + gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link ' + name + ': ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0;
  gl.useProgram(p);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''), l = gl.getUniformLocation(p, a.name);
    if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW) { u[nm] = { l, unit: unit++, s: 1 }; gl.uniform1i(l, u[nm].unit); } else u[nm] = { l, t: a.type, n: a.size };
  }
  return { p, u, set(o) {
    for (const k in o) { const q = u[k], v = o[k]; if (!q || v == null) continue;
      if (q.s) { gl.activeTexture(gl.TEXTURE0 + q.unit); gl.bindTexture(gl.TEXTURE_2D, v); continue; }
      switch (q.t) { case gl.FLOAT: q.n > 1 ? gl.uniform1fv(q.l, v) : gl.uniform1f(q.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(q.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(q.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(q.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(q.l, false, v); break; case gl.INT: gl.uniform1i(q.l, v); } }
  }, use() { gl.useProgram(p); } };
}
export function texture(gl, src, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premul);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const w = o.wrap || gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
export function target(gl, w, h, { hdr, depth, shadow } = {}) {
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const T = { fb, w, h };
  const mk = (int, fmt, type, filt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, null); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt); return t; };
  if (!shadow) { T.tex = hdr ? mk(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : mk(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.tex, 0); }
  if (depth || shadow) {
    T.depth = mk(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, shadow ? gl.LINEAR : gl.NEAREST);
    if (shadow) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.depth, 0);
  }
  T.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  T.free = () => { gl.deleteFramebuffer(fb); T.tex && gl.deleteTexture(T.tex); T.depth && gl.deleteTexture(T.depth); };
  return T;
}
export function vao(gl, attrs, index) {           // attrs: [loc, tamaño, Float32Array, divisor?]
  const v = gl.createVertexArray(), bufs = []; gl.bindVertexArray(v);
  for (const [loc, size, data, div, dyn] of attrs) { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(loc, div); }
  if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
  gl.bindVertexArray(null); return { v, n: index ? index.length : 0, bufs };
}
