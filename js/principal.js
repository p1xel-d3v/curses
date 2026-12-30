// ARRANQUE: junta los ajustes, la pista, la simulación y el dibujo, y lee el teclado.
import { AJUSTES } from '../ajustes.js';
import { creaPista, FORMES } from './circuits.js';
import { Simulacion } from './simulacion.js';
import { creaEscena, ASPECTO } from './escena.js';
import { creaPantalla, ORDINAL, temps, creaPanelMejoras, creaQualitat, creaCircuits, creaCurses } from './pantalla.js';
import { cocheConNiveles, EXPLICA } from './mejoras.js';
import { Cursa, reparteix, RIVALS, JO } from './rivals.js';
import { creaPartida, GPS } from './partida.js';
import { reglesFinal, tempsRivals, classificacioFinal, creaFantasma } from './final.js';
import { creaClassificacio, quiEs } from './classificacio.js';
import { creaSo } from './so.js';
import { creaAutomatica } from './qualitat.js';
import { creaBotiga, NOMS, puntsText } from './botiga.js';

// Tercer coche, solo para probar: el que sale de las barras de mejoras (tecla M). No se guarda.
const niveles = { motor: 0, ruedas: 0, deposito: 0, turbo: 0, chasis: 0 };
const calculaPrueba = () => { AJUSTES.coches.prova = cocheConNiveles(AJUSTES, niveles); };
calculaPrueba();

// Calidad gráfica: la de la dirección (?detall=auto, baix, mitja, alt o ultra) o, si no, la última elegida en el menú. Si nadie ha elegido nada, automática
const direccion = new URLSearchParams(location.search);
const ranura = direccion.has('prova') ? 'prova-' : '';      // con ?prova=1 se guarda aparte: sirve para probar sin tocar la partida de verdad
const memoria = {
  lee(k) { try { return localStorage.getItem(ranura + k); } catch { return null; } },
  guarda(k, v) { try { localStorage.setItem(ranura + k, v); } catch { /* sin permiso: no se recuerda */ } },
};
const triada = [direccion.get('detall'), memoria.lee('detall')].find(q => ['auto', 'baix', 'mitja', 'alt', 'ultra'].includes(q)) || 'auto';

const carrega = () => { if ('?' + direccion === location.search) location.reload(); else location.search = direccion; };
const vesA = q => { memoria.guarda('gp', q); direccion.set('gp', q); carrega(); };       // cambiar de circuito obliga a cargar otro paisaje

// Circuito: el de la dirección (?gp=gp1, gp2 o gp3) o el último elegido
const gp = [direccion.get('gp'), memoria.lee('gp')].find(q => q in FORMES) || 'gp1';
creaCircuits(gp, vesA);
const auto = triada === 'auto' ? creaAutomatica(AJUSTES, memoria, gp) : null, calidad = auto ? auto.nivell : triada;
creaQualitat(triada, q => { memoria.guarda('detall', q); direccion.set('detall', q); carrega(); }, auto?.nivell);   // hay que volver a cargar el paisaje
const pista = creaPista(AJUSTES, gp);
const sim = new Simulacion(AJUSTES, pista, 'prova');
const cursa = direccion.get('rivals') === '0' ? null : new Cursa(AJUSTES, pista, sim);      // con ?rivals=0 se corre en solitario
const escena = await creaEscena(document.getElementById('joc'), pista, AJUSTES, niveles, { baix: 'bajo', mitja: 'medio', alt: 'alto', ultra: 'alto' }[calidad], calidad, cursa?.rivals);
if (auto) {
  escena.posaNitidesa(auto.nitidesa);
  if (auto.nova) {      // primera vez en este ordenador: mide y, si conviene, carga otra calidad antes de enseñar nada
    document.getElementById('carregant').textContent = 'Ajustant els gràfics al teu ordinador…'; await new Promise(f => setTimeout(f, 600));
    if (auto.primera(escena.mideix(sim, 700)) && memoria.lee('qualitat')) { location.reload(); await new Promise(() => {}); }
  }
}
document.getElementById('carregant').remove();
const so = creaSo({ sim, cursa, pista, mon: escena.mon, nivells: niveles, memoria, musica: AJUSTES.musica });
let resultat = null;
const pantalla = creaPantalla(sim, cursa, () => resultat, () => [intentAra, partida.intents]);
const pulsadas = new Set();
let empezado = false, pausa = false;
const reinicia = () => { resultat = null; (cursa || sim).reinicia(); escena.reinicia(); auto?.comenca(); empezado = true; pausa = false; };
const ponPausa = v => { pausa = v && empezado && !capa() && sim.estado !== 'final'; pulsadas.clear(); };
const panel = { abierto: false, cierra() {}, alterna() {}, actualiza() {} };
let turno = ['prova', 'inicial', 'mejorado'];   // coches que recorre la tecla C; al mover una mejora entra el de prueba
const panelMejoras = creaPanelMejoras(AJUSTES, niveles, () => {
  calculaPrueba();
  turno = ['inicial', 'prova', 'mejorado'];
  sim.mejorVuelta.prova = null;      // con otras mejoras, el récord anterior ya no vale
  sim.cambiaCoche('prova');
});

// ---------- La partida: garaje, carrera, resultado y otra vez al garaje ----------
const $ = id => document.getElementById(id);
const partida = creaPartida(AJUSTES, memoria);
const botiga = creaBotiga({ r: escena.r, aj: AJUSTES, partida, detalle: { baix: 'bajo', mitja: 'medio', alt: 'alto', ultra: 'alto' }[calidad], alCorrer: corrPartida, so });
let enPartida = false, intentAra = 1, podi = null, podiObert = false;
const classifica = creaClassificacio(so), fantasma = creaFantasma(memoria, gp), capa = () => classifica.obert || podiObert;      // capa: hay una pantalla entera encima de la carrera
/** Vuelta de la final (sin rivales y con sus reglas) o carrera normal. */
function posaFinal(v) { sim.fi = v ? reglesFinal(AJUSTES, gp) : null; if (cursa) cursa.sola = v; escena.altres?.amaga(v); $('torna').hidden = v; escena.fantasma(null); }
function posaMode(v) { enPartida = v; sim.topeMonedes = v ? partida.topeCursa : 0; $('obreMillores').hidden = v; document.querySelectorAll('.nomesLliure').forEach(e => { e.hidden = v; }); if (v) { panel.cierra(); panelMejoras.cierra(); } }
function obreGaratge() {
  if (partida.perVeure) { veuGp(partida.perVeure); return; }      // GP acabado y sin enseñar
  if (partida.enFinal && partida.intent > partida.intents) { tancaCircuit(); return; }      // se recargó la página sin intentos y sin dar el tiempo por bueno
  if (partida.gp !== gp || auto?.canvia) { memoria.guarda('directe', '1'); vesA(partida.gp); return; }      // toca otro circuito o han cambiado los gráficos: se carga y se entra directo al garaje
  empezado = pausa = false; resultat = null; posaMode(true); botiga.obre();
}
function corrPartida() {
  partida.acabaDisseny(); ASPECTO.prova.diseno = partida.disseny;
  const fi = partida.enFinal; Object.assign(niveles, partida.nivells); calculaPrueba(); sim.mejorVuelta.prova = fi ? fantasma.temps : null; sim.cambiaCoche('prova'); posaMode(true); posaFinal(fi);
  if (fi) { sim.topeMonedes = 0; intentAra = partida.intent; fantasma.comenca(); } else cursa.prepara(partida.numero);
  botiga.tanca(); reinicia();
}
/** Gráficos automáticos: con la carrera acabada, mira si conviene otra calidad. Se cambia al volver al garaje. */
function revisaGrafics() { if (auto?.toca) { auto.revisa(escena.mideix(sim)); if (!auto.canvia) escena.posaNitidesa(auto.nitidesa); } }
function segueix() {
  revisaGrafics();
  if (resultat.final) { if (resultat.queden) corrPartida(); else tancaCircuit(); return; }
  partida.fixaOrdre(cursa.ordre); obreGaratge();
}

// ---------- Fin de un Gran Premio: su clasificación, la general y, tras el tercero, el podio ----------
const punts = n => puntsText(n), sola = v => { empezado = pausa = false; resultat = null; if (v) botiga.tanca(); };
function veuGp(n) {
  sola(true); const q = GPS[n - 1], c = partida.classificacioGp(q), meus = partida.punts(q);
  classifica.mostra({ titol: `Classificació ${NOMS[q].replace(' · ', ', ')}`, text: `Compta la teva millor cursa, la número ${c.numero}: hi vas quedar ${ORDINAL[c.lloc - 1]} i t’endús ${punts(meus)}. Els altres s’enduen els punts que van treure en aquella cursa.`, cap: 'Punts', boto: n === 1 ? 'Següent Gran Premi (Enter)' : 'Suma-ho a la general (Enter)',
    files: c.files.map(f => ({ qui: f.qui, total: f.punts })), seguent: () => n === 1 ? surtGp(n) : veuGeneral(n) });
}
function veuGeneral(n) {
  const abans = partida.general(n - 1), ara = partida.general(n), lloc = ara.findIndex(f => f.qui === JO), jo = ara[lloc], dif = lloc ? ara[0].punts - jo.punts : jo.punts - ara[1].punts;
  const resum = lloc ? `Vas ${ORDINAL[lloc]} amb ${punts(jo.punts)}, a ${dif} del primer.` : dif ? `Vas primer amb ${punts(jo.punts)} i en tens ${dif} d’avantatge.` : `Vas primer amb ${punts(jo.punts)}, empatat amb ${quiEs(ara[1].qui).nom}.`;
  classifica.mostra({ titol: n === 3 ? 'Classificació general final' : 'Classificació general', text: n === 3 ? resum.replace('Vas ', 'Has acabat ').replace('en tens', 'en treus') : `${resum} Queda un Gran Premi.`, cap: 'Punts', mou: true, boto: n === 3 ? 'Al podi (Enter)' : 'Següent Gran Premi (Enter)',
    files: ara.map(f => { const i = abans.findIndex(q => q.qui === f.qui); return { qui: f.qui, abans: abans[i].punts, llocAbans: i, suma: f.punts - abans[i].punts, total: f.punts }; }), seguent: () => surtGp(n) });
}
function surtGp(n) { partida.jaVist(n); classifica.tanca(); if (n === GPS.length) veuPodi(); else obreGaratge(); }
async function veuPodi() {
  const g = partida.general(GPS.length), lloc = g.findIndex(f => f.qui === JO), MAX = { motor: 10, ruedas: 10, deposito: 10, turbo: 0, chasis: 10 }, jo = { disseny: partida.disseny, nivells: partida.nivells }, cotxe = q => q === JO ? jo : { disseny: RIVALS[q].disseny, nivells: MAX };
  sola(true); podiObert = true; document.body.classList.add('portada'); $('portada').hidden = true;
  $('podiTitol').textContent = lloc ? `Has quedat ${ORDINAL[lloc]} de la general` : 'Has guanyat el campionat!'; $('podiText').textContent = `1r ${quiEs(g[0].qui).nom}, ${g[0].punts}. 2n ${quiEs(g[1].qui).nom}, ${g[1].punts}. 3r ${quiEs(g[2].qui).nom}, ${g[2].punts}.${lloc > 2 ? ` Tu, ${punts(g[lloc].punts)}.` : ''}`;
  $('podiSeguent').textContent = partida.enFinal ? 'Cap a la final (Enter)' : 'Torna al menú (Enter)';
  podi ??= await (await import('./podi.js')).creaPodi(escena.r, { baix: 'bajo', mitja: 'medio', alt: 'alto', ultra: 'alto' }[calidad]);
  await podi.posa(g.slice(0, 3).map(f => cotxe(f.qui)), lloc > 2 ? jo : null); $('podi').hidden = false; so.toca('podi');
}
$('podiSeguent').addEventListener('click', () => { if (!podiObert) return; podiObert = false; $('podi').hidden = true; if (partida.enFinal) obreGaratge(); else surt(); });

// ---------- La final ----------
function acabaVolta() {      // al cruzar la meta: apunta el intento y prepara lo que se enseña
  const t = Math.floor(sim.tiempo * 100 + 1e-4) / 100, q = partida.apuntaFinal(t), record = fantasma.acaba(t), r = tempsRivals(AJUSTES, gp, partida.llavor);
  const files = [...r.map((s, i) => ({ ...quiEs(i), temps: s })), { ...quiEs(JO), temps: q.millor }].sort((a, b) => a.temps - b.temps), lloc = files.findIndex(f => f.jo);
  return { final: true, files, record, queden: q.queden, titol: `La final, ${NOMS[gp].split(' · ')[1]}: intent ${q.intent} de ${partida.intents}`, text: `Amb ${q.millor === t ? 'aquest temps' : `el teu millor temps, ${temps(q.millor)},`} vas ${ORDINAL[lloc]} en aquest circuit.${q.queden ? ` Et queda ${q.queden === 1 ? 'un intent' : `${q.queden} intents`} i compta el millor.` : ''}` };
}
function tancaCircuit() { if (partida.tancaFinal()) veuFinal(); else obreGaratge(); }
function veuFinal() {
  const n = partida.finalFets, f = classificacioFinal(AJUSTES, partida, n), lloc = f.findIndex(q => q.qui === JO), jo = f[lloc], fi = n === GPS.length, vell = Number(memoria.lee('record-final')) || null, record = fi && (!vell || jo.total < vell - 0.004); if (record) memoria.guarda('record-final', String(jo.total));
  const d = Math.abs(jo.total - f[lloc ? 0 : 1].total), dif = d < 60 ? `${d.toFixed(2).replace('.', ',')} s` : temps(d); sola(true);
  classifica.mostra({ titol: `La final, ${n} de 3`, titolFi: !fi ? null : lloc ? `La final: has quedat ${ORDINAL[lloc]}` : 'Has guanyat la final!', text: `${lloc ? `Ets a ${dif} del primer.` : `Treus ${dif} al segon.`}${fi ? (record ? ' I és el teu rècord!' : ` El teu rècord és ${temps(vell)}.`) : ''}`, cap: n > 1 ? 'Suma de temps' : 'Temps', mou: n > 1, menorPrimer: true, sumaText: v => `+${temps(v)}`,
    format: temps, boto: fi ? 'Torna al menú (Enter)' : 'Següent circuit (Enter)', files: n > 1 ? f : f.map(({ qui, total }) => ({ qui, total })), seguent: () => { classifica.tanca(); if (fi) surt(); else obreGaratge(); } });
}

function surt() { revisaGrafics(); memoria.guarda('directe', ''); location.reload(); }
function juga() { if (!partida.hiHa || partida.finalAcabada) partida.nova(); obreGaratge(); }
function pintaPortada() {
  const hi = partida.hiHa, fi = partida.finalAcabada; $('nova').hidden = !hi || fi; $('repeteix').hidden = !fi || !AJUSTES.final.repetir; $('veuPodi').hidden = !hi || !partida.acabada || !!partida.perVeure;
  if (hi && partida.acabada) {
    const lloc = partida.general(3).findIndex(f => f.qui === JO), f = fi && classificacioFinal(AJUSTES, partida, 3), q = fi && f.findIndex(v => v.qui === JO);
    $('titolPortada').textContent = fi ? 'Partida acabada' : partida.perVeure ? 'Tercer Gran Premi acabat' : 'Toca la final';
    $('resumPartida').textContent = fi ? `${ORDINAL[lloc]} de la general i ${ORDINAL[q]} de la final, amb ${temps(f[q].total)}. En vols fer una altra?` : partida.perVeure ? 'Falta veure la classificació i el podi.' : `Has quedat ${ORDINAL[lloc]} de la general. Ara, una volta llançada a cada circuit.`;
    $('juga').textContent = fi ? 'Comença una partida nova (Enter)' : 'Continua la partida (Enter)'; return;
  }
  $('titolPortada').textContent = !hi ? 'Tres Grans Premis per Mallorca' : `Cursa ${partida.numero} de 4`;
  $('resumPartida').textContent = !hi ? 'Dotze curses. Agafa monedes, millora el cotxe i guanya els set rivals.' : `${NOMS[partida.gp]}. Tens ${partida.monedes} monedes${partida.total ? ` i ${puntsText(partida.total)} a la general` : ''}.`;
  $('juga').textContent = !hi ? 'Comença la partida (Enter)' : 'Continua la partida (Enter)';
}
// Borrar una partida empezada pide una segunda pulsación
let segur = false;
$('nova').addEventListener('click', e => { e.currentTarget.blur(); if (segur) { partida.nova(); obreGaratge(); } else { segur = true; e.currentTarget.textContent = 'Segur? S’esborrarà la d’ara'; } });

// Elegir carrera libre: cada una pone el coche que se espera que lleves en ella
const marcaCursa = cursa && creaCurses(cursa, (n, corre) => { triaCursa(n); if (corre) reinicia(); });
function triaCursa(n) {
  Object.assign(niveles, reparteix(AJUSTES.rivals.esperats[gp][n - 1], AJUSTES.rivals.nivell[gp])); calculaPrueba(); panelMejoras.pinta();
  sim.mejorVuelta.prova = null; sim.cambiaCoche('prova'); cursa.prepara(n); marcaCursa();
  document.querySelectorAll('.cotxeProva').forEach(e => { e.textContent = `Cotxe d’aquesta cursa: ${Object.entries(niveles).map(([k, v]) => `${EXPLICA[k].nom.toLowerCase()} ${v}`).join(', ')}`; });
}
$('lliure').addEventListener('click', e => { e.currentTarget.blur(); posaMode(false); posaFinal(false); reinicia(); }); $('repeteix').addEventListener('click', e => { e.currentTarget.blur(); if (partida.repeteixFinal()) obreGaratge(); }); $('veuPodi').addEventListener('click', e => { e.currentTarget.blur(); veuPodi(); });
$('juga').addEventListener('click', e => { e.currentTarget.blur(); juga(); }); $('surt').addEventListener('click', surt);
pintaPortada();
if (cursa) triaCursa(1); else { document.querySelector('.entrada').hidden = true; document.querySelectorAll('.filaCursa').forEach(e => { e.hidden = true; }); sim.reinicia(); }

// ---------- Teclado ----------
const alguna = (...t) => t.some(k => pulsadas.has(k)) ? 1 : 0;
const CONDUCIR = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (CONDUCIR.includes(e.code)) e.preventDefault();   // que no muevan la página ni los deslizadores
  if (e.repeat) return;
  const enBoton = e.target.tagName === 'BUTTON'; if (e.target.tagName === 'INPUT' && botiga.obert) return;      // escribiendo el número
  if (e.code === 'KeyN') { so.silencia(); return; }
  if (capa()) { if (e.code === 'Enter' && !enBoton) { if (classifica.obert) classifica.seguent(); else if (!$('podi').hidden) $('podiSeguent').click(); } return; }
  if (botiga.obert) { if (e.code === 'Enter' && !enBoton && botiga.fulla === 'millores') corrPartida(); return; }
  if (e.code === 'Escape') {                           // cierra el panel abierto o pone y quita la pausa
    if (panel.abierto || panelMejoras.abierto) { panel.cierra(); panelMejoras.cierra(); } else ponPausa(!pausa);
    return;
  }
  if (pausa) { if (e.code === 'Enter' && !enBoton) ponPausa(false); return; }
  pulsadas.add(e.code);
  if (e.code === 'Enter' && !enBoton) { if (!empezado) { if (cursa) juga(); else reinicia(); } else if (sim.estado === 'final') { if (enPartida) segueix(); else reinicia(); } }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sim.usaTurbo();
  if (e.code === 'KeyR') sim.vuelveAPista();
  if (e.code === 'KeyC' && !enPartida) sim.cambiaCoche(turno[(turno.indexOf(sim.coche) + 1) % turno.length]);
  if (e.code === 'KeyM' && !enPartida) { panel.cierra(); panelMejoras.alterna(); }
});
const alPulsar = (id, f) => document.getElementById(id).addEventListener('click', e => { e.currentTarget.blur(); f(); });
alPulsar('obreMillores', () => panelMejoras.alterna()); alPulsar('tancaMillores', () => panelMejoras.alterna());
alPulsar('continua', () => ponPausa(false)); alPulsar('torna', reinicia); alPulsar('altre', () => { if (resultat?.final) tancaCircuit(); }); alPulsar('seguent', () => { if (enPartida) { segueix(); return; } triaCursa(cursa.numero + 1); reinicia(); });
addEventListener('keyup', e => pulsadas.delete(e.code));
addEventListener('blur', () => pulsadas.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) ponPausa(true); });   // si se cambia de pestaña, la carrera espera

const teclas = () => ({
  gas: alguna('ArrowUp', 'KeyW'), freno: alguna('ArrowDown', 'KeyS'),
  giro: alguna('ArrowLeft', 'KeyA') - alguna('ArrowRight', 'KeyD'),
});

// ---------- Bucle ----------
const juego = { sim, pista, escena, cursa, partida, botiga, so, classifica, fantasma, auto, get podi() { return podi; }, mandos: teclas };   // «mandos» se puede cambiar para probar con el piloto automático
window.JOC = juego;
let antes = performance.now(), ultima = antes, f = 0;
// Con ?fps=1 sale abajo cómo va el ordenador: imágenes por segundo, calidad, nitidez y puntos de la pantalla. Sirve para probar otros ordenadores
const compta = direccion.has('fps') && Object.assign(document.createElement('div'), { id: 'comptador' }); let nImatges = 0, tCompta = antes; if (compta) document.body.append(compta);
function comptaImatges(ahora) { nImatges++; if (ahora - tCompta < 1000) return; compta.textContent = `${Math.round(nImatges * 1000 / (ahora - tCompta))} imatges/s · ${{ baix: 'baixa', mitja: 'mitjana', alt: 'alta', ultra: 'ultra' }[calidad]}${auto ? ' (auto)' : ''} · nitidesa ${Math.round(escena.nitidesa * 100)} % · ${innerWidth}×${innerHeight}`; nImatges = 0; tCompta = ahora; }
function fotograma(ahora) {
  const dt = Math.min(0.25, Math.max(0, (ahora - antes) / 1000));
  antes = ahora; if (compta) comptaImatges(ahora);
  if (botiga.obert) { so.actualitza(dt, false, null, 'menu'); botiga.dibuixa(dt); pantalla(0, false, false, true); requestAnimationFrame(fotograma); return; }
  if (podiObert) { so.actualitza(dt, false, null, $('podi').hidden ? null : 'podi'); if (podi && !$('podi').hidden) podi.dibuixa(dt); else { escena.r.setClearColor('#101419'); escena.r.clear(); } pantalla(0, false, false, true); requestAnimationFrame(fotograma); return; }
  if (classifica.obert) { so.actualitza(dt, false, null, 'menu'); classifica.anima(dt); pantalla(0, false, false, true); requestAnimationFrame(fotograma); return; }      // detrás queda la última imagen
  if (auto && empezado && !pausa && sim.estado === 'corre') { const n = auto.imatge((ahora - ultima) / 1000); if (n) escena.posaNitidesa(n); } ultima = ahora;
  if (!empezado) f = 0; else if (!pausa) f = cursa ? cursa.avanza(dt, juego.mandos) : sim.avanza(dt, juego.mandos());
  // Al cruzar la meta se apuntan una sola vez el puesto, los puntos y las monedas
  if (sim.fi && empezado && !pausa) { fantasma.grava(sim); escena.fantasma(sim.estado === 'corre' && !sim.llancant ? fantasma.onEra(sim.tiempo) : null); }
  if (empezado && enPartida && sim.fi && !resultat && sim.estado === 'final') resultat = acabaVolta();
  if (empezado && enPartida && !resultat && sim.estado === 'final') { const lloc = cursa.posicio; resultat = partida.acaba({ lloc, punts: cursa.punts(lloc), temps: +sim.tiempo.toFixed(2), monedes: sim.monedesCogides, ordre: cursa.ordre }); }
  escena.dibuja(sim, f, pausa ? 0 : dt);
  so.actualitza(dt, empezado && !pausa, escena.cam, empezado ? null : 'menu');          // antes que la pantalla, que se queda los avisos
  pantalla(pausa ? 0 : dt, empezado, pausa);
  panel.actualiza(sim.coche, dt);
  requestAnimationFrame(fotograma);
}
requestAnimationFrame(fotograma);
if (memoria.lee('directe') === '1') { memoria.guarda('directe', ''); if (cursa && partida.hiHa && !partida.finalAcabada) { so.engega(); obreGaratge(); } }      // viene de otro circuito: directo al garaje
