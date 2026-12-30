// CALIDAD AUTOMÁTICA: decide sola cómo de buenos son los gráficos. No dibuja nada ni toca la conducción.
// Durante la carrera solo cambia la nitidez (cuántos puntos se dibujan), que no obliga a parar.
// La calidad entera (Baixa, Mitjana, Alta, Ultra) solo cambia entre carreras, porque hay que volver a cargar el paisaje.
// Los números están en ajustes.js, bloque «qualitat».
export const NIVELLS = ['baix', 'mitja', 'alt', 'ultra'];
const NITIDESES = { baix: [1, 0.85, 0.72, 0.6, 0.5], mitja: [1, 0.85, 0.72], alt: [1, 0.85, 0.72], ultra: [1, 0.85, 0.72] };
const DIA = 864e5, FINESTRA = 2.5, ESPERA = 2;      // segundos de cada medida y segundos del principio que no cuentan

/** aj = ajustes.js; memoria = { lee, guarda }; ara = la hora (se puede cambiar en las pruebas). */
export function creaAutomatica(aj, memoria, gp, ara = Date.now) {
  const q = aj.qualitat, maxim = NIVELLS.indexOf(q.maxima), est = llegeix(), nova = est.darrer === undefined;
  const sostre = () => { const s = est.sostre[gp]; return s && ara() - s.dia < q.dies * DIA ? Math.min(maxim, s.n) : maxim; };
  let nivell = Math.min(est.nivell[gp] ?? est.darrer ?? NIVELLS.indexOf(q.primera), sostre()), i = Math.min(est.nitidesa[gp] ?? 0, NITIDESES[NIVELLS[nivell]].length - 1);
  const carregat = nivell, passos = () => NITIDESES[NIVELLS[carregat]];
  let cost = null, temps = 0, l = [], suma = 0, lentes = 0, prova = null, inutil = jaProvat(), finestres = 0, bones = 0, dolentes = 0, haBaixat = false;

  function llegeix() {
    const net = { nivell: {}, nitidesa: {}, sostre: {}, inutil: {} };
    try {
      const v = JSON.parse(memoria.lee('qualitat')), be = (n, max) => Number.isInteger(n) && n >= 0 && n <= max; if (!v) return net;
      for (const g of ['gp1', 'gp2', 'gp3']) { if (be(v.nivell?.[g], 3)) net.nivell[g] = v.nivell[g]; if (be(v.nitidesa?.[g], 4)) net.nitidesa[g] = v.nitidesa[g]; const s = v.sostre?.[g]; if (s && be(s.n, 3) && Number.isFinite(s.dia)) net.sostre[g] = { n: s.n, dia: s.dia }; if (Number.isFinite(v.inutil?.[g])) net.inutil[g] = v.inutil[g]; }
      if (be(v.darrer, 3)) net.darrer = v.darrer; return net;
    } catch { return net; }
  }
  /** En la calidad más baja ya se vio que la nitidez no ayuda (lo que va justo es el procesador): no lo repite en cada carrera. */
  function jaProvat() { return carregat === 0 && ara() - (est.inutil[gp] ?? -Infinity) < q.dies * DIA; }
  const desa = () => { est.nivell[gp] = est.darrer = nivell; est.nitidesa[gp] = i; memoria.guarda('qualitat', JSON.stringify(est)); };
  /** Lo más alto que se puede poner sabiendo lo que cuesta una imagen en el nivel cargado. */
  function puja(n, c, max) { while (n < max && c * q.encareix[n] <= q.sobra) { c *= q.encareix[n]; n++; } return n; }

  return {
    get nivell() { return NIVELLS[carregat]; }, get nitidesa() { return passos()[i]; }, get nova() { return nova; },
    /** true: ya se ha corrido bastante para decidir algo. */
    get toca() { return finestres >= 3; },
    /** true: al volver al garaje hay que cargar otra calidad. */
    get canvia() { return nivell !== carregat; },
    /** Solo la primera vez en este ordenador: c = milésimas de segundo que cuesta una imagen. Devuelve true si conviene cargar otra calidad ya. */
    primera(c) { cost = c; nivell = c > q.massa ? Math.max(0, nivell - 1) : puja(nivell, c, sostre()); if (nivell !== carregat) i = 0; desa(); return nivell !== carregat; },
    /** Al empezar cada carrera: los primeros segundos no cuentan. */
    comenca() { temps = 0; l = []; suma = 0; prova = null; lentes = 0; },
    /** Una vez por imagen mientras se corre. Devuelve la nitidez nueva, o null si no cambia. */
    imatge(dt) {
      temps += dt; if (temps < ESPERA || dt <= 0 || dt > 1) return null;
      l.push(dt); suma += dt; if (suma < FINESTRA) return null;
      // Media sin las peores imágenes: un tirón suelto no es ir lento
      l.sort((a, b) => a - b); const bons = l.slice(0, Math.max(1, Math.ceil(l.length * 0.95))), m = bons.reduce((a, b) => a + b) / bons.length, fps = 1 / m; l = []; suma = 0; finestres++;
      if (fps >= q.be) bones++; if (fps < q.minim) dolentes++;
      if (prova) {      // se acaba de bajar la nitidez: ¿ha servido? El monitor reparte las imágenes a saltos, así que a veces hacen falta varios pasos para notarlo
        if (m <= prova.m * 0.94) prova = null;
        else if (i < passos().length - 1) { i++; return passos()[i]; }
        else { inutil = true; i = prova.i; prova = null; return passos()[i]; }      // ni con el último: el problema es otro y se deja como estaba
      }
      lentes = fps < q.minim ? lentes + 1 : 0; if (lentes < 2 || inutil || this.limitFora(m) || i >= passos().length - 1) return null;
      prova = { m, i }; lentes = 1; haBaixat = true; i++; return passos()[i];
    },
    /** La imagen cuesta poco pero salen pocas: las frena otra cosa (el ahorro de batería, por ejemplo). Bajar los gráficos no serviría de nada. */
    limitFora(m) { return cost !== null && cost < m * 1000 * 0.45; },
    /** Entre carreras. c = lo que cuesta ahora una imagen, medido en el momento. */
    revisa(c) {
      cost = c; if (finestres < 3 || nivell !== carregat) return this.canvia; const lent = dolentes / finestres > 0.4, fora = lent && this.limitFora(1 / q.minim), p = passos();
      if (!fora && nivell > 0 && (lent && inutil || i >= 2 || lent && i === p.length - 1)) { nivell--; est.sostre[gp] = { n: nivell, dia: ara() }; i = 0; }      // ni con menos nitidez va bien: baja de calidad y no lo vuelve a intentar en unos días
      else if (bones / finestres > 0.95 && !haBaixat) { if (i > 0) { if (c * (p[i - 1] / p[i]) ** 2 <= q.sobra) i--; } else if (nivell < sostre() && c * q.encareix[nivell] <= q.sobra) nivell++; }      // sobra ordenador: sube un paso
      if (inutil && carregat === 0 && !jaProvat()) est.inutil[gp] = ara(); finestres = bones = dolentes = 0; haBaixat = false; inutil = jaProvat(); desa(); return this.canvia;
    },
  };
}
