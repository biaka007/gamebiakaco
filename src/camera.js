// Cámara 2D de escala fija: sólo se desliza de lado y sube en los saltos.
// Nunca hace zoom, así que luchadores, piso y paisaje conservan siempre su tamaño.
import { WALL } from './data.js';
const lerp = (a, b, k) => a + (b - a) * k;
export const WORLD_W = 2 * WALL + 1.1;            // metros que mide la pintura completa de lado a lado
const IMG = 16 / 9, FEET = .125;                   // proporción de la pintura · altura de los pies en pantalla
export class Camera {
  constructor() { this.cx = 0; this.lift = 0; this.fov = 35 * Math.PI / 180; this.shake = 0; this.t = 0; this.eye = [0, 1.4, 6]; this.at = [0, 1.1, 0]; this.rollNow = 0; this.yaw = 0; this.vw = 7; this.d = 5; }
  kick(s) { this.shake = Math.max(this.shake, s); }
  // metros visibles a lo ancho: dependen sólo de la forma de la pantalla
  static width(aspect) { return Math.min(7.6, .99 * WORLD_W * aspect / IMG); }
  static gap(aspect) { return Math.min(5, Camera.width(aspect) - 1.6); }
  update(w, dt, aspect) {
    this.t += dt; const [a, b] = w.f, vw = this.vw = Camera.width(aspect), vh = vw / aspect, lim = Math.max(0, (WORLD_W - vw) / 2), k = 1 - Math.pow(.0012, dt);
    this.d = vw / (2 * Math.tan(this.fov / 2) * aspect);
    this.cx = lerp(this.cx, Math.max(-lim, Math.min(lim, (a.x + b.x) / 2)), k);
    this.lift = lerp(this.lift, Math.max(0, Math.min(.5, Math.max(a.y, b.y) + 2 - vh * (1 - FEET))), 1 - Math.pow(1e-7, dt));
    this.shake *= Math.pow(.004, dt); const S = this.shake * (this.reduce ? .25 : 1), n = s => Math.sin(this.t * 61 * s) * Math.cos(this.t * 37 * s + s);
    const x = this.cx + n(1) * S * .6, y = vh * (.5 - FEET) + this.lift + n(1.37) * S * .6;
    this.at = [x, y, 0]; this.eye = [x, y, this.d];
  }
}
