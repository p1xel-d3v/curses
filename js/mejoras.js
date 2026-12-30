// LAS MEJORAS: convierten niveles de 0 a 10 en un coche.
// Nivel 0 = coche «inicial» de ajustes.js; nivel 10 = «mejorado»; los demás, a medio camino.

// Qué cambia cada mejora
export const MEJORAS = {
  motor: ['velocidad', 'aceleracion'],
  ruedas: ['agarre', 'barro', 'derrape', 'giro', 'enderezar', 'frenada'],
  deposito: ['deposito'],
  turbo: ['duracionTurbo', 'empujeTurbo'],                          // y los usos, que suben de golpe en los niveles de «nivelesUso»
  chasis: ['choque'],
};

export function cocheConNiveles(ajustes, niveles) {
  const a = ajustes.coches.inicial, b = ajustes.coches.mejorado, coche = { ...a };
  for (const [mejora, claves] of Object.entries(MEJORAS)) {
    let n = (niveles[mejora] || 0) / 10;
    if (mejora === 'deposito') n **= ajustes.gasolina.curvaDeposito;
    for (const k of claves) coche[k] = n === 1 ? b[k] : a[k] + (b[k] - a[k]) * n;
  }
  const saltos = ajustes.turbo.nivelesUso, dados = saltos.filter(n => (niveles.turbo || 0) >= n).length;
  coche.usosTurbo = Math.round(a.usosTurbo + (b.usosTurbo - a.usosTurbo) * dados / saltos.length);
  return coche;
}

// Qué se le cuenta al jugador de cada mejora: para qué sirve y qué da en números.
// Los números salen de ajustes.js, así que nunca se quedan viejos. Lo usará también la compra de la fase 4.
const coma = (v, d = 0) => v.toFixed(d).replace('.', ',');
export const EXPLICA = {
  motor: { nom: 'Motor', per: 'Corre més i accelera més fort.', dada: c => `${coma(c.velocidad)} km/h` },
  ruedas: { nom: 'Rodes', per: 'S’aferra a les corbes, derrapa menys i frena abans.', dada: (c, a) => c.agarre === a.agarre ? 'de sèrie' : `+${coma((c.agarre / a.agarre - 1) * 100)} % d’adherència, +${coma((c.frenada / a.frenada - 1) * 100)} % de fre` },
  deposito: { nom: 'Dipòsit', per: 'Més benzina: has d’agafar menys bidons.', dada: c => `${coma(c.deposito)} litres` },
  turbo: { nom: 'Turbo', per: 'Més turbos per cursa, més llargs i més forts.', dada: c => `${c.usosTurbo} ${c.usosTurbo === 1 ? 'turbo' : 'turbos'} de ${coma(c.duracionTurbo, 1)} s` },
  chasis: { nom: 'Xassís', per: 'Perds menys velocitat quan xoques.', dada: (c, a) => c.choque === a.choque ? 'de sèrie' : `perds un ${coma((1 - c.choque / a.choque) * 100)} % menys` },
};
/** Texto del nivel actual y del siguiente (null si ya está al máximo). */
export function explicaNivel(ajustes, mejora, nivel) {
  const a = ajustes.coches.inicial, dada = n => EXPLICA[mejora].dada(cocheConNiveles(ajustes, { [mejora]: n }), a);
  return { ara: dada(nivel), seguent: nivel < 10 ? dada(nivel + 1) : null };
}
