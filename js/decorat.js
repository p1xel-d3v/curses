// EL DECORADO DEL GP1: coloca las piezas hechas en Blender (modelos/gp1/costa.glb) alrededor de la pista.
// Cada pieza se guarda una sola vez y se repite con otro tamaño, giro y tono. Nada de esto toca la conducción.
import * as T from 'three';
import { azar, monte, MAR } from './terreny.js';
import { NIVEL, llegeixPeces, creaMaterials, munta, dibuixaOmbra } from './peces.js';

export async function creaDecorat(p, rel, tx, calidad) {
  const Q = NIVEL[calidad], grupo = new T.Group();
  const PIEZA = await llegeixPeces('modelos/gp1/costa.glb');
  // ---------- Dónde va cada cosa ----------
  const sitios = [], A = azar(7), U = (a, b) => a + (b - a) * A(), elige = l => l[Math.floor(A() * l.length)];
  const pon = (n, x, z, giro = 0, tam = 1, o = {}) => { if (!PIEZA[n]) { console.warn('Falta la pieza', n); return; } sitios.push({ n, x, z, y: o.y ?? rel.altura(x, z) - (o.hunde ?? 0.06), giro, tam, tono: o.tono, inc: o.inc || 0 }); };
  const ocupa = [], libre = (x, z, r) => ocupa.every(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 > (q[2] + r) ** 2), reserva = (x, z, r) => ocupa.push([x, z, r]);
  const enPista = (i, d) => p.punto(p.mod(i), d), lado = (i, l) => l > 0 ? p.izq[p.mod(i)] : p.der[p.mod(i)];
  const mira = (i, l, frente) => { const j = p.mod(i), ax = -l * p.tz[j] * (1 - frente) - p.tx[j] * frente, az = l * p.tx[j] * (1 - frente) - p.tz[j] * frente; return Math.atan2(ax, az); };  // 0 = hacia la pista, 1 = hacia los que vienen

  // Meta, gradas y paseo junto al mar
  const m0 = p.enPista(0, 0); pon('meta', m0.x, m0.z, m0.angulo, 1, { y: 0 });
  for (const x of [-72, -45, -18, 22]) { pon('grada', x, 14.9, Math.PI, 1, { y: -0.05 }); reserva(x, 19, 15); }
  for (let x = -168, k = 0; x < 150; x += 13, k++) { pon('palmera', x + U(-1, 1), -17.4 + U(-0.5, 0.5), U(0, 6), U(0.85, 1.15)); if (k % 2) pon('banderola', x + 6.5, -15.2, U(-0.3, 0.3), 1, { tono: elige(['#c8281f', '#f0bd1c', '#1f9aa6', '#e8641b']) }); }
  for (const [x, z] of [[-112, -23.5], [34, -23.5]]) { pon('xiringuito', x, z, 0, 1); reserva(x, z, 6); } pon('caseta', -40, -26, Math.PI, 1.1); pon('caseta', 84, -26, Math.PI, 1.1);
  for (let k = 0; k < 90; k++) { const x = U(-160, 112), z = U(-37, -25), c = rel.costa(x, z); if (c > 5 && c < 22 && libre(x, z, 1.8)) { pon('parasol', x, z, U(-0.4, 0.4), U(0.95, 1.1), { tono: elige(['#ffffff', '#ffffff', '#bfe3ff', '#ffe6a8']) }); reserva(x, z, 1.8); } }
  for (let k = 0; k < 26; k++) { const x = U(-330, 420), z = U(-200, -58), c = rel.costa(x, z); if (c < -11) pon(c < -55 && k % 2 ? 'veler' : 'llaut', x, z, U(0, 6.3), U(0.9, 1.15), { y: MAR + 0.02 }); }
  for (let k = 0; k < 16; k++) pon('veler', U(-700, 1100), U(-900, -230), U(0, 6.3), U(1, 1.5), { y: MAR });

  // Carteles: publicidad en las rectas, flechas en las curvas fuertes y metros de frenada
  let cartel = 0;
  for (let i = 4; i < p.n; i += 5) {
    const c = p.k[i], fuerte = Math.abs(c) > 1 / 95, l = c > 0 ? -1 : 1;
    if (fuerte) { const q = enPista(i, l * (lado(i, l) + 1.1)); pon(c > 0 ? 'fletxa_e' : 'fletxa', q.x, q.z, mira(i, l, 0.62), 1, { y: 0.05 }); }
    else if (i % 10 === 4) for (const s of [1, -1]) { if (c * s > 1 / 400) continue; /* nunca en el interior de una curva: taparía la vista */ const q = enPista(i, s * (lado(i, s) + 0.95)); if (Math.abs(q.z) < 20 && q.x > -185 && q.x < 120 && s > 0 && cartel % 3) { cartel++; continue; } if (monte(i / 60, s, 2) > 0.42) pon('anunci' + (1 + cartel++ % 6), q.x, q.z, mira(i, s, 0.22), 1, { y: 0.55 }); }
  }
  for (let i = 0; i < p.n; i++) if (Math.abs(p.k[i]) > 1 / 60 && Math.abs(p.k[p.mod(i - 1)]) <= 1 / 60) { const l = p.k[i] > 0 ? -1 : 1; [50, 100, 150].forEach(m => { const j = p.mod(i - Math.round((m + 8) / p.paso)), q = enPista(j, l * (lado(j, l) + 0.9)); pon('dist' + m, q.x, q.z, mira(j, l, 0.9), 1.15, { y: 0.02 }); }); }

  // Pueblo en la ladera del norte, molinos, faro y casas sueltas
  const casa = (n, x, z, g, t = 1) => { if (!libre(x, z, 7.5) || rel.margen(x, z) < 9 || rel.costa(x, z) < 14) return false; const y = Math.min(...[[5, 5], [-5, 5], [5, -5], [-5, -5]].map(([a, b]) => rel.altura(x + a, z + b))); pon(n, x, z, g, t, { y: y - 0.1 }); reserva(x, z, 7.5); return true; };
  for (let k = 0; k < 420; k++) { const x = 60 + (A() + A() - 1) * 130, z = U(296, 420); casa(elige(['casa1', 'casa2', 'casa2', 'casa3', 'casa4', 'casa4']), x, z, Math.PI + U(-0.35, 0.35) + (A() < 0.25 ? Math.PI / 2 : 0), U(0.92, 1.08)); if (ocupa.length > 95) break; }
  casa('casa1', 172, 62, 2.6); casa('casa3', 118, 168, 0.4); casa('casa3', -352, 128, 1.4); casa('casa2', -345, 232, 1.9); casa('casa1', 352, 262, -2); casa('casa4', -150, 316, Math.PI);
  for (const [x, z, t] of [[112, 96, 1], [-60, 330, 1.1], [246, 306, 1]]) { reserva(x, z, 9); const y = rel.altura(x, z); pon('moli', x, z, Math.PI + 0.5, t, { y: y - 0.2 }); const g = Math.PI + 0.5; pon('moli_aspes', x + Math.sin(g) * 3.6 * t, z + Math.cos(g) * 3.6 * t, g, t, { y: y - 0.2 + 9.3 * t, inc: U(0, 1) }); }
  pon('far', 486, -78, 2.4, 1.35); reserva(486, -78, 12);

  // Olivar con paredes secas en el centro del circuito
  const pared = (x1, z1, x2, z2) => { const l = Math.hypot(x2 - x1, z2 - z1), n = Math.round(l / 3), g = Math.atan2(z2 - z1, x2 - x1); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, x = x1 + (x2 - x1) * f, z = z1 + (z2 - z1) * f; if (rel.margen(x, z) > 1.5 && libre(x, z, 0.5)) pon('paret', x, z, -g, 1, { hunde: 0.12, tono: elige(['#ffffff', '#f2ead9', '#e6dcc8']) }); } };
  for (const z of [34, 84, 138, 188]) pared(24, z, 292, z + 6); for (const x of [38, 92, 150, 214, 268]) pared(x, 26, x + 4, 206); pared(-236, 268 + 16, -20, 262); pared(-20, 262, 130, 272);
  for (let x = 32; x < 292; x += 10) for (let z = 28; z < 208; z += 10) { const a = x + U(-1.6, 1.6), b = z + U(-1.6, 1.6); if (rel.margen(a, b) > 4 && libre(a, b, 2.6) && monte(a / 55, b / 55, 2) > 0.34 && A() < 0.8) { pon(A() < 0.12 ? 'garrover' : elige(['olivera1', 'olivera2']), a, b, U(0, 6.3), U(0.8, 1.2)); reserva(a, b, 1); } }

  // Pinar, matorral y rocas: donde quepan, según manchas de azar
  const verdes = ['#ffffff', '#f3f7df', '#e2edcf', '#fff3d6', '#dfe8d8'];
  const siembra = (n, x0, x1, z0, z1, si, que) => { for (let k = 0; k < n; k++) { const x = U(x0, x1), z = U(z0, z1), m = rel.margen(x, z), c = rel.costa(x, z); if (m > 2 && c > 6 && si(x, z, m, c)) que(x, z, m, c); } };
  const playa = (x, z) => x > -190 && x < 140 && z < -12, medio = (x, z) => x > 16 && x < 300 && z > 14 && z < 235;
  const pino = (x, z) => { if (!libre(x, z, 2.2)) return; pon(elige(['pi1', 'pi2', 'pi3']), x, z, U(0, 6.3), U(0.75, 1.2), { tono: elige(verdes) }); reserva(x, z, 1.2); };
  siembra(1500 * Q.bosque, -245, -20, 18, 90, (x, z, m) => m > 5 && monte(x / 30, z / 30, 2) > 0.40, (x, z) => A() < 0.45 && pino(x, z));
  siembra(4600 * Q.bosque, -430, 420, -40, 345, (x, z, m) => m > 3.5 && m < 70 && !playa(x, z) && !medio(x, z) && monte(x / 38 + 5, z / 38, 3) > (x > 320 ? 0.55 : 0.43), (x, z) => A() < 0.32 && pino(x, z));
  siembra(4200, -430, 420, -40, 345, (x, z, m) => m < 34 && !playa(x, z) && monte(x / 20, z / 20 + 9, 2) > 0.47, (x, z, m) => { if (!libre(x, z, 0.6)) return; pon(m < 6 && A() < 0.35 ? 'baladre' : elige(['mata1', 'mata1', 'mata2']), x, z, U(0, 6.3), U(0.6, 1.35), { tono: elige(verdes) }); });
  siembra(420, -330, 380, -40, 290, (x, z, m) => m < 14 && !playa(x, z), (x, z) => libre(x, z, 1) && pon(elige(['figuera', 'atzavara', 'atzavara', 'canya', 'roca1']), x, z, U(0, 6.3), U(0.7, 1.4)));
  siembra(5000, -620, 620, -190, 330, (x, z, m, c) => c < 13 && m > 3 && !(x > -178 && x < 122 && z < 0), (x, z, m, c) => A() < 0.14 && pon(elige(['roca1', 'roca2', 'roca2', 'roca3']), x, z, U(0, 6.3), U(0.6, 1.7), { hunde: 0.5, tono: elige(['#ffffff', '#efe6d6', '#ddd6c8']) }));
  // Bosque lejano: siempre la versión ligera
  siembra(12000 * Q.bosque, -900, 800, -190, 900, (x, z, m, c) => m > 40 && c > 14 && !medio(x, z) && !(Math.abs(x - 60) < 125 && z > 285 && z < 430) && monte(x / 70, z / 70, 3) > 0.43, (x, z) => A() < 0.5 && pon(elige(['pi1_b', 'pi2_b', 'pi3_b', 'garrover_b']), x, z, U(0, 6.3), U(0.8, 1.4), { tono: elige(verdes), hunde: 0.4 }));

  // ---------- Materiales y montaje: una sola orden de dibujo por material ----------
  const MAT = creaMaterials(tx, calidad, Q), { fulla } = MAT;
  const { lotes, cambian } = munta(sitios, PIEZA, MAT, Q, grupo), m4 = new T.Matrix4(), col = new T.Color();

  // ---------- Hierba junto a la pista: por trozos, para dibujar solo la que se ve ----------
  const trozos = {}, R = azar(99), H = (a, b) => a + (b - a) * R();
  for (let k = 0; k < Q.hierba; k++) {
    const i = Math.floor(R() * p.n), l = R() < 0.5 ? 1 : -1, lim = lado(i, l), d = R() < 0.42 ? H(p.medio + 1.3, lim) : lim + 0.5 + 15 * R() ** 1.7, dentro = d < lim; if (dentro && p.barro[i] === l) continue;
    const q = p.punto(i, l * d), x = q.x + H(-1, 1), z = q.z + H(-1, 1), m = rel.margen(x, z); if (!dentro && m < 0.4) continue; if (dentro && (m > -0.4 || lim < 9)) continue; if (rel.arena(x, z) * (z < -19) || monte(x / 9, z / 9, 2) < (dentro ? 0.48 : 0.36)) continue;
    const n = R() < 0.42 ? 'herba1' : R() < 0.88 ? 'herba2' : 'flors', c = `${n}|${Math.floor(x / 45)}|${Math.floor(z / 45)}`; (trozos[c] ??= []).push([x, dentro ? 0 : rel.altura(x, z) - 0.04 + 0.36 * Math.max(0, 1 - m / 2.5), z, H(0, 6.3), dentro ? H(0.28, 0.5) : H(0.6, 1.25)]);
  }
  const hierbas = [];
  for (const [c, l] of Object.entries(trozos)) {
    const im = new T.InstancedMesh(PIEZA[c.split('|')[0]].fulla, fulla, l.length); l.forEach((q, i) => { im.setMatrixAt(i, m4.makeRotationY(q[3]).scale({ x: q[4], y: q[4], z: q[4] }).setPosition(q[0], q[1], q[2])); im.setColorAt(i, col.set(['#9a9a86', '#83897a', '#a8a08c', '#747d6a'][i % 4])); });
    im.receiveShadow = !!Q.directe; im.computeBoundingSphere(); hierbas.push(im); grupo.add(im);
  }

  const ombra = (r, mas = []) => dibuixaOmbra(r, [...lotes, ...mas], fulla, tx, Q);

  let cuenta = 0;
  return { grupo, ombra, piezas: PIEZA, materiales: MAT, sitios, total: sitios.length,
    actualiza(cam) { // de lejos, árboles sencillos y sin hierba
      if (cuenta++ % 12) return; const { x, z } = cam.position, L = Q.lejos ** 2, G = ({ baix: 70, ultra: 190 }[calidad] || 125) ** 2;
      for (const q of cambian) { const cerca = (q.x - x) ** 2 + (q.z - z) ** 2 < L; if (cerca !== q.es) { q.es = cerca; q.b.setGeometryIdAt(q.i, cerca ? q.cerca : q.lejos); } }
      for (const h of hierbas) { const c = h.boundingSphere.center; h.visible = (c.x - x) ** 2 + (c.z - z) ** 2 < G; }
    } };
}
