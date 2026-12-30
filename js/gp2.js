// GP2: SERRA DE TRAMUNTANA CON TORMENTA, AL ATARDECER. Lluvia, niebla, relámpagos y asfalto mojado.
// Todo es dibujo: ni la lluvia ni las cuestas cambian la conducción.
import * as T from 'three';
import { configura, modo, SOL, BOIRA, azar, monte, paso, cargaTexturas, creaCarretera, creaBarreres, conSombra, usaSuelo, GLSL_SUELO } from './terreny.js';
import { creaCel, reflejosDelCielo } from './mar.js';
import { NIVEL, llegeixPeces, creaMaterials, munta, dibuixaOmbra, creaVisibles } from './peces.js';
import { materialsNit, creaBrillos, creaFars, limitaLlum } from './mullat.js';

const DUR = 7.9;                                                    // con la barrera más cerca que esto, bloques rojos y blancos

/** Altura del terreno: junto a la carretera la sigue; más lejos manda la montaña. */
function creaMuntanya(p) {
  const F = p.n - 1, FI = { x: p.cx[F], z: p.cz[F], y: p.y[F] };
  // Rejilla que apunta, para cada trozo de mapa, los tramos de carretera cercanos (hasta 3: hay curvas de ida y vuelta)
  const C = 3, X0 = -1760, Z0 = -390, W = 980, H = 240, R = 16, id = new Int16Array(W * H * 3).fill(-1), ds = new Float32Array(W * H * 3).fill(1e9), otro = Math.round(70 / p.paso);
  for (let i = 0; i < p.n; i++) {
    const ci = Math.round((p.cx[i] - X0) / C), cj = Math.round((p.cz[i] - Z0) / C);
    for (let j = Math.max(0, cj - R); j <= Math.min(H - 1, cj + R); j++) for (let k = Math.max(0, ci - R); k <= Math.min(W - 1, ci + R); k++) {
      const d = Math.hypot(X0 + k * C - p.cx[i], Z0 + j * C - p.cz[i]), q = (j * W + k) * 3; let h = -1;
      for (let t = 0; t < 3; t++) if (id[q + t] >= 0 && Math.abs(id[q + t] - i) < otro) { h = t; break; }
      if (h < 0) for (let t = 0; t < 3; t++) if (id[q + t] < 0) { h = t; break; }
      if (h >= 0 && d < ds[q + h]) { ds[q + h] = d; id[q + h] = i; }
    }
  }
  const costa = x => -640 + 30 * Math.sin(x / 130) + 90 * (monte(x / 260, 3.3, 3) - .5) + 1500 * paso(-1900, -2700, x) - 520 * Math.exp(-(((x + 2350) / 190) ** 2));   // z donde empieza el mar
  function natural(x, z) {
    const t = z - costa(x), sur = Math.max(0, z - 215); let h = .40 * Math.min(z + 640, 860) + Math.min(sur, 900) * .22;
    h += (monte(x / 170, z / 170, 4) - .5) * (46 + 90 * paso(60, 500, sur)) + (monte(x / 34, z / 34, 3) - .5) * 9;
    if (sur > 0) { let r = 0, a = 1; for (let k = 0, s = 640; k < 5; k++, s /= 2.1, a *= .5) r += a * (1 - Math.abs(2 * monte(x / s + k * 7, z / s, 2) - 1)); h += paso(60, 900, sur) * (r * 330 - 210); }
    h += 170 * Math.exp(-(((x - 1750) / 420) ** 2)) * paso(-500, 0, z);
    return Math.min(h, t * 1.5 + 12 * (monte(x / 24, z / 24, 3) - .5));
  }
  const B = [];
  /** Tramos cercanos: a cuántos metros de la barrera y a qué altura. */
  function trams(x, z) {
    B.length = 0; const i = Math.round((x - X0) / C), j = Math.round((z - Z0) / C); if (i < 0 || j < 0 || i >= W || j >= H) return B;
    for (let t = 0, q = (j * W + i) * 3; t < 3; t++) if (id[q + t] >= 0) { const l = p.proyecta(x, z, id[q + t], 3), d = Math.max(Math.abs(l.d), Math.hypot(x - p.cx[l.i], z - p.cz[l.i]) - 3), L = l.d > 0 ? p.izq : p.der; B.push({ m: d - (L[l.i] + (L[p.mod(l.i + 1)] - L[l.i]) * l.f), y: p.enAltura(l).y }); }
    return B;
  }
  const margen = (x, z) => { let m = 99; for (const q of trams(x, z)) m = Math.min(m, q.m); return m; };
  function altura(x, z) {
    let s = 1 / 400, h = natural(x, z), v = h * s, m = 99, ym = 0;
    for (const q of trams(x, z)) { if (q.m < m) { m = q.m; ym = q.y; } const w = (1 - paso(16, 34, q.m)) / (Math.max(q.m, 0) + .4) ** 2; s += w; v += w * q.y; }
    h = v / s; if (m < 1) return ym - .42; h += (monte(x / 7, z / 7, 3) - .45) * 2.4 * paso(1.5, 7, m);
    const f = Math.hypot(x - FI.x + 34, z - FI.z); return f < 95 ? h + (FI.y - .1 - h) * (1 - paso(38, 95, f)) : h;   // explanada del monasterio
  }
  return { altura, margen, natural, costa, FI };
}

export async function creaMon({ r, s, pista: p, calidad, cam }) {
  const ultra = modo.directe = calidad === 'ultra', baix = calidad === 'baix', RADIO = 70, Q = { ...NIVEL[calidad], contra: false }, denso = { baix: .36, mitja: .75, alt: 1, ultra: 1.35 }[calidad];
  configura({ sol: [-.62, .78, -.10], boira: [.098, .096, .114], densidad: ultra ? .00095 : .00115, zona: { x: -170, z: -40, an: 3060, al: 640, y0: -20, y1: 460 } });
  s.fog = new T.FogExp2(BOIRA.color.clone(), BOIRA.densidad); const rel = creaMuntanya(p);
  const [tx, PIEZA] = await Promise.all([cargaTexturas(r, calidad, 'gp2/cel.jpg'), llegeixPeces('modelos/gp1/costa.glb', 'modelos/gp2/serra.glb')]);

  // ---------- Dónde va cada cosa ----------
  const sitios = [], brills = [], A = azar(17), U = (a, b) => a + (b - a) * A(), elige = l => l[Math.floor(A() * l.length)], celda = 6, ocupa = new Map();
  const libre = (x, z, R) => { const n = Math.ceil((R + 8) / celda), i = Math.floor(x / celda), j = Math.floor(z / celda); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const l = ocupa.get((i + a) * 4096 + j + b); if (l) for (const q of l) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + R) ** 2) return false; } return true; };
  const reserva = (x, z, R) => { const k = Math.floor(x / celda) * 4096 + Math.floor(z / celda); if (!ocupa.has(k)) ocupa.set(k, []); ocupa.get(k).push([x, z, Math.min(R, 8)]); if (R > 8) for (let a = 0; a < 6.2; a += 6 / R) for (let q = R - 6; q > 0; q -= 8) { const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, K = Math.floor(X / celda) * 4096 + Math.floor(Z / celda); if (!ocupa.has(K)) ocupa.set(K, []); ocupa.get(K).push([X, Z, 8]); } };
  const pon = (n, x, z, giro = 0, tam = 1, o = {}) => { if (!PIEZA[n]) { console.warn('Falta la pieza', n); return; } sitios.push({ n, x, z, y: o.y ?? rel.altura(x, z) - (o.hunde ?? .08), giro, tam, tono: o.tono, inc: o.inc || 0 }); };
  const lado = (i, l) => l > 0 ? p.izq[p.mod(i)] : p.der[p.mod(i)], cap = (i, l) => { const j = p.mod(i); return Math.atan2(-l * p.tz[j], l * p.tx[j]); }, dir = i => Math.atan2(p.tx[p.mod(i)], p.tz[p.mod(i)]);
  const mira = (i, l, f) => { const j = p.mod(i); return Math.atan2(-l * p.tz[j] * (1 - f) - p.tx[j] * f, l * p.tx[j] * (1 - f) - p.tz[j] * f); };
  const pend = i => (p.y[p.mod(i + 1)] - p.y[p.mod(i - 1)]) / (2 * p.paso), alLado = (n, i, l, d, g, tam = 1, dy = 0, tono) => { const q = p.punto(i, l * (lado(i, l) + d)); if (rel.margen(q.x, q.z) < d - .9) return null; pon(n, q.x, q.z, g, tam, { y: p.y[i] + dy, tono }); return q; };

  // Salida, llegada, pueblo e iglesia
  const iS = p.indice(p.inicio), iM = p.indice(p.meta), iF = p.n - 1; pon('sortida', p.cx[iS], p.cz[iS], dir(iS), 1, { y: p.y[iS] }); pon('meta', p.cx[iM], p.cz[iM], dir(iM), 1, { y: p.y[iM] });
  const casa = (n, x, z, g, R, t = 1, luz = true) => { if (!libre(x, z, R) || rel.margen(x, z) < R * .75) return false; const e = R * .55, ys = [[e, e], [-e, e], [e, -e], [-e, -e]].map(([a, b]) => rel.altura(x + a, z + b)); pon(n, x, z, g, t, { y: Math.min(...ys) * .6 + Math.max(...ys) * .4 - .3 }); reserva(x, z, R); if (luz) brills.push([x + Math.sin(g) * R * .7, Math.min(...ys) + 3, z + Math.cos(g) * R * .7, 9, '#ffa850']); return true; };
  for (const [i, l, n, R, d] of [[iS + 45, 1, 'esglesia', 13, 17], [iS + 14, -1, 'casas1', 8, 11], [iS + 22, 1, 'casas2', 7, 10], [iS + 5, 1, 'casas3', 7, 10], [iS + 28, -1, 'casas3', 7, 10], [iS + 41, -1, 'casas4', 8, 11], [iS + 66, 1, 'casas1', 8, 12], [iS + 58, -1, 'casas2', 7, 10], [iS + 80, -1, 'casas1', 8, 11], [iS - 14, 1, 'casas1', 8, 11], [iS - 12, -1, 'casas2', 7, 10]]) { const q = p.punto(p.mod(i), l * (lado(i, l) + d)); casa(n, q.x, q.z, cap(i, l), R); }
  for (let k = 0, t = 0; k < 400 && t < 42; k++) { const x = U(840, 1330), z = U(-400, -110); if (rel.margen(x, z) > 11 && casa(elige(['casas1', 'casas2', 'casas3', 'casas4']), x, z, U(-.4, .4) + Math.PI * (z > -262), 7.5)) t++; }
  for (const [x, z] of [[-150, 120], [330, -300], [-420, 60], [430, 60], [-900, -120], [-1180, -110]]) casa(elige(['casas1', 'casas4']), x, z, Math.PI + U(-.5, .5), 8);
  pon('monestir', rel.FI.x - 38, rel.FI.z, Math.PI / 2, 1, { y: rel.FI.y - .15 }); reserva(rel.FI.x - 38, rel.FI.z, 26); brills.push([rel.FI.x - 27, rel.FI.y + 4, rel.FI.z, 18, '#ffb055'], [rel.FI.x - 24, rel.FI.y + 4, rel.FI.z - 17, 12, '#ffb055'], [rel.FI.x - 24, rel.FI.y + 4, rel.FI.z + 17, 12, '#ffb055']);
  for (let i = iS - 20; i < iS + 95; i += 9) { const l = i % 2 ? 1 : -1, q = alLado('fanal_vell', p.mod(i), l, 1.1, cap(i, l)); if (q) brills.push([q.x, p.y[p.mod(i)] + 4.4, q.z, 6, '#ffb24a']); }
  for (let i = iM - 12; i < iF - 4; i += 10) for (const l of [1, -1]) { const q = alLado('fanal_vell', i, l, 1.1, cap(i, l)); if (q) brills.push([q.x, p.y[i] + 4.4, q.z, 6, '#ffb24a']); }
  for (let i = iM + 14; i < iF - 6; i += 5) for (const l of [1, -1]) { const q = p.punto(i, l * (lado(i, l) + 5)); if (libre(q.x, q.z, 1.5)) { pon('xiprer', q.x, q.z, U(0, 6), U(.9, 1.1), { hunde: .2 }); reserva(q.x, q.z, 1.5); } }
  { const q = p.punto(iS + 100, lado(iS + 100, 1) + 3); pon('creu', q.x, q.z, cap(iS + 100, 1)); }

  // Puerta de roca: en el punto más alto con la carretera recta
  { let m = -1; for (let i = 60; i < p.n - 200; i++) if (Math.abs(p.k[i]) < 1 / 400 && lado(i, 1) < 9.4 && lado(i, -1) < 9.4 && (m < 0 || p.y[i] > p.y[m])) m = i; pon('porta_roca', p.cx[m], p.cz[m], dir(m), 1, { y: p.y[m] - .3 }); reserva(p.cx[m], p.cz[m], 24); rel.porta = m; }

  // Muro de piedra en el lado del barranco y piedras blancas en el otro
  for (let i = 1; i < p.n - 1; i++) for (const l of [1, -1]) {
    if (lado(i, l) < DUR) continue; const h = lado(i, l) + 9, q = p.punto(i, l * h), baja = rel.natural(q.x, q.z) < p.y[i] - .6 || rel.altura(q.x, q.z) < p.y[i] - 1;
    if (baja) { if (i % 3) continue; const a = p.punto(p.mod(i - 1), l * (lado(i - 1, l) + .42)), b = p.punto(p.mod(i + 2), l * (lado(i + 2, l) + .42)), L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 3)), y0 = p.y[p.mod(i - 1)], y1 = p.y[p.mod(i + 2)]; for (let k = 0; k < n; k++) { const f = (k + .5) / n; pon('paret', a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, -Math.atan2(b.z - a.z, b.x - a.x), 1, { y: y0 + (y1 - y0) * f - .22, inc: Math.atan2(y1 - y0, L), tono: elige(['#e8e4dc', '#d8d4cc', '#c8c6c0']) }); } }
    else if (i % 5 === 0) alLado('fita', i, l, .3, cap(i, l), 1, -.05);
  }
  // Flechas en las curvas, público con paraguas y carteles
  let c = 0;
  for (let i = 6; i < p.n - 6; i += 5) {
    const cu = p.k[i], l = cu > 0 ? -1 : 1;
    if (Math.abs(cu) > 1 / 95) { alLado(cu > 0 ? 'fletxa_e' : 'fletxa', i, l, 1.25, mira(i, l, .62), 1, .05); if (Math.abs(cu) > 1 / 34 && i % 15 < 5) { const q = p.punto(i, l * (lado(i, l) + 4.2)), y = rel.altura(q.x, q.z); if (y > p.y[i] - 1.6 && rel.margen(q.x, q.z) > 3.4 && libre(q.x, q.z, 3)) { pon('public' + (1 + c++ % 2), q.x, q.z, cap(i, l), 1, { y: y - .05 }); reserva(q.x, q.z, 3.4); } } }
    else if (i % 45 === 6 && Math.abs(cu) < 1 / 400) { const t = c++ % 2 ? 1 : -1; alLado('anunci' + (1 + c % 6), i, t, 1.2, mira(i, t, .3), 1, .55); }
  }
  for (const [i0, l] of [[iS + 6, -1], [iM - 8, 1], [iM - 8, -1], [iM + 6, 1], [iM + 6, -1]]) { const q = p.punto(i0, l * (lado(i0, l) + 3.6)); if (libre(q.x, q.z, 3)) { pon('public' + (1 + c++ % 2), q.x, q.z, cap(i0, l), 1, { y: p.y[i0] - .15 }); reserva(q.x, q.z, 3.4); } }
  for (const i0 of [iS - 6, iS + 10]) { const q = p.punto(p.mod(i0), -(lado(i0, -1) + 4.6)); if (libre(q.x, q.z, 3.4)) { pon('carpa', q.x, q.z, cap(i0, -1), 1, { y: p.y[p.mod(i0)] - .1 }); reserva(q.x, q.z, 4); brills.push([q.x, p.y[p.mod(i0)] + 2.4, q.z, 8, '#eef2ff']); } }
  for (let i = 0; i < p.n; i++) if (Math.abs(p.k[i]) > 1 / 42 && Math.abs(p.k[p.mod(i - 1)]) <= 1 / 42) { const l = p.k[i] > 0 ? -1 : 1; [50, 100].forEach(m => { const j = i - Math.round((m + 8) / p.paso); if (j > iS && Math.abs(p.k[j]) < 1 / 120) alLado('dist' + m, j, l, 1.1, mira(j, l, .9), 1.1, .02); }); }

  // Riscos, encinar, pinar, olivar y cabras
  const verd = ['#ffffff', '#eef4e0', '#dce8d2', '#e9ecd8'], x0 = -1780, x1 = 1330, siembra = (n, za, zb, si, que) => { for (let k = 0; k < n; k++) { const x = U(x0, x1), z = U(za, zb), m = rel.margen(x, z); if (si(x, z, m)) que(x, z, m); } };
  siembra(900 * denso, -560, 520, (x, z, m) => m > 17 && z - rel.costa(x) > 30 && monte(x / 120, z / 120, 2) > .52, (x, z, m) => { const n = m > 34 ? elige(['cingle1', 'cingle2', 'cingle1']) : 'cingle3', R = n === 'cingle3' ? 8 : 15; if (m < R + 3 || !libre(x, z, R * .7)) return; pon(n, x, z, U(0, 6.3), U(.6, 1.15), { hunde: 3.5, tono: elige(['#ffffff', '#eceae4', '#dcdcd8']) }); reserva(x, z, R * .7); });
  siembra(520 * denso, -330, 260, (x, z, m) => m > 4 && m < 13, (x, z, m) => { const t = U(.7, 1.9); if (!libre(x, z, 2) || m < 2 + 3.2 * t) return; pon(elige(['roca1', 'roca2', 'roca3']), x, z, U(0, 6.3), t, { hunde: .5, tono: '#d8d8d4' }); reserva(x, z, 1.6); });
  const arbre = (x, z) => { if (!libre(x, z, 2.3)) return; const ol = x > 380 && z < 40, n = ol ? elige(['olivera1', 'olivera2', 'olivera1', 'garrover']) : monte(x / 200, z / 200 + 4, 2) > .52 ? elige(['pi1', 'pi2', 'pi3']) : elige(['alzina1', 'alzina2', 'alzina1', 'xiprer']); if (n === 'xiprer' && A() < .8) return; pon(n, x, z, U(0, 6.3), U(.8, 1.3), { tono: elige(verd), hunde: .3 }); reserva(x, z, 1.5); };
  siembra(26000 * denso, -350, 300, (x, z, m) => m > 4.9 && m < 60 && monte(x / 42 + 5, z / 42, 3) > .39, (x, z) => A() < .62 && arbre(x, z));
  siembra(13000 * denso, -350, 260, (x, z, m) => m > 1.6 && m < 22 && monte(x / 20, z / 20 + 9, 2) > .42, (x, z, m) => libre(x, z, .5) && pon(elige(['mata1', 'mata1', 'mata2', 'mata2']), x, z, U(0, 6.3), U(.6, 1.3), { tono: elige(verd) }));
  siembra(22000 * denso, -600, 900, (x, z, m) => m > 45 && z - rel.costa(x) > 25 && monte(x / 80, z / 80, 3) > .44, (x, z) => libre(x, z, 2.4) && pon(elige(['alzina1_b', 'alzina2_b', 'pi1_b', 'pi2_b', 'garrover_b']), x, z, U(0, 6.3), U(.9, 1.5), { tono: elige(verd), hunde: .5 }));
  siembra(260, -300, 240, (x, z, m) => m > 3 && m < 12, (x, z) => libre(x, z, 1) && A() < .22 && pon(elige(['cabra1', 'cabra2']), x, z, U(0, 6.3), U(.85, 1.1), { hunde: 0 }));

  // ---------- Montaje ----------
  modo.extra = limitaLlum; modo.clave = 'limit';       // los faros, de cerca, no queman piedras ni bidones
  const grupo = new T.Group(), MAT = { ...creaMaterials(tx, calidad, Q), ...materialsNit({ enceses: .5, llum: 1.7, monument: .7, vidre: [.030, .036, .048] }) }; MAT.fulla.color.setRGB(1.0, 1.10, 1.0); MAT.roca.color.setRGB(1.25, 1.22, 1.16);
  const { lotes, cambian, totes } = munta(sitios, PIEZA, MAT, Q, grupo); s.add(grupo);
  const cielo = new T.HemisphereLight('#8d9ab8', '#4a443a', 1.75), sol = new T.DirectionalLight('#ffb27a', 1.45);
  sol.castShadow = true; sol.shadow.mapSize.setScalar(ultra ? 4096 : 1024); Object.assign(sol.shadow.camera, ultra ? { left: -RADIO, right: RADIO, top: RADIO, bottom: -RADIO, near: 1, far: 320 } : { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); if (ultra) { sol.shadow.normalBias = .05; sol.shadow.bias = -.0004; sol.shadow.radius = 3; } else sol.shadow.radius = 2.5;
  s.add(cielo, sol, sol.target); const fars = creaFars(s, 1100), cel = creaCel(tx); s.add(cel);

  // Asfalto mojado: refleja el cielo; los charcos, más, y con ondas de las gotas
  const uP = { tCel: { value: tx.cel }, uAz: { value: Math.atan2(SOL.z, SOL.x) }, uLlamp: { value: 0 } };
  const pista = creaCarretera(p, tx, calidad, { clave: 'pluja' + baix, limit: DUR, pinta: 'c *= mix(.60, .52, esAsfalt * (1. - esLinia));', acaba(q) {
    Object.assign(q.uniforms, uP); q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tCel; uniform float uAz, uLlamp, uTemps;
      vec3 cel(vec3 d, float b) { return textureLod(tCel, vec2(.5 + (atan(d.z, d.x) - uAz) / 6.28318, .5 + asin(clamp(d.y, .015, 1.)) / 3.14159), b).rgb * (1. + uLlamp * 1.5); }
      vec2 anell(vec2 p, float t) { vec2 c = floor(p), f = fract(p) - .5; float h = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5), k = fract(t + h); vec2 o = f - (vec2(fract(h * 17.), fract(h * 53.)) - .5) * .5; float l = length(o), a = sin((l - k * .42) * 60.) * smoothstep(.07, 0., abs(l - k * .42)) * (1. - k); return o / max(l, .01) * a; }`)
      .replace('#include <opaque_fragment>', `{ vec2 g = vMon.xz; vec3 v = cameraPosition - vMon; float l = length(v); v /= l; float t1 = texture2D(tTaques, g / 27.).r, t2 = texture2D(tTaques, g.yx / 7.).g, bassa = smoothstep(.55, .63, t1 * .75 + t2 * .25);
      float lluny = smoothstep(8., 90., l); vec2 n = (texture2D(tTaques, g / 1.13).rg * .6 + texture2D(tTaques, (g.yx * vec2(1., -1.) + g * .41) / 3.7).gb * .4 - .5) * mix(.15, .015, bassa) * smoothstep(30., 5., l); ${baix ? '' : 'n += (anell(g * 2.1, uTemps * 1.5) + anell(g * 3.3 + 7.7, uTemps * 1.9 + .4)) * .20 * smoothstep(34., 8., l) * mix(.25, 1., bassa);'}
      vec3 N = normalize(vec3(n.x, 1., n.y)), R = reflect(-v, N); float f = pow(1. - max(dot(v, N), 0.), 3.4), k = mix(.10 + .60 * f, .26 + .70 * f, bassa) * mix(.25, 1., max(esAsfalt, esPiano * .6)) * (1. - .3 * esLinia);
      outgoingLight = outgoingLight * (1. - .55 * k) + min(cel(vec3(R.x, abs(R.y) + .05, R.z), mix(5., 1.5, bassa)), vec3(1.25)) * k * mix(.80, .46, lluny); }\n#include <opaque_fragment>`).replace('.80 - .16', '.40 - .10'); } });
  // uTemps ya viene con las sombras fijas (comunes)
  s.add(pista); const barreres = creaBarreres(p, { rail: false, limit: DUR }); if (ultra) barreres.castShadow = barreres.receiveShadow = true; s.add(barreres);
  dibuixaOmbra(r, [...lotes, barreres], MAT.fulla, tx, Q);
  const V = { baix: [130, 420, 520], mitja: [220, 700, 900], alt: [420, 1300, 1800], ultra: [800, 3000, 4000] }[calidad], GRAN = /cingle|monestir|esglesia|porta|meta|sortida/;
  const visibles = creaVisibles(totes, n => GRAN.test(n) ? Infinity : /^(mata|fita|paret|cabra|fletxa|dist|public|roca|anunci|creu|carpa|fanal)/.test(n) ? V[0] : /_b$|casas/.test(n) ? V[2] : V[1]);

  // Terreno: una malla grande y, junto a la carretera, dos tiras finas que hacen los taludes
  { const m = conSombra(new T.MeshLambertMaterial({ side: T.DoubleSide }), q => { usaSuelo(q, tx); q.vertexShader = 'attribute vec4 capes; varying vec4 vCapes;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCapes = capes;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCapes;\n' + GLSL_SUELO).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <map_fragment>', 'diffuseColor.rgb = suelo(vMon.xz, vCapes); { vec3 rc = mix(texture2D(tRoca, vec2(vMon.x + vMon.z, vMon.y) / 11.).rgb, texture2D(tRoca, vMon.xz / 23.).rgb, .4) * vec3(.74, .76, .80); diffuseColor.rgb = mix(diffuseColor.rgb, rc, smoothstep(.45, .7, vCapes.z)); } diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .62) * vec3(.66, .74, .72);'); }, 'serra');
    const capes = (x, y, z, ny, w) => { const roca = 1 - paso(.62, .84, ny); w.push(.10 + .5 * paso(.45, .68, monte(x / 45 + 40, z / 45, 3)), 0, Math.max(roca, paso(420, 640, y) * .7), paso(40, 160, rel.margen(x, z)) * .75 * (1 - paso(420, 640, y))); };
    const hace = (pos, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; if (n.getY(Math.floor(n.count / 2)) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } const w = []; for (let i = 0; i < n.count; i++) capes(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], Math.abs(g.attributes.normal.getY(i)), w); g.setAttribute('capes', new T.Float32BufferAttribute(w, 4)); const o = new T.Mesh(g, m); o.receiveShadow = true; s.add(o); return o; };
    const NX = { baix: 380, mitja: 480, alt: 600, ultra: 800 }[calidad], NZ = { baix: 150, mitja: 190, alt: 240, ultra: 300 }[calidad], AX = 1620, AZ = 470, C = 2 * AX / NX, est = (u, a, b) => a * u + b * Math.sign(u) * Math.abs(u) ** 9, pos = [], idx = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = -220 + est(i / NX * 2 - 1, AX, 3200), z = -60 + est(j / NZ * 2 - 1, AZ, 3000), mm = rel.margen(x, z); pos.push(x, Math.max(-30, rel.altura(x, z)) - 5 * (1 - paso(C * 1.05, C * 1.9, mm)), z); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 4], pos[b * 3 + 1], pos[a * 3 + 4]) < -12) continue; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    hace(pos, idx).name = 'terreny';
    const cols = [.25, 1.2, 2.2, 3.6, 5.4, 7.6, 10.4, 14, 14].filter((v, i, l) => v < C * 2.2 + 3 || i === l.length - 1), K = cols.length, salto = baix ? 3 : 2;
    for (const l of [1, -1]) { const P = [], I = []; let n = 0; for (let i = 0; i < p.n; i += salto, n++) cols.forEach((d, k) => { const e = k === K - 1 ? cols[K - 2] : d, q = p.punto(i, l * (lado(i, l) + e)); P.push(q.x, (k === 0 ? p.y[i] - .12 : rel.altura(q.x, q.z) + .03) - (k === K - 1 ? 5 : 0), q.z); });
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = a + K; if (l > 0) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); } hace(P, I).name = 'talus'; } }

  // Mar con temporal, muy abajo
  const mar = new T.ShaderMaterial({ uniforms: { tN: { value: tx.aigua }, tT: { value: tx.taques }, uTemps: { value: 0 }, uBoira: { value: s.fog.color }, uDens: { value: BOIRA.densidad * .42 }, uAz: uP.uAz, tCel: uP.tCel }, vertexShader: 'varying vec3 vMon; void main() { vec4 w = modelMatrix * vec4(position, 1.); vMon = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vMon; uniform sampler2D tN, tT, tCel; uniform float uTemps, uDens, uAz; uniform vec3 uBoira;
      void main() { vec3 v = cameraPosition - vMon; float l = length(v); v /= l; vec2 p = vMon.xz; vec2 o = (texture2D(tN, p / 90. + uTemps * vec2(.006, .010)).xy + texture2D(tN, p.yx / 37. - uTemps * vec2(.011, .008)).xy - 1.); o *= .06 + .30 * exp(-l / 700.); vec3 n = normalize(vec3(o.x, 1., o.y)), R = reflect(-v, n); R.y = abs(R.y);
        float f = .04 + .80 * pow(1. - max(dot(n, v), 0.), 4.); vec3 c = mix(vec3(.030, .062, .078), textureLod(tCel, vec2(.5 + (atan(R.z, R.x) - uAz) / 6.28318, .5 + asin(clamp(R.y, .02, 1.)) / 3.14159), 5.).rgb, f);
        float e = texture2D(tT, p / 46. + uTemps * .008).r * .6 + texture2D(tT, p.yx / 13. - uTemps * .02).g * .4; c = mix(c, vec3(.42, .45, .50), smoothstep(.60, .70, e) * .55 * exp(-l / 900.));
        vec3 hz = textureLod(tCel, vec2(.5 + (atan(-v.z, -v.x) - uAz) / 6.28318, .508), 3.).rgb; gl_FragColor = vec4(mix(c, mix(uBoira, hz, .75), 1. - exp(-pow(l * uDens, 2.))), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  { const g = new T.CircleGeometry(5200, 48).rotateX(-Math.PI / 2), o = new T.Mesh(g, mar); o.position.set(-300, 0, -600); o.name = 'mar'; s.add(o); }
  s.add(creaBrillos(brills, .9)); const pluja = creaPluja({ baix: 700, mitja: 1500, alt: 2800, ultra: 5200 }[calidad]); s.add(pluja.malla);

  // Relámpago: una sola subida de luz suave cada 9-20 s (nunca destellos seguidos) y un rayo lejano
  const raig = creaRaig(); s.add(raig); let espera = 6, t = 9, cuenta = 0;
  return {
    sol, decorat: { grupo, sitios, total: sitios.length, piezas: PIEZA, materiales: MAT }, altura: (x, z) => rel.margen(x, z) > 0 ? rel.altura(x, z) : -99, rel, reflejos: reflejosDelCielo(r, tx), directa: ultra && RADIO, resplandor: .30, mullat: true,
    bido: [PIEZA.bido.color, MAT.color], fum: { asfalto: '#b4b6ba', barro: '#5a4430', hierba: '#6c6a58', aigua: '#b8bec8' },
    llamp() { espera = 0; }, llamps: 0,                      // llamps: cuántos ha habido, para que suene el trueno
    actualiza(cam, reloj, dt, q) {
      mar.uniforms.uTemps.value = reloj; const pe = p.enAltura(p.proyecta(q.x, q.z, q.sim.lugar.i)).pend, l = q.sim.lugar; fars(q.x, q.y, q.z, q.ang, pe * (Math.sin(q.ang) * l.tx + Math.cos(q.ang) * l.tz)); pluja.mueve(cam, reloj, dt); cel.position.copy(cam.position); visibles(cam.position, cuenta === 0);
      espera -= dt; t += dt; if (espera <= 0) { espera = 9 + Math.random() * 11; t = 0; this.llamps++; const a = q.ang + (Math.random() - .5) * 1.1; raig.position.set(cam.position.x + Math.sin(a) * 1900, 60, cam.position.z + Math.cos(a) * 1900); raig.rotation.y = a + Math.PI; raig.scale.set(Math.random() < .5 ? 1 : -1, 1, 1); }
      const k = t < .09 ? t / .09 : Math.exp(-(t - .09) / .28); uP.uLlamp.value = k * .55; cielo.intensity = 1.75 * (1 + k * .8); cel.material.color.setScalar(1 + k * .55); raig.visible = k > .06 && t < .5; raig.material.opacity = Math.min(1, k * 1.2);
      if (cuenta++ % 12 === 0) { const { x, z } = cam.position, L = Q.lejos ** 2; for (const c of cambian) { const cerca = (c.x - x) ** 2 + (c.z - z) ** 2 < L; if (cerca !== c.es) { c.es = cerca; c.b.setGeometryIdAt(c.i, cerca ? c.cerca : c.lejos); } } }
    },
  };
}

/** Lluvia: rayitas que caen dentro de una caja que acompaña a la cámara. Todo lo calcula la tarjeta gráfica. */
function creaPluja(N) {
  const g = new T.InstancedBufferGeometry(), b = new Float32Array(N * 4), A = azar(3); for (let i = 0; i < b.length; i++) b[i] = A();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('gota', new T.InstancedBufferAttribute(b, 4)); g.instanceCount = N;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uVel: { value: new T.Vector3() }, uPix: { value: .001 } },
    vertexShader: `attribute vec4 gota; uniform float uT, uPix; uniform vec3 uVel; varying float vA; varying vec2 vU;
      void main() { vec3 B = vec3(38., 20., 38.), cae = vec3(1.8, -17. - gota.w * 5., .9), p = mod(gota.xyz * B + cae * uT - cameraPosition, B) - B * .5; p += cameraPosition; vec3 d = (cae - uVel * .55) * .026; vec3 v = p - cameraPosition; float l = length(v);
        vec3 s = normalize(cross(d, v)) * max(.0065, l * uPix * .9); vec3 q = p + d * position.y + s * position.x; vU = vec2(position.x, position.y); vA = smoothstep(1.2, 3.5, l) * smoothstep(19., 9., l) * mix(.6, 1., gota.w); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: 'varying float vA; varying vec2 vU; void main() { gl_FragColor = vec4(.62, .68, .78, vA * .62 * (1. - abs(vU.x)) * smoothstep(0., .4, vU.y) * smoothstep(1., .7, vU.y)); }' });
  const malla = new T.Mesh(g, m), antes = new T.Vector3(), v = new T.Vector3(); malla.frustumCulled = false; malla.renderOrder = 5; malla.name = 'pluja'; malla.onBeforeRender = (r, s, cam) => { const h = r.getRenderTarget()?.height || r.domElement.height; m.uniforms.uPix.value = 2 / (h * cam.projectionMatrix.elements[5]); };
  return { malla, mueve(cam, reloj, dt) { m.uniforms.uT.value = reloj; if (dt > 0) { v.copy(cam.position).sub(antes).divideScalar(dt); if (v.length() < 120) m.uniforms.uVel.value.lerp(v, 1 - Math.exp(-6 * dt)); } antes.copy(cam.position); } };
}

/** Rayo lejano: una línea quebrada con dos ramas. */
function creaRaig() {
  const A = azar(12), pos = [], tira = (x, y, w, fin) => { while (y > fin) { const nx = x + (A() - .5) * 74, ny = y - 28 - A() * 34, nw = w * .955; pos.push(x - w, y, 0, x + w, y, 0, nx - nw, ny, 0, nx - nw, ny, 0, x + w, y, 0, nx + nw, ny, 0); if (w > 3.5 && A() < .16) tira(nx, ny, w * .42, ny - 170); x = nx; y = ny; w = nw; } };
  tira(0, 760, 5, 0); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const m = new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, fog: false, depthWrite: false }); m.color.setRGB(1.5, 1.6, 2.1); const o = new T.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.name = 'raig'; return o;
}
