// EL TERRENO: altura del suelo y costa del GP1, y la carretera, las barreras y la sombra fija que usan los tres circuitos.
// Solo dibujo: la conducción no lo mira.
// La carretera y todo lo que hay entre barreras es plano (altura 0), igual que en la simulación.
import * as T from 'three';

export const MAR = -3;                                             // altura del agua
export const SOL = new T.Vector3(0.382, 0.719, -0.577).normalize(); // de dónde viene el sol: del mar, de lado
export const BOIRA = { color: new T.Color().setRGB(0.60, 0.74, 0.84), densidad: 0.00075 };

// ---------- Azar repetible: el paisaje sale igual cada vez ----------
export function azar(semilla) { let a = semilla | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const picado = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function ruido(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (picado(i, j) * (1 - u) + picado(i + 1, j) * u) * (1 - v) + (picado(i, j + 1) * (1 - u) + picado(i + 1, j + 1) * u) * v; }
export function monte(x, y, n = 4) { let s = 0, a = 0.5, t = 0; for (let k = 0; k < n; k++) { s += a * ruido(x, y); t += a; a *= 0.5; x = x * 2.03 + 17; y = y * 2.03 + 5; } return s / t; }
export const paso = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const minSuave = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };

/** Función que dice a cuántos metros de la barrera está un punto. X0, Z0 = esquina; W, H = cuadros de 2 m. */
export function creaMargen(p, X0 = -420, Z0 = -130, W = 430, H = 260) {
  // Rejilla de 2 m con la distancia a la barrera más cercana (negativa dentro de la pista)
  const C = 2, R = 34, fuera = new Float32Array(W * H).fill(99);
  { const dist = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < p.n; i++) {
      const ci = Math.round((p.cx[i] - X0) / C), cj = Math.round((p.cz[i] - Z0) / C);
      for (let j = Math.max(0, cj - R); j <= Math.min(H - 1, cj + R); j++) for (let k = Math.max(0, ci - R); k <= Math.min(W - 1, ci + R); k++) {
        const x = X0 + k * C - p.cx[i], z = Z0 + j * C - p.cz[i], d = Math.hypot(x, z), q = j * W + k;
        if (d < dist[q]) { dist[q] = d; fuera[q] = d - (x * p.tz[i] - z * p.tx[i] > 0 ? p.izq[i] : p.der[i]); }
      }
    } }
  function margen(x, z) {                                          // metros más allá de la barrera
    const u = (x - X0) / C, v = (z - Z0) / C, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return 99;
    const a = u - i, b = v - j, q = j * W + i; return (fuera[q] * (1 - a) + fuera[q + 1] * a) * (1 - b) + (fuera[q + W] * (1 - a) + fuera[q + W + 1] * a) * b;
  }
  return margen;
}

export function creaRelieve(p) {
  const margen = creaMargen(p);
  const cabo = (x, z) => 78 - Math.hypot((x - 478) / 1.5, z + 70) + 14 * (monte(x / 22, z / 22, 3) - 0.5);       // cabo del faro
  const punta = (x, z) => 120 - Math.hypot((x + 470) / 1.35, z + 95) + 22 * (monte(x / 30, z / 30, 3) - 0.5);     // punta de poniente
  function costa(x, z) {                                           // metros tierra adentro (negativo = mar)
    const sur = z + 47 - 6 * Math.sin(x / 37) - 4 * Math.sin(x / 17 + 1) + (Math.abs(x + 20) > 160 ? 9 * (monte(x / 14, z / 14, 3) - 0.5) : 0);
    const este = 372 + 9 * Math.sin(z / 43) + 5 * Math.sin(z / 19) + Math.max(0, z - 250) * 0.9 - x + 9 * (monte(x / 14 + 9, z / 14, 3) - 0.5);
    return Math.max(minSuave(sur, este, 30), cabo(x, z), punta(x, z));
  }
  const arena = (x, z) => paso(-185, -165, x) * (1 - paso(112, 135, x)) * (1 - paso(-20, -8, z));                 // la playa
  function altura(x, z) {
    const m = margen(x, z), l = costa(x, z), lejos = Math.max(0, z - 285, -335 - x, Math.hypot(Math.max(0, x - 360), Math.max(0, z - 250)) - 40);
    const cerro = Math.min(lejos, 260), sierra = paso(300, 1300, lejos);
    let h = 3.2 * (monte(x / 60, z / 60) - 0.25) + cerro * (0.05 + 0.24 * monte(x / 150 + 3, z / 150)) + 1.6 * paso(0, 40, m) * monte(x / 18, z / 18, 3);
    if (sierra > 0) { let r = 0, a = 1; for (let k = 0, s = 620; k < 5; k++, s /= 2.1, a *= 0.5) r += a * (1 - Math.abs(2 * monte(x / s + k * 7, z / s, 2) - 1)); h += sierra * (r * 265 - 190) * (0.75 + 0.5 * monte(x / 900, z / 900, 2)); }
    h += 9 * paso(8, 50, cabo(x, z)) + 14 * paso(10, 70, punta(x, z));
    const a = arena(x, z), orilla = a * (MAR + l * 0.15) + (1 - a) * (MAR + (l > 0 ? l * 1.15 : l * 0.7) + 3.5 * (monte(x / 7, z / 7, 3) - 0.5) * paso(-6, 4, l));
    h = Math.max(-16, minSuave(h, orilla, 2));
    const q = paso(0.5, 16, m); return h * q - 0.4 * (1 - paso(0, 4, m));
  }
  return { margen, costa, altura, arena };
}

// ---------- Sombra fija del decorado: una imagen vista desde el sol ----------
export const ZONA = { x: 16, z: 118, an: 760, al: 400, y0: -42, y1: 78 };   // trozo de mapa que cubre, y alturas
export const comunes = {                                            // valores que comparten todos los materiales
  uOmbra: { value: null }, uZona: { value: new T.Vector4(ZONA.x, ZONA.z, ZONA.an, ZONA.al) }, uSesgo: { value: new T.Vector2(SOL.x / SOL.y, SOL.z / SOL.y) }, uTemps: { value: 0 },
  uDirecte: { value: new T.Vector4(0, 0, 54, 66) },                 // ultra: centro (x, z) y metros donde acaba la sombra en directo
};
/** directe = calidad ultra: cerca del coche, sombras en directo de todo; lejos, la imagen fija. */
export const modo = { directe: false, extra: null, clave: '' };   // extra(shader): cambio que un circuito añade a todos sus materiales
/** Otro sol, otra bruma y otra zona de sombra: lo llama cada circuito antes de crear nada. */
export function configura({ sol, boira, densidad, zona }) {
  if (sol) { SOL.set(...sol).normalize(); comunes.uSesgo.value.set(SOL.x / SOL.y, SOL.z / SOL.y); }
  if (boira) BOIRA.color.setRGB(...boira); if (densidad) BOIRA.densidad = densidad;
  if (zona) { Object.assign(ZONA, zona); comunes.uZona.value.set(ZONA.x, ZONA.z, ZONA.an, ZONA.al); }
}
const GLSL_OMBRA = `uniform sampler2D uOmbra; uniform vec4 uZona, uDirecte; uniform vec2 uSesgo; varying vec3 vMon;
float ombraFixa() { vec2 q = (vMon.xz - uSesgo * max(vMon.y, 0.) - uZona.xy) / uZona.zw + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.; return texture2D(uOmbra, q).r; }
`;
/** Cambia la sombra de un material. fija = usa también la imagen fija (suelo y coche); si no, solo la sombra en directo. */
function ponSombra(s, fija) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMon;').replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 mon = vec4(transformed, 1.);
    #ifdef USE_BATCHING
      mon = batchingMatrix * mon;
    #endif
    #ifdef USE_INSTANCING
      mon = instanceMatrix * mon;
    #endif
    vMon = (modelMatrix * mon).xyz; }`);
  const chunk = T.ShaderChunk.lights_fragment_begin, luz = chunk.replace(/(getShadow\( directionalShadowMap\[ i \][^:]*\)) : 1\.0/, 'junta( $1 ) : 1.0');
  if (luz === chunk) console.warn('La sombra fija no encaja con esta versión de three.js');
  const f = fija ? 'ombraFixa()' : '1.', junta = modo.directe ? `float junta(float d) { return mix(d, ${f}, smoothstep(uDirecte.z, uDirecte.w, distance(vMon.xz, uDirecte.xy))); }` : `float junta(float d) { return d * ${f}; }`;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_OMBRA + junta + '\n').replace('#include <lights_fragment_begin>', luz);
}
/** Añade a un material la sombra fija del decorado. extra(shader) puede añadir más cambios. */
export function conSombra(m, extra, clave = '') {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, comunes); extra?.(s); ponSombra(s, true); modo.extra?.(s); };   // extra va antes: así lo suyo queda detrás de vMon
  m.customProgramCacheKey = () => 'ombra' + clave + modo.directe + modo.clave; m.needsUpdate = true; return m;
}
// ---------- Texturas ----------
export const FINAS = ['asfalt.jpg', 'asfalt-n.jpg', 'herba.jpg', 'terra.jpg'];   // tienen versión de 2048 puntos para ultra
/** cel = imagen del cielo del circuito. */
export function cargaTexturas(r, calidad, cel = 'gp1/cel.jpg') {
  const l = new T.TextureLoader(), aniso = Math.min({ baix: 4, ultra: 16 }[calidad] || 12, r.capabilities.getMaxAnisotropy());
  const una = (n, color = true) => l.loadAsync(`modelos/${n.includes('/') ? '' : 'gp1/'}${calidad === 'ultra' && FINAS.includes(n) ? n.replace('.jpg', '-2k.jpg') : n}`).then(t => { if (color) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t; });
  const nombres = { herba: ['herba.jpg'], terra: ['terra.jpg'], arena: ['arena.jpg'], roca: ['roca.jpg'], pedra: ['pedra.jpg'], asfalt: ['asfalt.jpg'], taques: ['taques.jpg', false], aigua: ['aigua-n.jpg', false], fulles: ['fulles.jpg'], fullesA: ['fulles-a.jpg', false], cel: [cel], ...(calidad === 'baix' ? {} : { asfaltN: ['asfalt-n.jpg', false] }) };
  return Promise.all(Object.entries(nombres).map(async ([k, v]) => [k, await una(...v)])).then(v => { const t = Object.fromEntries(v); for (const k of ['fulles', 'fullesA']) { t[k].flipY = false; t[k].needsUpdate = true; } return t; });
}

// Mezcla de hierba, tierra, arena y roca. La usan el terreno y los arcenes, así no se nota la unión.
export const GLSL_SUELO = `uniform sampler2D tHerba, tTerra, tArena, tRoca, tTaques;
vec3 dosEscalas(sampler2D t, vec2 p, float k) { return mix(texture2D(t, p / k).rgb, texture2D(t, p.yx / (k * 4.7) + .37).rgb, .45); }
vec3 suelo(vec2 p, vec4 w) { // w = tierra, arena, roca, matorral lejano
  vec3 g = texture2D(tTaques, p / 210.).rgb, f = mix(texture2D(tTaques, p / 17.).rgb, texture2D(tTaques, p.yx / 131.).rgb, smoothstep(90., 420., distance(cameraPosition, vMon))); float n = (f.g - .5) * .8 + (g.g - .5) * .9;
  vec3 h = dosEscalas(tHerba, p, 4.5); h = mix(vec3(dot(h, vec3(.3, .6, .1))), h, .78) * mix(vec3(.74, .84, .62), vec3(1.42, 1.22, .92), smoothstep(.34, .66, g.r + (f.g - .5) * .5)) * (.72 + f.b * .72);
  vec3 tt = dosEscalas(tTerra, p, 5.); tt = mix(vec3(dot(tt, vec3(.3, .55, .15))), tt, .62) * vec3(1.02, 1.0, .92);
  vec3 c = mix(h, tt, smoothstep(.36, .80, w.x + n * .75 + (g.b - .5) * .2) * .9);
  c = mix(c, vec3(.075, .098, .042) * (.7 + f.r * .9), smoothstep(.25, .75, w.w + n * .9));
  c = mix(c, dosEscalas(tRoca, p, 9.) * mix(vec3(.92), vec3(.52, .51, .48), smoothstep(20., 120., vMon.y)), smoothstep(.35, .65, w.z + n * .5));
  c = mix(c, dosEscalas(tArena, p, 4.) * vec3(1., .97, .90), smoothstep(.35, .62, w.y + n * .35)); return c; }
`;
export const usaSuelo = (s, tx) => { for (const [k, v] of Object.entries({ tHerba: 'herba', tTerra: 'terra', tArena: 'arena', tRoca: 'roca', tTaques: 'taques' })) s.uniforms[k] = { value: tx[v] }; };

// Ultra: las briznas y piedras dan relieve a la luz (se mira el brillo de la hierba o la tierra en tres puntos vecinos, solo de cerca)
const GLSL_RELLEU = `vec3 relleu(vec3 n, vec2 p, vec4 w, float k) { k *= smoothstep(45., 12., length(vViewPosition)); vec2 gx = dFdx(p), gy = dFdy(p); if (k < .01) return n;
  const vec3 L = vec3(.3, .6, .1); vec2 e = vec2(.022, 0.); float t = smoothstep(.3, .7, w.x);
  #define ALT(q) mix(dot(textureGrad(tHerba, (q) / 4.5, gx / 4.5, gy / 4.5).rgb, L), dot(textureGrad(tTerra, (q) / 5., gx / 5., gy / 5.).rgb, L), t)
  float h = ALT(p); vec3 b = vec3(h - ALT(p + e.xy), 0., h - ALT(p + e.yx)) * 4.5 * k; return normalize(n + (viewMatrix * vec4(b, 0.)).xyz); }
`;
export function creaTerreny(rel, tx, calidad) {
  const ultra = calidad === 'ultra';
  // Una sola malla que se estira hacia fuera: cuadros de 5 m cerca y enormes en las montañas
  const NX = { baix: 170, ultra: 380 }[calidad] || 250, NZ = { baix: 130, ultra: 290 }[calidad] || 190, pos = new Float32Array((NX + 1) * (NZ + 1) * 3), w = new Float32Array((NX + 1) * (NZ + 1) * 4), idx = [];
  const estira = (u, a, b) => a * u + b * Math.sign(u) * Math.abs(u) ** 7; let q = 0;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++, q++) { const x = 0 + estira(i / NX * 2 - 1, 600, 3000), z = 130 + estira(j / NZ * 2 - 1, 440, 3000); pos[q * 3] = x; pos[q * 3 + 1] = rel.altura(x, z); pos[q * 3 + 2] = z; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 4], pos[b * 3 + 1], pos[a * 3 + 4]) < -13) continue; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nor = g.attributes.normal;
  for (let i = 0; i < q; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], c = rel.costa(x, z), ar = rel.arena(x, z), lejos = Math.max(Math.abs(x) - 420, z - 420, 0);
    w[i * 4] = 0.14 + 0.52 * paso(0.45, 0.68, monte(x / 45 + 40, z / 45, 3)); w[i * 4 + 1] = ar * (1 - paso(17, 27, c)) + (1 - ar) * 0.3 * (1 - paso(0, 6, c));
    w[i * 4 + 2] = Math.max(1 - paso(lejos > 60 ? 0.62 : 0.72, lejos > 60 ? 0.86 : 0.92, nor.getY(i)), (1 - ar) * (1 - paso(5, 15, c)), paso(200, 380, y) * 0.5); w[i * 4 + 3] = paso(20, 180, lejos) * 0.85 * (1 - paso(200, 380, y));
  }
  g.setAttribute('capes', new T.BufferAttribute(w, 4));
  const m = conSombra(new T.MeshLambertMaterial(), s => {
    usaSuelo(s, tx); s.vertexShader = 'attribute vec4 capes; varying vec4 vCapes;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCapes = capes;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCapes;\n' + GLSL_SUELO).replace('#include <map_fragment>', 'diffuseColor.rgb = suelo(vMon.xz, vCapes); if (vMon.y < -2.2) diffuseColor.rgb *= mix(1., .62, smoothstep(-2.3, -2.9, vMon.y));');
    if (ultra) s.fragmentShader = s.fragmentShader.replace('void main() {', GLSL_RELLEU + 'void main() {').replace('#include <normal_fragment_maps>', 'normal = relleu(normal, vMon.xz, vCapes, 1.);');
  }, 'terreny' + ultra);
  const o = new T.Mesh(g, m); o.receiveShadow = true; o.name = 'terreny'; return o;
}

/** Todo lo que hay entre barreras: asfalto, líneas, pianos, barro y arcenes. Una sola pieza. */
// op.pinta = código que cambia el color; op.acaba(shader) = más cambios; op.vora = qué hay en los arcenes; op.gira = la normal sigue la pendiente
export function creaCarretera(p, tx, calidad, op = {}) {
  const cortes = [i => p.izq[i] + 2, i => p.izq[i] + 0.4, i => p.medio + 2.5, () => p.medio, () => 0, () => -p.medio, i => -p.medio - 2.5, i => -p.der[i] - 0.4, i => -p.der[i] - 2], K = cortes.length;
  const pos = [], dat = [], ext = [], idx = [];
  const N = p.abierto ? p.n - 1 : p.n;
  for (let i = 0; i <= N; i++) { const j = p.mod(i); cortes.forEach((f, k) => { const d = f(j), q = p.punto(j, d); pos.push(q.x, p.y[j] + (k === 0 || k === K - 1 ? -0.55 : 0), q.z); dat.push(d, i * p.paso, d - p.trazada[j]); ext.push(+(p.izq[j] < (op.limit || 9.2)), +(p.der[j] < (op.limit || 9.2)), Math.max(0, p.barro[j]), Math.max(0, -p.barro[j])); }); }
  for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = a + K; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('pista', new T.Float32BufferAttribute(dat, 3)); g.setAttribute('vora', new T.Float32BufferAttribute(ext, 4)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(4) < 0) { g.setIndex(idx.map((v, i) => i % 3 === 1 ? idx[i + 1] : i % 3 === 2 ? idx[i - 1] : v)); }
  for (let i = 0; i < g.attributes.normal.count; i++) { const j = p.mod(Math.floor(i / K)), e = (p.y[p.mod(j + 1)] - p.y[p.mod(j - 1)]) / (2 * p.paso), l = Math.hypot(e, 1); g.attributes.normal.setXYZ(i, -p.tx[j] * e / l, 1 / l, -p.tz[j] * e / l); }
  const ultra = calidad === 'ultra', fino = calidad !== 'baix', m = conSombra(fino ? new T.MeshStandardMaterial({ roughness: 0.86, metalness: 0 }) : new T.MeshLambertMaterial(), s => {
    usaSuelo(s, tx); s.uniforms.tAsfalt = { value: tx.asfalt }; if (fino) s.uniforms.tAsfaltN = { value: tx.asfaltN }; s.uniforms.uM = { value: p.medio }; s.uniforms.uLargo = { value: p.largo };
    s.vertexShader = 'attribute vec3 pista; attribute vec4 vora; varying vec3 vP; varying vec4 vV;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = pista; vV = vora;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying vec4 vV; uniform sampler2D tAsfalt${fino ? ', tAsfaltN' : ''}; uniform float uM, uLargo; float esAsfalt = 0., esLinia = 0., esPiano = 0.; ${GLSL_SUELO}
      float tros(float x, float a, float b, float w) { w = w * .7 + 1e-4; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
      float franja(float x, float a, float b) { float w = fwidth(x) * .7 + 1e-4; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }`)
      .replace('#include <map_fragment>', `{
      vec2 q = vMon.xz; float d = vP.x, a = abs(d), s = vP.y; vec3 g = texture2D(tTaques, q / 60.).rgb, f = texture2D(tTaques, q / 7.).rgb;
      float barro = smoothstep(.2, .8, (d > 0. ? vV.z : vV.w) + (f.r - .5) * .5) * smoothstep(uM + .5, uM + 1.3, a + (f.g - .5));
      float polvo = 1. - smoothstep(uM + .4, uM + 3.2, a + (f.g - .5) * 2.4);
      vec3 c = suelo(q, vec4(.25 + polvo * .7, 0., 0., 0.));
      vec3 fang = mix(min(texture2D(tTerra, q / 3.6).rgb, vec3(.42, .30, .20)), vec3(.27, .155, .085), .45) * mix(vec3(.46, .42, .40), vec3(.98, .92, .88), f.b); c = mix(c, fang, barro);
      vec3 as = mix(texture2D(tAsfalt, q / 4.).rgb, texture2D(tAsfalt, q.yx / 15.3).rgb, .4); as *= mix(.80, 1.16, g.r) * 1.04;
      float goma = exp(-pow(vP.z / 1.5, 2.)) * (.55 + .45 * f.r); as *= 1. - .34 * goma;                    // más oscuro por donde pasan todos
      as = mix(as, c * .9 + .04, .34 * smoothstep(uM - 1.5, uM, a + (f.g - .5) * 1.6));                        // polvo en los bordes
      float gasto = smoothstep(.18, .5, f.r * .6 + f.b * .5);
      float lin = franja(a, uM - .42, uM - .24) + franja(a, 0., .07) * tros(mod(s, 12.), 1., 5., fwidth(s)) * .75;
      float t = ${p.abierto ? `s < ${(p.largo / 2).toFixed(1)} ? s - ${p.inicio.toFixed(1)} : s - ${p.meta.toFixed(1)}` : 's > uLargo * .5 ? s - uLargo : s'};                                                             // metros desde la meta
      float x = (d + uM) / (2. * uM) * 13., cu = t / 1.;
      if (t < 0. && t > -66.${p.abierto ? `&& s < ${(p.largo / 2).toFixed(1)}` : ''}) { float k = mod(-t - 6., 8.), costat = mod(floor((-t - 6.) / 8.), 2.) < 1. ? 1. : -1.; float dx = abs(d - costat * 2.9); if (-t > 6.) lin = max(lin, max(tros(k, .2, .36, fwidth(s)) * step(dx, 1.25), tros(dx, 1.11, 1.25, fwidth(d)) * step(.28, k) * step(k, 1.8))); }
      as = mix(as, vec3(.80, .79, .75), clamp(lin, 0., 1.) * gasto * .92); esLinia = clamp(lin, 0., 1.);
      if (t > -1.5 && t < 1.5 && a < uM - .24) as = mix(as, mod(floor(x) + floor(t + 1.5), 2.) < 1. ? vec3(.80, .79, .75) : vec3(.03), .92 * gasto + .08);
      float dins = 1. - smoothstep(uM - .03, uM + .05, a + (f.b - .5) * .10); c = mix(c, as, dins); esAsfalt = dins;
      float piano = (d > 0. ? vV.x : vV.y); if (piano > .5 && a > uM && a < uM + .95) { vec3 kc = mod(floor(s / 2.), 2.) < 1. ? vec3(.56, .035, .025) : vec3(.78, .77, .73); c = kc * (.78 + .34 * f.r); esAsfalt = 0.; esPiano = 1.; }
      ${op.pinta || ''}
      diffuseColor.rgb = c; }`);
    if (fino) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .80 - .16 * exp(-pow(vP.z / 1.5, 2.)), esAsfalt);')
      .replace('#include <normal_fragment_maps>', `{ vec3 n = texture2D(tAsfaltN, vMon.xz / 4.).xyz * 2. - 1.; float k = esAsfalt * .85 * smoothstep(60., 8., length(vViewPosition)); normal = normalize((viewMatrix * vec4(n.x * k, 1., n.y * k, 0.)).xyz); ${ultra ? 'normal = relleu(normal, vMon.xz, vec4(.6, 0., 0., 0.), (1. - esAsfalt) * (1. - esPiano));' : ''} }`);
    if (ultra) s.fragmentShader = s.fragmentShader.replace('void main() {', GLSL_RELLEU + 'void main() {');
    op.acaba?.(s);
  }, 'pista' + fino + ultra + (op.clave || ''));
  const o = new T.Mesh(g, m); o.receiveShadow = true; o.name = 'carretera'; return o;
}

/** Barreras: bloques de hormigón rojos y blancos donde se podría atajar; quitamiedos metálico en el resto. */
export function creaBarreres(p, { rail = true, limit = 9.2 } = {}) {              // rail = false: solo los bloques; en el resto va otra cosa
  const pos = [], nor = [], col = [], k = new T.Color(), cara = (a, b, c, d, n, tono) => { for (const v of [a, b, c, c, b, d]) { pos.push(...v); nor.push(...n); } for (const t of [tono[0], tono[1], tono[2], tono[2], tono[1], tono[3]]) col.push(t[0], t[1], t[2]); };
  const HORMIGON = [[0, 0], [0.05, 0.28], [0.13, 0.95], [0.35, 0.95], [0.48, 0]], RAIL = [[0.05, 0.44], [0, 0.51], [0.06, 0.61], [0, 0.71], [0.05, 0.79], [0.12, 0.79]];
  const tono = (hex, l) => { k.set(hex); return [k.r * l, k.g * l, k.b * l]; };
  for (const l of [1, -1]) {
    const lim = l > 0 ? p.izq : p.der;
    for (let i = 0; i < p.n; i++) {
      const j = p.mod(i + 1), duro = lim[i] < limit, perfil = duro ? HORMIGON : RAIL, c = duro ? (Math.floor(i / 2) % 2 ? '#ece8de' : '#c42a20') : '#aeb4b6';
      if (!duro && !rail || (p.abierto && i === p.n - 1)) continue;
      const P = (n, o, y) => { const q = p.punto(n, l * (lim[n] + o)); return [q.x, y + p.y[n], q.z]; }, nx = p.tz[i] * l, nz = -p.tx[i] * l;
      for (let a = 0; a < perfil.length - 1; a++) {
        const [o1, y1] = perfil[a], [o2, y2] = perfil[a + 1], L = Math.hypot(o2 - o1, y2 - y1) || 1, n = [-(y2 - y1) / L * nx, (o2 - o1) / L, -(y2 - y1) / L * nz], s1 = duro ? 0.5 + 0.5 * Math.min(1, y1 / 0.5) : a % 2 ? 0.95 : 0.7, s2 = duro ? 0.5 + 0.5 * Math.min(1, y2 / 0.5) : a % 2 ? 0.7 : 0.95;
        const t1 = tono(c, s1), t2 = tono(c, s2); cara(P(i, o1, y1), P(j, o1, y1), P(i, o2, y2), P(j, o2, y2), n, [t1, t1, t2, t2]);
      }
      const otro = lim[p.mod(i - 1)] < limit;                        // tapas donde cambia el tipo
      if (duro && (i % 2 === 0 || !otro)) { const t = tono('#6d6a63', 0.8), dt = [-p.tx[i], 0, -p.tz[i]]; cara(P(i, 0, 0.0), P(i, 0.48, 0), P(i, 0.13, 0.95), P(i, 0.35, 0.95), dt, [t, t, t, t]); }
      if (!duro && i % 2 === 0) { const t = tono('#7e8587', 0.7), h = [[0.12, -0.05], [0.12, 0.05], [0.24, 0.05], [0.24, -0.05]], Q = ([o, s], y) => { const q = P(i, o, y); return [q[0] + p.tx[i] * s, q[1], q[2] + p.tz[i] * s]; };
        for (let a = 0; a < 4; a++) { const A = h[a], B = h[(a + 1) % 4], n = a === 0 ? [-nx, 0, -nz] : a === 2 ? [nx, 0, nz] : [p.tx[i] * (a === 1 ? 1 : -1), 0, p.tz[i] * (a === 1 ? 1 : -1)]; cara(Q(A, -0.4), Q(B, -0.4), Q(A, 0.8), Q(B, 0.8), n, [t, t, t, t]); } }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); sinVuelta(m); const o = new T.Mesh(g, m); o.name = 'barreres'; return o;
}
/** Que la luz no se invierta en las caras de atrás (hojas y chapas finas). extra(shader) = más cambios. */
export function sinVuelta(m, extra, clave = '') {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, comunes); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); extra?.(s); if (modo.directe) ponSombra(s, false); modo.extra?.(s); };
  m.customProgramCacheKey = () => 'sinvuelta' + clave + modo.directe + modo.clave; return m;
}
