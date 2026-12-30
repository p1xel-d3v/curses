// EL CIRCUITO: solo la forma (números), sin dibujar nada.
// La pista es una línea central partida en trocitos de unos 2 metros. Puede ser cerrada (GP1 y GP3) o ir de A a B (GP2).
// Los puntos de cada circuito están en circuits.js
// La posición de un coche se mide con dos números:
//   s = metros recorridos desde la meta (o desde el principio de la carretera, si va de A a B) siguiendo la línea central
//   d = metros a la izquierda (+) o a la derecha (-) de esa línea

const MARGEN_BIDON = 2.4; // metros a los que se coge un bidón

export function creaCircuito(aj, forma) {
  const abierto = !!forma.abierto, { curva, longitud, remuestrea, suaviza, mediaMovil } = abierto ? ABIERTA : CERRADA;
  let pts = forma.puntos.map(p => ({ x: p[0], z: p[1] }));
  pts = remuestrea(curva(pts, 40), 2);
  pts = remuestrea(suaviza(pts, 6), 2);           // quita picos: curvas más redondas

  const n = pts.length;
  const largo = longitud(pts);
  const paso = largo / (abierto ? n - 1 : n);
  const mod = abierto ? i => i < 0 ? 0 : i >= n ? n - 1 : i : i => ((i % n) + n) % n;   // al pasarse del final: se queda en el último punto o da la vuelta

  const cx = new Float64Array(n), cz = new Float64Array(n);  // línea central
  const tx = new Float64Array(n), tz = new Float64Array(n);  // dirección de avance
  const k = new Float64Array(n);                             // curvatura (+ izquierda)
  for (let i = 0; i < n; i++) { cx[i] = pts[i].x; cz[i] = pts[i].z; }
  for (let i = 0; i < n; i++) {
    const a = mod(i - 1), b = mod(i + 1);
    const x = cx[b] - cx[a], z = cz[b] - cz[a], l = Math.hypot(x, z);
    tx[i] = x / l; tz[i] = z / l;
  }
  for (let i = 0; i < n; i++) {
    const a = mod(i - 2), b = mod(i + 2);
    k[i] = (tx[b] * tz[a] - tz[b] * tx[a]) / (4 * paso); // la izquierda de (tx,tz) es (tz,-tx)
  }
  const kSuave = mediaMovil(k, 6);

  // ---- Barreras y barro ----
  const medio = aj.ancho / 2;
  let izq = new Float64Array(n), der = new Float64Array(n);
  const barro = new Int8Array(n); // 1 = barro a la izquierda, -1 = a la derecha, 0 = no hay
  for (let i = 0; i < n; i++) {
    let max = 0, maxAbs = 0;
    for (let j = -7; j <= 7; j++) {
      const v = kSuave[mod(i + j)];
      if (Math.abs(v) > maxAbs) { maxAbs = Math.abs(v); max = v; }
    }
    izq[i] = der[i] = aj.barreraRecta;
    if (maxAbs > 0.0045) {
      // interior: barrera pegada, porque ahí atajar daría ventaja
      if (max > 0) izq[i] = aj.barreraInterior; else der[i] = aj.barreraInterior;
    }
    if (maxAbs > 0.0095) {
      // exterior de las curvas de verdad: barro y barrera más lejos
      if (max > 0) { der[i] = aj.barreraExterior; barro[i] = -1; }
      else { izq[i] = aj.barreraExterior; barro[i] = 1; }
    }
  }
  izq = mediaMovil(izq, 9); der = mediaMovil(der, 9);

  const punto = (i, d) => ({ x: cx[i] + tz[i] * d, z: cz[i] - tx[i] * d });
  const muroIzq = [], muroDer = [];
  for (let i = 0; i < n; i++) { muroIzq.push(punto(i, izq[i])); muroDer.push(punto(i, -der[i])); }

  // Dónde está un punto (x,z). Busca solo cerca de «iCerca», así nunca salta a otro tramo.
  function proyecta(x, z, iCerca, ventana = 8) {
    let mejor = iCerca, dm = Infinity;
    for (let j = -ventana; j <= ventana; j++) {
      const i = mod(iCerca + j);
      const q = (x - cx[i]) ** 2 + (z - cz[i]) ** 2;
      if (q < dm) { dm = q; mejor = i; }
    }
    let i = abierto ? Math.min(mejor, n - 2) : mejor;
    if ((x - cx[i]) * tx[i] + (z - cz[i]) * tz[i] < 0) i = mod(i - 1);
    const b = mod(i + 1);
    const sx = cx[b] - cx[i], sz = cz[b] - cz[i], l2 = sx * sx + sz * sz;
    const f = Math.min(1, Math.max(0, ((x - cx[i]) * sx + (z - cz[i]) * sz) / l2));
    const px = cx[i] + sx * f, pz = cz[i] + sz * f, l = Math.sqrt(l2);
    const d = ((x - px) * sz - (z - pz) * sx) / l;
    return { i, f, s: abierto ? (i + f) * paso : ((i + f) * paso) % largo, d, tx: sx / l, tz: sz / l };
  }

  function superficie(p) {
    if (Math.abs(p.d) <= medio) return 'asfalto';
    const lado = p.d > 0 ? 1 : -1;
    return barro[p.i] === lado && Math.abs(p.d) > medio + 0.6 ? 'barro' : 'hierba';
  }

  // Altura de la carretera. Es solo para el dibujo: la conducción no la mira.
  function alturas() {
    const y = new Float64Array(n); if (!forma.altura) return y;
    for (let i = 0; i < n; i++) y[i] = forma.altura(cx[i], cz[i]);
    let q = y; for (let v = 0; v < 3; v++) q = mediaMovil(q, 55);                        // reparte la subida: sin escalones en las horquillas
    return q;
  }
  function enAltura(l) { // altura y pendiente en un lugar de la pista
    const b = mod(l.i + 1), a = c.y[l.i]; return { y: a + (c.y[b] - a) * l.f, pend: (c.y[b] - a) / paso };
  }

  const indice = s => mod(Math.floor(s / paso));
  function enPista(s, d) { // de (s,d) a (x,z)
    const i = indice(s), f = s / paso - Math.floor(s / paso), b = mod(i + 1);
    const x = cx[i] + (cx[b] - cx[i]) * f, z = cz[i] + (cz[b] - cz[i]) * f;
    return { x: x + tz[i] * d, z: z - tx[i] * d, angulo: Math.atan2(tx[i], tz[i]) };
  }

  const c = {
    n, paso, largo, medio, cx, cz, tx, tz, k: kSuave, izq, der, barro, muroIzq, muroDer,
    mod, punto, proyecta, superficie, indice, enPista, margenBidon: MARGEN_BIDON,
    abierto, gp: forma.gp, nom: forma.nom, vueltas: abierto ? 1 : aj.voltes, gasto: aj.gastoVuelta, consumo: aj.consumo || 1,
    inicio: abierto ? forma.antes : 0, meta: abierto ? largo - forma.despues : 0,      // dónde empieza y acaba lo que cuenta
    salida: abierto ? forma.antes - 12 : largo - 12,                                   // dónde se coloca el coche
    y: alturas(), enAltura,
  };
  c.trazada = calculaTrazada(c);
  c.bidones = ponBidones(c, forma.bidones);
  c.bidonsTots = [...c.bidones, ...ponBidones(c, forma.bidonsFi || [])];     // los de siempre y, detrás, los que solo salen en la final
  c.monedes = ponMonedes(c, aj.monedes);
  c.turbo = forma.turbo || salidasDeCurva(c);
  return c;
}

// Mejor trazada aproximada: una goma elástica tensada dentro del asfalto.
// La usan el piloto de pruebas y la colocación de los bidones.
function calculaTrazada(c) {
  const d = new Float64Array(c.n), tope = c.medio - 1.7;
  for (const salto of [16, 8, 4, 2]) {
    for (let v = 0; v < 260; v++) {
      for (let i = 0; i < c.n; i++) {
        const a = c.mod(i - salto), b = c.mod(i + salto);
        const A = c.punto(a, d[a]), B = c.punto(b, d[b]);
        const mx = (A.x + B.x) / 2 - c.cx[i], mz = (A.z + B.z) / 2 - c.cz[i];
        const quiere = mx * c.tz[i] - mz * c.tx[i];
        d[i] += (Math.max(-tope, Math.min(tope, quiere)) - d[i]) * 0.5;
      }
    }
  }
  return (c.abierto ? ABIERTA : CERRADA).mediaMovil(d, 3);
}

// Bidones: en el lado contrario a la mejor trazada y lejos del barro. partes = en qué parte de la vuelta o del tramo.
function ponBidones(c, partes) {
  return partes.map(parte => {
    const s = c.abierto ? c.inicio + (c.meta - c.inicio) * parte : c.largo * parte, i = c.indice(s);
    const lado = c.barro[i] ? -c.barro[i] : c.trazada[i] > 0 ? -1 : 1;
    const d = lado * (c.medio - 0.9);
    return { s, d, ...c.enPista(s, d) };
  });
}

// Monedas en fila: un grupo en la buena trazada y el siguiente en el lado contrario, que obliga a desviarse (solo en las rectas). Siempre sobre el asfalto.
function ponMonedes(c, { grups = 0, de = 3 } = {}) {
  const r = [], ini = c.inicio + 45, fin = (c.abierto ? c.meta : c.largo) - 100, sep = 7, llarg = (de - 1) * sep;   // lejos de la parrilla y de la meta
  for (let g = 0; g < grups; g++) {
    let s0 = ini + (fin - ini) * (g + 0.5) / grups - llarg / 2;
    while (c.bidones.some(b => b.s > s0 - 40 && b.s < s0 + llarg + 40)) s0 += 10;                                    // que no se junten con un bidón
    let recta = true; for (let s = s0 - 30; s < s0 + llarg + 10; s += c.paso) if (Math.abs(c.k[c.indice(s)]) > 1 / 150) recta = false;
    const m = c.trazada[c.indice(s0 + llarg / 2)], fora = (m > 0 ? -1 : 1) * (c.medio - 1.9);
    for (let q = 0; q < de; q++) { const s = s0 + q * sep, d = g % 2 && recta ? fora : c.trazada[c.indice(s)]; r.push({ s, d, ...c.enPista(s, d) }); }
  }
  return r;
}

// Principio de las rectas de más de 95 m: buen sitio para el turbo del piloto automático
function salidasDeCurva(c) {
  const r = [], recto = i => Math.abs(c.k[c.mod(i)]) < 1 / 230;
  for (let i = 1; i < c.n; i++) if (recto(i) && !recto(i - 1)) { let j = i; while (recto(j) && j < i + c.n && c.mod(j) !== c.mod(j - 1)) j++; if ((j - i) * c.paso > 95) r.push([i * c.paso, i * c.paso + 40]); }
  return r;
}
// ---------- Ayudas de geometría: iguales para pista cerrada y abierta, salvo lo que pasa en los extremos ----------
const CERRADA = ayudas(true), ABIERTA = ayudas(false);
function ayudas(cerrada) {
  const en = (i, n) => cerrada ? (i + n) % n : Math.max(0, Math.min(n - 1, i));

  function curva(p, porTramo) { // curva suave que pasa por todos los puntos (Catmull-Rom centrípeta)
    const r = [], n = p.length, ultimo = cerrada ? n : n - 1;
    const de = i => cerrada || (i >= 0 && i < n) ? p[(i + n) % n] : i < 0 ? { x: 2 * p[0].x - p[1].x, z: 2 * p[0].z - p[1].z } : { x: 2 * p[n - 1].x - p[n - 2].x, z: 2 * p[n - 1].z - p[n - 2].z };
    for (let i = 0; i < ultimo; i++) {
      const P = [de(i - 1), de(i), de(i + 1), de(i + 2)];
      const t = [0];
      for (let j = 1; j < 4; j++) t[j] = t[j - 1] + Math.sqrt(Math.hypot(P[j].x - P[j - 1].x, P[j].z - P[j - 1].z));
      for (let j = 0; j < porTramo; j++) {
        const u = t[1] + (t[2] - t[1]) * j / porTramo;
        const mez = (a, b, ta, tb) => ({
          x: (a.x * (tb - u) + b.x * (u - ta)) / (tb - ta),
          z: (a.z * (tb - u) + b.z * (u - ta)) / (tb - ta),
        });
        const A1 = mez(P[0], P[1], t[0], t[1]), A2 = mez(P[1], P[2], t[1], t[2]), A3 = mez(P[2], P[3], t[2], t[3]);
        const B1 = mez(A1, A2, t[0], t[2]), B2 = mez(A2, A3, t[1], t[3]);
        r.push(mez(B1, B2, t[1], t[2]));
      }
    }
    if (!cerrada) r.push(p[n - 1]);
    return r;
  }

  function longitud(p) {
    let l = 0;
    for (let i = 0; i < (cerrada ? p.length : p.length - 1); i++) { const q = p[(i + 1) % p.length]; l += Math.hypot(q.x - p[i].x, q.z - p[i].z); }
    return l;
  }

  function remuestrea(p, paso) { // puntos a distancias iguales
    const total = longitud(p), partes = Math.round(total / paso), n = cerrada ? partes : partes + 1, dist = total / partes, r = [];
    let i = 0, hecho = 0;
    let a = p[0], b = p[1], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (let j = 0; j < n; j++) {
      if (!cerrada && j === n - 1) { r.push({ ...p[p.length - 1] }); break; }
      const s = j * dist;
      while (s > hecho + l && i < p.length) {
        hecho += l; i++;
        a = p[i % p.length]; b = p[(i + 1) % p.length];
        l = Math.hypot(b.x - a.x, b.z - a.z);
      }
      const f = l ? (s - hecho) / l : 0;
      r.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f });
    }
    return r;
  }

  function suaviza(p, veces) {
    for (let v = 0; v < veces; v++) {
      const n = p.length;
      p = p.map((q, i) => {
        if (!cerrada && (i === 0 || i === n - 1)) return q;
        const a = p[(i + n - 1) % n], b = p[(i + 1) % n];
        return { x: (a.x + 2 * q.x + b.x) / 4, z: (a.z + 2 * q.z + b.z) / 4 };
      });
    }
    return p;
  }

  function mediaMovil(v, radio) {
    const n = v.length, r = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = -radio; j <= radio; j++) s += v[en(i + j, n)];
      r[i] = s / (2 * radio + 1);
    }
    return r;
  }
  return { curva, longitud, remuestrea, suaviza, mediaMovil };
}
