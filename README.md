# Savannah Fighters 2.5D

> **Versión 2: impactos realistas.** Se quitó toda la pintura de color de los golpes (salpicaduras, manchas en piso y pared, tinta en el cuerpo, brochazos y fondo de tinta de los súper). Escenario 2D y personajes de anime. No usa Unreal: es WebGL2 y corre en el navegador y el teléfono.

Juego de pelea en plano 2D con escena, luz y cámaras 3D. WebGL2 y JavaScript puro: sin motores, sin dependencias y sin servidor propio.

## Cómo ejecutarlo

**Lo más rápido:** abre `dist/index.html` con doble clic. Es un solo archivo con todo dentro y funciona sin internet.

**Para editar el código** (los módulos necesitan un servidor local):

1. Abre una terminal en esta carpeta.
2. Ejecuta `python3 -m http.server 8000` (o `npx serve`).
3. Entra en `http://localhost:8000`.
4. En el teléfono, con la misma Wi-Fi: `http://IP-DE-TU-COMPUTADORA:8000`.

**Vercel:** sube el contenido de esta carpeta a la raíz del repositorio e impórtalo. No hace falta compilar.

**Regenerar el archivo único:** `node build.mjs`. **Pruebas:** `npm test`.

## Controles

| Acción | Teclado J1 | Teclado J2 | Mando | Táctil |
|---|---|---|---|---|
| Mover | WASD | Flechas | Stick / cruceta | Stick |
| Puños L/M/F | U I O | Num 4 5 6 | X Y R1 | LP MP HP |
| Patadas L/M/F | J K L | Num 1 2 3 | A B R2 | LK MK HK |
| Especial | M | Num 0 | R3 | ESP |
| Súper Arte 1 / 2 / 3 | , · A+, · S+, | Num . | Stick der. → | SÚPER (neutro / atrás / abajo) |
| Drive Impact | P | Num + | L2 | IMPACT |
| Drive Parry | Ñ o Espacio | Num Enter | L1 | PARRY |
| Drive Rush | H | Num 7 | Stick der. ← | RUSH |
| Agarre | N | Num 9 | L3 | AGARRE |

Bloquear es mantener atrás. También funcionan los comandos clásicos: ↓↘→ + puño, →↓↘ + puño, ↓↙← + puño, y las combinaciones LP+LK, MP+MK y HP+HK.

## Arquitectura

```
entrada ──► simulación (60 Hz, determinista) ──► eventos ──► render · efectos · audio · HUD
input.js     world.js + fighter.js + data.js                 renderer.js vfx.js audio.js hud.js
ai.js ───────┘                                               camera.js anim.js shaders.js
```

| Archivo | Qué hace |
|---|---|
| `src/data.js` | **Balance**: luchadores, frame data, especiales, súper artes, escenarios |
| `src/fighter.js` | Buffer de entrada, detección de comandos, máquina de estados, hitboxes y hurtboxes |
| `src/world.js` | Colisiones, resolución de golpes, proyectiles, agarres, cinemática SA3, rondas |
| `src/ai.js` | CPU que pulsa los mismos botones que un jugador |
| `src/anim.js` | Estado → pose y deformación 3D (no altera la simulación) |
| `src/renderer.js`, `shaders.js`, `gl.js` | Sombras suaves, luz de anime en dos tonos, escenario 2D, ondas de aire, FXAA |
| `src/camera.js` | Cámara 2D de escala fija: desplazamiento lateral, saltos y sacudida, sin zoom |
| `src/vfx.js` | Impactos (`impact`), ondas de aire (`shock`), escombro, chispas, polvo, ambiente |
| `src/hud.js`, `input.js`, `audio.js`, `i18n.js` | Interfaz, controles, sonido, idiomas |
| `src/main.js` | Bucle, modos, menús y director de efectos |
| `src/frames.js` | Generado: recorte y alcance medido de cada dibujo |

La simulación no conoce los gráficos. Por eso se puede probar en Node y sirve de base para juego en línea.

## Máquina de estados

```
idle ⇄ walk ⇄ crouch
  ├─ prejump → jump → land
  ├─ dashF · dashB · rush (Drive Rush)
  ├─ attack (normal · especial · Drive Impact · Súper) ──cancelación──► attack / rush
  ├─ parry → parryRec
  └─ recibe golpe:
       blockstun ─► idle
       hitstun ───► idle
       air ───────► knock ─► getup (invulnerable) ─► idle
       crumple / splat (pared) ─► knock
       thrown · cine (SA3) ─► air / knock
fin de ronda: win · K.O.
```

## Orden de resolución de un golpe

1. La hitbox activa toca una hurtbox.
2. ¿Rival en parry? Absorbe y recupera Drive (perfecto si es en los primeros 4 frames).
3. ¿Drive Impact con armadura? Aguanta y sigue.
4. ¿Bloquea con la guardia correcta? Blockstun, pushback y gasto de Drive.
5. Si no: daño × fuerza × escalado del combo, hitstun o derribo, hitstop y evento `hit`.

## Ajustes frecuentes

- **Cambiar un golpe:** en `MOVES` (`data.js`), los números son inicio, activo, recuperación, daño, ventaja en golpe y ventaja en bloqueo.
- **Cambiar un luchador:** `ROSTER` (nombre, elemento, vida, fuerza, velocidad, especiales).
- **Intensidad de los golpes:** `impact()` en `vfx.js` (tamaño del destello, chispas, polvo y onda por fuerza ligera/media/fuerte).
- **Escenario:** paisaje y piso son la pintura 2D completa (`backdrop()` en `renderer.js`); encima sólo se dibujan las sombras.
- **Personajes:** dibujos originales con luz plana de dos tonos, estilo anime pintado a mano (`FIGHTER_FS` en `shaders.js`).
- **Añadir escenario:** pon la pintura en `assets/stages/` y una entrada en `STAGES`; `yb` marca dónde empieza el suelo.

Tipografía Anton, licencia OFL (`assets/fonts/OFL.txt`).
