// EL MENÚ DE DISEÑO, dentro del garaje: color, acabado, llantas, número, zonas, rayas y logos.
// Solo cambia el diseño guardado en la partida; quien pinta el coche es pintura.js.
// Hay una sola paleta, siempre a la vista: da color a la parte que esté elegida (tria).
import { DISENO, PALETA, NOMS_PALETA, ACABATS, CAPES, LOGOS, disenoAlAzar } from './pintura.js';

const $ = id => document.getElementById(id);
const el = (tipo, clase = '', texto) => { const e = document.createElement(tipo); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; };
const boto = (clase, texto, f) => { const b = el('button', clase, texto); b.type = 'button'; b.addEventListener('click', f); return b; };

// Desde dónde se mira cada parte. Los nombres de la derecha son las cámaras de MIRA, en botiga.js
const VISTA = { color: 'general', llantas: 'ruedas', numero: 'porta', baix: 'costat', sostre: 'dalt', capo: 'capo', centrals: 'capo', fina: 'capo', quadres: 'porta', laterals: 'costat', rally: 'costat', logoCapo: 'capo', logoCostat: 'costat' };
// Con qué color sale cada cosa la primera vez, si no se confunde con el coche
const INICI = { baix: '#1d3a8a', sostre: '#d8322a', capo: '#25282d', centrals: '#d8322a', fina: '#e8791a', quadres: '#25282d', laterals: '#d8322a', rally: '#2f7fc8', logoCapo: '#d8322a', logoCostat: '#d8322a' };
const LLOCS = { logoCapo: 'Capó', logoCostat: 'Costats' };

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lluny = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(...p.map((v, i) => v - q[i])) > 110; };
// El selector del navegador no cambia nada si parte de un gris: se empieza por un color vivo
const viu = c => { const q = rgb(c); return Math.max(...q) - Math.min(...q) < 40 ? '#d8322a' : c; };

/** alCanviar(diseño) pinta el coche; mira(cámara) mueve la vista; alAcabar pasa a las mejoras. */
export function creaDisseny({ partida, fix, alCanviar, mira, alAcabar }) {
  let d = null, tria = 'color', lloc = 'logoCapo', passos = [], arrossega = false, segur = false;
  const darrer = {}, pintors = [];

  const color = k => k === 'color' || k === 'llantas' ? d[k] : k in LLOCS ? d[k]?.color : d.capes[k];
  const nom = k => k === 'color' ? 'carrosseria' : k === 'llantas' ? 'llantes' : k in LLOCS ? (k === 'logoCapo' ? 'logo del capó' : 'logos dels costats') : CAPES[k].nom.toLowerCase();
  // El color que tendría una parte apagada: el último que tuvo o uno que se vea sobre el coche
  const perDefecte = k => {
    const q = d.capes, fons = k === 'logoCapo' ? [q.capo || d.color, q.centrals, q.fina] : k === 'logoCostat' ? [d.color, q.rally] : k === 'centrals' || k === 'fina' ? [q.capo || d.color] : [d.color];
    return [darrer[k], INICI[k], '#f2f0ea', '#25282d', '#f5c518'].find(c => c && fons.every(f => !f || lluny(c, f))) || '#f2f0ea';
  };

  // Cada cambio se guarda en la partida. «passos» recuerda los anteriores para poder deshacer
  function canvia(f, { pas = true } = {}) {
    if (pas) { passos.push(JSON.stringify(d)); if (passos.length > 60) passos.shift(); }
    f(); partida.posaDisseny(d); segur = false; alCanviar(d); pinta();
  }
  const pinta = () => pintors.forEach(f => f());
  function elegeix(k) { tria = k; if (k in LLOCS) lloc = k; mira(VISTA[k]); pinta(); }
  function posaColor(c, op) {
    canvia(() => { if (tria === 'color' || tria === 'llantas') d[tria] = c; else if (tria in LLOCS) { darrer[tria] = c; if (d[tria]) d[tria].color = c; } else d.capes[tria] = darrer[tria] = c; }, op);
  }

  // Muestra de color: elige la parte para pintarla con la paleta
  function mostra(k) {
    const b = boto('mostra', undefined, () => { if (k in CAPES && !d.capes[k]) canvia(() => { d.capes[k] = perDefecte(k); }); elegeix(k); });
    pintors.push(() => { const c = color(k); b.style.setProperty('--c', c || 'transparent'); b.classList.toggle('buida', !c); b.setAttribute('aria-pressed', String(tria === k)); b.setAttribute('aria-label', `Tria el color: ${nom(k)}`); });
    return b;
  }
  const fila = (titol, ...fills) => { const f = el('div', 'fila'); f.append(el('span', '', titol), ...fills); return f; };
  const grup = (nomGrup, clase, ...fills) => { const g = el('div', clase); g.setAttribute('role', 'group'); g.setAttribute('aria-label', nomGrup); g.append(...fills); return g; };

  // ---------- Carrocería, llantas y número ----------
  const acabats = grup('Acabat', 'segments', ...Object.entries(ACABATS).map(([k, t]) => { const b = boto('', t, () => { if (d.acabado !== k) canvia(() => { d.acabado = k; }); mira('general'); }); pintors.push(() => b.setAttribute('aria-pressed', String(d.acabado === k))); return b; }));
  const numero = el('input', 'numero'); Object.assign(numero, { type: 'text', inputMode: 'numeric', maxLength: 2, autocomplete: 'off', placeholder: '–' }); numero.setAttribute('aria-label', 'Número del cotxe, de 0 a 99. Buit, sense número');
  numero.addEventListener('focus', () => { mira(VISTA.numero); numero.select(); });
  numero.addEventListener('input', () => { const n = numero.value.replace(/\D/g, ''); numero.value = n; if (n !== d.numero) canvia(() => { d.numero = n; }); });
  numero.addEventListener('keydown', e => { if (e.key === 'Enter') numero.blur(); });
  pintors.push(() => { if (numero.value !== d.numero) numero.value = d.numero; });
  const etiqueta = el('label', 'fila'); etiqueta.append(el('span', '', 'Número'), numero);
  const base = el('div', 'base'); base.append(fila('Color', mostra('color'), acabats), fila('Llantes', mostra('llantas')), etiqueta);

  // ---------- Zonas y rayas: el nombre la pone y la quita; la muestra elige su color ----------
  const capes = grup('Zones i ratlles', 'capes', ...Object.keys(CAPES).map(k => {
    const b = boto('', CAPES[k].nom, () => { canvia(() => { if (d.capes[k]) { darrer[k] = d.capes[k]; delete d.capes[k]; } else d.capes[k] = perDefecte(k); }); if (d.capes[k]) elegeix(k); else if (tria === k) elegeix('color'); });
    pintors.push(() => b.setAttribute('aria-pressed', String(!!d.capes[k])));
    const c = el('div', 'capa'); c.append(b, mostra(k)); return c;
  }));

  // ---------- Logos: se elige el sitio y luego el dibujo ----------
  const llocs = grup('Lloc del logo', 'segments', ...Object.entries(LLOCS).map(([k, t]) => { const b = boto('', t, () => elegeix(k)); pintors.push(() => b.setAttribute('aria-pressed', String(lloc === k))); return b; }));
  const icona = k => { const c = document.createElement('canvas'), a = LOGOS[k].ample ? 2 : 1, W = c.width = 96 * a, H = c.height = 96, x = c.getContext('2d'), i = el('i'); x.setTransform(W * 0.46, 0, 0, W * 0.46, W / 2, H / 2); LOGOS[k].pinta(x); const u = `url(${c.toDataURL()})`; i.style.maskImage = u; return i; };
  const logos = grup('Logo', 'logos', ...[null, ...Object.keys(LOGOS)].map(k => {
    const b = boto('', k ? undefined : 'Cap', () => { canvia(() => { if (d[lloc]) darrer[lloc] = d[lloc].color; d[lloc] = k && { tipus: k, color: d[lloc]?.color || perDefecte(lloc) }; }); elegeix(lloc); });
    if (k) { b.classList.toggle('ample', !!LOGOS[k].ample); b.append(icona(k)); b.setAttribute('aria-label', b.title = LOGOS[k].nom); }
    pintors.push(() => b.setAttribute('aria-pressed', String((d[lloc]?.tipus || null) === k))); return b;
  }));
  const capLogos = el('div', 'titol'); capLogos.append(el('h3', '', 'Logos'), llocs, mostraLogo());
  function mostraLogo() { const b = boto('mostra', undefined, () => elegeix(lloc)); pintors.push(() => { const c = color(lloc); b.style.setProperty('--c', c || 'transparent'); b.classList.toggle('buida', !c); b.disabled = !c; b.setAttribute('aria-pressed', String(tria === lloc)); b.setAttribute('aria-label', `Tria el color: ${nom(lloc)}`); }); return b; }

  // ---------- Paleta ----------
  const quin = el('b'), altre = el('input'), altreCaixa = el('label', 'altre', 'Un altre'); altre.type = 'color'; altreCaixa.append(altre);
  altre.addEventListener('input', () => { posaColor(altre.value, { pas: !arrossega }); arrossega = true; });      // arrastrar por el selector cuenta como un solo cambio
  altre.addEventListener('change', () => { arrossega = false; });
  const colors = grup('Paleta de colors', 'paleta', ...PALETA.map((c, i) => { const b = boto('color', undefined, () => posaColor(c)); b.style.setProperty('--c', c); b.setAttribute('aria-label', b.title = NOMS_PALETA[i]); pintors.push(() => b.setAttribute('aria-pressed', String(color(tria) === c))); return b; }), altreCaixa);
  const dock = el('div', 'dock'), diu = el('p'); diu.append('Color: ', quin); dock.append(diu, colors);
  pintors.push(() => { quin.textContent = nom(tria); const c = color(tria) || perDefecte(tria) || '#d8322a'; if (!arrossega) altre.value = viu(c); altreCaixa.classList.toggle('actiu', !!color(tria) && !PALETA.includes(color(tria))); });

  // ---------- Botones ----------
  const desfes = boto('boto', 'Desfés', () => { if (!passos.length) return; const abans = passos.pop(); canvia(() => { d = JSON.parse(abans); }, { pas: false }); });
  pintors.push(() => { desfes.disabled = !passos.length; });
  const accions = el('div', 'eines');
  accions.append(boto('boto', 'A l’atzar', () => { canvia(() => { d = disenoAlAzar(d.numero); }); elegeix('color'); }), boto('boto', 'Blanc i llis', () => { canvia(() => { d = { ...structuredClone(DISENO), capes: {} }; }); elegeix('color'); }), desfes);
  const fet = boto('boto fort corre', '', e => { if (fix && !segur) { segur = true; pinta(); return; } if (e.detail) fet.blur(); partida.acabaDisseny(); alAcabar(); });
  pintors.push(() => { fet.textContent = !fix ? 'Fet: a les millores' : segur ? 'Segur? Ja no es podrà canviar' : 'Confirma el disseny'; });

  const cos = el('div', 'cosDisseny'); cos.append(base, el('h3', '', 'Zones i ratlles'), capes, capLogos, logos);
  $('cosDisseny').append(cos, dock, accions, fet);

  return {
    /** Al entrar: coge el diseño de la partida y enseña el coche entero. */
    obre() { d = structuredClone(partida.disseny); passos = []; segur = arrossega = false; lloc = 'logoCapo'; cos.scrollTop = 0; elegeix('color'); },
  };
}
