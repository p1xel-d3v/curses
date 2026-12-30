// GP3: PALMA DE NOCHE. Cielo claro, asfalto mojado con las luces reflejadas, catedral, puerto y casco antiguo.
// Todo es dibujo: la conducción no mira nada de este archivo.
import * as T from 'three';
import { configura, modo, SOL, BOIRA, ZONA, azar, monte, paso, creaMargen, cargaTexturas, creaCarretera, creaBarreres, conSombra } from './terreny.js';
import { creaCel } from './mar.js';
import { NIVEL, llegeixPeces, creaMaterials, munta, creaVisibles } from './peces.js';
import { senseOmbra, creaMirall, GLSL_MIRALL, mapaDeLlums, llumDelMapa, materialsNit, creaBrillos, creaFars } from './mullat.js';

const MOLL = 27;                                                   // z donde acaba el muelle y empieza el agua
const LLAC = { x0: -150, x1: 22, z0: -40, z1: -17 };               // estanque delante de la catedral
const MUR = { x0: -156, x1: 28, z0: -112, z1: -46, y: 7 };         // terraza de la catedral

export async function creaMon({ r, s, pista: p, calidad, cam }) {
  const ultra = modo.directe = calidad === 'ultra', baix = calidad === 'baix', RADIO = 70, Q = { ...NIVEL[calidad], contra: false };
  // SOL marca hacia dónde está la luna; la luz viene casi de arriba, como la de las farolas
  configura({ sol: [0.30, 0.92, 0.20], boira: [0.030, 0.026, 0.044], densidad: ultra ? 0.00085 : 0.0011, zona: { x: -17, z: -165, an: 900, al: 450, y0: -10, y1: 60 } });
  senseOmbra(); s.fog = new T.FogExp2(BOIRA.color, BOIRA.densidad);
  const margen = creaMargen(p, -480, -430, 500, 260);

  // ---------- Dónde va cada cosa ----------
  const sitios = [], llums = [], brills = [], A = azar(31), U = (a, b) => a + (b - a) * A(), elige = l => l[Math.floor(A() * l.length)];
  // Cerca de la pista el suelo es siempre plano: si no, la colina del castillo tapa el asfalto de la última curva
  const altura = (x, z) => { const pla = paso(22, 66, margen(x, z)); if (!pla) return 0; const c = Math.hypot(x + 690, z + 215), l = Math.max(0, Math.hypot(Math.max(0, Math.abs(x) - 620), Math.max(0, -z - 640))); return pla * (84 * Math.exp(-((c / 150) ** 2)) + (l > 0 ? paso(0, 1500, l) * (120 + 520 * monte(x / 700, z / 700, 4)) * paso(-60, 700, -z - 0.25 * Math.abs(x)) : 0)); };
  const pon = (n, x, z, giro = 0, tam = 1, o = {}) => sitios.push({ n, x, z, y: o.y ?? altura(x, z), giro, tam, tono: o.tono, inc: 0 });
  const X0 = -1100, Z0 = -1100, C = 3, W = 734, H = 400, oc = new Uint8Array(W * H);
  const marca = (x, z, g, an, fo, mira) => { const cs = Math.cos(g), sn = Math.sin(g); for (let a = -an / 2; a <= an / 2 + .1; a += 2) for (let b = -fo / 2; b <= fo / 2 + .1; b += 2) { const i = Math.round((x + a * cs + b * sn - X0) / C), j = Math.round((z - a * sn + b * cs - Z0) / C); if (i < 0 || j < 0 || i >= W || j >= H) continue; if (mira) { if (oc[j * W + i]) return false; } else oc[j * W + i] = 1; } return true; };
  const cabe = (x, z, g, an, fo, m) => { const cs = Math.cos(g), sn = Math.sin(g); for (let a = -1; a <= 1; a += .25) for (let b = -1; b <= 1; b += .5) { const u = a * an / 2, v = b * fo / 2, X = x + u * cs + v * sn, Z = z - u * sn + v * cs; if (margen(X, Z) < m || Z > MOLL - 6) return false; } return marca(x, z, g, an, fo, true); };
  const lado = (i, l) => l > 0 ? p.izq[p.mod(i)] : p.der[p.mod(i)], cap = (i, l) => { const j = p.mod(i); return Math.atan2(-l * p.tz[j], l * p.tx[j]); };   // cap = ángulo para mirar a la pista
  const mira = (i, l, f) => { const j = p.mod(i); return Math.atan2(-l * p.tz[j] * (1 - f) - p.tx[j] * f, l * p.tx[j] * (1 - f) - p.tz[j] * f); };
  const vell = i => p.cz[p.mod(i)] < -215 && p.cx[p.mod(i)] < 185, passeig = i => Math.abs(p.cz[p.mod(i)]) < 6;
  const fanal = (n, x, z, g, y0) => { const cs = Math.cos(g), sn = Math.sin(g), v = n === 'fanal_vell'; pon(n, x, z, g, 1, { y: y0 }); if (v) { brills.push([x, 4.4, z, 5, '#ffb24a']); llums.push({ x, z, r: 11, c: '#ff9a3c', f: .55 }); } else for (const q of [1, -1]) { brills.push([x + q * 2.1 * cs, 8.68, z - q * 2.1 * sn, 7.5, '#ffc987']); } if (!v) llums.push({ x: x + sn * 2, z: z + cs * 2, r: 19, c: '#ffb868', f: .62 }); };

  // Catedral sobre su terraza, muralla y estanque
  marca((MUR.x0 + MUR.x1) / 2, (MUR.z0 + LLAC.z1) / 2, 0, MUR.x1 - MUR.x0 + 6, LLAC.z1 - MUR.z0 + 4);
  pon('catedral', -64, -80, 0, 1, { y: MUR.y }); for (let x = MUR.x0 + 6; x < MUR.x1; x += 12) pon('murada', x, MUR.z1 + 1, 0, 1, { y: 0 });
  for (let x = MUR.x0 + 10; x < MUR.x1; x += 17) { pon('palmera', x, MUR.z1 + 5, U(0, 6), U(.8, 1), { y: 0 }); llums.push({ x, z: MUR.z1 + 4, r: 9, c: '#ffae55', f: .45 }); }
  llums.push({ x: -64, z: -48, r: 20, c: '#ffb45e', f: .5, an: 4 });

  // Meta, gradas y público en el paseo
  const m0 = p.enPista(0, 0); pon('meta_nit', m0.x, m0.z, m0.angulo, 1, { y: 0 }); llums.push({ x: m0.x, z: m0.z, r: 18, c: '#8fc4ff', f: .7 });
  for (const x of [-208, -181]) { pon('grada', x, -17.6, 0, 1, { y: -.05 }); marca(x, -21, 0, 27, 12); llums.push({ x, z: -17, r: 15, c: '#ffe2b8', f: .5 }); }

  // Edificios pegados a la pista: hoteles en el paseo, casas viejas en el centro
  const MIDA = { bloc1: [24, 13], bloc2: [20, 12], bloc3: [18, 14], bloc4: [22, 12], casc1: [11, 11], casc2: [9, 11], casc3: [13, 11], casc4: [10, 11], lluny1: [22, 14], lluny2: [26, 13], lluny3: [18, 16], lluny4: [30, 12] }; let kn = 0;
  for (const l of [1, -1]) for (let i = 0, prox = 0; i < p.n; i++) {
    if (i * p.paso < prox || (l < 0 && passeig(i))) continue; const v = vell(i), n = v ? 'casc' + (1 + Math.floor(A() * 4)) : 'bloc' + (1 + Math.floor(A() * 4)), [an, fo] = MIDA[n], d = l * (Math.max(lado(i, l), lado(i + 3, l), lado(i - 3, l)) + (v ? 3.4 : 5.5) + fo / 2), q = p.punto(i, d), g = cap(i, l);
    if (!cabe(q.x, q.z, g, an, fo, v ? 2.2 : 3.5)) continue; marca(q.x, q.z, g, an, fo); pon(n, q.x, q.z, g, 1); prox = i * p.paso + an * (v ? .9 : 1.05);
    const f = fo / 2 + 1.6, fx = q.x + Math.sin(g) * f, fz = q.z + Math.cos(g) * f; llums.push({ x: fx, z: fz, r: 6.5, c: '#ffb765', f: .55, an: an / 12, giro: g });
    if (A() < (v ? .5 : .75)) { const k = 1 + kn++ % 5, u = U(-.25, .25) * an; pon('neo' + k, q.x + Math.sin(g) * (fo / 2 + .2) + Math.cos(g) * u, q.z + Math.cos(g) * (fo / 2 + .2) - Math.sin(g) * u, g, v ? .8 : 1.15, { y: 4.7 }); llums.push({ x: fx + Math.sin(g) * 3, z: fz + Math.cos(g) * 3, r: 12, c: ['#ff3f9a', '#38a8ff', '#ffc21f', '#ff3a2a', '#3dff9a'][k - 1], f: .5 }); }
  }
  // El resto de la ciudad: bloques sencillos en calles rectas
  for (let x = -1040; x < 1050; x += 36) for (let z = -1040; z < -20; z += 33) {
    const X = x + U(-3, 3), Z = z + U(-3, 3), lejos = Math.hypot(X, Z + 160); if (Math.hypot(X + 690, Z + 215) < 215 || (baix && lejos > 480 && A() < .45) || A() < .07) continue;
    const n = 'lluny' + (lejos > 420 && A() < .35 ? 3 : 1 + Math.floor(A() * 4)), g = A() < .5 ? 0 : Math.PI / 2, [an, fo] = MIDA[n]; if (!cabe(X, Z, g, an, fo, 4)) continue; marca(X, Z, g, an, fo); pon(n, X, Z, g, U(.85, 1.15), { tono: elige(['#ffffff', '#f2e6d4', '#e8dccb', '#d8dde6']) });
    if (lejos < 460 && A() < .6) llums.push({ x: X + U(-18, 18), z: Z + 14, r: 13, c: '#ff9d48', f: .4 });
  }
  pon('castell', -690, -215, .5, 1, { y: 82 }); for (let k = 0; k < 9; k++) { const a = k * .7; brills.push([-690 + Math.cos(a) * 34, 84, -215 + Math.sin(a) * 34, 16, '#ffa64a']); }

  // Farolas, palmeras, guirnaldas, carteles y público
  let k = 0; const pas = Math.round(26 / p.paso);
  for (let i = 6; i < p.n; i += pas, k++) for (const l of [1, -1]) { if ((k % 2 ? 1 : -1) !== l && !passeig(i)) continue; const q = p.punto(i, l * (lado(i, l) + 1.3)); if (margen(q.x, q.z) < .8 || (q.z > MOLL - 1)) continue; fanal(vell(i) ? 'fanal_vell' : 'fanal', q.x, q.z, cap(i, l), 0); }
  for (let x = -390; x < 330; x += 12.5) { if (margen(x, 20.5) > 1.5) pon('palmera', x + U(-1, 1), 20.5, U(0, 6), U(.95, 1.25), { y: 0 }); }
  for (let i = 0; i < p.n; i += Math.round(24 / p.paso)) if (vell(i) && lado(i, 1) < 13.2 && lado(i, -1) < 13.2) { pon('garlanda', p.cx[i], p.cz[i], Math.atan2(p.tx[i], p.tz[i]), 1, { y: 0 }); llums.push({ x: p.cx[i], z: p.cz[i], r: 15, c: '#ffd9a0', f: .42 }); }
  let c = 0;
  for (let i = 4; i < p.n; i += 5) {
    const cu = p.k[i], l = cu > 0 ? -1 : 1;
    if (Math.abs(cu) > 1 / 95) { const q = p.punto(i, l * (lado(i, l) + 1.1)); if (margen(q.x, q.z) > .4) { pon(cu > 0 ? 'fletxa_e' : 'fletxa', q.x, q.z, mira(i, l, .62), 1, { y: .05 }); if (i % 3 === 0) llums.push({ x: q.x, z: q.z, r: 7, c: '#ffe0b0', f: .5 }); } }
    else if (i % 10 === 4) for (const t of [1, -1]) { if (cu * t > 1 / 400) continue; const q = p.punto(i, t * (lado(i, t) + .85)); if (margen(q.x, q.z) < .3) continue; if (c++ % 3 === 2) { const b = p.punto(i, t * (lado(i, t) + 2.4)); if (margen(b.x, b.z) > 1.2 && marca(b.x, b.z, cap(i, t), 6, 1.5, true)) pon('public', b.x, b.z, cap(i, t), 1, { y: 0 }); } else pon('panell' + (1 + c % 4), q.x, q.z, mira(i, t, .22), 1, { y: 0 }); }
  }
  for (let i = 0; i < p.n; i++) if (Math.abs(p.k[i]) > 1 / 60 && Math.abs(p.k[p.mod(i - 1)]) <= 1 / 60) { const l = p.k[i] > 0 ? -1 : 1; [50, 100, 150].forEach(m => { const j = p.mod(i - Math.round((m + 8) / p.paso)), q = p.punto(j, l * (lado(j, l) + .9)); if (margen(q.x, q.z) > .3) pon('dist' + m, q.x, q.z, mira(j, l, .9), 1.15, { y: .02 }); }); }
  for (const x of [-120, 60, 190]) { pon('parada', x, 17.8, Math.PI, 1, { y: 0 }); llums.push({ x, z: 17, r: 8, c: '#e8f0ff', f: .6 }); }
  for (let x = -100; x < 260; x += 45) pon('jardinera', x, 23.6, Math.PI / 2, 1, { y: 0 });
  for (const b of p.bidones) llums.push({ x: b.x, z: b.z, r: 6, c: '#ff5a3c', f: .55 });

  // Puerto: pantalanes, yates, veleros y un barco grande al fondo
  const molls = [];
  for (let x = -350; x < 330; x += 62) { const l = 78; molls.push([x, MOLL + l / 2, l]); for (let z = MOLL + 12; z < MOLL + l; z += 13) for (const q of [1, -1]) { const n = A() < .34 ? 'iot1' : A() < .25 ? 'iot2' : 'vela', L = { iot1: 9.5, iot2: 14.5, vela: 6.5 }[n]; if (A() < .1) continue; pon(n, x + q * (L + 1), z, q > 0 ? Math.PI / 2 : -Math.PI / 2, n === 'iot2' ? .95 : 1, { y: -1.35 }); if (n !== 'vela') brills.push([x + q * L, 1.4, z, 7, '#ffd9a0']); } for (let z = MOLL + 5; z < MOLL + l; z += 16) brills.push([x, 2.2, z, 5, '#cfe4ff']); }
  pon('vaixell', 150, 330, Math.PI / 2 + .12, 1, { y: -1.5 }); for (let k = 0; k < 26; k++) brills.push([-520 + k * 44, 3, 470 + 14 * Math.sin(k), 10, k % 6 ? '#ffb870' : '#ff4a30']);

  // ---------- Luces, materiales y montaje ----------
  const [tx, PIEZA] = await Promise.all([cargaTexturas(r, calidad, 'gp3/cel.jpg'), llegeixPeces('modelos/gp1/costa.glb', 'modelos/gp3/palma.glb')]);
  modo.extra = llumDelMapa(mapaDeLlums(llums, baix ? 1024 : 2048), 2.5); modo.clave = 'nit';
  const grupo = new T.Group(), MAT = { ...creaMaterials(tx, calidad, Q), ...materialsNit({ enceses: .42, llum: ultra ? 2.3 : 2.1, monument: 1.25 }) }; MAT.fulla.color.setRGB(1.15, 1.1, .9);
  const { lotes, cambian, totes } = munta(sitios.filter(q => PIEZA[q.n] || console.warn('Falta la pieza', q.n)), PIEZA, MAT, Q, grupo);
  s.add(grupo);
  const V = { baix: [150, 420], mitja: [260, 650], alt: [500, 1200], ultra: [900, 2500] }[calidad], visibles = creaVisibles(totes, n => baix && n === 'garlanda' ? 80 : /^(public|jardinera|parada|garlanda|neo|panell|fletxa|dist|fanal|murada|grada)/.test(n) ? V[0] : /^(bloc|casc|iot|vela|palmera)/.test(n) ? V[1] : Infinity);

  const cielo = new T.HemisphereLight('#42558c', '#3a2a20', 1.15), sol = new T.DirectionalLight('#ffd6a0', .85);
  sol.castShadow = true; sol.shadow.mapSize.setScalar(ultra ? 4096 : 1024); Object.assign(sol.shadow.camera, ultra ? { left: -RADIO, right: RADIO, top: RADIO, bottom: -RADIO, near: 1, far: 320 } : { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); if (ultra) { sol.shadow.normalBias = .05; sol.shadow.bias = -.0004; sol.shadow.radius = 3; } else sol.shadow.radius = 2.5;
  s.add(cielo, sol, sol.target); const fars = creaFars(s, 1500), espejo = creaMirall(r, s, cam, { baix: .28, mitja: .4, alt: .5, ultra: .75 }[calidad]);

  // Asfalto mojado: refleja lo que hay encima; en los charcos, casi como un espejo
  const usa = q => { Object.assign(q.uniforms, espejo.uniforms); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_MIRALL); };
  const pista = creaCarretera(p, tx, calidad, { clave: 'mullat', pinta: 'c *= mix(.62, .50, esAsfalt * (1. - esLinia));', acaba(q) {
    usa(q); q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', `{ vec2 g = vMon.xz; vec3 v = normalize(cameraPosition - vMon); float t1 = texture2D(tTaques, g / 31.).r, t2 = texture2D(tTaques, g.yx / 8.).g;
      float bassa = smoothstep(.56, .63, t1 * .75 + t2 * .25) * step(.5, max(esAsfalt, .0)), f = pow(1. - max(v.y, 0.), 3.); vec2 n = (texture2D(tTaques, g / 1.13).rg * .6 + texture2D(tTaques, (g.yx * vec2(1., -1.) + g * .41) / 3.7).gb * .4 - .5) * mix(.034, .004, bassa) * mix(.4, 1., esAsfalt);
      float k = mix(.14 + .62 * f, .30 + .66 * f, bassa) * mix(.22, 1., max(esAsfalt, esPiano * .7)) * (1. - .35 * esLinia); vec3 m = mirall(vMon, n, mix(.17, .025, bassa) * mix(.6, 1., f));
      outgoingLight = outgoingLight * (1. - .55 * k) + m * k * 1.15; }\n#include <opaque_fragment>`).replace('.80 - .16', '.46 - .10'); } });
  s.add(pista, creaCel(tx)); const barreres = creaBarreres(p); if (ultra) barreres.castShadow = barreres.receiveShadow = true; s.add(barreres);

  // Aceras y calles: todo lo que no es pista ni agua
  { const NX = 150, NZ = 90, pos = [], idx = [], est = (u, a, b) => a * u + b * Math.sign(u) * Math.abs(u) ** 5;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = est(i / NX * 2 - 1, 900, 2600), z = MOLL - est(j / NZ, 700, 2600), m = margen(x, z); pos.push(x, altura(x, z) - .02 - .4 * (1 - paso(-2, 1, m)), z); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = conSombra(new T.MeshLambertMaterial(), q => { q.uniforms.tP = { value: tx.pedra }; q.uniforms.tAs = { value: tx.asfalt }; q.uniforms.tT = { value: tx.taques }; usa(q);
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tP, tAs, tT;').replace('#include <map_fragment>', `vec2 g = vMon.xz; float ta = texture2D(tT, g / 26.).r; { vec2 l = abs(fract(g / 1.6) - .5), w = fwidth(g / 1.6); float junt = max(smoothstep(.485 - w.x, .5, l.x), smoothstep(.485 - w.y, .5, l.y)) * (1. - smoothstep(.15, .5, max(w.x, w.y))); vec3 c = texture2D(tAs, g / 3.).rgb * vec3(1.75, 1.55, 1.32) * (.62 + .5 * ta); c *= 1. - .5 * junt; c = mix(c, vec3(.030, .042, .022), smoothstep(3., 14., vMon.y)); diffuseColor.rgb = c; }`);
      if (!baix) q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 v = normalize(cameraPosition - vMon); float f = pow(1. - max(v.y, 0.), 3.), k = (.06 + .5 * f) * smoothstep(.35, .62, ta) * (1. - smoothstep(.3, 1., vMon.y));
        outgoingLight = outgoingLight * (1. - .4 * k) + mirall(vMon, (texture2D(tT, g / 1.3).rg - .5) * .03, .10) * k; }\n#include <opaque_fragment>`);
    }, 'ciutat' + baix);
    const o = new T.Mesh(g, m); o.receiveShadow = true; o.name = 'ciutat'; s.add(o);
    // Muelle, pantalanes y terraza de la catedral
    const gris = conSombra(new T.MeshLambertMaterial({ map: tx.pedra, color: '#a89a84' }), null, 'moll'), caja = (x, y, z, a, b, c) => { const q = new T.BoxGeometry(a, b, c), u = q.attributes.uv, n = q.attributes.normal; for (let i = 0; i < u.count; i++) { const ny = Math.abs(n.getY(i)) > .5, nx = Math.abs(n.getX(i)) > .5; u.setXY(i, u.getX(i) * (nx ? c : a) / 5, u.getY(i) * (ny ? c : b) / 5); } const m = new T.Mesh(q, gris); m.position.set(x, y, z); m.receiveShadow = true; m.layers.enable(1); s.add(m); };
    caja(0, -2, MOLL + .4, 5000, 4.3, .9); caja((MUR.x0 + MUR.x1) / 2, MUR.y / 2 - .02, (MUR.z0 + MUR.z1) / 2, MUR.x1 - MUR.x0, MUR.y, MUR.z1 - MUR.z0);
    for (const [x, z, l] of molls) caja(x, -.9, z, 2.6, .5, l); caja(-100, -1, 470, 1500, 3.4, 7);
    const vora = (x, z, a, c) => caja(x, .2, z, a, .45, c); const cx = (LLAC.x0 + LLAC.x1) / 2, cz = (LLAC.z0 + LLAC.z1) / 2, a = LLAC.x1 - LLAC.x0, b = LLAC.z1 - LLAC.z0; vora(cx, LLAC.z0, a + 1, .7); vora(cx, LLAC.z1, a + 1, .7); vora(LLAC.x0, cz, .7, b); vora(LLAC.x1, cz, .7, b); }

  // Agua del puerto y del estanque: el mismo espejo, con olas
  const agua = new T.ShaderMaterial({ uniforms: { ...espejo.uniforms, tN: { value: tx.aigua }, uTemps: { value: 0 }, uBoira: { value: BOIRA.color }, uDens: { value: BOIRA.densidad } }, vertexShader: 'varying vec3 vMon; void main() { vec4 w = modelMatrix * vec4(position, 1.); vMon = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vMon; uniform sampler2D tN; uniform float uTemps, uDens; uniform vec3 uBoira; ${GLSL_MIRALL}
      void main() { vec3 v = cameraPosition - vMon; float l = length(v); v /= l; vec2 p = vMon.xz; float llac = step(p.y, 0.); vec2 n = (texture2D(tN, p / 9. + uTemps * vec2(.021, .013)).xy + texture2D(tN, p.yx / 23. - uTemps * vec2(.012, .017)).xy - 1.) * mix(.055, .012, llac);
        float f = .10 + .82 * pow(1. - max(v.y, 0.), 3.); vec3 c = vec3(.004, .010, .018) + mirall(vec3(p.x, 0., p.y), n, mix(.10, .02, llac)) * f; gl_FragColor = vec4(mix(c, uBoira, 1. - exp(-pow(l * uDens, 2.))), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  { const mar = new T.Mesh(new T.PlaneGeometry(8000, 4000).rotateX(-Math.PI / 2), agua); mar.position.set(0, -1.5, MOLL + 2000); mar.name = 'port'; const e = new T.Mesh(new T.PlaneGeometry(LLAC.x1 - LLAC.x0, LLAC.z1 - LLAC.z0).rotateX(-Math.PI / 2), agua); e.position.set((LLAC.x0 + LLAC.x1) / 2, .12, (LLAC.z0 + LLAC.z1) / 2); s.add(mar, e); }
  const halos = creaBrillos(brills, ultra ? .9 : 1); s.add(halos);

  // Qué sale en el espejo: en baja, solo el cielo y las luces
  const enMirall = new Set([halos, ...lotes.filter(b => /finestra|llum|monument/.test(b.name) || (!baix && /color|pedra|roca/.test(b.name)) || ultra || (calidad === 'alt' && /fulla/.test(b.name)))]);
  s.traverse(o => { if (o.isLight || o.name === 'cel' || enMirall.has(o) || (!baix && o === barreres)) o.layers.enable(1); });

  // Reflejos de la carrocería: el cielo de noche y filas de farolas
  const reflejos = (() => { const e = new T.Scene(), c = creaCel(tx), g = new T.Mesh(new T.CircleGeometry(900, 30), new T.MeshBasicMaterial({ color: '#0d0c0e' })), f = new T.MeshBasicMaterial(); f.color.setRGB(16, 9.5, 4.2); const b = f.clone(); b.color.setRGB(1.5, .75, .28); g.rotation.x = -Math.PI / 2; g.position.y = -2; c.scale.setScalar(1000); e.add(c, g);
    for (let i = -4; i <= 4; i++) for (const q of [1, -1]) { const m = new T.Mesh(new T.BoxGeometry(1.6, .5, 3), f); m.position.set(q * 11, 9, i * 13 + 4); e.add(m); const w = new T.Mesh(new T.BoxGeometry(1, 3, 8), b); w.position.set(q * 24, 2.5, i * 13); e.add(w); }
    const gen = new T.PMREMGenerator(r), t = gen.fromScene(e, .01, .1, 3000).texture; gen.dispose(); return t; })();

  let cuenta = 0;
  return {
    sol, decorat: { grupo, sitios, total: sitios.length, piezas: PIEZA, materiales: MAT }, altura: () => 0, reflejos, directa: ultra && RADIO, resplandor: .42, mullat: true, espejo, llums: brills.length,
    bido: [PIEZA.bido.color, MAT.color], fum: { asfalto: '#8c8a88', barro: '#4a3626', hierba: '#4c4a40', aigua: '#8e939c' },
    actualiza(cam, reloj, dt, q) {
      agua.uniforms.uTemps.value = reloj; fars(q.x, q.y, q.z, q.ang); visibles(cam.position, cuenta === 0);
      if (cuenta++ % 12 === 0) { const { x, z } = cam.position, L = Q.lejos ** 2; for (const c of cambian) { const cerca = (c.x - x) ** 2 + (c.z - z) ** 2 < L; if (cerca !== c.es) { c.es = cerca; c.b.setGeometryIdAt(c.i, cerca ? c.cerca : c.lejos); } } if (!baix) q.coche.grupo.traverse(o => o.layers.enable(1)); }
      espejo.dibuixa();
    },
  };
}
