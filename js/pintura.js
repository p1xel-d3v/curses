// LA PINTURA: dibuja en una sola imagen el color, las zonas, las rayas, los logos y el número. Esa imagen envuelve el coche.
// Se pueden poner varias capas a la vez y cada una tiene su color. Los nombres salen en el juego: van en catalán.

// El número y los logos con texto se pintan una sola vez: hay que esperar a que la letra esté cargada (4 segundos como mucho)
export const LLETRA = 'DINish, Bahnschrift, "Arial Narrow", sans-serif';
await Promise.race([document.fonts.load('700 20px DINish', 'A7').catch(() => {}), new Promise(f => setTimeout(f, 4000))]);

const ATLAS = 4.7;   // metros que cubre la imagen (igual que en blender/base.py)

// Un diseño: capes = { nombre de la capa: color }. Los logos: { tipus, color } o null.
export const DISENO = { color: '#f2f0ea', acabado: 'brillant', capes: {}, logoCapo: null, logoCostat: null, numero: '', llantas: '#c9ccd0' };
export const PALETA = ['#f2f0ea', '#9aa0a6', '#25282d', '#d8322a', '#8c1d2b', '#e8791a', '#f5c518', '#7ab51d', '#1f5c3a', '#22b5b0', '#2f7fc8', '#1d3a8a', '#6b3fa0', '#e85a9b', '#6b4a2f', '#c9a227'];
export const NOMS_PALETA = ['Blanc', 'Gris', 'Negre', 'Vermell', 'Granat', 'Taronja', 'Groc', 'Verd clar', 'Verd fosc', 'Turquesa', 'Blau cel', 'Blau fosc', 'Lila', 'Rosa', 'Marró', 'Daurat'];
export const ACABATS = { brillant: 'Brillant', mat: 'Mat', metal: 'Metal·litzat' };

// ---------- Zonas y rayas, en el orden en que se pintan. c = pincel; medidas en metros; u = hacia delante ----------
export const CAPES = {
  baix: { nom: 'Part de baix', zona: true, pinta: p => p.costats(c => c.fillRect(-2.1, 0, 4.2, 0.642)) },
  sostre: { nom: 'Sostre', zona: true, pinta: p => p.dalt(c => c.fillRect(-1.47, -0.8, 1.74, 1.6)) },
  capo: { nom: 'Capó', zona: true, pinta: p => p.dalt(c => poligon(c, [[0.86, -0.735], [1.76, -0.69], [1.76, 0.69], [0.86, 0.735]])) },
  centrals: { nom: 'Dues ratlles', pinta: p => p.dalt(c => { c.fillRect(-2.1, -0.27, 4.2, 0.19); c.fillRect(-2.1, 0.08, 4.2, 0.19); }) },
  fina: { nom: 'Ratlla fina', pinta: p => p.dalt(c => c.fillRect(-2.1, -0.045, 4.2, 0.09)) },
  quadres: { nom: 'Quadres', pinta: p => p.costats(c => { for (let i = 0; i < 26; i++) c.fillRect(-0.72 + i * 0.055, 0.29 + (i % 2) * 0.055, 0.055, 0.055); }) },
  laterals: { nom: 'Ratlla lateral', pinta: p => p.costats(c => c.fillRect(-2.1, 0.665, 4.2, 0.055)) },
  rally: { nom: 'Diagonals', pinta: p => p.costats(c => { for (const [a, b] of [[-0.66, 0.20], [-0.96, 0.09]]) poligon(c, [[a, 0.2], [a + b, 0.2], [a + b - 0.42, 1.4], [a - 0.42, 1.4]]); }) },
};

// ---------- Logos inventados. Se dibujan en un cuadro de -1 a 1 (y hacia abajo) ----------
const TAU = Math.PI * 2;
const poligon = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
const cercle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const buida = (c, f) => { c.globalCompositeOperation = 'destination-out'; f(); c.globalCompositeOperation = 'source-over'; };
const linia = (c, g, f) => { c.lineWidth = g; c.lineCap = c.lineJoin = 'round'; c.beginPath(); f(); c.stroke(); };
const lletres = t => c => {
  c.font = `italic 700 1px ${LLETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const k = 2 / c.measureText(t).width; c.save(); c.scale(k, k); c.fillText(t, 0, 0.04); c.restore();
};
export const LOGOS = {
  llamp: { nom: 'Llamp', pinta: c => poligon(c, [[0.25, -1], [-0.62, 0.14], [-0.08, 0.14], [-0.3, 1], [0.62, -0.26], [0.06, -0.26]]) },
  estrella: { nom: 'Estrella', pinta: c => poligon(c, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.42 : 1, a = i * TAU / 10; return [Math.sin(a) * r, 0.08 - Math.cos(a) * r]; })) },
  flama: { nom: 'Flama', pinta: c => {
    c.beginPath(); c.moveTo(0.05, -1); c.bezierCurveTo(0.2, -0.5, 0.78, -0.2, 0.7, 0.35); c.bezierCurveTo(0.64, 0.8, 0.3, 1, 0, 1); c.bezierCurveTo(-0.4, 1, -0.72, 0.72, -0.7, 0.3); c.bezierCurveTo(-0.68, 0, -0.45, -0.15, -0.42, -0.45); c.bezierCurveTo(-0.2, -0.3, -0.16, -0.15, -0.14, 0); c.bezierCurveTo(0.05, -0.25, 0.12, -0.6, 0.05, -1); c.fill();
    buida(c, () => { c.beginPath(); c.moveTo(0.1, 0.1); c.bezierCurveTo(0.2, 0.35, 0.4, 0.45, 0.32, 0.68); c.bezierCurveTo(0.2, 0.9, -0.2, 0.9, -0.3, 0.68); c.bezierCurveTo(-0.38, 0.45, -0.05, 0.4, 0.1, 0.1); c.fill(); });
  } },
  sol: { nom: 'Sol', pinta: c => { cercle(c, 0, 0, 0.5); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r = i % 2 ? 0.82 : 1; poligon(c, [[Math.cos(a - 0.17) * 0.6, Math.sin(a - 0.17) * 0.6], [Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a + 0.17) * 0.6, Math.sin(a + 0.17) * 0.6]]); } } },
  drago: { nom: 'Dragó', pinta: c => {      // el dragonet de les parets
    linia(c, 0.30, () => { c.moveTo(0.05, -0.5); c.bezierCurveTo(-0.15, -0.2, 0.2, 0.05, 0.02, 0.32); });
    linia(c, 0.15, () => { c.moveTo(0.02, 0.32); c.bezierCurveTo(-0.15, 0.6, 0.2, 0.7, 0.32, 0.5); c.bezierCurveTo(0.42, 0.3, 0.2, 0.28, 0.2, 0.42); });
    c.beginPath(); c.ellipse(0.1, -0.74, 0.2, 0.26, 0.2, 0, TAU); c.fill();
    for (const [x, y, a, b, d, e] of [[0.05, -0.38, 0.45, -0.3, 0.62, -0.62], [-0.05, -0.36, -0.42, -0.36, -0.56, -0.08], [0.1, 0.16, 0.45, 0.12, 0.6, -0.12], [0, 0.18, -0.36, 0.2, -0.5, 0.5]]) {
      linia(c, 0.12, () => { c.moveTo(x, y); c.lineTo(a, b); c.lineTo(d, e); });
      for (const g of [-0.7, 0, 0.7]) { const k = Math.atan2(e - b, d - a) + g; linia(c, 0.06, () => { c.moveTo(d, e); c.lineTo(d + Math.cos(k) * 0.17, e + Math.sin(k) * 0.17); }); }
    }
  } },
  moli: { nom: 'Molí', pinta: c => {
    poligon(c, [[-0.3, 1], [-0.2, -0.1], [0.2, -0.1], [0.3, 1]]);
    buida(c, () => { cercle(c, 0, -0.18, 0.2); c.fillRect(-0.09, 0.66, 0.18, 0.36); });
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.26, q = (r, d) => [Math.cos(a + d) * r, -0.18 + Math.sin(a + d) * r]; poligon(c, [q(0.1, 0), q(0.8, -0.02), q(0.8, 0.3), q(0.28, 0.42)]); }
    cercle(c, 0, -0.18, 0.12);
  } },
  ensaimada: { nom: 'Ensaïmada', pinta: c => linia(c, 0.25, () => { for (let i = 0; i <= 130; i++) { const t = i / 130, a = t * TAU * 2.55, r = 0.06 + t * 0.8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }) },
  calavera: { nom: 'Calavera', pinta: c => {
    c.beginPath(); c.ellipse(0, -0.2, 0.74, 0.7, 0, 0, TAU); c.fill(); c.beginPath(); c.roundRect(-0.4, 0.2, 0.8, 0.68, 0.12); c.fill();
    buida(c, () => { cercle(c, -0.3, -0.12, 0.2); cercle(c, 0.3, -0.12, 0.2); poligon(c, [[0, 0.12], [-0.1, 0.34], [0.1, 0.34]]); for (const x of [-0.2, 0, 0.2]) c.fillRect(x - 0.025, 0.56, 0.05, 0.34); });
  } },
  atota: { nom: '«A TOTA!»', ample: true, pinta: lletres('A TOTA!') },
  tramuntana: { nom: '«TRAMUNTANA»', ample: true, pinta: lletres('TRAMUNTANA') },
};

// ---------- Dibujar ----------
let capa = null;     // hoja transparente para rayas y logos, compartida por todos los coches
export function dibujaPintura(lienzo, diseno, tomaEnElCapo = false) {
  const d = { ...DISENO, ...diseno }, W = lienzo.width, px = W / ATLAS, c = lienzo.getContext('2d');
  // Los lados se dibujan dos veces (izquierdo y derecho) y lo de arriba una, visto desde el techo
  const pincel = c => ({
    costats(f) { for (const izq of [true, false]) { c.setTransform(izq ? -px : px, 0, 0, px, 2.1 * px, izq ? 0 : 1.4 * px); f(c); } },
    dalt(f) { c.setTransform(-px, 0, 0, px, 2.1 * px, 3.75 * px); f(c); },
  });
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = d.color; c.fillRect(0, 0, W, W);
  for (const k in CAPES) if (CAPES[k].zona && d.capes[k]) { c.fillStyle = d.capes[k]; CAPES[k].pinta(pincel(c)); }

  // Sitios fijos: así nunca se mezclan. En los lados la altura crece hacia abajo en la imagen, por eso se da la vuelta
  const puerta = [[px, 0, 0, -px, 2.0 * px, 0.595 * px], [px, 0, 0, -px, 2.2 * px, 1.995 * px]];
  const pilar = [[px, 0, 0, -px, (2.1 + 1.47) * px, 1.035 * px], [px, 0, 0, -px, (2.1 - 1.47) * px, 2.435 * px]];
  const techo = [0, -px, px, 0, 2.58 * px, 3.75 * px];                               // se lee desde detrás
  const capo = [0, px, -px, 0, (2.1 - (tomaEnElCapo ? 1.60 : 1.32)) * px, 3.75 * px]; // se lee desde delante; con toma de aire baja hacia el morro
  const hayNumero = d.numero !== '' && d.numero != null;

  if (!capa || capa.width !== W) { capa = document.createElement('canvas'); capa.width = capa.height = W; }
  const r = capa.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, W, W);
  for (const k in CAPES) if (!CAPES[k].zona && d.capes[k]) { r.fillStyle = d.capes[k]; CAPES[k].pinta(pincel(r)); }

  // Las rayas dejan un hueco alrededor del número y de los logos
  const hueco = (t, x, y) => buida(r, () => { r.setTransform(...t); r.beginPath(); r.ellipse(0, 0, x, y, 0, 0, TAU); r.fill(); });
  if (hayNumero) { puerta.forEach(t => hueco(t, 0.23, 0.23)); hueco(techo, 0.41, 0.41); }
  const logo = (l, t, radio, ancho) => {
    const g = l && LOGOS[l.tipus]; if (!g) return;
    const k = g.ample ? ancho : radio;
    hueco(t, k * 1.18, g.ample ? Math.max(0.07, k * 0.32) : k * 1.18);
    // El logo se dibuja aparte: sus propios huecos no deben borrar las rayas de alrededor
    const s = Math.ceil(k * 2.3 * px), h = document.createElement('canvas'); h.width = h.height = s;
    const q = h.getContext('2d'); q.setTransform(k * px, 0, 0, k * px, s / 2, s / 2); q.fillStyle = q.strokeStyle = l.color; g.pinta(q);
    r.setTransform(...t); r.drawImage(h, -s / 2 / px, -s / 2 / px, s / px, s / px);
  };
  logo(d.logoCapo, capo, tomaEnElCapo ? 0.13 : 0.31, tomaEnElCapo ? 0.42 : 0.44);
  pilar.forEach(t => logo(d.logoCostat, t, 0.115, 0.135));
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(capa, 0, 0);

  if (hayNumero) for (const [t, m] of [[puerta[0], 0.20], [puerta[1], 0.20], [techo, 0.36]]) {
    c.setTransform(...t); c.fillStyle = '#f7f6f1'; cercle(c, 0, 0, m);
    c.fillStyle = '#14161a'; c.font = `700 ${m * 1.25}px ${LLETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(d.numero), 0, m * 0.06);
  }
}

/** Un diseño completo y correcto a partir de cualquier cosa guardada: lo que falte o esté mal se cambia por lo de serie. */
export function netejaDisseny(d) {
  const b = d && typeof d === 'object' ? d : {}, color = (v, x = null) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : x;
  const logo = l => l && typeof l === 'object' && Object.hasOwn(LOGOS, l.tipus) && color(l.color) ? { tipus: l.tipus, color: color(l.color) } : null, capes = {};
  for (const k in CAPES) if (color(b.capes?.[k])) capes[k] = color(b.capes[k]);
  return { color: color(b.color, DISENO.color), acabado: Object.hasOwn(ACABATS, b.acabado) ? b.acabado : DISENO.acabado, capes, logoCapo: logo(b.logoCapo), logoCostat: logo(b.logoCostat), numero: /^\d{1,2}$/.test(String(b.numero ?? '')) ? String(b.numero) : '', llantas: color(b.llantas, DISENO.llantas) };
}

// ---------- Un diseño al azar, con colores que combinan ----------
const COMBINACIONS = [
  ['#f2f0ea', '#1d3a8a', '#d8322a'], ['#f2f0ea', '#d8322a', '#25282d'], ['#d8322a', '#f2f0ea', '#25282d'], ['#1d3a8a', '#f5c518', '#f2f0ea'], ['#f5c518', '#25282d', '#d8322a'],
  ['#1f5c3a', '#c9a227', '#f2f0ea'], ['#25282d', '#e8791a', '#f2f0ea'], ['#22b5b0', '#e8791a', '#f2f0ea'], ['#6b3fa0', '#7ab51d', '#f2f0ea'], ['#e85a9b', '#25282d', '#f2f0ea'], ['#2f7fc8', '#f2f0ea', '#e8791a'], ['#9aa0a6', '#d8322a', '#25282d'],
];
export function disenoAlAzar(numero = '') {
  const de = l => l[Math.floor(Math.random() * l.length)], si = p => Math.random() < p, [base, a, b] = de(COMBINACIONS), capes = {};
  if (si(0.45)) capes.baix = a;
  if (si(0.35)) capes.sostre = capes.baix ? b : a;
  if (si(0.25)) capes.capo = capes.sostre || a;
  const libre = capes.capo === b ? a : b;
  if (si(0.55)) capes[de(['centrals', 'fina'])] = capes.capo || capes.sostre ? (capes.capo === base ? a : base) : libre;
  if (si(0.4)) capes.rally = capes.baix ? b : a;
  if (si(0.45)) capes.laterals = b;
  if (si(0.3)) capes.quadres = capes.baix ? base : b;
  const emblemas = Object.keys(LOGOS), petits = emblemas.filter(k => !LOGOS[k].ample), fondoCapo = capes.capo || base;
  return {
    color: base, acabado: de(['brillant', 'brillant', 'mat', 'metal']), capes, numero,
    logoCapo: si(0.75) ? { tipus: de(emblemas), color: fondoCapo === a ? b : a } : null, logoCostat: si(0.6) ? { tipus: de(petits), color: a } : null,
    llantas: de(['#c9ccd0', a, b, '#25282d', '#c9a227']),
  };
}
