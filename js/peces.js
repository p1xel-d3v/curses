// LAS PIEZAS: lee los modelos hechos en Blender y los repite por el circuito con muy pocas órdenes de dibujo.
// Cada pieza se guarda una sola vez y se repite con otro tamaño, giro y tono. Lo usan los tres circuitos.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sinVuelta, comunes, modo, ZONA } from './terreny.js';
// Cuánto se dibuja con cada calidad
export const NIVEL = { baix: { hierba: 5000, lejos: 45, bosque: 0.6, ombra: 2048 }, mitja: { hierba: 14000, lejos: 80, bosque: 0.85, ombra: 4096 }, alt: { hierba: 34000, lejos: 130, bosque: 1, ombra: 8192 }, ultra: { hierba: 240000, lejos: 260, bosque: 1.6, ombra: 8192, directe: true } };
export const CON_LEJOS = ['pi1', 'pi2', 'pi3', 'olivera1', 'olivera2', 'garrover', 'palmera', 'alzina1', 'alzina2', 'xiprer'];

/** Lee uno o varios archivos de piezas y separa cada una por material. */
export async function llegeixPeces(...rutas) {
  const PIEZA = {};
  for (const glb of (await Promise.all(rutas.map(q => new GLTFLoader().loadAsync(q)))).map(q => q.scene)) for (const o of [...glb.children]) {
    const q = PIEZA[o.name] = {}; o.updateMatrixWorld(true);
    o.traverse(m => {
      if (!m.isMesh) return; const g = new T.BufferGeometry(), a = m.geometry.attributes, n = a.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = a.color.getX(i); c[i * 3 + 1] = a.color.getY(i); c[i * 3 + 2] = a.color.getZ(i); }
      g.setAttribute('position', a.position.clone()); g.setAttribute('normal', a.normal.clone()); g.setAttribute('uv', a.uv ? a.uv.clone() : new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setIndex([...m.geometry.index.array]);
      q[m.material.name.slice(2)] = g;
    });
  }
  return PIEZA;
}

export function creaMaterials(tx, calidad, Q) {
  const mapa = t => { const m = t.clone(); m.needsUpdate = true; return m; };
  const fulla = sinVuelta(new T.MeshLambertMaterial({ map: tx.fulles, alphaMap: tx.fullesA, alphaTest: 0.42, alphaToCoverage: calidad !== 'baix', side: T.DoubleSide, vertexColors: true, color: new T.Color(1.42, 1.32, 1.02) }), s => {
    s.vertexShader = 'uniform float uTemps;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += vec2(sin(uTemps * 1.3 + position.y * .8 + position.x), cos(uTemps * 1.1 + position.z)) * .012 * max(position.y, 0.);');
    if (Q.directe && Q.contra !== false) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ float contra = pow(max(0., dot(normalize(vViewPosition), -normalize((viewMatrix * vec4(.382, .719, -.577, 0.)).xyz))), 2.); outgoingLight += diffuseColor.rgb * vec3(1.05, 1.15, .45) * (.10 + .75 * contra) * junta(1.); }\n#include <opaque_fragment>');   // el sol se ve a través de las hojas
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 d = max(abs(dFdx(vMapUv)), abs(dFdy(vMapUv))) * 2048.; diffuseColor.a *= 1. + .17 * max(0., log2(max(d.x, d.y))); }');  // que los árboles no se queden calvos de lejos
  }, 'fulla');
  const solida = m => Q.directe || modo.extra ? sinVuelta(m, null, 'solida') : m;
  const MAT = { fulla, pedra: solida(new T.MeshLambertMaterial({ map: mapa(tx.pedra), vertexColors: true })), roca: solida(new T.MeshLambertMaterial({ map: mapa(tx.roca), vertexColors: true, color: new T.Color(1.15, 1.12, 1.05) })), color: sinVuelta(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), null, 'color') };
  return MAT;
}

/** Una sola orden de dibujo por material. sitios = lista de { n, x, y, z, giro, tam, tono, inc }. */
export function munta(sitios, PIEZA, MAT, Q, grupo) {
  const uso = {}; for (const q of sitios) (uso[q.n] ??= []).push(q);
  const m4 = new T.Matrix4(), e = new T.Euler(), col = new T.Color(), lotes = [], cambian = [], totes = [];
  for (const clase of Object.keys(MAT)) {
    const piezas = Object.keys(uso).filter(n => PIEZA[n][clase]); if (!piezas.length) continue;
    const todas = new Set(piezas); piezas.forEach(n => CON_LEJOS.includes(n) && todas.add(n + '_b'));
    let v = 0, ix = 0, n = 0; for (const k of todas) { v += PIEZA[k][clase].attributes.position.count; ix += PIEZA[k][clase].index.count; } piezas.forEach(k => { n += uso[k].length; });
    const b = new T.BatchedMesh(n, v, ix, MAT[clase]); b.name = 'decorat-' + clase; b.sortObjects = false; b.frustumCulled = false; const id = {}; for (const k of todas) id[k] = b.addGeometry(PIEZA[k][clase]);
    for (const k of piezas) for (const q of uso[k]) {
      const i = b.addInstance(id[k]); b.setMatrixAt(i, m4.makeRotationFromEuler(e.set(0, q.giro, q.inc, 'YXZ')).scale({ x: q.tam, y: q.tam, z: q.tam }).setPosition(q.x, q.y, q.z)); b.setColorAt(i, col.set(q.tono || '#ffffff'));
      totes.push({ b, i, n: k, x: q.x, z: q.z, es: true }); if (CON_LEJOS.includes(k)) cambian.push({ b, i, x: q.x, z: q.z, cerca: id[k], lejos: id[k + '_b'], es: true });
    }
    if (Q.directe) b.castShadow = b.receiveShadow = true;
    lotes.push(b); grupo.add(b);
  }
  return { lotes, cambian, totes };
}

/** Lo lejano no se dibuja: abast(nombre) = a cuántos metros deja de verse cada pieza. Mira una parte de la lista en cada imagen. */
export function creaVisibles(totes, abast) {
  const l = totes.map(q => ({ ...q, d2: abast(q.n) ** 2 })).filter(q => Number.isFinite(q.d2)), partes = 10; let v = 0;
  return ({ x, z }, todo) => { for (let i = todo ? 0 : v++ % partes; i < l.length; i += todo ? 1 : partes) { const q = l[i], si = (q.x - x) ** 2 + (q.z - z) ** 2 < q.d2; if (si !== q.es) { q.es = si; q.b.setVisibleAt(q.i, si); } } };
}

/** Dibuja una sola vez la sombra de todo el decorado, vista desde el sol. */
export function dibuixaOmbra(r, objetos, fulla, tx, Q) {
    const W = Math.min(Q.ombra, r.capabilities.maxTextureSize), rt = new T.WebGLRenderTarget(W, W / 2, { format: T.RedFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, samples: W > 4096 ? 0 : 4, depthBuffer: false }); rt.texture.anisotropy = 8;
    const s = new T.Scene(), cam = new T.Camera(), k = comunes.uSesgo.value; s.background = new T.Color('#ffffff');
    cam.projectionMatrix.set(2 / ZONA.an, -2 * k.x / ZONA.an, 0, -2 * ZONA.x / ZONA.an, 0, -2 * k.y / ZONA.al, 2 / ZONA.al, -2 * ZONA.z / ZONA.al, 0, -2 / (ZONA.y1 - ZONA.y0), 0, (ZONA.y1 + ZONA.y0) / (ZONA.y1 - ZONA.y0), 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const negro = new T.MeshBasicMaterial({ color: '#000000', side: T.DoubleSide, fog: false }), hojas = new T.MeshBasicMaterial({ color: '#000000', map: tx.fulles, alphaMap: tx.fullesA, alphaTest: 0.35, side: T.DoubleSide, fog: false }), antes = [], tono = r.toneMapping; r.toneMapping = T.NoToneMapping;
    for (const o of objetos) { antes.push([o, o.material, o.parent]); o.material = o.material === fulla ? hojas : negro; s.add(o); }
    r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); r.toneMapping = tono; antes.forEach(([o, m, g]) => { o.material = m; g.add(o); }); comunes.uOmbra.value = rt.texture; negro.dispose(); hojas.dispose();
  }
