// LA MÚSICA DE LOS MENÚS, hecha con código: garaje, portada, clasificación y podio. En carrera no suena.
// Se escribe compás a compás un poco antes de que toque, así no hay archivos que descargar. Las notas van en números MIDI (69 = la, 440 Hz)
// y el tiempo, en dieciseisavos de compás (de 0 a 15).

const hz = n => 440 * 2 ** ((n - 69) / 12);

// ---------- Instrumentos ----------
function creaBanda(ctx, sortida) {
  const n = Math.round(ctx.sampleRate), blanc = ctx.createBuffer(1, n, ctx.sampleRate), d = blanc.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  // Eco a izquierda y derecha, y una sala pequeña
  const eco = new GainNode(ctx, { gain: 1 }), e1 = new DelayNode(ctx, { maxDelayTime: 1 }), e2 = new DelayNode(ctx, { maxDelayTime: 1 }), torna = new GainNode(ctx, { gain: 0.36 }), fosc = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 }), p1 = new StereoPannerNode(ctx, { pan: -0.6 }), p2 = new StereoPannerNode(ctx, { pan: 0.6 });
  eco.connect(fosc).connect(e1).connect(e2).connect(torna).connect(e1); e1.connect(p1).connect(sortida); e2.connect(p2).connect(sortida);
  const m = Math.round(ctx.sampleRate * 1.5), cua = ctx.createBuffer(2, m, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = cua.getChannelData(c); let a = 0; for (let i = 0; i < m; i++) { a += (Math.random() * 2 - 1 - a) * 0.45; q[i] = a * (1 - i / m) ** 3.2; } }
  const sala = new ConvolverNode(ctx, { buffer: cua }), sg = new GainNode(ctx, { gain: 0.5 }); sala.connect(sg).connect(sortida);

  /** Una nota: una o varias ondas, un filtro que se abre y se cierra, y un volumen con principio y final. */
  function veu(nota, t, dura, v, { ones = ['sawtooth'], desafina = 0, tall = 2000, obre = 1, tanca = 0.2, q = 0.8, puja = 0.005, cau = 0.12, queda = 0.7, pan = 0, aEco = 0, aSala = 0, vibra = 0 } = {}) {
    const f = hz(nota), fi = t + dura, fil = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: tall, Q: q }), g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx, { pan });
    fil.frequency.setValueAtTime(tall * obre, t); fil.frequency.setTargetAtTime(tall, t, tanca);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + puja); g.gain.setTargetAtTime(v * queda, t + puja, 0.12); g.gain.setTargetAtTime(0, Math.max(t + puja, fi), cau / 3);
    let vib; if (vibra) { vib = new GainNode(ctx, { gain: 0 }); vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(vibra, t + 0.45); const o = new OscillatorNode(ctx, { frequency: 5.4 }); o.connect(vib); o.start(t); o.stop(fi + cau); }
    ones.forEach((type, i) => { const o = new OscillatorNode(ctx, { type, frequency: f, detune: ones.length > 1 ? (i / (ones.length - 1) * 2 - 1) * desafina : 0 }); vib?.connect(o.detune); o.connect(fil); o.start(t); o.stop(fi + cau * 1.7); });
    fil.connect(g).connect(p).connect(sortida); if (aEco) { const s = new GainNode(ctx, { gain: aEco }); p.connect(s).connect(eco); } if (aSala) { const s = new GainNode(ctx, { gain: aSala }); p.connect(s).connect(sala); }
  }
  /** Ruido corto: platos, caja y palmas. */
  function renou(t, dura, v, tipus, f, { q = 0.7, pan = 0, aSala = 0 } = {}) {
    const s = new AudioBufferSourceNode(ctx, { buffer: blanc, loop: true }), fil = new BiquadFilterNode(ctx, { type: tipus, frequency: f, Q: q }), g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx, { pan });
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0004, t + dura); s.connect(fil).connect(g).connect(p).connect(sortida); if (aSala) { const a = new GainNode(ctx, { gain: aSala }); p.connect(a).connect(sala); }
    s.start(t, Math.random() * 0.8); s.stop(t + dura + 0.02);
  }
  const copSec = (t, f, fins, dura, v) => { const o = new OscillatorNode(ctx, { frequency: f }), g = new GainNode(ctx, { gain: 0 }); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(fins, t + dura * 0.35); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0004, t + dura); o.connect(g).connect(sortida); o.start(t); o.stop(t + dura + 0.02); };
  /** Piano eléctrico: una onda que hace vibrar a otra. */
  function piano(nota, t, dura, v, pan = 0) {
    const f = hz(nota), o = new OscillatorNode(ctx, { frequency: f }), mo = new OscillatorNode(ctx, { frequency: f }), mg = new GainNode(ctx, { gain: 0 }), g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx, { pan });
    mg.gain.setValueAtTime(f * 1.5 * Math.min(1, v * 8), t); mg.gain.setTargetAtTime(f * 0.25, t, 0.22); mo.connect(mg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.setTargetAtTime(v * 0.3, t + 0.006, 0.55); g.gain.setTargetAtTime(0, t + dura, 0.09);
    o.connect(g).connect(p).connect(sortida); const s = new GainNode(ctx, { gain: 0.35 }); p.connect(s).connect(sala); for (const q of [o, mo]) { q.start(t); q.stop(t + dura + 0.6); }
  }
  return {
    ritme(s) { e1.delayTime.value = e2.delayTime.value = s; }, veu, piano,
    bombo: (t, v = 0.5) => { copSec(t, 135, 46, 0.3, v); renou(t, 0.012, v * 0.25, 'lowpass', 3000); },
    caixa: (t, v = 0.26) => { renou(t, 0.17, v, 'bandpass', 1900, { q: 0.5, aSala: 0.5 }); copSec(t, 230, 165, 0.11, v * 0.8); },
    palmes: (t, v = 0.2) => { for (const q of [0, 0.011, 0.024]) renou(t + q, q === 0.024 ? 0.15 : 0.02, v, 'bandpass', 1500, { q: 1.1, aSala: 0.6 }); },
    plat: (t, v = 0.05, dura = 0.045) => renou(t, dura, v, 'highpass', 7200, { pan: 0.22 }),
  };
}

// ---------- Las canciones: compas(b, i, t, p) escribe el compás i; t(k) da el segundo del dieciseisavo k; p dura uno ----------
const toca = (notes, f) => { for (const n of notes || []) f(...n); };

const COSTA = {      // sintetizadores de los 80
  bpm: 104, compassos: 32,
  baix: [33, 29, 36, 31, 33, 29, 38, 28], acords: [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62], [57, 60, 64], [57, 60, 65], [57, 62, 65], [56, 59, 64]],
  cant: [[[0, 76, 6], [6, 74, 2], [8, 72, 4], [12, 74, 4]], [[0, 72, 10], [12, 69, 4]], [[0, 76, 6], [6, 79, 6], [12, 76, 4]], [[0, 74, 12]], [[0, 76, 6], [6, 79, 2], [8, 81, 6], [14, 79, 2]], [[0, 77, 6], [6, 76, 2], [8, 72, 8]], [[0, 74, 4], [4, 76, 4], [8, 77, 4], [12, 81, 4]], [[0, 80, 8], [8, 71, 6]]],
  compas(b, i, t, p) {
    const c = i % 8, part = i < 4 ? 'entrada' : i < 12 ? 'estrofa' : i < 20 ? 'cant' : i < 24 ? 'calma' : 'cant', ac = this.acords[c], calma = part === 'calma', ple = part === 'cant';
    for (const [k, n] of ac.entries()) b.veu(n, t(0), p * 15.5, 0.042, { ones: ['sawtooth', 'sawtooth', 'sawtooth'], desafina: 11, tall: calma || part === 'entrada' ? 850 : 1250, puja: 0.12, cau: 0.5, queda: 0.9, pan: (k - 1) * 0.5, aSala: 0.5 });
    const alt = [...ac, ac[0] + 12]; for (let k = 0; k < 16; k += calma ? 2 : 1) b.veu(alt[[0, 1, 2, 3, 2, 1, 2, 3][k % 8]] + 12, t(k), p * 0.7, k % 4 ? 0.026 : 0.036, { ones: ['square'], tall: 1500, obre: 2.2, tanca: 0.06, cau: 0.08, pan: k % 2 ? 0.35 : -0.35, aEco: 0.4 });
    if (part !== 'entrada') for (let k = 0; k < 16; k += 2) if (!calma || k === 0) b.veu(this.baix[c] + (k % 4 === 2 ? 12 : 0), t(k), p * (calma ? 14 : 1.5), 0.17, { ones: ['sawtooth', 'square'], tall: 420, obre: 2.6, tanca: 0.07, q: 2, cau: 0.06 });
    if (ple) toca(this.cant[c], (k, n, d) => b.veu(n, t(k), p * d * 0.94, 0.085, { ones: ['sawtooth', 'sawtooth'], desafina: 8, tall: 2300, obre: 1.6, puja: 0.02, cau: 0.18, vibra: 9, aEco: 0.35, aSala: 0.3 }));
    if (calma) toca(this.cant[c], (k, n, d) => b.piano(n, t(k), p * d, 0.075, 0.1));
    if (!calma) { if (part !== 'entrada') { for (const k of [0, 8]) b.bombo(t(k)); if (c % 2) b.bombo(t(10), 0.36); for (const k of [4, 12]) b.caixa(t(k)); if (c === 7) for (const k of [13, 14, 15]) b.caixa(t(k), 0.12 + (k - 13) * 0.05); } for (let k = 2; k < 16; k += 4) { b.plat(t(k), 0.06, 0.09); b.plat(t(k + 1), 0.025); b.plat(t(k - 2), 0.03); } }
    if (calma && i % 4 === 3) for (let k = 8; k < 16; k += 2) b.caixa(t(k), 0.06 + (k - 8) * 0.016);
  },
};

const TALLER = {      // funk, con bajo saltarín y metales
  bpm: 106, compassos: 32, retard: 0.12,
  baix: [[[0, 38, 2], [3, 50, 1], [6, 48, 1], [7, 50, 2], [10, 45, 1], [12, 48, 1], [14, 41, 1]], [[0, 43, 2], [3, 55, 1], [6, 53, 1], [8, 43, 1], [10, 50, 1], [11, 47, 1], [13, 48, 1], [14, 49, 1]]],
  baixB: [46, 48, 50, 38], acordsB: [[58, 62, 65, 69], [60, 64, 67, 72], [57, 62, 65, 69], [57, 62, 65, 69]],
  metalls: [[[0, 74, 3], [4, 77, 2], [7, 76, 1], [8, 74, 6]], [[0, 76, 3], [4, 79, 2], [7, 77, 1], [8, 76, 6]], [[0, 77, 3], [4, 81, 6], [12, 79, 2], [14, 77, 2]], [[0, 74, 10]]],
  compas(b, i, t, p) {
    const B = (i >= 12 && i < 20) || i >= 28, c = i % 4, sol = i >= 20 && i < 24, m = i % 2;
    const ac = B ? this.acordsB[c] : m ? [59, 65, 69] : [60, 65, 69];
    for (const k of B ? [0, 6, 10] : [2, 5, 11, 14]) ac.forEach((n, j) => b.veu(n, t(k), p * (B ? 1.6 : 0.7), k === 5 || k === 14 ? 0.03 : 0.045, { ones: ['square'], tall: 1700, obre: 2.4, tanca: 0.04, q: 2.5, cau: 0.05, pan: 0.3 - j * 0.12, aSala: 0.2 }));
    if (!B) for (const n of ac) b.piano(n, t(0), p * 7, 0.03, -0.35);
    const toc = (k, n, d) => b.veu(n, t(k), p * d * 0.8, 0.2, { ones: ['sawtooth', 'triangle'], tall: 520, obre: 3.6, tanca: 0.05, q: 3, cau: 0.05 });
    if (B) for (const [k, s] of [[0, 0], [3, 0], [6, 12], [8, 0], [11, 7], [14, 12]]) toc(k, this.baixB[c] - (this.baixB[c] > 45 ? 12 : 0) + s, 1.4); else toca(this.baix[m], toc);
    if (B) toca(this.metalls[c], (k, n, d) => { for (const [s, v] of [[0, 0.062], [-12, 0.045]]) b.veu(n + s, t(k), p * d * 0.85, v, { ones: ['sawtooth', 'sawtooth', 'sawtooth'], desafina: 10, tall: 2100, obre: 0.45, tanca: 0.035, puja: 0.018, cau: 0.09, aSala: 0.35, pan: -0.12 }); });
    if (i >= 4) { if (!sol) { for (const k of m ? [0, 6, 10] : [0, 7, 10]) b.bombo(t(k), k ? 0.4 : 0.5); for (const k of [4, 12]) { b.caixa(t(k), 0.24); if (B) b.palmes(t(k), 0.09); } b.caixa(t(15), 0.05); } else for (const k of [4, 12]) b.palmes(t(k)); }
    for (let k = 0; k < 16; k++) b.plat(t(k), k % 4 === 2 ? 0.055 : k % 2 ? 0.022 : 0.036, k === 14 ? 0.16 : 0.04);
  },
};

const CAPVESPRE = {      // tranquila, con piano eléctrico
  bpm: 84, compassos: 32, retard: 0.2,
  baix: [41, 40, 38, 36, 41, 43, 45, 45], acords: [[57, 60, 64, 67], [55, 59, 62, 67], [57, 60, 65, 69], [55, 59, 64, 67], [57, 60, 64, 69], [59, 62, 65, 69], [60, 64, 67, 71], [57, 60, 64, 67]],
  cant: [[[4, 76, 2], [6, 79, 2], [8, 81, 6]], [[0, 79, 4], [6, 76, 2], [8, 74, 7]], [[4, 72, 2], [6, 74, 2], [8, 77, 4], [12, 76, 4]], [[0, 74, 3], [4, 71, 3], [8, 67, 7]], [[0, 81, 4], [4, 79, 4], [8, 76, 7]], [[0, 74, 4], [6, 77, 2], [8, 79, 7]], [[0, 76, 12]], [[8, 72, 2], [10, 74, 2], [12, 76, 4]]],
  compas(b, i, t, p) {
    const c = i % 8, ac = this.acords[c], cant = (i >= 8 && i < 16) || i >= 24, buit = i >= 16 && i < 20;
    ac.forEach((n, j) => { b.piano(n, t(0) + j * 0.012, p * 9, 0.062, (j - 1.5) * 0.25); if (!buit) b.piano(n, t(10) + j * 0.008, p * 4, 0.036, (j - 1.5) * 0.25); });
    for (const n of ac.slice(1, 3)) b.veu(n + 12, t(0), p * 15, 0.014, { ones: ['sawtooth', 'sawtooth'], desafina: 9, tall: 900, puja: 0.5, cau: 0.8, queda: 1, aSala: 0.6 });
    for (const [k, s, d] of buit ? [[0, 0, 14]] : [[0, 0, 5], [6, 0, 1.6], [10, 7, 3], [14, 12, 1.4]]) b.veu(this.baix[c] + s, t(k), p * d, 0.2, { ones: ['triangle', 'sawtooth'], tall: 300, obre: 1.8, tanca: 0.08, cau: 0.1 });
    if (cant) toca(this.cant[c], (k, n, d) => b.veu(n, t(k), p * d * 0.9, 0.085, { ones: ['triangle', 'square'], desafina: 4, tall: 1500, obre: 1.7, puja: 0.012, cau: 0.25, queda: 0.55, vibra: 7, aEco: 0.4, aSala: 0.35, pan: 0.1 }));
    if (i >= 4 && !buit) { for (const k of [0, 7, 10]) b.bombo(t(k), k === 7 ? 0.24 : 0.42); for (const k of [4, 12]) b.caixa(t(k), 0.15); }
    for (let k = 0; k < 16; k += 2) if (!buit || k % 4 === 2) b.plat(t(k), k % 4 ? 0.036 : 0.02);
  },
};

const PODI = {      // alegre; la fanfarria acaba en la mayor y esto empieza en re, que es donde pide ir
  bpm: 118, compassos: 16,
  baix: [38, 33, 35, 31, 38, 33, 31, 33], acords: [[57, 62, 66], [57, 61, 64], [59, 62, 66], [59, 62, 67], [57, 62, 66], [57, 61, 64], [59, 62, 67], [57, 61, 64]],
  cant: [[[0, 74, 3], [3, 76, 1], [4, 78, 4], [8, 81, 8]], [[0, 81, 4], [4, 79, 2], [6, 78, 2], [8, 76, 8]], [[0, 78, 4], [4, 76, 2], [6, 74, 2], [8, 71, 4], [12, 74, 4]], [[0, 74, 4], [4, 76, 2], [6, 78, 2], [8, 79, 8]], [[0, 74, 3], [3, 76, 1], [4, 78, 4], [8, 81, 8]], [[0, 81, 4], [4, 83, 2], [6, 81, 2], [8, 76, 8]], [[0, 83, 4], [4, 81, 2], [6, 79, 2], [8, 78, 4], [12, 76, 4]], [[0, 76, 6], [6, 73, 2], [8, 76, 7]]],
  compas(b, i, t, p) {
    const c = i % 8, ac = this.acords[c], segona = i >= 8;
    ac.forEach((n, j) => { b.veu(n, t(0), p * 15, 0.032, { ones: ['sawtooth', 'sawtooth', 'sawtooth'], desafina: 10, tall: 1500, puja: 0.06, cau: 0.3, queda: 0.9, pan: (j - 1) * 0.5, aSala: 0.4 }); for (const k of [2, 6, 10, 14]) b.veu(n + 12, t(k), p, 0.026, { ones: ['square'], tall: 1900, obre: 1.8, tanca: 0.05, cau: 0.07, pan: (1 - j) * 0.4, aSala: 0.2 }); });
    for (let k = 0; k < 16; k += 2) b.veu(this.baix[c] + (k % 8 === 6 ? 12 : 0), t(k), p * 1.5, 0.17, { ones: ['sawtooth', 'square'], tall: 480, obre: 2.4, tanca: 0.06, cau: 0.05 });
    toca(this.cant[c], (k, n, d) => { for (const [s, v] of segona ? [[0, 0.07], [-12, 0.05]] : [[0, 0.075]]) b.veu(n + s, t(k), p * d * 0.9, v, { ones: ['sawtooth', 'sawtooth'], desafina: 8, tall: 2500, obre: 0.6, tanca: 0.04, puja: 0.02, cau: 0.14, vibra: 6, aSala: 0.4, aEco: 0.18 }); });
    for (const k of [0, 4, 8, 12]) b.bombo(t(k), 0.44); for (const k of [4, 12]) { b.caixa(t(k), 0.22); if (segona) b.palmes(t(k), 0.12); } if (c === 7) for (const k of [13, 14, 15]) b.caixa(t(k), 0.14);
    for (let k = 0; k < 16; k += 2) b.plat(t(k), k % 4 ? 0.055 : 0.028, k % 4 ? 0.09 : 0.04);
  },
};

/** Las tres opciones para los menús. La elegida se pone en ajustes.js (musica.estil). */
export const ESTILS = [['costa', 'Sintetizadores de los 80'], ['taller', 'Funk con metales'], ['capvespre', 'Tranquila, con piano eléctrico']];
const IGUALA = { costa: 0.85, taller: 1.15, capvespre: 1, podi: 0.85 };      // para que todas suenen igual de fuertes (medido)
const TEMES = { costa: COSTA, taller: TALLER, capvespre: CAPVESPRE, podi: PODI };

/** Escribe los compases de una canción sobre cualquier AudioContext. Devuelve lo que dura uno. */
function escriu(banda, tema, i, t0) { const p = 60 / tema.bpm / 4, r = (tema.retard || 0) * p; tema.compas(banda, i % tema.compassos, k => t0 + k * p + (k % 2 ? r : 0), p); return p * 16; }

/** El reproductor. pon(nombre o null, volumen, espera) se puede llamar en cada imagen: solo hace algo si cambia la canción o toca escribir otro compás. */
export function creaMusica(ctx, desti) {
  let ara = null;
  function atura(tau) { if (!ara) return; const { surt } = ara; ara = null; surt.gain.cancelScheduledValues(ctx.currentTime); surt.gain.setTargetAtTime(0, ctx.currentTime, tau); setTimeout(() => surt.disconnect(), tau * 8000 + 200); }
  return {
    get nom() { return ara?.nom || null; }, get compas() { return ara ? ara.i : 0; },
    pon(nom, volum = 0.5, espera = 0) {
      if (nom !== (ara?.nom || null)) {
        atura(0.18); if (!nom) return;
        const surt = new GainNode(ctx, { gain: volum * IGUALA[nom] }), banda = creaBanda(ctx, surt), tema = TEMES[nom]; surt.connect(desti); banda.ritme(60 / tema.bpm * 0.75);
        ara = { nom, tema, surt, banda, i: 0, t: ctx.currentTime + 0.12 + espera };
      }
      if (!ara || ctx.state !== 'running') return;
      if (ara.t < ctx.currentTime) ara.t = ctx.currentTime + 0.08;      // el ordenador se ha quedado parado un momento: sigue desde aquí
      while (ara.t < ctx.currentTime + 1.3) ara.t += escriu(ara.banda, ara.tema, ara.i++, ara.t);
    },
  };
}

/** Una canción entera en una imagen de sonido, para medirla en las pruebas. */
export async function gravaTema(nom, compassos = TEMES[nom].compassos, desde = 0, sr = 32000) {
  const tema = TEMES[nom], dura = 240 / tema.bpm * compassos, ctx = new OfflineAudioContext(2, Math.ceil(sr * dura), sr), banda = creaBanda(ctx, ctx.destination); banda.ritme(60 / tema.bpm * 0.75);
  let t = 0; for (let i = 0; i < compassos; i++) t += escriu(banda, tema, desde + i, t); return ctx.startRendering();
}
