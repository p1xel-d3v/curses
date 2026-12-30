// LA CLASIFICACIÓN: ocho filas que suman y cambian de sitio. Sirve para los puntos de los Grandes Premios y para los tiempos de la final.
import { RIVALS, JO } from './rivals.js';

const $ = id => document.getElementById(id);
const el = (tipo, clase, texto) => { const e = document.createElement(tipo); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; };
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
export const quiEs = qui => qui === JO ? { nom: 'Tu', color: '#ffffff', jo: true } : { nom: RIVALS[qui].nom, color: RIVALS[qui].color, jo: false };

export function creaClassificacio(so) {
  let obert = false, files = [], fase = 'quieta', rellotge = 0, op = null, tic = 0;
  const fila = f => {
    const q = quiEs(f.qui), li = el('li', q.jo ? 'jo' : ''), lloc = el('span', 'num'), punt = el('i'), canvi = el('span', 'canvi'), suma = el('span', 'suma', f.suma === undefined ? '' : op.sumaText(f.suma)), total = el('b');
    punt.style.background = q.color; li.append(lloc, canvi, punt, el('span', 'nom', q.nom), suma, total);
    return { ...f, li, lloc, canvi, total };
  };
  // Cuenta: 0 = como estaba antes, 1 = ya sumado
  const compta = k => { for (const f of files) f.total.textContent = op.format(f.abans + (f.total1 - f.abans) * k); };
  function colloca(final) {
    for (const f of files) {
      const i = final ? f.despres : f.primer, d = f.primer - f.despres; f.li.style.setProperty('--i', i); f.lloc.textContent = String(i + 1);
      f.canvi.textContent = final && op.mou && d ? (d > 0 ? `▲ ${d}` : `▼ ${-d}`) : ''; f.canvi.className = 'canvi' + (d > 0 ? ' puja' : '');
      f.li.style.zIndex = f.qui === JO ? 2 : 1;
    }
  }
  function acaba() { fase = 'quieta'; if (op.titolFi) $('classificaTitol').textContent = op.titolFi; compta(1); colloca(true); $('classifica').classList.add('sumat'); }
  $('classificaSeguent').addEventListener('click', () => { if (!obert) return; if (fase !== 'quieta') { acaba(); return; } op.seguent(); });

  return {
    get obert() { return obert; },
    /** files = [{ qui, abans, suma, total }] en el orden final. mou: empiezan como estaban antes, suman y se recolocan. menorPrimer: gana el número más pequeño (tiempos). titolFi: título que sale cuando ya se han movido. */
    mostra(o) {
      op = { sumaText: v => `+${v}`, format: v => String(Math.round(v)), ...o }; obert = true;
      files = o.files.map((f, i) => ({ ...fila({ ...f, abans: f.abans ?? f.total }), total1: f.total, despres: i }));
      const abans = [...files].sort((a, b) => (o.menorPrimer ? a.abans - b.abans : b.abans - a.abans) || (a.llocAbans ?? 0) - (b.llocAbans ?? 0)); abans.forEach((f, i) => { f.primer = o.mou ? i : f.despres; });
      $('classificaTitol').textContent = o.titol; $('classificaText').textContent = o.text; $('classificaSeguent').textContent = o.boto; $('classificaCap').textContent = o.cap;
      $('classificaLlista').replaceChildren(...files.map(f => f.li)); $('classifica').classList.toggle('sumat', false); $('classifica').classList.toggle('mou', !!o.mou); $('classifica').hidden = false;
      if (o.mou && !quiet.matches) { compta(0); colloca(false); fase = 'espera'; rellotge = 0; tic = 0; } else acaba();
    },
    seguent() { $('classificaSeguent').click(); },
    tanca() { obert = false; $('classifica').hidden = true; },
    /** Una vez por imagen: espera un poco, suma los números y recoloca las filas. */
    anima(dt) {
      if (!obert || fase === 'quieta') return; rellotge += dt;
      if (fase === 'espera' && rellotge > 0.9) { fase = 'suma'; rellotge = 0; }
      else if (fase === 'suma') { const k = Math.min(1, rellotge / 1.1); compta(k); if (Math.floor(rellotge / 0.11) !== tic) { tic = Math.floor(rellotge / 0.11); so?.toca('suma'); } if (k === 1) { fase = 'pausa'; rellotge = 0; } }
      else if (fase === 'pausa' && rellotge > 0.35) { acaba(); const jo = files.find(f => f.qui === JO); if (jo.despres < jo.primer) so?.toca('puja'); }
    },
  };
}