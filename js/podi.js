// EL PODIO DE LA GENERAL: los tres primeros coches en sus cajones, con la catedral de Palma iluminada detrás y confeti.
// Es una escena aparte, con su propia luz: se ve igual sea cual sea el circuito que esté cargado.
import * as T from 'three';
import { creaCoche } from './coche.js';
import { llegeixPeces } from './peces.js';
import { creaSuau } from './garatge.js';
import { LLETRA } from './pintura.js';

const quiet = matchMedia('(prefers-reduced-motion: reduce)');
// Cajones: [x, ancho, alto, color de la cara]. El orden es 1.º, 2.º y 3.º
const CAIXES = [[0, 3.0, 1.25, '#ffc91f'], [-3.5, 2.9, 0.8, '#dfe3e6'], [3.5, 2.9, 0.45, '#d08a4c']], FONS = 4.9;

function cara(numero, color, an, al) {      // la cara de delante, con el número
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * al / an); const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#101419'; x.font = `700 ${Math.round(c.height * 0.86)}px ${LLETRA}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(numero), c.width / 2, c.height * 0.54);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function creaPodi(r, detalle) {
  const s = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 1, 6000), suau = creaSuau(r); s.fog = new T.FogExp2('#141826', 0.0035);
  const [peces, cel] = await Promise.all([llegeixPeces('modelos/gp3/palma.glb'), new T.TextureLoader().loadAsync('modelos/gp3/cel.jpg')]);
  cel.colorSpace = T.SRGBColorSpace; cel.wrapS = T.RepeatWrapping;
  const volta = new T.Mesh(new T.SphereGeometry(3000, 48, 24), new T.MeshBasicMaterial({ map: cel, side: T.BackSide, fog: false, depthWrite: false })); volta.rotation.y = 0.9; volta.renderOrder = -10; s.add(volta);

  // Catedral con focos desde abajo: cuanto más arriba, menos luz
  const seu = new T.Group(), LLUM = { finestra: '#ffb45a', llum: '#ffd9a0' };
  for (const [k, g] of Object.entries(peces.catedral)) {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, a = new Float32Array(p.count * 3), t = new T.Color(LLUM[k] || '#ffffff');
    for (let i = 0; i < p.count; i++) { const f = LLUM[k] ? 0.9 : (0.07 + 0.80 * Math.exp(-Math.max(0, p.getY(i)) / 17)) * (0.35 + 0.65 * Math.abs(n.getZ(i))) * (n.getY(i) > 0.4 ? 0.3 : 1), q = LLUM[k] ? [1, 1, 1] : [c.getX(i), c.getY(i) * 0.74, c.getZ(i) * 0.42]; a[i * 3] = q[0] * f * t.r; a[i * 3 + 1] = q[1] * f * t.g; a[i * 3 + 2] = q[2] * f * t.b; }
    const h = g.clone(); h.setAttribute('color', new T.BufferAttribute(a, 3)); seu.add(new T.Mesh(h, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })));
  }
  seu.position.set(-6, -0.5, -300); s.add(seu);

  // Reflejos de la chapa: cielo oscuro y paneles de luz, como los focos de un escenario
  const e = new T.Scene(); e.background = new T.Color('#0b0e16'); const pla = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ side: T.DoubleSide })); m.material.color.setRGB(...k); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  pla(7, 2, 0, 7, 5, [9, 8.4, 7.4]); pla(3, 5, -9, 3.5, 3, [3, 3.6, 5.2]); pla(3, 5, 9, 3.5, 3, [5.4, 3.4, 1.7]); pla(30, 5, 0, 1, -14, [1.1, .62, .24]);
  const gen = new T.PMREMGenerator(r), reflejos = gen.fromScene(e, 0.02, 0.1, 60).texture; gen.dispose();

  // Luz: un foco principal desde delante y otro frío por detrás, que recorta los coches
  s.add(new T.HemisphereLight('#8fa4d8', '#2a2420', 1.1));
  const foco = new T.DirectionalLight('#fff2dd', 3.3); foco.position.set(4, 9, 9); foco.castShadow = true; foco.shadow.mapSize.setScalar(2048); foco.shadow.radius = 4; foco.shadow.bias = -0.0005; foco.shadow.normalBias = 0.03; Object.assign(foco.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 26 });
  const fred = new T.DirectionalLight('#8fb4ff', 1.7); fred.position.set(-6, 5, -8); s.add(foco, foco.target, fred);

  // Suelo y cajones
  // El charco de luz del suelo va pintado: se apaga poco a poco hacia la oscuridad
  const c0 = document.createElement('canvas'); c0.width = c0.height = 512; { const x = c0.getContext('2d'), g = x.createRadialGradient(256, 256, 0, 256, 256, 256); [[0, '#8d8579'], [0.10, '#6d675f'], [0.22, '#3a383a'], [0.5, '#1c1d24'], [1, '#12141c']].forEach(([k, v]) => g.addColorStop(k, v)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
  const mapa = new T.CanvasTexture(c0); mapa.colorSpace = T.SRGBColorSpace; const terra = new T.Mesh(new T.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: mapa })), lluny = new T.Mesh(new T.CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0d0f16', fog: false })); lluny.position.y = -0.4; s.add(lluny); terra.receiveShadow = true; s.add(terra);
  CAIXES.forEach(([x, an, al, color], i) => {
    const pedra = new T.MeshStandardMaterial({ color: '#2b323b', roughness: 0.55, envMap: reflejos, envMapIntensity: 0.5 }), davant = new T.MeshStandardMaterial({ map: cara(i + 1, color, an, al), roughness: 0.5, envMap: reflejos, envMapIntensity: 0.3 });
    const m = new T.Mesh(new T.BoxGeometry(an, al, FONS), [pedra, pedra, pedra, pedra, davant, pedra]); m.position.set(x, al / 2, 0); m.castShadow = m.receiveShadow = true; s.add(m);
  });
  const cotxes = [0, 1, 2, 3].map(i => {
    const c = creaCoche({ detalle, reflejos }), g = new T.Group(); g.add(c.grupo); s.add(g); c.materiales.forEach(m => { m.envMapIntensity = Math.max(m.envMapIntensity, 0.6); });
    if (i < 3) { g.position.set(CAIXES[i][0], CAIXES[i][2], 0.1); g.rotation.y = [0, 0.16, -0.16][i]; } else { g.position.set(6.6, 0, 3.4); g.rotation.y = -0.5; }      // el cuarto: el del jugador, si no ha subido al podio
    return { c, g };
  });

  // Confeti
  const N = quiet.matches ? 0 : 260, papers = new T.InstancedMesh(new T.PlaneGeometry(0.075, 0.12), new T.MeshBasicMaterial({ side: T.DoubleSide }), Math.max(1, N)), M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), U = new T.Vector3(1, 1, 1), P = new T.Vector3(), col = new T.Color();
  papers.count = N; papers.frustumCulled = false; const dada = Array.from({ length: N }, (_, i) => { papers.setColorAt(i, col.set(['#ffc91f', '#f6f2e7', '#e23b2e', '#2f7fc8', '#2f8f5b'][i % 5])); return { x: (Math.random() - 0.5) * 17, z: (Math.random() - 0.5) * 9 + 1, y: Math.random() * 11, v: 0.8 + Math.random() * 0.9, a: Math.random() * 6, g: 1.5 + Math.random() * 4 }; }); s.add(papers);

  let t = 0;
  return {
    s, cam,
    /** primers = [{ disseny, nivells }] del 1.º al 3.º; jugador = el suyo si ha quedado más abajo, o null. */
    async posa(primers, jugador) {
      t = 0; const l = [...primers, jugador]; await Promise.all(cotxes.map(({ c, g }, i) => { g.visible = !!l[i]; if (!l[i]) return null; c.pinta(l[i].disseny); return c.monta(l[i].nivells); }));
    },
    dibuixa(dt) {
      t += dt; const w = innerWidth, h = innerHeight, asp = w / h, gir = quiet.matches ? 0 : Math.sin(t * 0.16) * 0.2, dist = 15.5 * Math.max(1, 1.62 / asp), entra = quiet.matches ? 0 : 5 * (1 - Math.min(1, t / 2.4)) ** 3;
      cam.aspect = asp; cam.setViewOffset(w, h, 0, h * 0.075, w, h); cam.position.set(Math.sin(gir) * (dist + entra), 2.5 + entra * 0.35, Math.cos(gir) * (dist + entra)); cam.lookAt(0, 1.5, 0);
      for (const { c } of cotxes) c.pon({ w: 0, superficie: 'asfalto', giroSuave: 0, frena: false, empuja: false }, 0, 0, 0, 0, dt, 0);
      for (let i = 0; i < N; i++) { const d = dada[i]; d.y -= d.v * dt; if (d.y < 0) d.y += 11; papers.setMatrixAt(i, M.compose(P.set(d.x + Math.sin(t * 0.9 + d.a) * 0.4, d.y, d.z), Q.setFromEuler(E.set(t * d.g, d.a, t * d.g * 0.6)), U)); }
      if (N) papers.instanceMatrix.needsUpdate = true;
      const to = r.toneMapping; r.toneMapping = T.NoToneMapping; suau(s, cam); r.toneMapping = to;
    },
  };
}