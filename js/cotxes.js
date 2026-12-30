// LOS COCHES RIVALES EN PANTALLA: siete coches como el del jugador, con su diseño, una sombra debajo y luces de noche.
// Solo dibujo: dónde está cada uno lo dice rivals.js
import * as T from 'three';
import { creaCoche } from './coche.js';
import { conSombra } from './terreny.js';
import { creaBrillos } from './mullat.js';

function taca(dibuja, w, h) {      // una imagen pequeña hecha con el pincel del navegador
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

/** Coloca un coche en la pista, inclinado con la cuesta. Devuelve la altura y la pendiente. */
export function posaCotxe(coche, pista, sim, f, dt, reloj) {
  const x = sim.xAnt + (sim.x - sim.xAnt) * f, z = sim.zAnt + (sim.z - sim.zAnt) * f;
  const ang = sim.anguloAnt + Math.atan2(Math.sin(sim.angulo - sim.anguloAnt), Math.cos(sim.angulo - sim.anguloAnt)) * f;
  coche.pon(sim, x, z, ang, sim.vx * Math.sin(ang) + sim.vz * Math.cos(ang), dt, reloj);
  const lloc = pista.proyecta(x, z, sim.lugar.i), { y, pend } = pista.enAltura(lloc);
  if (pend) { coche.grupo.position.y = y; coche.grupo.rotation.set(-Math.atan(pend * (Math.sin(ang) * lloc.tx + Math.cos(ang) * lloc.tz)), ang, Math.atan(pend * (Math.cos(ang) * lloc.tx - Math.sin(ang) * lloc.tz)), 'YXZ'); }
  return { x, y, z, ang, pend, lloc };
}

export function creaCotxesRivals({ s, cam, pista, rivals, nivell, detalle, mon, calidad }) {
  const nit = !!mon.mullat, baix = calidad === 'baix', niveles = { motor: nivell, ruedas: nivell, deposito: nivell, turbo: 0, chasis: nivell };       // turbo 0: no lo usan, así que no hace falta la llama
  const pla = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // Sombra suave debajo: la sombra de verdad solo llega cerca del jugador
  const ombra = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, color: '#000', opacity: nit ? 0.55 : 0.5, alphaMap: taca((c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.filter = 'blur(9px)'; c.fillStyle = '#fff'; c.fillRect(17, 17, w - 34, h - 34); }, 64, 128) });
  // De noche, la mancha de luz de sus faros en el suelo
  const llum = nit && new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: new T.Color('#ffe2ac').multiplyScalar(0.34), map: taca((c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (const x of [0.36, 0.64]) { c.save(); c.translate(w * x, h * 0.55); c.scale(0.30, 1); const g = c.createRadialGradient(0, h * 0.24, 0, 0, 0, h * 0.42); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-w * 2, -h, w * 4, h * 2); c.restore(); } }, 64, 128) });

  const cotxes = rivals.map(sim => {
    const coche = creaCoche({ detalle, reflejos: mon.reflejos, textura: baix ? 512 : 1024, nit });
    // De noche, los faros del jugador les dan muy de cerca: se comprime esa luz para que no salgan blancos.
    // Hay que limitar las tres partes: la pintura, su brillo y el barniz (clearcoat), que sin límite deslumbra como el sol
    coche.materiales.forEach(m => nit ? conSombra(m, q => { q.fragmentShader = q.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse /= 1. + 5. * max(max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), reflectedLight.directDiffuse.b); reflectedLight.directSpecular /= 1. + 4. * max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect /= 1. + 4. * max(clearcoatSpecularDirect.r, clearcoatSpecularDirect.g);\n#endif'); }, 'rival') : conSombra(m)); coche.pinta(sim.info.disseny); const llest = coche.monta(niveles);
    const o = new T.Mesh(pla, ombra); o.scale.set(2.5, 1, 4.9); o.position.y = 0.035; o.renderOrder = 1; coche.grupo.add(o);
    if (llum) { const q = new T.Mesh(pla, llum); q.scale.set(7, 1, 15); q.position.set(0, 0.06, 8.6); q.renderOrder = 1; coche.grupo.add(q); }
    s.add(coche.grupo); return { sim, coche, llest };
  });

  // Los siete coches tienen las mismas piezas: cada clase de pieza se dibuja de una sola vez para todos (menos la chapa, que es distinta).
  // Pasa de unas 200 órdenes de dibujo a unas 20, y eso es lo que más nota un ordenador lento.
  const lots = [];
  Promise.all(cotxes.map(c => c.llest)).then(() => {
    const grups = new Map();
    cotxes.forEach((c, i) => c.coche.grupo.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || m.material.map && m.material !== llum || !m.visible) return;       // la chapa lleva su propia imagen
      const k = m.geometry.uuid + (m.material === ombra ? 'o' : m.material === llum ? 'l' : ''); if (!grups.has(k)) grups.set(k, []); grups.get(k).push({ m, i });
    }));
    for (const l of grups.values()) {
      if (l.length < 2) continue;
      const vell = l[0].m.material, pilot = vell.emissive?.r > 0.5 && vell.emissive.g < 0.1, llanta = !vell.vertexColors && !vell.transparent && !vell.emissiveMap && vell.emissive?.getHex() === 0;
      let mat = vell;
      if (pilot || llanta) {       // color distinto en cada coche: llantas y luz de freno
        mat = vell.clone(); const abans = vell.onBeforeCompile, clau = vell.customProgramCacheKey; if (llanta) mat.color.set('#fff'); else mat.emissiveIntensity = 1;
        mat.onBeforeCompile = (q, r) => { abans(q, r); if (pilot) q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.r;'); };
        mat.customProgramCacheKey = () => clau.call(vell) + (pilot ? 'pilot' : 'llanta');
      }
      const im = new T.InstancedMesh(l[0].m.geometry, mat, l.length); im.frustumCulled = false; im.castShadow = l[0].m.castShadow; im.receiveShadow = l[0].m.receiveShadow; im.renderOrder = l[0].m.renderOrder; im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (pilot || llanta) l.forEach(({ m }, j) => im.setColorAt(j, m.material.color));
      if (nit && !baix) im.layers.enable(1);
      for (const { m } of l) m.visible = false;
      s.add(im); lots.push({ im, l, pilot });
    }
  });
  const llumPilot = new T.Color(), FORA = new T.Matrix4().makeScale(0, 0, 0);

  // Puntos de luz: dos pilotos detrás y dos faros delante por coche. Cada uno solo se ve desde su lado
  const FARS = [[-0.62, 0.62, 1.95, '#ffe9bd'], [0.62, 0.62, 1.95, '#ffe9bd'], [-0.62, 0.72, -1.98, '#ff2a18'], [0.62, 0.72, -1.98, '#ff2a18']];
  const brills = nit && creaBrillos(cotxes.flatMap(() => FARS.map(([, , , k]) => [0, -50, 0, 1, k])), 0.55); if (brills) { brills.layers.enable(1); s.add(brills); }
  const v = new T.Vector3();
  let n = 0;
  return {
    cotxes, aprop: [],
    amaga(v) { this.aprop = v ? [] : this.aprop; for (const { im } of lots) im.visible = !v; if (brills) brills.visible = !v; if (v) for (const { coche } of cotxes) coche.grupo.visible = false; },      // en la final no están
    dibuixa(f, dt, reloj, jugador, humo) {
      for (const { sim, coche } of cotxes) {
        const q = posaCotxe(coche, pista, sim, f, dt, reloj); coche.frena(sim.llumFre > 0.35);
        const lluny = Math.hypot(q.x - cam.position.x, q.z - cam.position.z); coche.grupo.visible = lluny < (baix ? 420 : 900);
        // Humo y agua solo de los que se ven de cerca
        if (lluny < 55 && dt) for (const c of [-1, 1]) {
          const suelo = sim.superficie !== 'asfalto' ? sim.superficie : sim.choque > 0.35 ? 'asfalto' : mon.mullat ? 'aigua' : null, ritme = suelo === 'aigua' ? (sim.kmh > 50 ? 9 : 0) : 26;
          if (suelo && sim.kmh > 14 && Math.random() < dt * ritme) humo.suelta(q.x - Math.sin(q.ang) * 1.3 + Math.cos(q.ang) * 0.74 * c, q.y, q.z - Math.cos(q.ang) * 1.3 - Math.sin(q.ang) * 0.74 * c, suelo, sim.vx, sim.vz);
        }
      }
      for (const { coche } of cotxes) coche.grupo.updateMatrixWorld();
      for (const { im, l, pilot } of lots) {
        l.forEach(({ m, i }, j) => { im.setMatrixAt(j, cotxes[i].coche.grupo.visible ? m.matrixWorld : FORA); if (pilot) im.setColorAt(j, llumPilot.setScalar(m.material.emissiveIntensity)); });
        im.instanceMatrix.needsUpdate = true; if (pilot) im.instanceColor.needsUpdate = true;
      }
      if (brills) {
        const pos = brills.geometry.attributes.position, tam = brills.geometry.attributes.tam;
        cotxes.forEach(({ sim, coche }, i) => { const cara = v.copy(cam.position).applyMatrix4(coche.grupo.matrixWorld.clone().invert()).z;
          FARS.forEach(([x, y, z], j) => { v.set(x, y, z).applyMatrix4(coche.grupo.matrixWorld); pos.setXYZ(i * 4 + j, v.x, v.y, v.z); const davant = z > 0; tam.setX(i * 4 + j, davant === cara > 0 ? (davant ? 3.2 : 1.1 + 1.0 * sim.llumFre) : 0.001); }); });
        pos.needsUpdate = tam.needsUpdate = true;
      }
      if (nit && !baix && n++ % 30 === 0) for (const { coche } of cotxes) coche.grupo.traverse(o => o.layers.enable(1));     // que salgan en los reflejos del suelo
      // Los tres más cercanos, para que el desenfoque de velocidad no los emborrone
      this.aprop = cotxes.filter(c => c.coche.grupo.visible).sort((a, b) => a.coche.grupo.position.distanceToSquared(jugador) - b.coche.grupo.position.distanceToSquared(jugador)).slice(0, 3).map(c => c.coche.grupo);
    },
  };
}
