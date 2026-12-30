// EL GARAJE donde se enseña el coche. Se hizo en Blender (blender/garaje.py) con la luz ya pintada en dos imágenes,
// así que dibujarlo casi no cuesta. Servirá también para el menú de mejoras de la fase 4.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const SALA = { x: 5.6, y: 3.3, z: 6.0 };   // hasta dónde puede ir la cámara sin salirse

/** En ultra el lienzo no suaviza los bordes (lo hacen los efectos de la carrera): aquí se dibuja primero en una imagen que sí. Devuelve la función que dibuja. */
export function creaSuau(r) {
  if (r.getContext().getContextAttributes().antialias) return (s, cam) => r.render(s, cam);
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), fulla = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(t, v).rgb, 1.);\n#include <colorspace_fragment>\n}' }));
  fulla.frustumCulled = false; const e = new T.Scene(), ojo = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), tam = new T.Vector2(); e.add(fulla);
  return (s, cam) => { r.getDrawingBufferSize(tam); if (rt.width !== tam.x || rt.height !== tam.y) rt.setSize(tam.x, tam.y); r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); r.render(e, ojo); };
}

export async function creaGaratge(r) {
  const url = f => new URL(`../modelos/${f}`, import.meta.url).href;
  const [glb, terra, parets] = await Promise.all([new GLTFLoader().loadAsync(url('garatge.glb')), ...['terra', 'parets'].map(n => new T.TextureLoader().loadAsync(url(`garatge-${n}.jpg`)))]);
  for (const t of [terra, parets]) { t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; }
  const grupo = new T.Group(), sala = glb.scene; grupo.add(sala);
  const luces = [];
  sala.traverse(m => {
    if (!m.isMesh) return;
    const tubo = m.material.name === 'g_tub', dia = m.material.name === 'g_dia';
    m.material = new T.MeshBasicMaterial(tubo ? { color: '#fffdf8' } : dia ? { color: '#dcecf8', side: T.DoubleSide } : { map: m.material.name === 'terra' ? terra : parets });
    if (tubo || dia) luces.push([m.material, tubo ? 9 : 3]);
  });

  // Reflejos: lo que se ve en la chapa es el propio garaje, con los fluorescentes muy brillantes
  const s = new T.Scene(); s.add(sala); sala.position.y = -0.9;
  luces.forEach(([m, k]) => m.color.multiplyScalar(k));
  const gen = new T.PMREMGenerator(r), reflejos = gen.fromScene(s, 0.01, 0.1, 30).texture; gen.dispose();
  luces.forEach(([m, k]) => m.color.multiplyScalar(1 / k));
  sala.position.y = 0; grupo.add(sala);

  // Luz para el coche y su sombra: una fuerte desde arriba y un oscurecido suave debajo
  grupo.add(new T.HemisphereLight('#f6f9ff', '#5b5c5e', 1.9));
  const foco = new T.DirectionalLight('#fffaf2', 1.9); foco.position.set(1.6, 7, 2.2); foco.castShadow = true; foco.shadow.mapSize.setScalar(1024); foco.shadow.radius = 5; foco.shadow.bias = -0.0004; foco.shadow.normalBias = 0.02;
  Object.assign(foco.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 12 }); grupo.add(foco);
  const suelo = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ opacity: 0.32, depthWrite: false })); suelo.rotation.x = -Math.PI / 2; suelo.position.y = 0.006; suelo.receiveShadow = true; grupo.add(suelo);
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.filter = 'blur(13px)'; g.fillStyle = '#000'; g.fillRect(30, 32, 68, 192);
  const mancha = new T.Mesh(new T.PlaneGeometry(2.9, 5.3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0.8, depthWrite: false })); mancha.rotation.x = -Math.PI / 2; mancha.position.y = 0.01; grupo.add(mancha);
  return { grupo, reflejos };
}
