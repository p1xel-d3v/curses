// EL SONIDO DEL JUEGO, hecho con código: motor, neumáticos, golpes, monedas, avisos y ambiente de cada circuito.
// Solo escucha la simulación, no la cambia. El motor está en motor.js.
import { creaMotor, capaMotor } from './motor.js';
import { creaMarxes } from './marcadors.js';
import { creaXocs, XOC_TRIAT } from './xocs.js';
import { creaMusica } from './musica.js';

const limita = (v, a, b) => Math.max(a, Math.min(b, v));
export const VOLUMS = [['0', 'Sense so', 0], ['1', 'Fluix', 0.35], ['2', 'Normal', 0.7], ['3', 'Fort', 1]];

// ---------- Ruidos de base: se calculan una vez y luego se filtran para hacer lluvia, viento, ruedas, mar… ----------
function soroll(ctx, segons, tipus) {
  const n = Math.round(ctx.sampleRate * segons), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let a = 0, c = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (tipus === 'greu') { a += (w - a) * 0.02; d[i] = a * 7; } else if (tipus === 'gotes') { c *= 0.985; if (Math.random() < 0.0009) c = Math.random(); d[i] = w * (0.25 + c); } else d[i] = w; }
  const m = Math.min(4000, n >> 2); for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * Math.sqrt(k) + d[n - m + i] * Math.sqrt(1 - k); }   // el final se funde con el principio
  const r = ctx.createBuffer(1, n - m, ctx.sampleRate); r.copyToChannel(d.subarray(0, n - m), 0); return r;
}

/** Todos los sonidos sueltos y continuos, sobre un AudioContext. Sirve para el juego y para la página sons.html. */
export function creaTaula(ctx) {
  const mestre = new GainNode(ctx, { gain: 0.7 }), limit = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 8, ratio: 8, attack: 0.004, release: 0.18 }), cursa = new GainNode(ctx, { gain: 1 }), menu = new GainNode(ctx, { gain: 1.8 }), avisos = new GainNode(ctx, { gain: 1.9 }); avisos.connect(cursa);      // avisos: cosas que pasan; tienen que oírse por encima del motor
  cursa.connect(mestre); menu.connect(mestre); mestre.connect(limit).connect(ctx.destination);
  const R = { blanc: soroll(ctx, 3, 'blanc'), greu: soroll(ctx, 5, 'greu'), gotes: soroll(ctx, 4, 'gotes') };

  /** Un ruido continuo que empieza callado. pon(volumen, frecuencia) lo cambia sin saltos. */
  function continu(tipus, filtre, f, q = 0.7, desti = cursa, pan = 0) {
    const font = new AudioBufferSourceNode(ctx, { buffer: R[tipus], loop: true }), fil = new BiquadFilterNode(ctx, { type: filtre, frequency: f, Q: q }), g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx, { pan });
    font.connect(fil).connect(g).connect(p).connect(desti); font.start(0, Math.random() * 2);
    return { pon(v, freq, tau = 0.06) { g.gain.setTargetAtTime(v, ctx.currentTime, tau); if (freq) fil.frequency.setTargetAtTime(freq, ctx.currentTime, tau); } };
  }
  /** Una nota corta que se apaga sola. */
  function nota(f, dura, v, { quan = 0, forma = 'sine', fins = f, desti = avisos } = {}) {
    const t = ctx.currentTime + quan, o = new OscillatorNode(ctx, { type: forma, frequency: f }), g = new GainNode(ctx, { gain: 0 });
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, fins), t + dura); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + dura);
    o.connect(g).connect(desti); o.start(t); o.stop(t + dura + 0.02);
  }
  /** Un soplo o golpe de ruido que se apaga solo. */
  function cop(tipus, filtre, f, dura, v, { quan = 0, fins = f, q = 0.8, puja = 0.004, desti = avisos } = {}) {
    const t = ctx.currentTime + quan, s = new AudioBufferSourceNode(ctx, { buffer: R[tipus], loop: true }), fil = new BiquadFilterNode(ctx, { type: filtre, frequency: f, Q: q }), g = new GainNode(ctx, { gain: 0 });
    fil.frequency.setValueAtTime(f, t); fil.frequency.exponentialRampToValueAtTime(fins, t + dura); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + puja); g.gain.exponentialRampToValueAtTime(0.0004, t + puja + dura);
    s.connect(fil).connect(g).connect(desti); s.start(t, Math.random() * 2); s.stop(t + puja + dura + 0.05);
  }

  const xocs = creaXocs(ctx, avisos); xocs.prepara(XOC_TRIAT);
  let ratxa = 0, darrera = -9;
  const FX = {
    compte: () => nota(440, 0.22, 0.3, { forma: 'triangle' }),
    ja: () => { nota(880, 0.55, 0.32, { forma: 'triangle' }); nota(1320, 0.5, 0.12); },
    moneda: () => { ratxa = ctx.currentTime - darrera < 1.6 ? Math.min(7, ratxa + 1) : 0; darrera = ctx.currentTime; const f = 1180 * 2 ** (ratxa / 12); nota(f, 0.09, 0.16, { forma: 'triangle' }); nota(f * 1.5, 0.42, 0.17, { quan: 0.06, forma: 'triangle' }); nota(f * 3, 0.3, 0.05, { quan: 0.06 }); },   // seguidas, cada una suena un poco más aguda
    bossa: () => [0, 4, 7, 12].forEach((s, i) => nota(784 * 2 ** (s / 12), 0.4, 0.17, { quan: i * 0.085, forma: 'triangle' })),
    bidon: () => { for (let i = 0; i < 4; i++) nota(210 + i * 55, 0.14, 0.3, { quan: i * 0.095, fins: 420 + i * 90 }); cop('blanc', 'bandpass', 900, 0.4, 0.05, { fins: 1700 }); },
    turbo: () => { cop('blanc', 'bandpass', 500, 0.9, 0.42, { fins: 3800, q: 1.2, puja: 0.1 }); cop('greu', 'lowpass', 180, 0.7, 0.5, { puja: 0.03 }); },
    descarrega: () => cop('blanc', 'bandpass', 4200, 0.28, 0.3, { fins: 1500, q: 1.6 }),
    petarada: () => { cop('blanc', 'lowpass', 1500, 0.09, 0.7, { fins: 300 }); nota(120, 0.1, 0.6, { fins: 50 }); },
    xoc: (k, tipus) => xocs.toca(k, tipus),                      // fuerza de 0 a 1; está en xocs.js
    volta: () => { nota(660, 0.16, 0.18, { forma: 'triangle' }); nota(990, 0.34, 0.18, { quan: 0.11, forma: 'triangle' }); },
    record: () => [0, 5, 9, 12].forEach((s, i) => nota(660 * 2 ** (s / 12), 0.34, 0.18, { quan: i * 0.1, forma: 'triangle' })),
    poca: () => { nota(620, 0.13, 0.2, { forma: 'square' }); nota(465, 0.2, 0.2, { quan: 0.16, forma: 'square' }); },
    final: () => { [[0, 0], [0, 0.14], [0, 0.28], [5, 0.42], [9, 0.62], [12, 0.82]].forEach(([s, q]) => { const f = 523 * 2 ** (s / 12); nota(f, 0.42, 0.17, { quan: q, forma: 'sawtooth' }); nota(f / 2, 0.5, 0.14, { quan: q, forma: 'triangle' }); }); },
    tro: (lluny = 1) => { const q = lluny; cop('greu', 'lowpass', 260, 3.6, 0.55, { quan: q, fins: 60, puja: 0.05 }); cop('greu', 'lowpass', 170, 4.2, 0.45, { quan: q + 0.5, fins: 50, puja: 0.4 }); cop('blanc', 'lowpass', 1400, 0.35, 0.12, { quan: q, fins: 200 }); },
    compra: () => { for (let i = 0; i < 5; i++) cop('blanc', 'bandpass', 2600, 0.025, 0.4, { quan: i * 0.055, q: 3, desti: menu }); nota(880, 0.3, 0.16, { quan: 0.3, forma: 'triangle', desti: menu }); nota(1320, 0.36, 0.13, { quan: 0.37, forma: 'triangle', desti: menu }); },
    desfes: () => nota(520, 0.2, 0.18, { fins: 300, forma: 'triangle', desti: menu }),
    linia: () => { nota(880, 0.4, 0.26, { forma: 'triangle' }); nota(1320, 0.45, 0.12, { quan: 0.05 }); },
    suma: () => nota(740, 0.16, 0.12, { forma: 'triangle', desti: menu }), puja: () => { nota(587, 0.16, 0.13, { forma: 'triangle', desti: menu }); nota(880, 0.3, 0.13, { quan: 0.11, forma: 'triangle', desti: menu }); },
    podi: () => { [[0, 0, .3], [0, .16, .3], [0, .32, .3], [5, .48, .5], [4, .86, .3], [5, 1.04, .3], [9, 1.22, 1.5]].forEach(([s, q, d]) => { const f = 523 * 2 ** (s / 12); for (const [k, v] of [[1, .13], [1.26, .08], [1.5, .08], [.5, .1]]) nota(f * k, d + .15, v, { quan: q, forma: k === .5 ? 'triangle' : 'sawtooth', desti: menu }); }); },
  };
  return { ctx, mestre, cursa, menu, continu, nota, cop, FX };
}

/** Sonido del juego. llegeix y desa: memoria del navegador para el volumen. */
export function creaSo({ sim, cursa, pista, mon, nivells, memoria, trossos, musica = {} }) {
  let q = null, volum = VOLUMS.find(v => v[0] === memoria.lee('so')) || VOLUMS[2], abans = volum[2] ? volum : VOLUMS[2];
  const nit = pista.gp === 'gp3', pluja = pista.gp === 'gp2';

  // Se crea con la primera tecla o clic: los navegadores no dejan sonar nada antes
  function engega() {
    if (q) { if (q.ctx.state === 'suspended' && !document.hidden) q.ctx.resume(); return; }
    let ctx; try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }      // sin tarjeta de sonido: se juega igual, callado
    const t = creaTaula(ctx); t.mestre.gain.value = volum[2]; t.cursa.gain.value = 0;
    const c = t.continu, d = capaMotor(3400, 31), brut = new AudioBuffer({ length: d.dades.length, sampleRate: d.sr }); brut.copyToChannel(d.dades, 0);
    q = Object.assign(t, {
      motor: creaMotor(ctx, t.cursa, trossos), marxes: creaMarxes(sim), marxa: 0, gas: 0,
      goma: c('blanc', 'bandpass', 1050, 5), goma2: c('blanc', 'bandpass', 1650, 7), fang: c('greu', 'lowpass', 300), pedres: c('gotes', 'bandpass', 1900, 0.8), vent: c('blanc', 'lowpass', 500, 0.4), aigua: c('blanc', 'highpass', 2600, 0.5), frega: c('blanc', 'bandpass', 2300, 2.5), xiula: c('blanc', 'bandpass', 5200, 14),
      publicE: c('greu', 'bandpass', 620, 0.8, t.cursa, -0.3), publicD: c('blanc', 'bandpass', 950, 1.1, t.cursa, 0.3),
      altres: (cursa?.rivals || []).map(r => { const font = new AudioBufferSourceNode(ctx, { buffer: brut, loop: true }), f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500 }), g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx); font.connect(f).connect(g).connect(p).connect(t.cursa); font.start(0, Math.random()); return { r, font, f, g, p, marxes: creaMarxes(r) }; }),
      musica: creaMusica(ctx, t.mestre), compte: 0, avisat: false, tAvis: 0, xoc: 0, llamps: mon.llamps || 0, turbo: false,
    });
    // Ambiente fijo de cada circuito
    if (pluja) { c('blanc', 'highpass', 1800, 0.3, t.cursa, -0.25).pon(0.05, 0, 0.5); c('gotes', 'bandpass', 3200, 0.5, t.cursa, 0.25).pon(0.1, 0, 0.5); }
    else if (nit) c('greu', 'lowpass', 210, 0.5).pon(0.14, 0, 0.5);
    else { q.mar = c('blanc', 'lowpass', 620, 0.3, t.cursa, -0.35); q.cigales = c('blanc', 'bandpass', 5600, 9, t.cursa, 0.45); }
  }
  addEventListener('keydown', engega); addEventListener('pointerdown', engega);
  document.addEventListener('visibilitychange', () => { if (!q) return; if (document.hidden) q.ctx.suspend(); else q.ctx.resume(); });

  // Botones de volumen de la portada y de la pausa
  const botons = [];
  for (const caja of document.querySelectorAll('.volums')) for (const v of VOLUMS) { const b = document.createElement('button'); b.className = 'boto'; b.textContent = v[1]; b.addEventListener('click', () => { b.blur(); posa(v); q?.FX.desfes(); }); caja.append(b); botons.push([b, v]); }
  function posa(v) { volum = v; if (v[2]) abans = v; memoria.guarda('so', v[0]); botons.forEach(([b, w]) => b.setAttribute('aria-pressed', String(w === v))); q?.mestre.gain.setTargetAtTime(v[2], q.ctx.currentTime, 0.03); }
  posa(volum);
  // Música de los menús: botón de sí o no en la portada y en el garaje
  let ambMusica = memoria.lee('musica') !== '0'; const bMusica = [...document.querySelectorAll('.musica')], pintaMusica = () => bMusica.forEach(b => b.setAttribute('aria-pressed', String(ambMusica)));
  for (const b of bMusica) b.addEventListener('click', () => { b.blur(); ambMusica = !ambMusica; memoria.guarda('musica', ambMusica ? '1' : '0'); pintaMusica(); }); pintaMusica();

  let t = 0;
  return {
    get taula() { return q; }, get volum() { return volum[2]; },
    silencia() { posa(volum[2] ? VOLUMS[0] : abans); return volum[2]; },
    engega,
    toca(nom, ...a) { q?.FX[nom](...a); },
    /** Una vez por imagen, antes de que la pantalla recoja los avisos. sona = false en la pausa, el garaje y la portada. tema: música, 'menu', 'podi' o nada. */
    actualitza(dt, sona, cam, tema = null) {
      if (!q) return;
      q.musica.pon(tema && ambMusica && volum[2] ? (tema === 'menu' ? musica.estil : tema) : null, musica.volum, tema === 'podi' ? 2.5 : 0);      // en el podio espera a que acabe la fanfarria
      const ara = q.ctx.currentTime, p = sim.p, v = sim.kmh / 3.6, corre = sim.estado === 'corre';
      q.cursa.gain.setTargetAtTime(sona ? 1 : 0, ara, sona ? 0.05 : 0.03); if (!sona || !dt) return;
      t += dt;

      // Motor: mismas marchas y vueltas que enseña el reloj
      const m = q.marxes(dt), gas = sim.acelera && !sim.frena && sim.parado <= 0 ? 1 : 0, canvi = m.marxa > q.marxa; q.marxa = m.marxa;
      if (canvi) q.tall = 0.09; q.tall = Math.max(0, (q.tall || 0) - dt);
      q.gas += ((q.tall ? 0 : gas) - q.gas) * (1 - Math.exp(-18 * dt));
      const tos = sim.enReserva && corre ? 0.55 + 0.45 * Math.sin(t * 31) * Math.sin(t * 7.3) : 1;      // sin gasolina, el motor tose
      q.motor.pon(m.rpm * 1000 * (sim.empuja ? 1.04 : 1), q.gas, 0.36 * tos, nivells.motor);
      const nt = nivells.turbo; q.xiula.pon(sim.empuja ? 0.16 : q.gas * m.rpm / 8 * nt * 0.0035, 3200 + m.rpm * 420, 0.12);
      if (q.gasAbans > 0.6 && !gas) { if (nt >= 3) q.FX.descarrega(); if (nivells.motor >= 6 && m.rpm > 5.4) { q.FX.petarada(); if (Math.random() < 0.5) setTimeout(() => q.FX.petarada(), 110); } q.gasAbans = 0; } else q.gasAbans = gas ? 1 : Math.min(q.gasAbans || 0, 0.5);

      // Ruedas, suelo y aire
      const s = sim.superficie, moll = pluja || nit, llisca = limita((Math.abs(sim.deriva) - 0.07) / 0.3, 0, 1) * limita(v / 14, 0, 1) + (sim.frena && v > 12 ? 0.16 : 0), gir = limita(Math.abs(sim.w) * v / p.agarre - 0.82, 0, 1) * 0.35, g = s === 'asfalto' ? Math.min(1, llisca + gir) : 0;
      q.goma.pon(g * (moll ? 0.12 : 0.62), 860 + v * 7 + Math.sin(t * 23) * 40); q.goma2.pon(g * (moll ? 0.06 : 0.34), 1420 + v * 11 + Math.sin(t * 17) * 60);
      q.fang.pon(s === 'asfalto' ? 0 : limita(v / 22, 0, 1) * (s === 'barro' ? 0.5 : 0.34), s === 'barro' ? 230 : 340); q.pedres.pon(s === 'asfalto' ? 0 : limita(v / 25, 0, 1) * 0.2);
      q.vent.pon((v / 60) ** 2 * 0.26, 320 + v * 13); q.aigua.pon(moll ? limita(v / 55, 0, 1) * 0.09 + g * 0.09 : 0);
      q.frega.pon(sim.tocando && v > 3 ? limita(v / 30, 0, 1) * 0.3 : 0, 1900 + v * 14, 0.02);

      // Los demás coches: más flojos cuanto más lejos, por el lado que toca, y más agudos si se acercan
      if (cam) { const e = cam.matrixWorld.elements, sols = !!sim.fi; for (const o of q.altres) {
        const r = o.r, dx = r.x - sim.x, dz = r.z - sim.z, l = Math.hypot(dx, dz) || 1, n = o.marxes(dt), acosta = -((r.vx - sim.vx) * dx + (r.vz - sim.vz) * dz) / l;
        const k = sols || l > 130 ? 0 : 0.34 / (1 + (l / 9) ** 1.7);
        o.g.gain.setTargetAtTime(k, ara, 0.06); if (!k) continue;
        o.font.playbackRate.setTargetAtTime(limita(n.rpm / 3.4 * 343 / (343 - limita(acosta, -80, 80)), 0.25, 3), ara, 0.03); o.p.pan.setTargetAtTime(limita((dx * e[0] + dz * e[2]) / l * Math.min(1, l / 5), -0.85, 0.85), ara, 0.05); o.f.frequency.setTargetAtTime(500 + 3200 / (1 + l / 22), ara, 0.08);
      } }

      // Ambiente: olas que van y vienen, cigarras, y público cerca de la meta
      q.mar?.pon(0.05 + 0.055 * (0.5 + 0.5 * Math.sin(t * 0.62)) ** 2, 420 + 380 * (0.5 + 0.5 * Math.sin(t * 0.62)), 0.2); q.cigales?.pon(0.028 * (0.6 + 0.4 * Math.sin(t * 46)), 0, 0.008);
      let lm = Math.abs(sim.lugar.s - (pista.abierto ? pista.meta : 0)); if (!pista.abierto) lm = Math.min(lm, pista.largo - lm); const gent = limita(1 - lm / 170, 0, 1) ** 1.5 * (sim.estado === 'final' ? 1.9 : 1); q.publicE.pon(gent * 0.3, 560 + 90 * Math.sin(t * 1.7), 0.15); q.publicD.pon(gent * 0.1 * (1 + 0.3 * Math.sin(t * 2.9)), 900 + 160 * Math.sin(t * 1.1), 0.15);
      if ((mon.llamps || 0) !== q.llamps) { q.llamps = mon.llamps; q.FX.tro(0.7 + Math.random() * 1.2); }

      // Cosas que pasan
      const c = sim.estado === 'salida' ? Math.ceil(sim.espera) : 0; if (c && c !== q.compte) q.FX.compte(); q.compte = c;
      for (const a of sim.avisos) { if (a === 'vuelta') q.FX.volta(); else if (a === 'choque') { if (ara - q.xoc > 0.15) { q.xoc = ara; q.FX.xoc(limita(sim.choque * 1.5, 0.25, 1)); } } else q.FX[a]?.(); }
      if (sim.avisoGasolina) { if ((q.tAvis -= dt) <= 0) { q.FX.poca(); q.tAvis = 5; } } else q.tAvis = 0;
    },
  };
}
