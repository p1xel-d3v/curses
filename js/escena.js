// LA ESCENA: dibuja en 3D lo que dice la simulación. No decide nada de la conducción.
// El coche es coche.js; el paisaje, el archivo de cada circuito (gp1.js, gp2.js o gp3.js).
import * as T from 'three';
import { creaCoche } from './coche.js';
import { conSombra, comunes, SOL } from './terreny.js';
import { creaCotxesRivals, posaCotxe } from './cotxes.js';

const ROJO = '#d8322a', BLANCO = '#f2f0ea';

// Colores y mejoras a la vista de cada coche de prueba. En la partida, el diseño de «prova» se cambia por el del jugador (principal.js).
export const ASPECTO = {
  inicial: { diseno: { color: BLANCO }, niveles: {} },
  prova: { diseno: { color: '#2f7fc8' } },      // sus niveles salen de las barras
  mejorado: { diseno: { color: '#e8791a' }, niveles: { motor: 10, ruedas: 10, deposito: 10, turbo: 10, chasis: 10 } },
};

// calidad del paisaje: 'baix', 'mitja', 'alt' o 'ultra' (solo para un PC potente). detalle: el del coche.
export async function creaEscena(lienzo, pista, aj, niveles, detalle = 'alto', calidad = 'alt', rivals = []) {
  // Lienzo opaco (alpha: false): si no, el color de la página se cuela entre las hojas de los árboles
  const ultra = calidad === 'ultra';
  const opciones = { alpha: false, antialias: !ultra, powerPreference: 'high-performance' };
  const r = new T.WebGLRenderer({ canvas: lienzo, context: lienzo.getContext('webgl2', opciones), ...opciones });
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  const s = new T.Scene();
  r.toneMapping = T.NeutralToneMapping;
  const cam = new T.PerspectiveCamera(aj.camara.angulo, 1, 0.4, 6000);

  const mon = await (await import(`./${pista.gp}.js`)).creaMon({ r, s, pista, calidad, cam }), { sol } = mon, RADIO = mon.directa;
  const coche = creaCoche({ detalle, reflejos: mon.reflejos });
  coche.materiales.forEach(m => conSombra(m));            // el coche se oscurece al pasar bajo los árboles
  s.add(coche.grupo);
  const alSuelo = (x, z, i, v) => pista.enAltura(pista.proyecta(x, z, i, v));      // altura y pendiente de la carretera en un punto
  const bidones = pista.bidonsTots.map(b => {
    const g = new T.Group();
    const m = new T.Mesh(...mon.bido); m.scale.setScalar(1.45); m.position.y = 0.4; m.castShadow = true; g.add(m);
    const aro = new T.Mesh(new T.RingGeometry(1.5, 1.9, 28), new T.MeshBasicMaterial({ color: ROJO, transparent: true, opacity: 0.75 }));
    aro.rotation.x = -Math.PI / 2; aro.position.y = 0.06;
    g.add(aro); g.position.set(b.x, alSuelo(b.x, b.z, pista.indice(b.s)).y, b.z); s.add(g);
    return g;
  });
  // Monedas: todas se dibujan de una vez. Miran hacia el coche que llega y giran
  const monedes = (() => {
    const N = pista.monedes.length, g = new T.CylinderGeometry(0.78, 0.78, 0.14, 28).rotateX(Math.PI / 2), c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#ffc21a'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#a86f00'; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke(); x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 42); x.lineTo(64, 86); x.stroke();
    const mapa = new T.CanvasTexture(c); mapa.colorSpace = T.SRGBColorSpace;
    const m = conSombra(new T.MeshLambertMaterial({ map: mapa, emissive: '#ffb400', emissiveIntensity: mon.mullat ? 0.16 : 0.22 }), null, 'moneda'), im = new T.InstancedMesh(g, m, Math.max(1, N)); im.count = 0; im.frustumCulled = false; im.castShadow = calidad !== 'baix'; if (mon.mullat && calidad !== 'baix') im.layers.enable(1); s.add(im);
    const lloc = pista.monedes.map(q => { const { y } = alSuelo(q.x, q.z, pista.indice(q.s)); return new T.Vector3(q.x, y + 1, q.z); }), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Vector3(0, 1, 0), U = new T.Vector3(1, 1, 1);
    return sim => { let n = 0; if (sim.monedesCogides < sim.topeMonedes) for (let i = 0; i < N; i++) if (sim.monedes[i]) im.setMatrixAt(n++, M.compose(lloc[i], Q.setFromAxisAngle(E, reloj * 2.6 + i * 0.5), U)); im.count = n; im.instanceMatrix.needsUpdate = true; };
  })();
  const altres = rivals.length ? creaCotxesRivals({ s, cam, pista, rivals, nivell: aj.rivals.nivell[pista.gp], detalle: { baix: 'bajo', mitja: 'bajo', alt: 'medio', ultra: 'alto' }[calidad], mon, calidad }) : null;
  // Coche fantasma de la final: transparente y de un solo color. Se dibuja en dos pasadas para que no se vean las piezas de dentro
  let fantasma = null, llocFantasma = null, iFant = 0;
  function creaFantasma3D() {
    const c = creaCoche({ detalle: 'bajo' }), g = c.grupo, buit = new T.MeshBasicMaterial({ colorWrite: false }), vidre = new T.MeshBasicMaterial({ color: '#bfe2ff', transparent: true, opacity: 0.3, depthWrite: false, depthFunc: T.EqualDepth, fog: false });
    c.monta(niveles).then(() => { const l = []; g.traverse(m => { if (m.isMesh) l.push(m); }); for (const m of l) { m.material = buit; m.castShadow = m.receiveShadow = false; m.renderOrder = 5; const q = new T.Mesh(m.geometry, vidre); q.renderOrder = 6; m.add(q); } });
    s.add(g); return { c, g, vidre };
  }
  function dibuixaFantasma(q, jo, dt) {
    if (!q) { if (fantasma) fantasma.g.visible = false; return; } fantasma ??= creaFantasma3D(); const { c, g, vidre } = fantasma;
    if ((q.x - pista.cx[iFant]) ** 2 + (q.z - pista.cz[iFant]) ** 2 > 900) { let m = Infinity; for (let i = 0; i < pista.n; i++) { const d = (q.x - pista.cx[i]) ** 2 + (q.z - pista.cz[i]) ** 2; if (d < m) { m = d; iFant = i; } } }
    const sim = { x: q.x, z: q.z, xAnt: q.x, zAnt: q.z, angulo: q.angulo, anguloAnt: q.angulo, vx: Math.sin(q.angulo) * q.v, vz: Math.cos(q.angulo) * q.v, w: 0, giroSuave: 0, superficie: 'asfalto', frena: 0, empuja: false, lugar: { i: iFant } };
    iFant = posaCotxe(c, pista, sim, 1, dt, 0).lloc.i; const l = Math.hypot(q.x - jo.x, q.z - jo.z); vidre.opacity = 0.34 * Math.min(1, Math.max(0, (l - 2.5) / 5)); g.visible = vidre.opacity > 0.01;      // encima del jugador no se ve, para que no moleste
  }
  const marcas = creaMarcas(s), humo = creaHumo(s, ultra ? 0.38 : 0.75, mon.fum), efectos = ultra ? (await import('./efectes.js')).creaEfectes(r, s, cam, mon.resplandor) : null;

  let camAng = null, camDist = aj.camara.distancia, camFov = aj.camara.angulo, reloj = 0, temblor = 0;

  const libre = { puesta: null };   // para hacer fotos: [x, y, z, mira x, mira y, mira z, ángulo]
  let nitidesa = 1;      // parte de los puntos de la pantalla que se dibujan a lo ancho (calidad automática). Los textos no cambian
  function tamano() {
    r.setPixelRatio(Math.min(devicePixelRatio, calidad === 'baix' ? 1 : 2) * nitidesa);
    r.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix(); efectos?.tamano();
  }
  addEventListener('resize', tamano);
  tamano();

  // f = parte del pasito que falta (0 a 1): mezcla la posición anterior y la actual para que no dé saltos
  function dibuja(sim, f, dt) {
    reloj += dt;
    const x = sim.xAnt + (sim.x - sim.xAnt) * f, z = sim.zAnt + (sim.z - sim.zAnt) * f;
    const da = Math.atan2(Math.sin(sim.angulo - sim.anguloAnt), Math.cos(sim.angulo - sim.anguloAnt));
    const ang = sim.anguloAnt + da * f;
    const v = sim.kmh / 3.6, vf = sim.vx * Math.sin(ang) + sim.vz * Math.cos(ang);
    const turbo = sim.empuja;

    const { diseno, niveles: n = niveles } = ASPECTO[sim.coche];
    coche.pinta(diseno); coche.monta(n);
    coche.pon(sim, x, z, ang, vf, dt, reloj);
    // En cuesta, el coche se inclina con la carretera (solo dibujo)
    const lloc = pista.proyecta(x, z, sim.lugar.i), { y, pend } = pista.enAltura(lloc);
    if (pend) { coche.grupo.position.y = y; coche.grupo.rotation.set(-Math.atan(pend * (Math.sin(ang) * lloc.tx + Math.cos(ang) * lloc.tz)), ang, Math.atan(pend * (Math.cos(ang) * lloc.tx - Math.sin(ang) * lloc.tz)), 'YXZ'); }
    const suelto = Math.abs(sim.deriva) > 0.13 && v > 5;
    for (const lado of [-1, 1]) {
      const px = x - Math.sin(ang) * 1.23 + Math.cos(ang) * 0.74 * lado, pz = z - Math.cos(ang) * 1.23 - Math.sin(ang) * 0.74 * lado;
      const py = pend ? alSuelo(px, pz, lloc.i).y : 0;
      marcas.pinta(lado, px, py + 0.045, pz, ang, suelto && sim.superficie === 'asfalto');
      const sucio = sim.superficie !== 'asfalto' && v > 4;
      if ((suelto || sucio) && Math.random() < dt * 34) humo.suelta(px, py, pz, sim.superficie, sim.vx, sim.vz);
      else if (mon.mullat && v > 14 && Math.random() < dt * Math.min(30, v * 0.6)) humo.suelta(px, py, pz, 'aigua', sim.vx, sim.vz);   // agua que levantan las ruedas
    }
    if (!sim.fi) altres?.dibuixa(f, dt, reloj, coche.grupo.position, humo); dibuixaFantasma(sim.fi ? llocFantasma : null, coche.grupo.position, dt);
    humo.mueve(dt, cam);
    monedes(sim);
    bidones.forEach((b, i) => { b.visible = !!sim.bidones[i]; b.rotation.y = reloj * 1.6; });

    // Cámara: detrás del coche, mirando un poco hacia donde va de verdad
    const c = aj.camara, sigue = 1 - Math.exp(-c.suavidad * dt), rapido = Math.min(1.25, v / (218 / 3.6));
    const quiere = ang + (vf > 3 ? sim.deriva * 0.55 : 0);
    if (camAng === null || sim.parado > 1.9) camAng = quiere;
    camAng += Math.atan2(Math.sin(quiere - camAng), Math.cos(quiere - camAng)) * sigue;
    camDist += (c.distancia + (turbo ? 1.5 : 0) - rapido * 0.9 - camDist) * sigue * 0.6;
    camFov += (c.angulo + c.anguloExtra * rapido ** 1.4 + (turbo ? 9 : 0) - camFov) * sigue * 0.7;
    temblor = Math.max(temblor * Math.exp(-7 * dt), sim.choque * 0.35, sim.superficie === 'barro' && v > 4 ? 0.05 : 0, turbo ? 0.03 : 0);
    const t = () => dt ? (Math.random() - 0.5) * temblor : 0;   // en pausa, quieta
    const cx = x - Math.sin(camAng) * camDist, cz = z - Math.cos(camAng) * camDist, detras = alSuelo(cx, cz, lloc.i, 10).y, mx = x + Math.sin(camAng) * 7, mz = z + Math.cos(camAng) * 7, delante = alSuelo(mx, mz, lloc.i, 10).y;
    cam.position.set(cx + t(), detras + c.altura - rapido * 0.45 + t(), cz + t());
    cam.position.y = Math.max(cam.position.y, mon.altura(cam.position.x, cam.position.z) + 0.8);
    cam.lookAt(mx, delante + 0.9, mz);
    if (Math.abs(cam.fov - camFov) > 0.02) { cam.fov = camFov; cam.updateProjectionMatrix(); }

    if (libre.puesta) { cam.position.fromArray(libre.puesta); cam.lookAt(...libre.puesta.slice(3)); if (libre.puesta[6]) { cam.fov = libre.puesta[6]; cam.updateProjectionMatrix(); } }
    if (RADIO) sombraEnDirecto(x + Math.sin(camAng) * 34, y, z + Math.cos(camAng) * 34);
    else { sol.position.set(x, y, z).addScaledVector(SOL, 45); sol.target.position.set(x, y, z); }
    comunes.uTemps.value = reloj; mon.actualiza(cam, reloj, dt, { x, y, z, ang, coche, sim });
    if (efectos) efectos.dibuja([coche.grupo, ...(altres?.aprop || [])], dt, salto); else r.render(s, cam);
    salto = false;
  }

  /** Milésimas de segundo que cuesta de verdad una imagen, sin esperar al monitor: dibuja unas cuantas seguidas y obliga a la tarjeta a acabarlas. Se queda parado más o menos «ms». */
  function mideix(sim, ms = 300) {
    const g = r.getContext(), px = new Uint8Array(4), tanda = n => { for (let i = 0; i < n; i++) dibuja(sim, 1, 0); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); };
    const c = performance.now(); do tanda(2); while (performance.now() - c < ms * 0.6);      // calentar: las primeras siempre tardan de más
    const t = performance.now(); let n = 0; do { tanda(3); n += 3; } while (performance.now() - t < ms * 0.4 && n < 60);
    return (performance.now() - t) / n;
  }

  // Ultra: la zona con sombras va por delante del coche. Se mueve a saltos de un punto exacto para que los bordes no tiemblen.
  const A = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), SOL).normalize(), B = new T.Vector3().crossVectors(SOL, A), C = new T.Vector3(); let salto = true;
  function sombraEnDirecto(x, y, z) {
    const p = 2 * RADIO / 4096, a = C.set(x, y, z).dot(A), b = C.dot(B); C.addScaledVector(A, Math.round(a / p) * p - a).addScaledVector(B, Math.round(b / p) * p - b);
    sol.target.position.copy(C); sol.position.copy(C).addScaledVector(SOL, 170); comunes.uDirecte.value.set(x, z, 54, 66);
  }
  return { dibuja, mideix, get nitidesa() { return nitidesa; }, posaNitidesa(v) { if (v !== nitidesa) { nitidesa = v; tamano(); } }, /** Dónde va el fantasma en esta imagen, o null. */ fantasma(q) { llocFantasma = q; }, libre, r, s, cam, sol, mon, decorat: mon.decorat, efectos, altres, reinicia() { camAng = null; salto = true; marcas.borra(); } };
}

function creaMarcas(s) { // marcas negras de goma al derrapar
  const N = 900, pos = new Float32Array(N * 18), g = new T.BufferGeometry();
  const at = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', at);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#191a1c', transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }));
  m.frustumCulled = false; s.add(m);
  const ult = { 1: null, '-1': null };
  let n = 0;
  return {
    pinta(lado, x, y, z, ang, si) {
      if (!si) { ult[lado] = null; return; }
      const a = ult[lado], dx = Math.cos(ang) * 0.12, dz = -Math.sin(ang) * 0.12;
      const b = { x1: x + dx, z1: z + dz, x2: x - dx, z2: z - dz, x, y, z };
      if (a && Math.hypot(a.x - x, a.z - z) < 0.45) return;
      if (a && Math.hypot(a.x - x, a.z - z) < 6) {
        pos.set([a.x1, a.y, a.z1, a.x2, a.y, a.z2, b.x1, y, b.z1, b.x1, y, b.z1, a.x2, a.y, a.z2, b.x2, y, b.z2], n * 18);
        n = (n + 1) % N; at.needsUpdate = true;
      }
      ult[lado] = b;
    },
    borra() { pos.fill(0); at.needsUpdate = true; ult[1] = ult[-1] = null; },
  };
}

function creaHumo(s, espeso, tono) { // humo al derrapar, polvo en el barro y la hierba: manchas suaves que miran a la cámara
  const N = 170, c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 30 * Math.sqrt(i / 26), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, d = g.createRadialGradient(x, y, 0, x, y, 30); d.addColorStop(0, 'rgba(255,255,255,.16)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }
  const geo = new T.PlaneGeometry(1, 1), op = new T.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(T.DynamicDrawUsage); geo.setAttribute('opac', op);
  const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
  mat.onBeforeCompile = q => {
    q.vertexShader = 'attribute float opac; varying float vOpac;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOpac = opac;');
    q.fragmentShader = 'varying float vOpac;\n' + q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vOpac;');
  };
  const im = new T.InstancedMesh(geo, mat, N); im.frustumCulled = false; im.renderOrder = 3;
  const p = Array.from({ length: N }, () => ({ t: 9, x: 0, y: 0, z: 0, vx: 0, vz: 0, g: 0, k: 1 })), m = new T.Matrix4(), color = new T.Color(), giro = new T.Quaternion(), eje = new T.Vector3(0, 0, 1), pos = new T.Vector3(), tam = new T.Vector3();
  for (let i = 0; i < N; i++) im.setColorAt(i, color.set('#fff'));
  s.add(im);
  let n = 0;
  return {
    suelta(x, y, z, suelo, vx, vz) {
      Object.assign(p[n], { t: 0, x, y: y + 0.3, z, k: suelo === 'aigua' ? 0.4 : 1, vx: vx * 0.22 + Math.random() - 0.5, vz: vz * 0.22 + Math.random() - 0.5, g: Math.random() * 6 });
      im.setColorAt(n, color.set(tono[suelo])); im.instanceColor.needsUpdate = true;
      n = (n + 1) % N;
    },
    mueve(dt, cam) {
      p.forEach((q, i) => {
        q.t += dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += dt * 0.8;
        const v = q.t / 1.25, e = v < 1 ? 0.9 + v * 3.2 : 0; op.array[i] = v < 1 ? Math.min(1, v * 9) * (1 - v) ** 1.4 * espeso * q.k : 0;
        im.setMatrixAt(i, m.compose(pos.set(q.x, q.y + e * 0.22, q.z), giro.setFromAxisAngle(eje, q.g + v * 0.5).premultiply(cam.quaternion), tam.setScalar(e)));
      });
      im.instanceMatrix.needsUpdate = op.needsUpdate = true;
    },
  };
}