// LA FINAL: una vuelta lanzada en cada circuito. Aquí están los tiempos de los rivales y el coche fantasma (la mejor vuelta grabada).
// No se dibuja nada. Los números están en ajustes.js, bloque «final».
import { GPS } from './partida.js';
import { JO } from './rivals.js';

// Quién es el más rápido, el segundo… en cada circuito. Cada uno tiene su terreno, así la suma se va moviendo
const ORDRE = { gp1: [2, 1, 4, 0, 6, 5, 3], gp2: [1, 2, 4, 0, 5, 3, 6], gp3: [1, 2, 4, 6, 0, 3, 5] };

/** Lo que hace la simulación distinto en la final (simulacion.js, «fi»). */
export const reglesFinal = (aj, gp) => ({ abans: aj.final.abans[gp], gasto: aj.final.gasto[gp], bidon: aj.final.bidon[gp], aviso: aj.final.aviso[gp] });

/** Tiempo de cada rival en un circuito. Con la misma «llavor» salen siempre iguales: no miran el tiempo del jugador. */
export function tempsRivals(aj, gp, llavor) {
  const f = aj.final, t = [], g = GPS.indexOf(gp) + 1;
  ORDRE[gp].forEach((qui, i) => { const q = Math.sin(llavor * 12.9898 + qui * 78.233 + g * 37.719) * 43758.5453, atzar = (q - Math.floor(q)) * 2 - 1; t[qui] = Math.round((f.primer[gp] + (f.darrer[gp] - f.primer[gp]) * i / 6) * (1 + atzar * f.sort) * 100) / 100; });
  return t;
}

/** Tabla de la final con los primeros «n» circuitos: la suma de tiempos, la de antes y lo que ha hecho cada uno en el último. */
export function classificacioFinal(aj, partida, n) {
  const files = Array.from({ length: 8 }, (_, qui) => ({ qui, abans: 0, suma: 0, total: 0 }));
  GPS.slice(0, n).forEach((gp, i) => { const r = tempsRivals(aj, gp, partida.llavor); for (const f of files) { const t = f.qui === JO ? partida.millorFinal(gp) : r[f.qui]; if (i < n - 1) f.abans += t; else f.suma = t; f.total += t; } });
  return files.sort((a, b) => a.total - b.total);
}

// ---------- El coche fantasma ----------
const PAS = 0.1;                               // segundos entre un punto grabado y el siguiente
/** Graba la vuelta que se está haciendo y guarda la mejor de cada circuito en el navegador. */
export function creaFantasma(memoria, gp) {
  const CLAU = 'fantasma-' + gp; let vell = llegeix(), nou = [], ant = null;
  function llegeix() { try { const q = JSON.parse(memoria.lee(CLAU)); return q && q.t > 0 && Array.isArray(q.d) && q.d.length > 30 && q.d.length % 3 === 0 && q.d.every(Number.isFinite) ? q : null; } catch { return null; } }
  return {
    get temps() { return vell?.t ?? null; },
    comenca() { nou = []; ant = null; },
    /** Una vez por imagen, mientras se corre. Los puntos quedan a intervalos iguales aunque las imágenes no lo sean. */
    grava(sim) {
      if (sim.llancant || sim.estado !== 'corre') return; const ara = { t: sim.tiempo, x: sim.x, z: sim.z, a: sim.angulo }; ant ??= ara;
      while (nou.length / 3 * PAS <= ara.t) { const k = ara.t > ant.t ? Math.max(0, Math.min(1, (nou.length / 3 * PAS - ant.t) / (ara.t - ant.t))) : 1, da = Math.atan2(Math.sin(ara.a - ant.a), Math.cos(ara.a - ant.a)); nou.push(Math.round((ant.x + (ara.x - ant.x) * k) * 100) / 100, Math.round((ant.z + (ara.z - ant.z) * k) * 100) / 100, Math.round((ant.a + da * k) * 1000) / 1000); }
      ant = ara;
    },
    /** Fin de la vuelta: si es la mejor, se guarda. Devuelve true si es récord. */
    acaba(t) { if (vell && vell.t <= t || nou.length <= 30) return false; vell = { t, d: nou }; memoria.guarda(CLAU, JSON.stringify(vell)); return true; },
    /** Dónde iba en la mejor vuelta a los «t» segundos, o null. */
    onEra(t) {
      if (!vell || t <= 0) return null; const i = Math.floor(t / PAS), d = vell.d; if ((i + 1) * 3 + 2 >= d.length) return null;
      const k = t / PAS - i, a = i * 3, b = a + 3, da = Math.atan2(Math.sin(d[b + 2] - d[a + 2]), Math.cos(d[b + 2] - d[a + 2]));
      return { x: d[a] + (d[b] - d[a]) * k, z: d[a + 1] + (d[b + 1] - d[a + 1]) * k, angulo: d[a + 2] + da * k, v: Math.hypot(d[b] - d[a], d[b + 1] - d[a + 1]) / PAS };
    },
  };
}