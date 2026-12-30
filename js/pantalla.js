// LA PANTALLA: marcadores, avisos y paneles. Los textos del juego van en catalán. El reloj y el mapa están en marcadors.js
import { creaRellotge, creaMinimapa } from './marcadors.js';
import { EXPLICA, explicaNivel } from './mejoras.js';
const $ = id => document.getElementById(id);
export const temps = t => t === null ? '–' : `${Math.floor(t / 60 + 1e-9)}:${(Math.floor(t * 100 + 1e-4) / 100 % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const pon = (el, v) => { if (el.textContent !== v) el.textContent = v; };

const AVISOS = {
  ja: ['Endavant!', 0.9], turbo: ['Turbo!', 0.8], bidon: ['Benzina!', 1.2], bossa: ['Bossa plena!', 1.6], linia: ['Ara compta!', 1.2],
};

export const ORDINAL = ['1r', '2n', '3r', '4t', '5è', '6è', '7è', '8è'];
const element = (tipo, clase, texto) => { const e = document.createElement(tipo); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; };

/** cursa = la carrera con rivales, o null si se corre en solitario. resultat() = lo que ha apuntado la partida al acabar, o null en carrera libre. intent() = en la final, [intento, cuántos hay]. */
export function creaPantalla(sim, cursa, resultat = () => null, intent = () => [1, 1]) {
  let restaAviso = 0;
  const avisa = (texto, seg) => { pon($('avis'), texto); $('avis').hidden = false; restaAviso = seg; };

  const rellotge = creaRellotge($('rellotge'), sim), mapa = creaMinimapa($('mapa'), sim, cursa?.rivals);
  let refresca = 0, millorPunts = 0;
  // Clasificación: se va completando mientras llegan los demás
  function taula() {
    $('taula').classList.toggle('sensePunts', !!resultat());      // en la partida, los puntos se dan al acabar el Gran Premio
    $('taula').replaceChildren(...cursa.classificacio().map((c, i) => {
      const jo = c === sim, fila = element('li', jo ? 'jo' : ''), punt = element('i'); punt.style.background = jo ? '#fff' : c.info.color;
      fila.append(element('span', 'num', String(i + 1)), punt, element('span', 'nom', jo ? 'Tu' : c.info.nom), element('span', 'hora', c.estado === 'final' ? temps(c.tiempo) : 'en pista'), element('b', '', String(cursa.punts(i + 1)))); return fila;
    }));
  }
  // En la final: los tiempos de todos en este circuito, con el mejor del jugador
  function taulaFinal(files) {
    $('taula').classList.add('sensePunts');
    $('taula').replaceChildren(...files.map((f, i) => { const fila = element('li', f.jo ? 'jo' : ''), punt = element('i'); punt.style.background = f.color; fila.append(element('span', 'num', String(i + 1)), punt, element('span', 'nom', f.nom), element('span', 'hora', temps(f.temps)), element('b')); return fila; }));
  }
  let coche = sim.coche;
  const P = sim.pista;
  function capcalera() {      // cambia entre una carrera y la vuelta de la final
    const fi = !!sim.fi, [n, de] = fi ? intent() : [sim.vuelta, sim.vueltas]; $('caixaLloc').hidden = !cursa || fi; $('filaVolta').hidden = P.abierto || fi;
    pon($('voltaNom'), P.abierto ? 'Falten km' : fi ? 'Intent' : 'Volta'); pon($('voltesTotal'), P.abierto ? '' : `/${de}`); pon($('millorNom'), fi ? 'El teu rècord' : P.abierto ? 'Millor temps' : 'Millor volta');
    pon($('volta'), P.abierto ? String(Math.max(0, (P.meta - Math.max(P.inicio, sim.lugar.s)) / 1000).toFixed(1)).replace('.', ',') : String(Math.min(n, de)));
  }

  return function actualiza(dt, empezado, pausa, garatge = false) {
    if (garatge) { $('portada').hidden = $('final').hidden = $('pausa').hidden = true; $('compte').textContent = ''; $('avis').hidden = $('pocaBenzina').hidden = $('vora').hidden = $('contraria').hidden = true; sim.avisos.length = 0; document.body.classList.add('portada'); return; }
    rellotge(dt); mapa();
    const T = sim.topeMonedes; $('caixaMonedes').hidden = !T; if (T) { pon($('comptaMonedes'), `${sim.monedesCogides} / ${T}`); $('caixaMonedes').classList.toggle('plena', sim.monedesCogides >= T); }
    capcalera();
    pon($('temps'), temps(sim.tiempo)); if (cursa && !sim.fi && sim.estado !== 'final') pon($('lloc'), String(cursa.posicio));
    pon($('voltaActual'), temps(sim.tiempoVuelta));
    pon($('millor'), temps(sim.mejorVuelta[sim.coche]));
    if (coche !== sim.coche) { coche = sim.coche; avisa({ inicial: 'Cotxe inicial', prova: 'Cotxe amb millores', mejorado: 'Cotxe millorat' }[coche], 1.4); }
    const poca = sim.avisoGasolina;
    $('pocaBenzina').hidden = $('vora').hidden = !poca;
    if (poca) {
      pon($('pocaTitol'), poca.reserva ? 'Vas amb la reserva' : 'Poca benzina');
      const m = poca.bidon && Math.max(10, Math.round(poca.bidon.metros / 10) * 10);
      pon($('pocaBido'), poca.bidon ? `Bidó a ${m} m, a ${poca.bidon.lado === 'izquierda' ? 'l’esquerra' : 'la dreta'}` : 'Ja no queden bidons: arriba com puguis');
    }

    for (const a of sim.avisos.splice(0)) {
      if (AVISOS[a]) avisa(...AVISOS[a]);
      if (a === 'vuelta' || a === 'record') avisa(`${a === 'record' ? 'Millor volta!' : 'Volta feta:'} ${temps(sim.tiempos.at(-1))}`, 2.2);
    }
    if (restaAviso > 0 && (restaAviso -= dt) <= 0) $('avis').hidden = true;

    const compte = empezado && sim.estado === 'salida' ? String(Math.ceil(sim.espera)) : sim.parado > 0 ? 'Tornes a la pista…' : '';
    pon($('compte'), compte); $('compte').classList.toggle('text', compte.length > 1);
    $('contraria').hidden = !(sim.contrario && sim.estado === 'corre');
    const fin = sim.estado === 'final';
    $('portada').hidden = empezado; document.body.classList.toggle('portada', !empezado || fin);
    $('pausa').hidden = !pausa || fin;
    const lluita = cursa && !sim.fi; if (fin) $('taula').hidden = !cursa;
    if (fin && lluita && ($('final').hidden || (refresca -= dt) < 0)) { refresca = 0.5; taula(); }
    if (fin && $('final').hidden) {
      pon($('totalFinal'), temps(sim.tiempo));
      $('altre').hidden = true; if (lluita) {
        const lloc = cursa.posicio, punts = cursa.punts(lloc); millorPunts = Math.max(millorPunts, punts); pon($('lloc'), String(lloc));
        pon($('titolFinal'), `Cursa ${cursa.numero} de 4: has quedat ${ORDINAL[lloc - 1]}`); pon($('puntsFinal'), punts === 1 ? '1 punt' : `${punts} punts`); pon($('millorFinal'), `La teva millor cursa d’aquest circuit: ${millorPunts === 1 ? '1 punt' : millorPunts + ' punts'}`);
        $('seguent').hidden = cursa.numero > 3; pon($('seguent'), `Cursa ${cursa.numero + 1}`);
      }
      const q = resultat(); $('guany').hidden = !q; $('enterFinal').hidden = !!q;
      if (q?.final) {      // final: una vuelta lanzada
        $('guany').hidden = true; taulaFinal(q.files); pon($('titolFinal'), q.titol); pon($('puntsFinal'), q.record ? 'Rècord teu!' : ''); pon($('millorFinal'), q.text);
        $('seguent').hidden = false; pon($('seguent'), q.queden ? 'Torna-ho a provar (Enter)' : 'Dona el temps per bo (Enter)'); $('altre').hidden = !q.queden;
      } else if (q) {
        pon($('puntsFinal'), '');
        pon($('guany'), `+${q.guany} ${q.guany === 1 ? 'moneda' : 'monedes'}, en tens ${q.monedes}`);
        pon($('millorFinal'), `El teu millor resultat d’aquest Gran Premi: ${ORDINAL[q.millorLloc - 1]}. ${q.fiGp ? 'Ara es reparteixen els punts.' : 'Els punts es donen després de la cursa 4.'}`);
        $('seguent').hidden = false; pon($('seguent'), q.fiGp ? 'Classificació del Gran Premi (Enter)' : 'Al garatge (Enter)');
      }
      if (P.abierto || sim.fi) $('voltesFinal').replaceChildren(); else $('voltesFinal').replaceChildren(...sim.tiempos.map((t, i) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = temps(t); if (!P.abierto && t === Math.min(...sim.tiempos)) li.className = 'millor'; li.append(li.className ? `Volta ${i + 1}, la millor` : `Volta ${i + 1}`, b); return li; }));
    }
    $('final').hidden = !fin;
  };
}


// ---------- Panel de mejoras (tecla M): solo para probar cómo se conduce cada nivel ----------
export function creaPanelMejoras(aj, niveles, alCambiar) {
  const pintores = [], el = (tipo, clase, texto) => { const e = document.createElement(tipo); if (clase) e.className = clase; if (texto) e.textContent = texto; return e; };
  for (const [clave, { nom, per }] of Object.entries(EXPLICA)) {
    const caja = el('section', 'millora'), cap = el('header'), o = el('output'), i = el('input'), dades = el('p', 'dades'), seguent = el('span');
    Object.assign(i, { type: 'range', min: 0, max: 10, step: 1 }); i.setAttribute('aria-label', `${nom}, nivell`);
    const ara = document.createTextNode('');
    dades.append(ara, seguent); cap.append(nom, o); caja.append(cap, el('p', '', per), i, dades); $('barres').append(caja);
    const pinta = () => {
      const n = niveles[clave], t = explicaNivel(aj, clave, n);
      i.value = n; i.style.setProperty('--n', n); o.textContent = `${n} de 10`;
      ara.data = `Ara: ${t.ara}. `; seguent.textContent = t.seguent ? `Nivell ${n + 1}: ${t.seguent}` : 'Al màxim';
    };
    i.addEventListener('input', () => { niveles[clave] = Number(i.value); pinta(); alCambiar(); });
    i.addEventListener('change', () => i.blur());
    pinta(); pintores.push(pinta);
  }
  for (const nivel of [0, 3, 6, 10]) {
    const b = el('button', 'boto', String(nivel));
    b.setAttribute('aria-label', `Totes les millores al nivell ${nivel}`);
    b.addEventListener('click', () => { b.blur(); for (const k in niveles) niveles[k] = nivel; pintores.forEach(p => p()); alCambiar(); });
    $('totes').append(b);
  }
  return {
    get abierto() { return !$('millores').hidden; },
    alterna() { $('millores').hidden = !$('millores').hidden; },
    cierra() { $('millores').hidden = true; },
    pinta() { pintores.forEach(p => p()); },
  };
}

// ---------- Elegir carrera (1 a 4): portada y pausa. De momento, cada una pone el coche que se espera en ella ----------
export function creaCurses(cursa, alElegir) {
  const botons = [];
  for (const caja of document.querySelectorAll('.curses')) for (const n of [1, 2, 3, 4]) {
    const b = element('button', 'boto', String(n)); b.setAttribute('aria-label', `Cursa ${n}`);
    b.addEventListener('click', () => { b.blur(); alElegir(n, !!b.closest('#pausa')); }); caja.append(b); botons.push([b, n]);
  }
  return () => { for (const [b, n] of botons) b.setAttribute('aria-pressed', String(n === cursa.numero)); };
}

// ---------- Calidad gráfica: los mismos botones en la portada y en la pausa ----------
const QUALITATS = [['auto', 'Automàtica'], ['baix', 'Baixa'], ['mitja', 'Mitjana'], ['alt', 'Alta'], ['ultra', 'Ultra']];
/** ara = la calidad que ha puesto el juego solo, si se ha elegido «Automàtica». */
export function creaQualitat(actual, alElegir, ara) {
  for (const caja of document.querySelectorAll('.nivells')) for (const [clave, nom] of QUALITATS) {
    const b = document.createElement('button');
    b.className = 'boto'; b.textContent = clave === 'auto' && ara ? `${nom} (ara: ${QUALITATS.find(q => q[0] === ara)[1].toLowerCase()})` : nom; b.setAttribute('aria-pressed', String(clave === actual));
    b.addEventListener('click', () => { b.blur(); if (clave !== actual) alElegir(clave); });
    caja.append(b);
  }
}

// ---------- Elegir circuito: en la portada y en la pausa ----------
const CIRCUITS = [['gp1', 'GP1 · Costa de dia'], ['gp2', 'GP2 · Serra amb tempesta'], ['gp3', 'GP3 · Palma de nit']];
export function creaCircuits(actual, alElegir) {
  for (const caja of document.querySelectorAll('.circuits')) for (const [clave, nom] of CIRCUITS) {
    const b = document.createElement('button');
    b.className = 'boto'; b.textContent = nom; b.setAttribute('aria-pressed', String(clave === actual));
    b.addEventListener('click', () => { b.blur(); if (clave !== actual) alElegir(clave); });
    caja.append(b);
  }
}
