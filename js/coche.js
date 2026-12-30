// EL COCHE: carga el modelo hecho en Blender, le pone las piezas de cada mejora, lo pinta y mueve ruedas, luces y llamas.
// No decide nada de la conducción: solo dibuja lo que dice la simulación.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DISENO, dibujaPintura } from './pintura.js';

const EJE = 1.23, VIA = 0.735, RADIO = 0.33;   // las mismas medidas que en blender/coche.py
export const DETALLES = ['bajo', 'medio', 'alto'];
export const SIN_MEJORAS = { motor: 0, ruedas: 0, deposito: 0, turbo: 0, chasis: 0 };

// Cada material del modelo va a un grupo. Todo lo de un grupo se dibuja de una vez, que es mucho más rápido.
const GRUPO = {
  pintura: ['pintura'], cristal: ['cristal'], piloto: ['piloto'], faro: ['faro'], llanta: ['llanta'],
  metal: ['metal', '#8f9499'], cromo: ['metal', '#d5d7da'], disco: ['metal', '#6c6f74'],
  plastico: ['mate', '#1b1d20'], goma: ['mate', '#121315'], interior: ['mate', '#26282c'], bajos: ['mate', '#0b0b0c'],
  freno: ['mate', '#c8221b'], ambar: ['mate', '#e88415'], blanco: ['mate', '#ecebe6'], casco: ['mate', '#e0a41c'],
};

// ---------- Cargar el modelo (una sola vez por nivel de detalle, aunque haya ocho coches) ----------
const cargados = {};
export function cargaModelo(detalle) {
  return cargados[detalle] ??= new GLTFLoader().loadAsync(new URL(`../modelos/coche-${detalle}.glb`, import.meta.url).href).then(({ scene }) => {
    scene.updateMatrixWorld(true);
    const piezas = {};
    for (const hijo of scene.children) {
      const partes = {};
      hijo.traverse(m => {
        if (!m.isMesh) return;
        const [grupo, color] = GRUPO[m.material.name], g = m.geometry.clone().applyMatrix4(m.matrixWorld);
        if (color) {     // el color va dentro de la propia forma
          const c = new T.Color(color), a = new Float32Array(g.attributes.position.count * 3);
          for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
          g.setAttribute('color', new T.BufferAttribute(a, 3));
        }
        (partes[grupo] ??= []).push(g);
      });
      piezas[hijo.name] = partes;
    }
    return piezas;
  });
}

const juntas = new Map();
function junta(detalle, piezas, nombres) {      // une varias piezas: una forma por grupo de material
  const clave = detalle + ':' + nombres.join();
  if (!juntas.has(clave)) {
    const grupos = {};
    for (const n of nombres) for (const [g, l] of Object.entries(piezas[n])) (grupos[g] ??= []).push(...l);
    juntas.set(clave, Object.entries(grupos).map(([g, l]) => [g, l.length > 1 ? mergeGeometries(l) : l[0]]));
  }
  return juntas.get(clave);
}

// Qué piezas se ven con cada nivel. El aspecto cambia solo en los niveles 3, 6 y 10.
const escalon = n => n >= 10 ? 10 : n >= 6 ? 6 : n >= 3 ? 3 : 0;
export function piezasDe(niveles) {
  const e = Object.fromEntries(Object.entries({ ...SIN_MEJORAS, ...niveles }).map(([k, n]) => [k, escalon(n)]));
  const p = ['cuerpo', 'interior', 'cristales', e.motor ? 'motor_3' : 'motor_0'];
  if (e.motor > 3) p.push(`motor_${e.motor}`);
  for (const n of [3, 6, 10]) if (e.deposito >= n) p.push(`deposito_${n}`);
  if (e.chasis) p.push(e.chasis === 10 ? 'chasis_10' : 'chasis_3');
  if (e.chasis >= 6) p.push('chasis_6');
  return { fijas: p, rueda: `rueda_${e.ruedas}`, frenos: e.ruedas === 10, dobleEscape: e.motor > 0, llama: e.turbo };
}

// ---------- Reflejos: un cielo y un suelo muy sencillos ----------
export function creaReflejos(r) {
  const g = new T.SphereGeometry(10, 24, 24), p = g.attributes.position, c = [], k = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    k.set(y < -0.02 ? '#55584f' : '#e9f1f5'); if (y > 0) k.lerp(new T.Color('#4f8fce'), Math.min(1, y * 1.5));
    c.push(k.r, k.g, k.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  const s = new T.Scene(); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const gen = new T.PMREMGenerator(r), t = gen.fromScene(s, 0.02).texture;
  gen.dispose(); g.dispose();
  return t;
}

const ACABADO = {
  brillant: { roughness: 0.28, metalness: 0, clearcoat: 1 }, mat: { roughness: 0.78, metalness: 0, clearcoat: 0 }, metal: { roughness: 0.36, metalness: 0.6, clearcoat: 1 },
};

const LUZ = new T.Color().setScalar(0.72);

export function creaCoche({ detalle = 'alto', reflejos = null, textura = 0, nit = false } = {}) {
  const grupo = new T.Group(), carro = new T.Group(), sencillo = detalle === 'bajo';
  grupo.add(carro);
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = textura || (sencillo ? 1024 : 2048);
  const imagen = new T.CanvasTexture(lienzo); imagen.colorSpace = T.SRGBColorSpace; imagen.anisotropy = 8; imagen.flipY = false;
  const M = (o, k = 1) => new T.MeshStandardMaterial({ envMap: reflejos, envMapIntensity: k, ...o });
  const mats = {
    // LUZ baja un poco la pintura para que el blanco no salga quemado con el sol
    pintura: sencillo ? M({ map: imagen, color: LUZ }, 0.4) : new T.MeshPhysicalMaterial({ map: imagen, color: LUZ, envMap: reflejos, envMapIntensity: 0.4, clearcoatRoughness: 0.08 }),
    cristal: M({ color: '#0c1418', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.5, depthWrite: false }, 1.1),
    piloto: M({ color: '#a51512', roughness: 0.25, emissive: '#ff2a1c', emissiveIntensity: 0.12 }, 0.7),
    faro: M({ color: '#f4f5ee', roughness: 0.12, emissive: '#fff6d8', emissiveIntensity: 0.35 }),
    llanta: M({ roughness: 0.34, metalness: 0.45 }),
    metal: M({ vertexColors: true, roughness: 0.3, metalness: 0.9 }),
    mate: M({ vertexColors: true, roughness: 0.62, side: T.DoubleSide }, 0.55),
  };
  const malla = ([g, geo]) => { const m = new T.Mesh(geo, mats[g]); m.castShadow = g !== 'cristal'; m.receiveShadow = g !== 'cristal' && !sencillo; if (g === 'cristal') m.renderOrder = 1; return m; };

  const fijo = new T.Group(); carro.add(fijo);
  const ruedas = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([lado, delante]) => {
    const eje = new T.Group(), giro = new T.Group(), forma = new T.Group(), freno = new T.Group();
    eje.position.set(lado * VIA, RADIO, delante * EJE);
    if (lado < 0) { forma.rotation.y = Math.PI; freno.scale.x = -1; }
    giro.add(forma); eje.add(giro, freno); grupo.add(eje);
    return { eje, giro, forma, freno, delante: delante > 0 };
  });
  const llamas = creaLlamas(); carro.add(llamas.grupo);

  // ---------- Montar las piezas según las mejoras ----------
  let puesto = '', pedido = null, listo = null;
  function monta(niveles) {
    const q = piezasDe(niveles), clave = JSON.stringify(q);
    if (clave === pedido) return listo;
    pedido = clave;
    return listo = cargaModelo(detalle).then(piezas => {
      if (pedido !== clave || puesto === clave) return;     // mientras cargaba se ha pedido otra cosa
      puesto = clave;
      const cambia = (g, nombres) => g.clear().add(...junta(detalle, piezas, nombres).map(malla));
      cambia(fijo, q.fijas);
      for (const r of ruedas) { cambia(r.forma, [q.rueda]); if (q.frenos) cambia(r.freno, ['freno_10']); else r.freno.clear(); }
      llamas.monta(q.llama, q.dobleEscape);
      const conToma = q.fijas.includes('motor_6') || q.fijas.includes('motor_10');
      if (conToma !== toma) { toma = conToma; repinta(); }        // el logo del capó deja sitio a la toma de aire
    });
  }

  let pintado = '', toma = false, actual = DISENO;
  function repinta() { dibujaPintura(lienzo, actual, toma); imagen.needsUpdate = true; }
  function pinta(diseno) {
    const d = { ...DISENO, ...diseno }, clave = JSON.stringify(d);
    if (clave === pintado) return;
    pintado = clave; actual = JSON.parse(clave);
    repinta();
    const { clearcoat, ...a } = ACABADO[d.acabado]; Object.assign(mats.pintura, a); if (!sencillo) mats.pintura.clearcoat = clearcoat;
    mats.llanta.color.set(d.llantas);
  }

  let vAnt = 0, cabeceo = 0, balanceo = 0;
  return {
    grupo, monta, pinta, llamas, materiales: Object.values(mats),
    frena(si) { mats.piloto.emissiveIntensity = si ? (nit ? 3 : 1.5) : nit ? 0.8 : 0.12; },
    pon(sim, x, z, ang, vf, dt, reloj) {
      grupo.position.set(x, 0, z); grupo.rotation.y = ang;
      const a = dt > 0 ? (vf - vAnt) / dt : 0; vAnt = vf;
      const k = 1 - Math.exp(-8 * dt), lim = (v, m) => Math.max(-m, Math.min(m, v));
      cabeceo += (lim(-a * 0.0028, 0.035) - cabeceo) * k;
      balanceo += (lim(-sim.w * vf * 0.0045, 0.06) - balanceo) * k;
      const bache = sim.superficie !== 'asfalto' ? Math.sin(reloj * 47) * Math.min(1, Math.abs(vf) / 12) * 0.03 : 0;
      carro.rotation.set(cabeceo, 0, balanceo); carro.position.y = Math.abs(bache);
      for (const w of ruedas) { w.giro.rotation.x = (w.giro.rotation.x + vf / RADIO * dt) % (Math.PI * 2); if (w.delante) w.eje.rotation.y = sim.giroSuave * 0.42; }
      this.frena(sim.frena);
      llamas.mueve(sim.empuja, dt);
    },
  };
}

// ---------- Llamas del turbo: pequeña (3), azul (6) y doble con chispas (10) ----------
function creaLlamas() {
  const grupo = new T.Group(), Z = -1.99, Y = 0.262, N = 26;
  const perfil = [[0.02, 0], [0.75, 0.10], [1, 0.28], [0.72, 0.6], [0.3, 0.88], [0, 1]].map(([r, l]) => new T.Vector2(r, l));
  const geo = new T.LatheGeometry(perfil, 12).rotateX(-Math.PI / 2);
  const lengua = (dentro, punta) => {     // se vuelve transparente hacia la punta
    const g = geo.clone(), p = g.attributes.position, c = [], a = new T.Color(dentro), b = new T.Color(punta), k = new T.Color();
    for (let i = 0; i < p.count; i++) { const t = -p.getZ(i); k.copy(a).lerp(b, Math.min(1, t * 1.6)); c.push(k.r, k.g, k.b, 0.85 * (1 - t) ** 0.8); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 4));
    return g;
  };
  const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const TIPO = {
    3: { largo: 0.42, ancho: 0.065, fuera: lengua('#ffb03a', '#ff4a0a'), dentro: lengua('#fff0b0', '#ffb03a') },
    6: { largo: 0.80, ancho: 0.085, fuera: lengua('#2f7dff', '#1430ff'), dentro: lengua('#e4f4ff', '#5fb4ff') },
    10: { largo: 1.2, ancho: 0.068, fuera: lengua('#3d8bff', '#ff5a14'), dentro: lengua('#ffffff', '#86ccff') },
  };
  const chispas = new T.InstancedMesh(new T.BoxGeometry(0.014, 0.014, 0.09), new T.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }), N);
  chispas.frustumCulled = false;
  const q = Array.from({ length: N }, () => ({ t: 9, p: new T.Vector3(), v: new T.Vector3() })), m4 = new T.Matrix4(), cero = new T.Matrix4().makeScale(0, 0, 0);
  let lenguas = [], nivel = 0, sitios = [], turno = 0, resto = 0;
  return {
    grupo,
    monta(n, doble) {
      nivel = n; grupo.clear(); lenguas = [];
      if (!n) return;
      // Con dos escapes, una llama en cada uno. Con uno solo, la doble sale en abanico del mismo tubo.
      sitios = doble ? (n === 10 ? [[-0.42, -0.05], [-0.52, 0.05]] : [[-0.42, 0]]) : n === 10 ? [[-0.48, 0.16], [-0.48, -0.16]] : [[-0.48, 0]];
      if (doble && n < 10) sitios.push([-0.52, 0]);
      for (const [x, giro] of sitios) {
        const l = new T.Group(); l.position.set(x, Y, Z); l.rotation.y = giro;
        const a = new T.Mesh(TIPO[n].fuera, mat), b = new T.Mesh(TIPO[n].dentro, mat); b.scale.set(0.5, 0.5, 0.55); a.renderOrder = 2; b.renderOrder = 3;
        l.add(a, b); grupo.add(l); lenguas.push(l);
      }
      if (n === 10) { q.forEach((c, i) => { c.t = 9; chispas.setMatrixAt(i, cero); }); chispas.instanceMatrix.needsUpdate = true; grupo.add(chispas); }
    },
    mueve(si, dt) {
      if (!nivel) return;
      const t = TIPO[nivel];
      for (const l of lenguas) { l.visible = si; const w = t.ancho * (0.85 + Math.random() * 0.3); l.scale.set(w, w, t.largo * (0.75 + Math.random() * 0.5)); }
      if (nivel < 10) return;
      resto = si ? resto + dt * 45 : 0;
      for (; resto >= 1; resto--) {
        const c = q[turno++ % N], s = sitios[turno % sitios.length];
        c.t = 0; c.p.set(s[0], Y, Z - 0.1); c.v.set((Math.random() - 0.5) * 1.8, Math.random() * 1.3, -3.5 - Math.random() * 4);
      }
      q.forEach((c, i) => {
        c.t += dt; c.v.y -= 6 * dt; c.p.addScaledVector(c.v, dt);
        if (c.p.y < 0.02) { c.p.y = 0.02; c.v.y *= -0.4; }
        chispas.setMatrixAt(i, c.t < 0.5 ? m4.makeScale(1, 1, 1 - c.t).setPosition(c.p) : cero);
      });
      chispas.instanceMatrix.needsUpdate = true;
    },
  };
}
