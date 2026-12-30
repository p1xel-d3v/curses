// SUELO MOJADO, NOCHE Y LUCES: lo que comparten el GP2 y el GP3. Todo es aspecto: no quita agarre.
import * as T from 'three';
import { comunes, ZONA, BOIRA } from './terreny.js';

/** Que el material sepa en qué punto del mapa está cada píxel (vMon). */
export function posaMon(s) {
  if (s.fragmentShader.includes('varying vec3 vMon')) return;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMon;').replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 mon = vec4(transformed, 1.);
    #ifdef USE_BATCHING
      mon = batchingMatrix * mon;
    #endif
    #ifdef USE_INSTANCING
      mon = instanceMatrix * mon;
    #endif
    vMon = (modelMatrix * mon).xyz; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMon;');
}

/** Sin sombra fija: una imagen blanca. */
export function senseOmbra() { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; comunes.uOmbra.value = t; }

// ---------- Espejo: la escena vista desde debajo del suelo (vale porque el GP3 es plano) ----------
// Solo refleja los objetos de la capa 1. parte = tamaño de la imagen respecto a la pantalla.
export function creaMirall(r, s, cam, parte) {
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true });
  const v = new T.PerspectiveCamera(), M = new T.Matrix4(), rot = new T.Matrix4(), a = new T.Vector3(), b = new T.Vector3(), N = new T.Vector3(0, 1, 0), pla = new T.Plane(), k = new T.Vector4(), q = new T.Vector4(), tam = new T.Vector2();
  v.layers.set(1);
  return { rt, uniforms: { tMirall: { value: rt.texture }, uMirall: { value: M } },
    dibuixa() {
      r.getDrawingBufferSize(tam); const W = Math.max(64, Math.round(tam.x * parte)), H = Math.max(36, Math.round(tam.y * parte)); if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
      cam.updateMatrixWorld(); rot.extractRotation(cam.matrixWorld);
      a.setFromMatrixPosition(cam.matrixWorld); b.set(0, 0, -1).applyMatrix4(rot).add(a); a.y *= -1; b.y *= -1;
      v.position.copy(a); v.up.set(0, 1, 0).applyMatrix4(rot).reflect(N); v.lookAt(b); v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
      M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
      // Corta lo que queda por debajo del suelo
      pla.setComponents(0, 1, 0, 0).applyMatrix4(v.matrixWorldInverse); k.set(pla.normal.x, pla.normal.y, pla.normal.z, pla.constant);
      const e = v.projectionMatrix.elements; q.set((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(q)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w;
      v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
      const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(s, v); r.setRenderTarget(null); r.shadowMap.autoUpdate = auto;
    } };
}
export const GLSL_MIRALL = `uniform sampler2D tMirall; uniform mat4 uMirall;
  // n = lo que tuerce el reflejo; llarg = cuánto se alarga hacia abajo, como en el asfalto mojado
  vec3 mirall(vec3 p, vec2 n, float llarg) { vec4 q = uMirall * vec4(p, 1.); vec2 u = q.xy / q.w + n; float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 c = vec3(0.);
    for (int i = 0; i < 6; i++) { float k = (float(i) + a) / 6. - .5; c += min(textureLod(tMirall, clamp(u + vec2(0., k * llarg), .002, .998), llarg * 22.).rgb, vec3(5.)); } return c / 6.; }
`;

/** Límite suave para la luz directa: por debajo de 0,55 no toca nada; por encima, nunca pasa de 0,95. Sin esto, los faros de cerca queman las paredes. */
const GLSL_LIMIT = '{ float m = max(max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), reflectedLight.directDiffuse.b); if (m > .55) reflectedLight.directDiffuse *= (.55 + .4 * (m - .55) / (m - .15)) / m; }';
export const limitaLlum = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLSL_LIMIT); };

// ---------- Mapa de luces: los charcos de luz de farolas y escaparates, vistos desde arriba ----------
/** llums = lista de { x, z, r (radio), c (color), f (fuerza de 0 a 1), an, giro } */
export function mapaDeLlums(llums, W = 2048) {
  const H = Math.round(W * ZONA.al / ZONA.an), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), e = W / ZONA.an; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
  const col = new T.Color();
  for (const l of llums) {
    g.save(); g.translate((l.x - ZONA.x + ZONA.an / 2) * e, (l.z - ZONA.z + ZONA.al / 2) * e); if (l.giro) g.rotate(-l.giro); if (l.an) g.scale(l.an, 1);
    const R = l.r * e, d = g.createRadialGradient(0, 0, 0, 0, 0, R), t = a => { col.set(l.c); const k = col.getStyle(); return k.replace('rgb', 'rgba').replace(')', `,${a * l.f})`); };
    d.addColorStop(0, t(1)); d.addColorStop(.25, t(.72)); d.addColorStop(.55, t(.28)); d.addColorStop(1, t(0)); g.fillStyle = d; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore();
  }
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Devuelve el cambio que se añade a todos los materiales para que esas luces los iluminen. */
export function llumDelMapa(textura, fuerza) {
  const u = { tLlums: { value: textura }, uLlums: { value: fuerza } };
  return s => {
    Object.assign(s.uniforms, comunes, u); posaMon(s); const zona = s.fragmentShader.includes('uniform vec4 uZona') ? '' : 'uniform vec4 uZona;';
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D tLlums; uniform float uLlums; ${zona}
      vec3 llumMapa(vec3 n) { vec2 q = (vMon.xz + n.xz * 1.6 - uZona.xy) / uZona.zw + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec3(0.); return texture2D(tLlums, q).rgb * uLlums * (.42 + .58 * max(n.y, 0.)) * (.10 + .90 * exp(-max(vMon.y - 4., 0.) / 5.)); }
      void main() {`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLSL_LIMIT + '\nreflectedLight.indirectDiffuse += diffuseColor.rgb * llumMapa(inverseTransformDirection(normal, viewMatrix));');
  };
}

// ---------- Cristales, luces y piedra iluminada (los materiales nuevos de lots.py) ----------
/** enceses = parte de ventanas encendidas; llum = fuerza de rótulos y farolas; monument = fuerza de los focos. */
export function materialsNit({ enceses = .45, llum = 2.4, monument = 1.1, vidre = [.012, .016, .028], extra } = {}) {
  const finestra = new T.MeshBasicMaterial({ vertexColors: true });
  finestra.onBeforeCompile = s => {
    s.vertexShader = 'varying float vIni; varying vec3 vLoc;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;\n#ifdef USE_BATCHING\nvIni = fract(dot(batchingMatrix[3].xz, vec2(.1731, .3917)));\n#endif');
    s.fragmentShader = 'varying float vIni; varying vec3 vLoc;\n' + s.fragmentShader.replace('#include <color_fragment>', `{ float a = fract(vColor.r + vIni), b = fract(vColor.g + vIni * 3.7); vec3 c;
      if (vColor.b < .25) { float on = step(a, ${enceses.toFixed(2)}); vec3 t = b < .62 ? vec3(1., .60, .24) : b < .86 ? vec3(1., .80, .52) : vec3(.50, .68, 1.); c = mix(vec3(${vidre.map(v => v.toFixed(3)).join(',')}) * (.6 + b), t * (.30 + .75 * b), on); }
      else if (vColor.b < .75) { vec2 q = floor(vec2(vLoc.x + vLoc.z, vLoc.y) * 1.6); float h = fract(sin(dot(q, vec2(12.99, 78.23))) * 43758.5); c = (h < .3 ? vec3(1., .25, .08) : h < .55 ? vec3(1., .70, .12) : h < .8 ? vec3(.12, .35, 1.) : vec3(.10, .75, .40)) * .95; }
      else { vec3 t = a < .55 ? vec3(1., .72, .38) : a < .8 ? vec3(1., .88, .70) : vec3(.62, .82, 1.); c = t * (.42 + .4 * b) * mix(.45, 1.25, smoothstep(.2, 3.2, vLoc.y)); }
      diffuseColor.rgb = c; }`);
  };
  finestra.customProgramCacheKey = () => 'finestra' + enceses;
  const l = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); l.color.setScalar(llum);
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = s => { posaMon(s); s.vertexShader = 'varying float vAlt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlt = position.y;'); s.fragmentShader = 'varying float vAlt;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { vec3 n = inverseTransformDirection(normal, viewMatrix); float f = (.16 + 1.25 * exp(-max(vAlt, 0.) / 15.)) * (.30 + .70 * n.z * n.z) * (n.y > .3 ? .30 : 1.); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .66, .30) * f * ${monument.toFixed(2)}; }`); extra?.(s); };
  m.customProgramCacheKey = () => 'monument' + monument;
  return { finestra, llum: l, monument: m };
}

/** Resplandor suave alrededor de cada farola. llista = [x, y, z, tamaño, color] */
export function creaBrillos(llista, fuerza = 1) {
  const g = new T.BufferGeometry(), c = new T.Color(), pos = [], col = [], tam = []; for (const [x, y, z, t, k] of llista) { pos.push(x, y, z); c.set(k); col.push(c.r, c.g, c.b); tam.push(t); }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('tam', new T.Float32BufferAttribute(tam, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uAlt: { value: 800 }, uF: { value: fuerza }, uDens: { value: BOIRA.densidad } },
    vertexShader: 'attribute vec3 color; attribute float tam; uniform float uAlt, uDens; varying vec3 vC; void main() { vec4 q = viewMatrix * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; float d = max(-q.z, .1); vC = color * exp(-pow(d * uDens, 2.)) * smoothstep(1., 9., d); gl_PointSize = clamp(tam * uAlt * projectionMatrix[1][1] * .5 / d, 2., 420.); }',
    fragmentShader: 'uniform float uF; varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float a = pow(1. - r, 2.6) * .42 + exp(-r * r * 90.) * 1.6; gl_FragColor = vec4(vC * a * uF, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 2; o.name = 'brillos'; const v = new T.Vector2();
  o.onBeforeRender = r => { const rt = r.getRenderTarget(); m.uniforms.uAlt.value = rt ? rt.height : r.getDrawingBufferSize(v).y; m.uniformsNeedUpdate = true; };
  return o;
}

/** Faros del coche: un solo foco, algo más alto de lo real para que se vea la carretera. */
export function creaFars(s, fuerza) {
  const f = new T.SpotLight('#ffedc4', fuerza, 95, .46, .75, 1.35); f.layers.enable(1); f.target.layers.enable(1); s.add(f, f.target);
  return (x, y, z, ang, pend = 0) => { const a = Math.sin(ang), b = Math.cos(ang); f.position.set(x + a * 2.5, y + 2.2, z + b * 2.5); f.target.position.set(x + a * 19, y + 19 * pend, z + b * 19); };
}
