// LOS RIVALES: quiénes son, cómo conducen y cómo se juega una carrera de ocho coches. Aquí no se dibuja nada.
// Cada rival es un coche como el del jugador: misma conducción, mismas barreras y mismos choques.
// Su velocidad sale del tiempo que tiene que tardar en la carrera (ajustes.js, bloque «rivals»).
// No hacen trampas: no miran cómo va el jugador para correr más o menos.
import { Simulacion, DT } from './simulacion.js';
import { cocheConNiveles, MEJORAS } from './mejoras.js';

const limita = (v, a, b) => Math.max(a, Math.min(b, v));
const giraA = a => Math.atan2(Math.sin(a), Math.cos(a));

// Nombres de animales de Mallorca. Los diseños usan las mismas capas y logos que el coche del jugador (pintura.js)
export const RIVALS = [
  { nom: 'El Voltor', color: '#e8791a', disseny: { color: '#25282d', numero: 13, capes: { rally: '#e8791a', laterals: '#e8791a' }, logoCapo: { tipus: 'calavera', color: '#e8791a' }, llantas: '#e8791a' } },
  { nom: 'La Milana', color: '#d8322a', disseny: { color: '#d8322a', numero: 7, capes: { sostre: '#f2f0ea', centrals: '#f2f0ea' }, logoCostat: { tipus: 'flama', color: '#f2f0ea' } } },
  { nom: 'El Mart', color: '#f5c518', disseny: { color: '#f5c518', numero: 21, capes: { baix: '#25282d', fina: '#25282d' }, logoCapo: { tipus: 'llamp', color: '#25282d' }, llantas: '#25282d' } },
  { nom: 'La Geneta', color: '#b9bec4', disseny: { color: '#9aa0a6', numero: 4, acabado: 'metal', capes: { capo: '#25282d', quadres: '#25282d', laterals: '#d8322a' } } },
  { nom: 'El Mostel', color: '#2f8f5b', disseny: { color: '#1f5c3a', numero: 88, capes: { centrals: '#c9a227', laterals: '#c9a227' }, logoCostat: { tipus: 'moli', color: '#c9a227' }, llantas: '#c9a227' } },
  { nom: 'La Sargantana', color: '#8fd02a', disseny: { color: '#7ab51d', numero: 36, capes: { baix: '#f2f0ea', rally: '#1d3a8a' }, logoCapo: { tipus: 'drago', color: '#1d3a8a' } } },
  { nom: 'El Ferreret', color: '#a06fe0', disseny: { color: '#6b3fa0', numero: 52, capes: { sostre: '#f5c518', quadres: '#f5c518' }, logoCapo: { tipus: 'ensaimada', color: '#f5c518' } } },
];
// Quién es el más rápido, el segundo… en cada carrera, para que no gane siempre el mismo
const ORDRE = [[0, 1, 2, 3, 4, 5, 6], [2, 0, 1, 4, 3, 6, 5], [1, 3, 0, 2, 6, 4, 5], [3, 0, 4, 1, 2, 5, 6]];
// Quién hace cada papel en cada circuito: así en cada Gran Premio destacan rivales distintos. No cambia los tiempos, o sea que no cambia la dificultad
const PAPERS = { gp1: [0, 1, 2, 3, 4, 5, 6], gp2: [4, 1, 5, 0, 6, 2, 3], gp3: [2, 6, 1, 4, 3, 0, 5] };
export const JO = 7;                           // en las clasificaciones, del 0 al 6 son los rivales y el 7 es el jugador
/** El orden de llegada previsto de una carrera, con el jugador en su puesto. Sirve para las partidas guardadas antes de apuntarlo. */
export const ordrePrevist = (gp, numero, lloc) => { const l = ORDRE[numero - 1].map(q => PAPERS[gp][q]); l.splice(lloc - 1, 0, JO); return l; };
// En la parrilla van casi por orden, con vecinos cambiados: así ya hay adelantamientos al empezar. El jugador sale el último
const GRAELLA = [1, 0, 2, 4, 3, 6, 5];

/** Casilla de salida número j (0 = la primera), encima de las marcas pintadas en el suelo. */
export function casella(p, j) {
  const fila = p.abierto ? Math.floor(j / 2) : j, t = 8.3 + 8 * fila + (p.abierto && j % 2 ? 0.8 : 0);   // en el rally hay poca carretera antes de la salida: de dos en dos
  return { s: (p.abierto ? p.inicio : p.largo) - t, d: j % 2 ? -2.9 : 2.9 };
}

/** Reparte niveles entre las cinco mejoras sin pasar del tope del GP: el coche que se espera en cada carrera. */
export function reparteix(total, tope, orden = ['ruedas', 'motor', 'deposito', 'turbo', 'chasis']) {
  const r = Object.fromEntries(Object.keys(MEJORAS).map(k => [k, 0]));
  for (let v = 0; v < tope; v++) for (const k of orden) if (total > 0) { r[k]++; total--; }
  return r;
}

// ---------- El ritmo ideal de un coche en una pista: a qué velocidad puede ir en cada punto ----------
function creaRitme(p, cotxe, linia) {
  const n = p.n, v = new Float64Array(n), k = new Float64Array(n), vm = cotxe.velocidad / 3.6;
  for (let i = 0; i < n; i++) {
    const [A, B, C] = [-4, 0, 4].map(j => { const q = p.mod(i + j); return p.punto(q, linia[q]); });
    const a = Math.hypot(B.x - A.x, B.z - A.z), b = Math.hypot(C.x - B.x, C.z - B.z), e = Math.hypot(C.x - A.x, C.z - A.z);
    k[i] = 2 * Math.abs((B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x)) / (a * b * e || 1);
  }
  for (let i = 0; i < n; i++) { let m = 0; for (let j = -2; j <= 2; j++) m = Math.max(m, k[p.mod(i + j)]); v[i] = Math.min(vm * 0.985, Math.sqrt(cotxe.agarre * 0.86 / Math.max(m, 1e-5))); }
  const pases = p.abierto ? 1 : 2, tram = new Float64Array(n);          // metros de verdad entre un punto y el siguiente: por dentro de la curva es menos
  for (let i = 0; i < n; i++) { const j = p.mod(i + 1), A = p.punto(i, linia[i]), B = p.punto(j, linia[j]); tram[i] = Math.hypot(B.x - A.x, B.z - A.z); }
  for (let q = 0; q < pases * n; q++) { const i = q % n, a = p.mod(i - 1); if (a !== i) v[i] = Math.min(v[i], Math.sqrt(v[a] ** 2 + 2 * tram[a] * (cotxe.aceleracion * (1 - (v[a] / vm) ** 2) + 0.15))); }
  for (let q = pases * n - 1; q >= 0; q--) { const i = q % n, b = p.mod(i + 1); if (b !== i) v[i] = Math.min(v[i], Math.sqrt(v[b] ** 2 + 2 * tram[i] * cotxe.frenada * 0.7)); }
  const c = new Float64Array(n + 1);                       // segundos desde el principio hasta cada punto
  for (let i = 0; i < n; i++) c[i + 1] = c[i] + tram[i] * 2 / (v[i] + v[p.mod(i + 1)]);
  return { v, c, total: c[n] };
}

// ---------- Adelantar: mira a los demás y elige por qué lado pasar o si tiene que esperar detrás ----------
/** Devuelve quiere = metros que se aparta de su línea, y limit = velocidad a la que tiene que esperar. */
export function esquiva(jo, tots, v, linies) {
  const p = jo.pista, s = jo.lugar.s, d = jo.lugar.d, tope = p.medio - 1.15, prop = [], linia = linies[p.mod(jo.lugar.i + Math.round((6 + v * 0.45) / p.paso))];
  let lo = -tope, hi = tope, limit = Infinity;
  for (const o of tots) {
    if (o === jo || o.fantasma) continue;
    let g = o.lugar.s - s; if (!p.abierto) { if (g > p.largo / 2) g -= p.largo; else if (g < -p.largo / 2) g += p.largo; }
    if (g < -5 || g > 90) continue;
    const od = o.lugar.d, vo = o.vx * o.lugar.tx + o.vz * o.lugar.tz, guanya = v - vo;
    if (Math.abs(g) < 4.7) { if (od > d) hi = Math.min(hi, od - 2.15); else lo = Math.max(lo, od + 2.15); }     // al lado: no cerrarle
    else if (g > 0 && (g < 9 || (guanya > 0.3 && g < 9 + guanya * 2.4 + v * 0.3))) {
      prop.push([od - 2.2, od + 2.2]);
      if (Math.abs(od - d) < 1.95) limit = Math.min(limit, Math.max(0, vo + (g - 5.6) * 0.9));                     // justo delante: no embestirle
    }
  }
  if (lo > hi) return { quiere: d - linia, limit: Math.min(limit, v * 0.94) };                                    // encerrado entre dos: afloja
  const lliure = q => q >= lo - 0.01 && q <= hi + 0.01 && prop.every(([a, b]) => q <= a + 0.01 || q >= b - 0.01), cost = q => Math.abs(q - linia) + Math.abs(q - d) * 0.8;
  const millor = [limita(linia, lo, hi), ...prop.flat()].filter(lliure).sort((a, b) => cost(a) - cost(b))[0];
  return { quiere: (millor ?? limita(linia, lo, hi)) - linia, limit };
}

export class Rival extends Simulacion {
  constructor(aj, pista, info) { super(aj, pista); this.info = info; this.rival = true; }
  get p() { return this.cotxe || super.p; }
  gastaGasolina() {}      // no gastan ni cogen bidones: todos son para el jugador
  cogeBidones() {}
  cogeMonedes() {}

  /** segons = lo que tiene que tardar en toda la carrera; base = coche con el que se calcula su ritmo. */
  prepara({ segons, base, caselles, reaccio, fase }) {
    const p = this.pista;
    Object.assign(this, { casella: caselles, reaccio, fase });
    this.linia = p.trazada.map(d => limita(d * (0.86 + 0.14 * Math.sin(fase * 2.3)) + 0.45 * Math.sin(fase * 5), -p.medio + 1.5, p.medio - 1.5));   // cada uno, su manía
    this.ritme = creaRitme(p, base, this.linia);
    this.k = 1;
    const net = p.abierto ? this.rellotge(p.meta - p.inicio) : this.ritme.total * p.vueltas;
    for (let v = 0; v < 8; v++) {
      const m = Math.max(1, this.k ** 2);
      this.cotxe = { ...base, velocidad: base.velocidad * Math.max(1, this.k) * 1.06, agarre: base.agarre * m * 1.4, aceleracion: base.aceleracion * m * 1.25, frenada: Math.max(base.frenada * m * 1.5, 26), derrape: 4, giro: 2.6, enderezar: 5, choque: 0.3 };
      this.retard = this.arrenca();
      this.k = net / (segons - this.retard);
    }
    this.segons = segons; this.reinicia();
  }

  // Segundos que el ritmo ideal tarda en recorrer «m» metros desde la salida
  rellotge(m) {
    const { c, total } = this.ritme, p = this.pista, mira = s => { const q = s / p.paso, i = limita(Math.floor(q), 0, p.n - 1); return c[i] + (c[i + 1] - c[i]) * limita(q - i, 0, 1); };
    if (p.abierto) return mira(p.inicio + m) - mira(p.inicio);
    const v = Math.floor(m / p.largo); return v * total + mira(m - v * p.largo);
  }
  // Lo que pierde por salir parado, comparado con pasar lanzado por la meta
  arrenca() {
    const p = this.pista, c = this.cotxe, vm = c.velocidad / 3.6; let x = this.casella.s - (p.abierto ? p.inicio : p.largo), v = 0, t = this.reaccio;
    for (; t < 40; t += DT) { const i = p.indice(p.abierto ? p.inicio + x : (x + p.largo) % p.largo); if (v >= this.ritme.v[i] * this.k) break; v += (c.aceleracion * (1 - (v / vm) ** 2) + 0.15) * DT; x += v * DT; }
    return t - this.rellotge(x) / this.k;
  }

  reinicia() {
    super.reinicia();
    if (this.info) Object.assign(this, { espera: this.espera + (this.reaccio || 0), tiempo: this.reaccio || 0, desvio: 0, quiere: 0, limit: Infinity, encallat: 0, rescats: 0, arribada: -1, llumFre: 0 });
  }

  mana(tots) {
    const p = this.pista, L = this.lugar, v = Math.hypot(this.vx, this.vz), acabat = this.estado === 'final';
    if ((this.pasos + this.fase * 2) % 5 === 0) Object.assign(this, esquiva(this, tots, v, this.linia));
    const pas = Math.min(4.2, 0.3 + v * 0.11) * DT; this.desvio += limita(this.quiere - this.desvio, -pas, pas);

    // Velocidad: la de su ritmo, corregida un poco si va adelantado o retrasado según su propio horario
    const i = p.indice(p.abierto ? Math.min(L.s + v * 0.05, p.largo - 1) : (L.s + v * 0.05) % p.largo), tarda = this.recorre > 250 ? this.tiempo - this.retard - this.rellotge(this.recorre) / this.k : 0;
    const e = this.aj.rivals.recupera; let vol = this.ritme.v[i] * this.k * (1 + limita(tarda * 0.02, -2 * e, e) + 0.012 * Math.sin(this.recorre / 210 + this.fase));
    if (acabat) {
      vol *= 0.6;
      if (p.abierto) { const fi = p.largo - 18 - 11 * this.arribada; vol = Math.min(vol, Math.sqrt(Math.max(0, 12 * (fi - L.s)))); this.quiere = (this.arribada % 2 ? -1 : 1) * (p.medio - 1.4) - this.linia[i]; }
    }
    vol = Math.min(vol, this.limit);
    const gas = v < vol ? 1 : 0, freno = v > 0.6 && v > vol + (vol === this.limit ? 0.6 : 1.6) ? 1 : 0;

    // Volante: apunta a un punto de delante y gira justo lo que hace falta
    const lluny = 5 + v * 0.32, j = p.mod(L.i + Math.round(lluny / p.paso)), q = p.punto(j, limita(this.linia[j] + this.desvio, -p.medio + 1, p.medio - 1));
    const a = giraA(Math.atan2(q.x - this.x, q.z - this.z) - (v > 4 ? Math.atan2(this.vx, this.vz) : this.angulo)), c = this.cotxe;
    const maxim = Math.min(c.giro * Math.min(1, Math.max(v, 1) / 7), c.agarre * (0.4 + 0.3 * c.giro) / Math.max(v, 1));
    return { gas, freno, giro: limita(2 * Math.sin(a) * v / lluny / maxim * 1.15, -1, 1) };
  }

  pas(tots) {
    this.pasito(this.mana(tots)); this.avisos.length = 0;
    this.llumFre += ((this.frena ? 1 : 0) - this.llumFre) * 0.06;            // la luz de freno no parpadea
    // Si se queda atascado, vuelve a la pista como con la tecla R
    this.encallat = this.estado === 'corre' && this.kmh < 9 && this.limit > 4 ? this.encallat + DT : 0;
    if (this.encallat > 3) {
      const q = this.pista.enPista(this.lugar.s, 0);
      Object.assign(this, { x: q.x, z: q.z, angulo: q.angulo, vx: Math.sin(q.angulo) * 8, vz: Math.cos(q.angulo) * 8, w: 0, desvio: 0, encallat: 0, fantasma: true, rescats: this.rescats + 1 });
      this.lugar = this.pista.proyecta(q.x, q.z, this.lugar.i); this.guardaAnterior();
    }
  }
}

// ---------- LA CARRERA: el jugador, los siete rivales, los choques entre coches y la clasificación ----------
export class Cursa {
  constructor(aj, pista, sim) {
    Object.assign(this, { aj, pista, sim, numero: 1, arribats: [], sola: false });      // sola: en la final el jugador corre sin nadie
    this.rivals = RIVALS.map(info => new Rival(aj, pista, info)); this.tots = [sim, ...this.rivals];
    sim.casella = casella(pista, 7);
  }

  /** numero = 1 a 4. Calcula el ritmo de cada rival y coloca la parrilla. */
  prepara(numero) {
    this.numero = numero;
    const r = this.aj.rivals, gp = this.pista.gp, n = r.nivell[gp], base = cocheConNiveles(this.aj, { motor: n, ruedas: n, turbo: n, chasis: n }), voltes = this.pista.abierto ? 1 : this.pista.vueltas / r.voltes;
    const a = r.primer[gp][numero - 1] * voltes, b = r.darrer[gp][numero - 1] * voltes;
    ORDRE[numero - 1].forEach((qui, lloc) => this.rivals[PAPERS[gp][qui]].prepara({ segons: a + (b - a) * (lloc / 6) ** r.repartiment, base, caselles: casella(this.pista, GRAELLA.indexOf(lloc)), reaccio: 0.08 + 0.09 * ((qui * 3 + numero) % 4), fase: qui + numero * 7 }));
    this.reinicia();
  }

  reinicia() { this.arribats = []; for (const c of this.tots) { c.reinicia(); c.fantasma = false; } }

  /** Igual que sim.avanza, pero mueve los ocho coches. mandos puede ser un objeto o una función (piloto automático). */
  avanza(tiempo, mandos) {
    const s = this.sim; s.acumulado += Math.min(tiempo, 0.25);
    while (s.acumulado >= DT) { s.acumulado -= DT; this.pas(typeof mandos === 'function' ? mandos() : mandos); }
    return s.acumulado / DT;
  }

  pas(m) {
    this.sim.pasito(m); if (this.sola) return;
    for (const r of this.rivals) r.pas(this.tots);
    this.xocs();
    for (const c of this.tots) if (c.estado === 'final' && !this.arribats.includes(c)) { this.arribats.push(c); c.arribada = this.arribats.length - 1; }
  }

  xocs() {
    const t = this.tots;
    if (this.sim.parado > 0) this.sim.fantasma = true;                  // al volver con la R, nadie choca contigo hasta que hay sitio
    for (const c of t) if (c.fantasma && !(c.parado > 0) && t.every(o => o === c || (o.x - c.x) ** 2 + (o.z - c.z) ** 2 > 24)) c.fantasma = false;
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (!t[i].fantasma && !t[j].fantasma) xoca(t[i], t[j]);
  }

  classificacio() {
    const lloc = c => { const i = this.arribats.indexOf(c); return i < 0 ? 1e6 - c.recorre : i - 1e6; };
    return [...this.tots].sort((a, b) => lloc(a) - lloc(b));
  }
  /** El orden de llegada en números, para guardarlo. */
  get ordre() { return this.classificacio().map(c => c === this.sim ? JO : this.rivals.indexOf(c)); }
  get posicio() { return this.classificacio().indexOf(this.sim) + 1; }
  punts(posicio) { return this.aj.carrera.punts[posicio - 1] || 0; }
}

// Dos rectángulos girados: si se pisan, los separa por el lado más corto y se reparten el golpe
const MIG = [1.95, 0.875];
export function xoca(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 18.3) return false;
  const sa = Math.sin(a.angulo), ca = Math.cos(a.angulo), sb = Math.sin(b.angulo), cb = Math.cos(b.angulo);
  let poc = Infinity, nx = 0, nz = 0;
  for (const [x, z] of [[sa, ca], [ca, -sa], [sb, cb], [cb, -sb]]) {
    const dist = dx * x + dz * z, radis = MIG[0] * (Math.abs(sa * x + ca * z) + Math.abs(sb * x + cb * z)) + MIG[1] * (Math.abs(ca * x - sa * z) + Math.abs(cb * x - sb * z)), pisa = radis - Math.abs(dist);
    if (pisa <= 0) return false;
    if (pisa < poc) { poc = pisa; const g = dist < 0 ? -1 : 1; nx = x * g; nz = z * g; }
  }
  a.x -= nx * poc / 2; a.z -= nz * poc / 2; b.x += nx * poc / 2; b.z += nz * poc / 2;
  const cop = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (cop <= 0) return true;
  const j = cop * 0.575; a.vx -= nx * j; a.vz -= nz * j; b.vx += nx * j; b.vz += nz * j;
  for (const [c, g] of [[a, 1], [b, -1]]) {
    // Un golpe de lado gira un poco el coche; el chasis decide cuánta velocidad se pierde de más
    const s = Math.sin(c.angulo), k = Math.cos(c.angulo), lluny = (dx * s + dz * k) * g / 2, costat = -(nx * k - nz * s) * g * j;
    c.w = limita(c.w + costat * lluny * 0.35, -2.5, 2.5);
    const perd = 1 - Math.min(0.25, cop * c.p.choque * 0.022); c.vx *= perd; c.vz *= perd;
    if (cop > 2 && c.choque < 0.3) c.avisos.push('choque');
    c.choque = Math.max(c.choque, Math.min(1, cop / 12));
  }
  return true;
}
