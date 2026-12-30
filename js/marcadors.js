// EL CUENTAKILÓMETROS Y EL MINIMAPA. Solo dibujo: leen la simulación y no la cambian.
// Las marchas y las revoluciones son de adorno: la simulación no tiene marchas.
const SVG = 'http://www.w3.org/2000/svg';
const crea = (padre, tipo, atributos = {}, texto) => { const e = document.createElementNS(SVG, tipo); for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v); if (texto !== undefined) e.textContent = texto; padre.append(e); return e; };
const pon = (el, v) => { if (el.textContent !== v) el.textContent = v; };

// ---------- Reloj: revoluciones en el centro, gasolina a la izquierda y turbo a la derecha ----------
const C = 160, GR = Math.PI / 180;
const punto = (a, r) => [C + r * Math.cos(a * GR), C + r * Math.sin(a * GR)].map(v => v.toFixed(2)).join(' ');
const arco = (a, b, r) => `M${punto(a, r)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${punto(b, r)}`;
const RPM0 = 150, RPM1 = 390, MAXRPM = 8, ROJO = 7;                  // ángulos del reloj; miles de vueltas
const GAS = [150, 262], TURBO = [390, 278];                          // de abajo hacia arriba, uno a cada lado
const MARCHAS = [0.2, 0.37, 0.56, 0.77, 1.02];                       // parte de la velocidad máxima a la que se acaba cada marcha

/** Marcha y revoluciones que tocan a la velocidad que lleva un coche. Lo usan el reloj y el sonido. rpm: miles de vueltas; marxa: 0 a 4. */
export function creaMarxes(sim) {
  let rpm = 0.9, m = 0;
  return dt => {
    const kmh = sim.kmh, v = kmh / sim.p.velocidad, atras = sim.vx * Math.sin(sim.angulo) + sim.vz * Math.cos(sim.angulo) < -0.5;
    while (m < 4 && v > MARCHAS[m]) m++;
    while (m > 0 && v < MARCHAS[m - 1] * 0.86) m--;
    const quiere = atras ? 1 + Math.min(4, kmh / 9) : Math.max(sim.acelera && kmh < 4 ? 2.6 : 0.9, Math.min(7.8, 7.1 * v / MARCHAS[m]));
    rpm += (quiere - rpm) * (1 - Math.exp(-13 * dt));
    return { rpm, marxa: m, atras };
  };
}

export function creaRellotge(svg, sim) {
  svg.setAttribute('viewBox', '0 0 320 320');
  crea(svg, 'circle', { cx: C, cy: C, r: 157, class: 'esfera' });
  const aro = crea(svg, 'circle', { cx: C, cy: C, r: 129, class: 'aro' });
  const deg = v => RPM0 + (RPM1 - RPM0) * v / MAXRPM;
  crea(svg, 'path', { d: arco(deg(ROJO), deg(MAXRPM), 119), class: 'zonaRoja' });
  const barrido = crea(svg, 'path', { d: arco(RPM0, RPM1, 104), class: 'barrido', pathLength: 100 });
  for (let i = 0; i <= MAXRPM * 4; i++) {
    const v = i / 4, gorda = i % 4 === 0;
    crea(svg, 'path', { d: `M${punto(deg(v), 124)}L${punto(deg(v), gorda ? 111 : 118)}`, class: `ratlla${gorda ? ' gran' : ''}${v >= ROJO ? ' vermella' : ''}` });
    if (gorda) { const [x, y] = punto(deg(v), 96).split(' '); crea(svg, 'text', { x, y: +y + 5, class: `xifra${v >= ROJO ? ' vermella' : ''}` }, v); }
  }
  // Gasolina
  crea(svg, 'path', { d: arco(...GAS, 143), class: 'canal' });
  const gas = crea(svg, 'path', { d: arco(...GAS, 143), class: 'gas', pathLength: 100 });
  crea(svg, 'path', { d: 'M93 262h13v-20a3 3 0 0 0-3-3h-7a3 3 0 0 0-3 3zM96 243h7v6h-7zM106 246l5 4v9a2.200 2.200 0 0 1-4.400 0', class: 'icona' });
  const litros = crea(svg, 'text', { x: 118, y: 258, class: 'peu litres' });
  // Turbo
  const usos = crea(svg, 'g');
  crea(svg, 'path', { d: 'M194 238l-10 14h7l-3 11 11-15h-7z', class: 'icona' });
  const quedan = crea(svg, 'text', { x: 206, y: 258, class: 'peu' });
  let segmentos = [];
  function reparte(n) {
    const hueco = 4, largo = (TURBO[0] - TURBO[1] - hueco * (n - 1)) / n;
    usos.replaceChildren();
    segmentos = Array.from({ length: n }, (_, i) => { const a = TURBO[0] - i * (largo + hueco), d = arco(a, a - largo, 143); crea(usos, 'path', { d, class: 'canal' }); return crea(usos, 'path', { d, class: 'carrega', pathLength: 100 }); });
  }
  // Aguja y números
  const aguja = crea(svg, 'path', { d: `M${C + 78} ${C - 2.6}L${C + 121} ${C - 0.8}V${C + 0.8}L${C + 78} ${C + 2.600}z`, class: 'agulla' });
  const marcha = crea(svg, 'text', { x: C, y: 112, class: 'marxa' });
  const numero = crea(svg, 'text', { x: C, y: 183, class: 'velocitat', id: 'velocitat' });
  crea(svg, 'text', { x: C, y: 205, class: 'unitat' }, 'km/h');

  const marxes = creaMarxes(sim); let parte = -1, sTurbo = '';
  return dt => {
    const kmh = sim.kmh, { rpm, marxa: m, atras } = marxes(dt);
    pon(numero, String(Math.round(kmh))); pon(marcha, atras ? 'R' : kmh < 1 ? 'N' : String(m + 1));
    aguja.setAttribute('transform', `rotate(${deg(rpm).toFixed(1)} ${C} ${C})`);
    barrido.style.strokeDasharray = `${(rpm / MAXRPM * 100).toFixed(1)} 200`;
    if (sim.gasolina !== parte) { parte = sim.gasolina; gas.style.strokeDasharray = `${(parte * 100).toFixed(1)} 200`; }
    pon(litros, `${Math.ceil(sim.litros)} L`);                    // la palabra «reserva» ya sale en el cartel central
    svg.classList.toggle('poca', !!sim.avisoGasolina);
    const total = Math.round(sim.p.usosTurbo), n = sim.turbosQuedan, activo = sim.turboResta > 0 ? sim.turboResta / sim.p.duracionTurbo : 0;
    if (segmentos.length !== total) reparte(total);
    const clave = `${total}|${n}|${activo.toFixed(2)}`;
    if (clave !== sTurbo) { sTurbo = clave; segmentos.forEach((e, i) => { const lleno = i < n ? 1 : i === n ? activo : 0; e.style.strokeDasharray = `${(lleno * 100).toFixed(1)} 200`; e.style.opacity = lleno > 0.004 ? 1 : 0; }); }
    pon(quedan, `× ${n}`); aro.classList.toggle('actiu', !!sim.empuja);
  };
}

// ---------- Minimapa: la pista entera, con las rectas buenas para el turbo en amarillo ----------
/** Tramos casi rectos de al menos «minimo» metros: [primer punto, último punto]. */
export function rectes(p, minimo = 95, radio = 230) {
  const recto = i => Math.abs(p.k[p.mod(i)]) < 1 / radio, lista = [];
  if (p.abierto) { for (let i = 0, desde = null; i < p.n; i++) { if (recto(i) && i < p.n - 1) desde ??= i; else if (desde !== null) { if ((i - desde) * p.paso >= minimo) lista.push([desde, i]); desde = null; } } return lista; }
  let ini = 0; while (recto(ini) && ini < p.n) ini++;                // empieza en una curva para no partir la recta de meta
  for (let i = ini, desde = null; i <= ini + p.n; i++) {
    if (recto(i) && i < ini + p.n) desde ??= i;
    else if (desde !== null) { if ((i - desde) * p.paso >= minimo) lista.push([desde, i]); desde = null; }
  }
  return lista;
}

export function creaMinimapa(svg, sim, rivals = []) {
  const p = sim.pista, xs = [...p.cx], zs = [...p.cz], b = 26, x0 = Math.min(...xs) - b, z0 = Math.min(...zs) - b, an = Math.max(...xs) + b - x0, al = Math.max(...zs) + b - z0, e = Math.max(1, an / 720);   // e: en un mapa muy grande, líneas más gruesas
  svg.style.setProperty('--e', e);
  svg.setAttribute('viewBox', `${x0} ${z0} ${an} ${al}`);
  const linea = (a, z) => { let d = ''; for (let i = a; i <= z; i += 2) { const j = p.mod(i); d += `${d ? 'L' : 'M'}${p.cx[j].toFixed(1)} ${p.cz[j].toFixed(1)}`; } return d; }, toda = linea(0, p.n - 1) + (p.abierto ? '' : 'Z');
  crea(svg, 'path', { d: toda, class: 'vora' }); crea(svg, 'path', { d: toda, class: 'via' });
  for (const [a, z] of rectes(p)) crea(svg, 'path', { d: linea(a, z), class: 'recta' });
  const im = p.indice(p.meta), A = p.punto(im, 17 * e), B = p.punto(im, -17 * e); crea(svg, 'path', { d: `M${A.x} ${A.z}L${B.x} ${B.z}`, class: 'meta' });
  const bidones = p.bidonsTots.map(q => crea(svg, 'circle', { cx: q.x, cy: q.z, r: 8.5 * e, class: 'bido' }));
  const altres = rivals.map(r => { const c = crea(svg, 'circle', { r: 11 * e, class: 'rival' }); c.style.fill = r.info.color; return c; });
  const coche = crea(svg, 'path', { d: 'M0 -21L14 15L0 8L-14 15z', class: 'cotxe' });
  return () => {
    coche.setAttribute('transform', `translate(${sim.x.toFixed(1)} ${sim.z.toFixed(1)}) rotate(${(180 - sim.angulo / GR).toFixed(1)}) scale(${e.toFixed(2)})`);   // en el mapa, arriba es z negativa
    altres.forEach((c, i) => { const v = sim.fi ? 'none' : ''; if (c.style.display !== v) c.style.display = v; if (!sim.fi) c.setAttribute('transform', `translate(${rivals[i].x.toFixed(1)} ${rivals[i].z.toFixed(1)})`); });
    bidones.forEach((e, i) => { const v = sim.bidones[i] ? '' : 'none'; if (e.style.display !== v) e.style.display = v; });
  };
}
