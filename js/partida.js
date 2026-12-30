// LA PARTIDA: las 12 carreras seguidas, las monedas, las mejoras compradas, los puntos y la final. Aquí no se dibuja nada.
// Se guarda sola en el navegador después de cada compra y de cada carrera.
import { netejaDisseny } from './pintura.js';
import { JO, ordrePrevist } from './rivals.js';

export const GPS = ['gp1', 'gp2', 'gp3'];
export const CURSES = 4;                       // carreras de cada Gran Premio
const CLAU = 'partida', MILLORES = ['motor', 'ruedas', 'deposito', 'turbo', 'chasis'];

/** memoria = { lee(clave), guarda(clave, texto) }. */
export function creaPartida(aj, memoria) {
  const finalBuida = () => ({ llavor: Math.floor(Math.random() * 1e6), fets: 0, temps: { gp1: [], gp2: [], gp3: [] } });
  const M = aj.monedes, buida = () => ({ v: 1, cursa: 0, monedes: M.inicials, nivells: Object.fromEntries(MILLORES.map(k => [k, 0])), resultats: [], disseny: netejaDisseny(), dissenyFet: false, vist: 0, final: finalBuida() });
  let p = llegeix(), visita = null;            // visita: niveles que tenía al entrar en el garaje; lo comprado después se puede deshacer

  // Si lo guardado está roto o no cuadra, se descarta: es mejor empezar de nuevo que jugar con números raros
  function llegeix() {
    try {
      const q = JSON.parse(memoria.lee(CLAU)), enter = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
      const be = q && q.v === 1 && enter(q.cursa, GPS.length * CURSES) && enter(q.monedes, 9999) && MILLORES.every(k => enter(q.nivells?.[k], 10)) && Array.isArray(q.resultats) && q.resultats.length === q.cursa && q.resultats.every(r => enter(r?.lloc, 8) && enter(r.punts, 99));
      if (!be) return null; q.disseny = netejaDisseny(q.disseny); q.dissenyFet = !!q.dissenyFet;      // un diseño roto no estropea la partida: vuelve a blanco
      // Partidas de antes de la clasificación general: se rellena lo que falta con el orden de llegada previsto
      q.resultats.forEach((r, i) => { if (!(Array.isArray(r.ordre) && r.ordre.length === 8 && new Set(r.ordre).size === 8 && r.ordre.every(v => enter(v, 7)) && r.ordre[r.lloc - 1] === JO)) r.ordre = ordrePrevist(GPS[Math.floor(i / CURSES)], i % CURSES + 1, Math.max(1, r.lloc)); });
      const fets = Math.floor(q.cursa / CURSES); if (!enter(q.vist, fets)) q.vist = Math.min(fets, GPS.length - 1);
      const f = q.final, temps = l => Array.isArray(l) && l.every(t => Number.isFinite(t) && t > 0);
      if (!(f && enter(f.fets, 3) && Number.isInteger(f.llavor) && GPS.every((g, i) => temps(f.temps?.[g]) && (i >= f.fets || f.temps[g].length)))) q.final = finalBuida();
      return q;
    } catch { return null; }
  }
  const desa = () => memoria.guarda(CLAU, JSON.stringify(p));

  return {
    get hiHa() { return !!p; },
    get acabada() { return !!p && p.cursa >= GPS.length * CURSES; },
    /** La final: una vuelta lanzada en cada circuito, cuando ya se han corrido los tres Grandes Premios. */
    get enFinal() { return this.acabada && p.final.fets < GPS.length; }, get finalAcabada() { return this.acabada && p.final.fets >= GPS.length; },
    get gp() { return GPS[Math.min(GPS.length - 1, this.acabada ? p.final.fets : Math.floor((p?.cursa || 0) / CURSES))]; },
    get numero() { return (p?.cursa || 0) % CURSES + 1; },          // carrera dentro del GP: 1 a 4
    get monedes() { return p.monedes; },
    get nivells() { return p.nivells; },
    get topall() { return this.acabada ? M.topall.gp3 : M.topall[this.gp]; },
    get preu() { return M.preu; },
    get topeCursa() { return M.topeCursa[this.gp]; },
    get resultats() { return p.resultats; },
    /** La pintura del coche. dissenyFet: ya se ha elegido una vez. Con disseny.fix, después ya no se cambia. */
    get disseny() { return p.disseny; }, get dissenyFet() { return p.dissenyFet; }, get dissenyTancat() { return aj.disseny.fix && p.dissenyFet; },
    posaDisseny(d) { if (this.dissenyTancat) return false; p.disseny = netejaDisseny(d); desa(); return true; },
    acabaDisseny() { if (!p.dissenyFet) { p.dissenyFet = true; desa(); } },
    /** Resultados de un GP y sus puntos: cuenta solo la mejor carrera. Los puntos se dan al acabar el GP, no antes. */
    delGp(gp) { const i = GPS.indexOf(gp) * CURSES; return p.resultats.slice(i, i + CURSES); },
    punts(gp) { return Math.max(0, ...this.delGp(gp).map(r => r.punts)); },
    acabat(gp) { return this.delGp(gp).length === CURSES; },
    get total() { return GPS.reduce((a, g) => a + (this.acabat(g) ? this.punts(g) : 0), 0); },
    millorLloc(gp) { const l = this.delGp(gp).map(r => r.lloc); return l.length ? Math.min(...l) : null; },
    /** Clasificación de un GP: la de la mejor carrera del jugador, entera. Cada rival se lleva los puntos que sacó en ella. */
    classificacioGp(gp) {
      const l = this.delGp(gp), n = l.findIndex(r => r.lloc === this.millorLloc(gp)); if (n < 0) return null;
      return { numero: n + 1, lloc: l[n].lloc, files: l[n].ordre.map((qui, i) => ({ qui, lloc: i + 1, punts: aj.carrera.punts[i] })) };
    },
    /** La general después de los primeros «n» GP. Si hay empate, va delante quien tiene mejores puestos y, si no, quien quedó mejor en el último. */
    general(n) {
      const t = Array.from({ length: 8 }, (_, qui) => ({ qui, punts: 0, llocs: [] }));
      for (const g of GPS.slice(0, n)) for (const f of this.classificacioGp(g).files) { t[f.qui].punts += f.punts; t[f.qui].llocs.push(f.lloc); }
      const millors = f => [...f.llocs].sort((a, b) => a - b);
      return t.sort((a, b) => { if (a.punts !== b.punts) return b.punts - a.punts; const x = millors(a), y = millors(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return (a.llocs.at(-1) || 0) - (b.llocs.at(-1) || 0); });
    },
    /** GP acabado del que aún no se ha enseñado la clasificación (1 a 3), o 0. */
    get perVeure() { const n = Math.floor((p?.cursa || 0) / CURSES); return p && n > p.vist ? p.vist + 1 : 0; },
    jaVist(n) { if (n > p.vist) { p.vist = n; desa(); } },

    // ---------- La final ----------
    get intents() { return aj.final.intents; }, get llavor() { return p.final.llavor; }, get finalFets() { return p.final.fets; },
    tempsFinal(gp) { return p.final.temps[gp]; },
    millorFinal(gp) { const l = p.final.temps[gp]; return l.length ? Math.min(...l) : null; },
    get intent() { return p.final.temps[this.gp].length + 1; },
    apuntaFinal(temps) { const gp = this.gp, l = p.final.temps[gp]; if (!this.enFinal || l.length >= this.intents) return null; const abans = this.millorFinal(gp); l.push(temps); desa(); return { gp, intent: l.length, temps, abans, millor: Math.min(...l), queden: this.intents - l.length }; },
    /** Da por bueno el circuito y pasa al siguiente. */
    tancaFinal() { if (!this.enFinal || !p.final.temps[this.gp].length) return false; p.final.fets++; desa(); return true; },
    /** Otra final con el mismo coche y otros tiempos de los rivales. Solo con la partida acabada y si ajustes.js lo permite. */
    repeteixFinal() { if (!aj.final.repetir || !this.finalAcabada) return false; p.final = finalBuida(); desa(); return true; },
    get totalFinal() { return GPS.slice(0, p.final.fets).reduce((a, g) => a + this.millorFinal(g), 0); },

    nova() { p = buida(); visita = null; desa(); },
    entraGaratge() { visita = { ...p.nivells }; },
    /** Por qué no se puede comprar un nivel más: 'topall', 'monedes' o null si se puede. */
    impediment(k) { return p.nivells[k] >= this.topall ? 'topall' : p.monedes < M.preu ? 'monedes' : null; },
    compra(k) { if (this.impediment(k)) return false; p.nivells[k]++; p.monedes -= M.preu; desa(); return true; },
    comprats(k) { return visita ? p.nivells[k] - visita[k] : 0; },
    desfes(k) { if (this.comprats(k) < 1) return false; p.nivells[k]--; p.monedes += M.preu; desa(); return true; },
    /** Apunta la carrera acabada y pasa a la siguiente. */
    acaba({ lloc, punts, temps, monedes, ordre }) {
      const guany = Math.min(monedes, this.topeCursa), gp = this.gp, numero = this.numero;
      p.resultats.push({ lloc, punts, temps, monedes: guany, ordre: ordre || ordrePrevist(gp, numero, lloc) }); p.monedes += guany; p.cursa++; visita = null; desa();
      return { gp, numero, lloc, punts, guany, monedes: p.monedes, millor: this.punts(gp), millorLloc: this.millorLloc(gp), total: this.total, fiGp: numero === CURSES, acabada: this.acabada };
    },
    /** Los que llegan después del jugador pueden cambiar de orden: se guarda el que se ve en pantalla al salir. */
    fixaOrdre(ordre) { const r = p.resultats.at(-1); if (r && ordre[r.lloc - 1] === JO) { r.ordre = ordre; desa(); } },
  };
}
