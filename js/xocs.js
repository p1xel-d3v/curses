// EL SONIDO DE LOS CHOQUES, hecho con código.
// Un golpe de coche son varias cosas a la vez: el impacto grave, la chapa que vibra, la chapa que se arruga y los trozos que caen.
// Cada una se calcula aparte y se suman. De cada choque hay varias tomas distintas, para que dos golpes seguidos no suenen igual.

const SR = 44100, TOMES = 4;
/** El que suena en las carreras. Para cambiarlo, basta con poner aquí otro nombre de la lista. */
export const XOC_TRIAT = 'sec';

// greu: impacto grave · xapa: vibración de la chapa · dura: cuánto tarda en callar · arruga: crujido · trossos: trozos que caen
export const XOCS = {
  sec: { greu: 1.15, xapa: 0.5, dura: 0.55, arruga: 0.3, trossos: 0 },
  xapa: { greu: 0.9, xapa: 1, dura: 1, arruga: 1, trossos: 0.35 },
  trossos: { greu: 1, xapa: 0.85, dura: 0.9, arruga: 1.25, trossos: 1 },
};

const azar = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

// Una pieza que vibra: recibe los golpes (x) y suena a su nota (f) hasta apagarse
function vibra(x, y, f, tau, k) {
  const r = Math.exp(-1 / (tau * SR)), a1 = 2 * r * Math.cos(2 * Math.PI * f / SR), a2 = -r * r, b = k * Math.sin(2 * Math.PI * f / SR); let u = 0, v = 0;
  for (let i = 0; i < x.length; i++) { const w = b * x[i] + a1 * u + a2 * v; v = u; u = w; y[i] += w; }
}
const energia = (d, n = d.length) => { let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; return Math.sqrt(e / n) || 1; };
const suma = (y, x, k) => { for (let i = 0; i < y.length; i++) y[i] += x[i] * k; };

/** Calcula una toma: { cop, trossos }, dos listas de puntos de sonido. */
export function tomaXoc(tipus, llavor) {
  const T = XOCS[tipus], rnd = azar(llavor * 7919 + 13), n = Math.round(SR * 0.95), curt = Math.round(SR * 0.3);
  const impacte = (x, t, a, ms) => { const i0 = Math.round(t * SR), l = Math.round(ms * SR / 1000); for (let i = 0; i < l && i0 + i < x.length; i++) x[i0 + i] += a * (rnd() * 2 - 1) * (1 - i / l); };

  // 1. Impacto grave: un «bum» que baja de tono, con algo de aire
  const greu = new Float32Array(n); let fase = 0, baix = 0, baix2 = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.002) * Math.exp(-t / 0.06); fase += 2 * Math.PI * (44 + 62 * Math.exp(-t / 0.035)) / SR; baix += ((rnd() * 2 - 1) - baix) * 0.055; baix2 += (baix - baix2) * 0.055; greu[i] = Math.sin(fase) * e * 0.8 + baix2 * 7 * Math.exp(-t / 0.035) * Math.min(1, t / 0.001); }

  // 2 y 3. Lo que golpea la chapa: el primer golpe, dos rebotes y muchos crujidos pequeños cada vez más espaciados
  const x = new Float32Array(n), cruix = new Float32Array(n);
  impacte(x, 0, 1, 5); impacte(x, 0.035 + rnd() * 0.03, 0.4, 4); impacte(x, 0.11 + rnd() * 0.06, 0.22, 3);
  for (let t = 0.004; t < 0.42; t += 0.0012 + rnd() * 0.007 * (1 + t * 9)) { const a = (0.15 + rnd() ** 3) * Math.exp(-t / 0.085); impacte(cruix, t, a, 0.4 + rnd() * 1.6); }
  suma(x, cruix, 0.55 * T.arruga);

  // La chapa: muchas notas sin relación entre ellas, para que no parezca una campana. Las agudas se apagan antes
  const xapa = new Float32Array(n);
  for (let j = 0; j < 46; j++) { const f = 135 * (5200 / 135) ** ((j + rnd() * 0.9) / 46); vibra(x, xapa, f, T.dura * (0.014 + 0.05 * Math.sqrt(135 / f)) * (0.7 + rnd() * 0.6), (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd()) * (400 / (400 + f)) ** 0.35); }

  // El crujido, directo: suena a chapa y plástico que se rompen
  let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (cruix[i] - a) * 0.5; b += (a - b) * 0.09; cruix[i] = a - b; }

  const y = new Float32Array(n);
  suma(y, greu, 0.62 * T.greu / energia(greu, curt)); suma(y, xapa, 0.6 * T.xapa / energia(xapa, curt)); suma(y, cruix, 0.42 * T.arruga / energia(cruix, curt));

  // 4. Trozos que caen al asfalto: golpecitos cortos y agudos, cada vez más flojos
  const m = Math.round(SR * 1.3), z = new Float32Array(m), quants = Math.round(9 + rnd() * 6);
  for (let i = 0; i < quants; i++) {
    const t0 = 0.12 + 0.95 * rnd() ** 1.4, vidre = rnd() < 0.45, f0 = vidre ? 2600 + rnd() * 3200 : 650 + rnd() * 1300, força = (0.3 + 0.7 * rnd()) * Math.exp(-t0 * 1.8);
    for (let bot = 0, t = t0; bot < 3; bot++, t += 0.05 + rnd() * 0.05) { const ex = new Float32Array(Math.round(SR * 0.09)), so = new Float32Array(ex.length); impacte(ex, 0, 1, 0.7); for (const r of [1, 1.63, 2.37]) vibra(ex, so, Math.min(9000, f0 * r * (0.97 + rnd() * 0.06)), vidre ? 0.011 : 0.006, 0.5); const i0 = Math.round(t * SR), g = força * 0.5 ** bot / energia(so) * 0.1; for (let q = 0; q < so.length && i0 + q < m; q++) z[i0 + q] += so[q] * g * Math.min(1, (so.length - q) / 400); }
  }

  // Eco muy corto de la barrera y el suelo, y un poco de saturación, como cuando un micro recibe un golpe
  const acaba = (d, k) => { const o = d.slice(); for (const [ms, g] of [[19, 0.22], [37, 0.15], [61, 0.1]]) { const r = Math.round(ms * SR / 1000); let s = 0; for (let i = r; i < d.length; i++) { s += (d[i - r] - s) * 0.25; o[i] += s * g; } } for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k) * Math.min(1, (o.length - i) / 2500); return o; };
  return { cop: acaba(y, 0.34), trossos: acaba(z, 1) };
}

/** Prepara los choques sobre un AudioContext. toca(fuerza de 0 a 1, tipo). */
export function creaXocs(ctx, desti) {
  const fets = {}, aBuffer = d => { const b = new AudioBuffer({ length: d.length, sampleRate: SR }); b.copyToChannel(d, 0); return b; };
  // Se calcula una toma al momento y las demás poco a poco, para no parar el juego
  const fes = (tipus, i) => { const t = tomaXoc(tipus, i + 1); fets[tipus].tomes[i] = { cop: aBuffer(t.cop), trossos: aBuffer(t.trossos) }; if (i + 1 < TOMES) setTimeout(() => fes(tipus, i + 1), 60); };
  const prepara = tipus => { if (!fets[tipus]) { fets[tipus] = { darrer: -1, tomes: [] }; fes(tipus, 0); } return fets[tipus]; };
  function sona(buffer, v, ritme, tall) {
    const s = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ritme }), f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: tall, Q: 0.5 }), g = new GainNode(ctx, { gain: v });
    s.connect(f).connect(g).connect(desti); s.start();
  }
  return {
    prepara,
    toca(k = 0.6, tipus = XOC_TRIAT) {
      const c = prepara(tipus), n = c.tomes.length; let i = Math.floor(Math.random() * n); if (i === c.darrer) i = (i + 1) % n; c.darrer = i;
      const ritme = (1.16 - 0.2 * k) * (0.95 + Math.random() * 0.1);                                  // un golpe fuerte suena más grave…
      sona(c.tomes[i].cop, 0.72 * k ** 0.8, ritme, 700 + 9500 * k ** 1.5);                              // …y también más áspero; uno flojo es un «toc» apagado
      const t = XOCS[tipus].trossos * limita((k - 0.45) / 0.4); if (t > 0.02) sona(c.tomes[(i + 1) % n].trossos, 0.8 * t, 0.94 + Math.random() * 0.12, 9000);      // los trozos, solo si el golpe es fuerte
    },
  };
}
const limita = v => Math.max(0, Math.min(1, v));
