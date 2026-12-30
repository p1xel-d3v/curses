// EL GARAJE DE LA PARTIDA: el coche en el taller y la compra de mejoras antes de cada carrera.
// Usa el mismo lienzo que la carrera. Se carga la primera vez que se entra.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { creaCoche } from './coche.js';
import { creaGaratge, creaSuau, SALA } from './garatge.js';
import { EXPLICA, explicaNivel } from './mejoras.js';
import { GPS, CURSES } from './partida.js';
import { creaDisseny } from './disseny.js';
import { ORDINAL, temps } from './pantalla.js';

const $ = id => document.getElementById(id);
const pon = (e, v) => { if (e.textContent !== v) e.textContent = v; };
const el = (tipo, clase, texto) => { const e = document.createElement(tipo); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; };
const moneda = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'moneda'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#moneda'); s.append(u); return s; };
export const NOMS = { gp1: 'GP1 · Costa de dia', gp2: 'GP2 · Serra amb tempesta', gp3: 'GP3 · Palma de nit' };
export const puntsText = n => n === 1 ? '1 punt' : `${n} punts`;

// Dónde se pone la cámara al comprar cada mejora o pintar cada parte: [posición, a dónde mira]
const MIRA = { motor: [[1.5, 2.0, 4.0], [0, 0.85, 1.1]], ruedas: [[3.3, 0.9, 3.0], [0.5, 0.5, 0.9]], deposito: [[2.4, 1.7, -4.0], [0, 0.85, -1.2]], turbo: [[-2.6, 1.0, -4.6], [-0.3, 0.5, -1.9]], chasis: [[3.3, 1.8, -4.2], [0, 0.8, -0.4]], general: [[3.1, 1.6, 4.3], [0, 0.7, 0]],
  capo: [[1.0, 2.5, 4.2], [0, 0.8, 0.9]], costat: [[5.4, 1.5, -1.9], [0, 0.7, -0.15]], porta: [[5.3, 1.4, 1.1], [0, 0.7, 0]], dalt: [[2.7, 3.2, -3.0], [0, 1, -0.2]] };      // las de abajo son para el diseño
const quiet = matchMedia('(prefers-reduced-motion: reduce)');

/** alCorrer = qué se hace al pulsar «Corre». */
export function creaBotiga({ r, aj, partida, detalle, alCorrer, so }) {
  let obert = false, sala = null, viatge = null, flama = 0, fulla = 'millores', girant = false, perPintar = false;

  // ---------- Panel: una fila por mejora ----------
  const files = Object.entries(EXPLICA).map(([k, { nom, per }]) => {
    const fila = el('section', 'peca'), cap = el('header'), niv = el('span', 'niv'), deu = el('div', 'deu'), dades = el('p', 'dades'), ara = document.createTextNode(''), seg = el('b'), botons = el('div', 'compra'), menys = el('button', 'boto menys', 'Desfés'), mes = el('button', 'boto fort mes'), preu = el('span');
    cap.append(el('h3', '', nom), niv); deu.setAttribute('role', 'img'); for (let i = 0; i < 10; i++) deu.append(el('i'));
    dades.append(ara, seg); mes.append(preu, moneda()); menys.setAttribute('aria-label', `Desfés la compra: ${nom}`); botons.append(mes, menys);
    fila.append(cap, deu, el('p', 'per', per), dades, botons); $('peces').append(fila);
    const toca = (f, nom) => e => { if (f(k)) { so?.toca(nom); mira(k); if (k === 'turbo') flama = 2.5; canvia(); } if (e.detail) e.currentTarget.blur(); };   // con el ratón suelta el botón: así Intro sirve para correr
    mes.addEventListener('click', toca(q => partida.compra(q), 'compra')); menys.addEventListener('click', toca(q => partida.desfes(q), 'desfes'));
    return () => {
      const n = partida.nivells[k], nous = partida.comprats(k), topall = partida.topall, no = partida.impediment(k), t = explicaNivel(aj, k, n);
      pon(niv, `${n} de 10`); deu.setAttribute('aria-label', `Nivell ${n} de 10. En aquest Gran Premi es pot arribar al ${topall}`);
      [...deu.children].forEach((e, i) => { e.className = i >= topall ? 'tancat' : i >= n ? '' : i >= n - nous ? 'nou' : 'ple'; });
      ara.data = `Ara: ${t.ara}. `; pon(seg, t.seguent ? `Nivell ${n + 1}: ${t.seguent}` : 'Al màxim');
      mes.disabled = !!no; mes.classList.toggle('sense', !!no); pon(preu, no === 'topall' ? (topall === 10 ? 'Al màxim' : `Topall: nivell ${topall}`) : no ? `Falten ${partida.preu - partida.monedes}` : `Puja, ${partida.preu}`);
      mes.lastChild.style.display = no === 'topall' ? 'none' : ''; mes.setAttribute('aria-label', no ? `${nom}: ${preu.textContent}${no === 'monedes' ? ' monedes' : ''}` : `Puja ${nom} al nivell ${n + 1} per ${partida.preu} monedes`);
      menys.hidden = nous < 1;
    };
  });
  function canvia() {
    files.forEach(f => f());
    const q = partida.monedes; pon($('saldo'), String(q)); pon($('saldoText'), q === 1 ? 'moneda' : 'monedes');
    sala?.coche.monta(partida.nivells);
  }
  // ---------- Dos pestañas: las mejoras y el diseño ----------
  const fix = aj.disseny.fix, disseny = creaDisseny({ partida, fix, mira, alCanviar() { perPintar = true; }, alAcabar() { obreFulla('millores'); } });
  function obreFulla(k) {
    fulla = k; const d = k === 'disseny';
    $('cosDisseny').hidden = !d; $('cosMillores').hidden = d; $('saldoCaixa').hidden = d;
    for (const [id, si] of [['pMillores', !d], ['pDisseny', d]]) { $(id).setAttribute('aria-pressed', String(si)); $(id).hidden = fix && !si; }      // con el diseño fijo no se va y se viene
    capcalera(); if (d) disseny.obre(); else mira('general');
  }
  for (const [id, k] of [['pMillores', 'millores'], ['pDisseny', 'disseny']]) $(id).addEventListener('click', e => { if (e.detail) e.currentTarget.blur(); if (fulla !== k) obreFulla(k); });

  // Lo que ha pasado en este GP: el puesto de cada carrera y cuál toca ahora. En la final, el tiempo de cada circuito
  const feta = (nom, valor, classe) => { const li = el('li', classe); li.append(el('span', '', nom), el('b', '', valor)); return li; };
  function capFinal() {
    const gp = partida.gp, i = GPS.indexOf(gp), fet = partida.millorFinal(gp), curt = g => NOMS[g].split(' · ')[1];
    pon($('garatgeCursa'), 'La final'); pon($('garatgeGp'), `Una volta llançada a cada circuit. Ara: ${curt(gp)}`);
    $('garatgeFets').replaceChildren(...GPS.map((g, j) => feta(curt(g), partida.millorFinal(g) !== null ? temps(partida.millorFinal(g)) : j === i ? 'ara' : '–', j < i ? 'millor' : j === i ? 'ara' : '')));
    pon($('garatgeAvis'), fulla === 'disseny' ? 'Dissenya el teu cotxe per a la final.' : aj.final.gasto[gp] > 1 ? 'Compta la suma dels tres temps. En una sola volta gastaràs la benzina de tota una cursa: agafa bidons si no arribes.' : 'Compta la suma dels tres temps. Vigila la benzina i agafa bidons si no arribes.');
    pon($('corre'), fet !== null ? `Corre l’intent ${partida.intent}` : 'Corre la volta llançada');
  }
  function capcalera() {
    if (partida.acabada) { capFinal(); return; }
    const gp = partida.gp, fets = partida.delGp(gp), millor = partida.millorLloc(gp);
    pon($('garatgeCursa'), `Cursa ${partida.numero} de ${CURSES}`); pon($('garatgeGp'), NOMS[gp]);
    $('garatgeFets').replaceChildren(...Array.from({ length: CURSES }, (_, i) => { const f = fets[i], ara = i === fets.length; return feta(`Cursa ${i + 1}`, f ? ORDINAL[f.lloc - 1] : ara ? 'ara' : '–', !f ? (ara ? 'ara' : '') : f.lloc === millor ? 'millor' : ''); }));
    const nou = partida.numero === 1, i = GPS.indexOf(gp);
    pon($('garatgeAvis'), fulla === 'disseny' ? (fix ? 'Dissenya el teu cotxe. Quan el confirmis, ja no es podrà canviar.' : 'Dissenya el teu cotxe. El pots tornar a canviar abans de cada cursa.') : nou && i ? `Gran Premi nou: els rivals corren més i ara cada millora pot arribar al nivell ${partida.topall}.` : nou ? 'Agafa monedes per la pista i gasta-les aquí abans de cada cursa.' : 'Els punts es donen al final del Gran Premi, amb la teva millor cursa.');
    pon($('corre'), `Corre la cursa ${partida.numero}`);
  }
  $('corre').addEventListener('click', () => obert && alCorrer());

  // ---------- El taller ----------
  async function carrega() {
    const g = await creaGaratge(r), s = new T.Scene(); s.background = new T.Color('#24282b'); s.add(g.grupo);
    const cam = new T.PerspectiveCamera(42, 1, 0.1, 60); cam.position.set(...MIRA.general[0]);
    const orb = new OrbitControls(cam, r.domElement); orb.target.set(...MIRA.general[1]); Object.assign(orb, { enableDamping: true, enablePan: false, minDistance: 1.7, maxDistance: 6.4, maxPolarAngle: 1.54, enabled: obert });
    orb.addEventListener('start', () => { viatge = null; girant = false; });
    const coche = creaCoche({ detalle, reflejos: g.reflejos }); coche.pinta(partida.disseny); await coche.monta(partida.nivells); s.add(coche.grupo);
    const suau = creaSuau(r);
    return { s, cam, orb, coche, suau };
  }
  function mira(k) { girant = k === 'general' && fulla === 'disseny' && !quiet.matches; if (sala) viatge = { t: quiet.matches ? 1 : 0, de: [sala.cam.position.clone(), sala.orb.target.clone()], a: MIRA[k].map(v => new T.Vector3(...v)) }; }
  const MIN = new T.Vector3(-SALA.x, 0.12, -SALA.z), MAX = new T.Vector3(SALA.x, SALA.y, SALA.z);

  let carregant = null;
  return {
    get obert() { return obert; }, get sala() { return sala; }, get fulla() { return fulla; }, mira,
    async obre() {
      obert = true; partida.entraGaratge(); canvia(); $('garatge').hidden = false; $('peces').scrollTop = 0; perPintar = true; obreFulla(partida.dissenyFet ? 'millores' : 'disseny');      // la primera vez se empieza por el diseño
      if (!sala) { $('garatge').classList.add('carregant'); sala = await (carregant ??= carrega()); $('garatge').classList.remove('carregant'); }
      sala.orb.enabled = obert; sala.coche.monta(partida.nivells); mira('general');
    },
    tanca() { obert = false; $('garatge').hidden = true; if (sala) sala.orb.enabled = false; },
    dibuixa(dt) {
      if (!sala) { r.setClearColor('#101419'); r.clear(); return; }
      const { s, cam, orb, coche, suau } = sala, w = innerWidth, h = innerHeight, panell = $('taulell').offsetWidth, estret = panell > w * 0.7, lliure = estret ? w : w - panell;
      // El coche queda centrado en el hueco que deja el panel, sea cual sea la forma de la pantalla
      cam.aspect = w / h; cam.fov = Math.max(38, 2 * Math.atan(Math.tan(0.46) / (lliure / h)) * 180 / Math.PI); if (estret) cam.setViewOffset(w, h, 0, h * 0.27, w, h); else cam.setViewOffset(w, h, panell / 2, 0, w, h);
      if (viatge) { viatge.t = Math.min(1, viatge.t + dt / 0.9); const k = 1 - (1 - viatge.t) ** 3; cam.position.lerpVectors(viatge.de[0], viatge.a[0], k); orb.target.lerpVectors(viatge.de[1], viatge.a[1], k); if (viatge.t === 1) viatge = null; }
      if (perPintar) { perPintar = false; coche.pinta(partida.disseny); }      // como mucho una vez por imagen, aunque se arrastre por los colores
      orb.autoRotate = girant && !viatge; orb.autoRotateSpeed = 1.1;
      orb.update(dt); cam.position.clamp(MIN, MAX); cam.lookAt(orb.target);
      flama = Math.max(0, flama - dt);
      coche.pon({ w: 0, superficie: 'asfalto', giroSuave: 0, frena: false, empuja: flama > 0 }, 0, 0, 0, 0, dt, 0);
      const to = r.toneMapping; r.toneMapping = T.NoToneMapping;
      suau(s, cam);
      r.toneMapping = to;
    },
  };
}
