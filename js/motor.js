// EL SONIDO DEL MOTOR, hecho con código. No usa ninguna grabación.
// Un motor de cuatro cilindros da dos explosiones por vuelta. Aquí se calcula cada explosión, se le añade
// el eco del tubo de escape y se guarda un trocito que se repite sin que se note la unión.
// Hay siete trocitos, de ralentí a tope. Al conducir se mezclan los dos más cercanos a las vueltas que lleva.

const SR = 32000;                                              // puntos de sonido por segundo: de sobra para un motor
export const CAPES = [900, 1500, 2300, 3300, 4500, 5900, 7400]; // vueltas por minuto de cada trocito

const azar = llavor => () => { llavor = (llavor * 1664525 + 1013904223) >>> 0; return llavor / 4294967296; };   // siempre sale igual

// Filtro que deja pasar una nota y la hace resonar, como un tubo
function ressona(x, f, q, k, y) {
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const n = x.length;
  for (let volta = 0; volta < 2; volta++) for (let i = 0; i < n; i++) {   // dos vueltas: la segunda empieza donde acaba la primera, y así no hay salto al repetir
    const v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    if (volta) y[i] += v * k;
  }
}

/** Un trocito del motor a unas vueltas fijas. */
export function capaMotor(rpm, llavor = 7) {
  const rnd = azar(llavor + rpm), T = 120 / rpm, cicles = Math.max(8, Math.round(1.4 / T)), n = Math.round(cicles * T * SR), x = new Float32Array(n), y = new Float32Array(n);
  const forca = [1, 0.84, 0.95, 0.78], desfase = [0, 0.011, -0.008, 0.006];      // cada cilindro es un poco distinto: de ahí sale el ronroneo
  const alt = Math.min(1, rpm / 7400);
  for (let c = 0; c < cicles; c++) for (let j = 0; j < 4; j++) {
    const t0 = (c + j / 4 + desfase[j] + (rnd() - 0.5) * 0.008) * T * SR, a = forca[j] * (0.9 + rnd() * 0.2), cau = SR * (0.0009 + 0.0018 * (1 - alt)), llarg = Math.min(n, Math.round(cau * 7));
    for (let i = 0; i < llarg; i++) { const e = Math.min(1, i / (SR * 0.0002)) * Math.exp(-i / cau); x[((Math.round(t0) + i) % n + n) % n] += a * e * (1 + (rnd() - 0.5) * 0.7); }
  }
  let mig = 0; for (const v of x) mig += v / n; for (let i = 0; i < n; i++) x[i] -= mig;
  for (const [f, q, k] of [[88, 1.6, 1.5], [170, 2.2, 1.5], [310, 3, 1.2], [540, 3.5, 0.85], [930, 4, 0.5 + 0.3 * alt], [1650, 4, 0.25 + 0.35 * alt], [2900, 3, 0.1 + 0.25 * alt]]) ressona(x, f, q, k, y);
  let s = 0; for (const v of y) s += v * v; const g = 0.42 / Math.sqrt(s / n);
  for (let i = 0; i < n; i++) y[i] = Math.tanh(y[i] * g) * 0.7;
  return { rpm, dades: y, sr: SR };
}

const aBuffer = c => { const b = new AudioBuffer({ length: c.dades.length, sampleRate: c.sr }); b.copyToChannel(c.dades, 0); return b; };
let capes = null;
export const capesMotor = () => capes ??= CAPES.map(r => ({ rpm: r, buffer: aBuffer(capaMotor(r)) }));

/** Pone en marcha un motor con sus trocitos: los de código o los de una grabación ([{ rpm, buffer }]). */
export function creaMotor(ctx, sortida, trossos = capesMotor()) {
  const entra = new GainNode(ctx, { gain: 1 }), duresa = new WaveShaperNode(ctx, { curve: corba(2.2) }), tapa = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 0.6 }), cos = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 160, gain: 3 }), vol = new GainNode(ctx, { gain: 0 });
  entra.connect(duresa).connect(cos).connect(tapa).connect(vol).connect(sortida);
  const veus = trossos.map(({ rpm, buffer }) => { const font = new AudioBufferSourceNode(ctx, { buffer, loop: true }), g = new GainNode(ctx, { gain: 0 }); font.connect(g).connect(entra); font.start(0, Math.random() * buffer.duration * 0.5); return { rpm, font, g }; });
  let nivell = -1;
  return {
    vol,
    /** rpm: vueltas; gas: 0 a 1; k: volumen; millora: nivel del motor (0 a 10), que lo hace más ronco y abierto. */
    pon(rpm, gas, k = 1, millora = 0, t = ctx.currentTime) {
      for (let i = 0; i < veus.length; i++) {
        const v = veus[i], a = veus[i - 1]?.rpm, b = veus[i + 1]?.rpm; let m = 0;
        if (rpm <= v.rpm) m = a ? (rpm - a) / (v.rpm - a) : 1; else m = b ? (b - rpm) / (b - v.rpm) : 1;
        v.g.gain.setTargetAtTime(Math.sin(Math.max(0, Math.min(1, m)) * Math.PI / 2), t, 0.02);
        v.font.playbackRate.setTargetAtTime(Math.max(0.3, Math.min(3.5, rpm / v.rpm)), t, 0.015);
      }
      if (millora !== nivell) { nivell = millora; duresa.curve = corba(1.8 + millora * 0.22); cos.gain.value = 2 + millora * 0.45; }
      const alt = Math.min(1, rpm / 7400);
      tapa.frequency.setTargetAtTime(420 + 500 * alt + gas * (1300 + 2600 * alt + millora * 190), t, 0.05);
      vol.gain.setTargetAtTime(k * (1 - millora * 0.025) * (0.34 + 0.2 * alt + gas * 0.36), t, 0.04);
    },
    atura() { veus.forEach(v => v.font.stop()); vol.disconnect(); },
  };
}
function corba(d) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = Math.tanh((i / (n - 1) * 2 - 1) * d) / Math.tanh(d); return c; }
