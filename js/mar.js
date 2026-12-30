// EL CIELO Y EL MAR DEL GP1.
import * as T from 'three';
import { MAR, SOL, BOIRA } from './terreny.js';

/** Media esfera con la imagen del cielo. El sol de la imagen está en el centro: se gira hasta su sitio. */
export function creaCel(tx) {
  const N = 64, M = 28, pos = [], uv = [], idx = [], az0 = Math.atan2(SOL.z, SOL.x);
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, el = -0.12 + (Math.PI / 2 + 0.12) * (j / M) ** 1.3, az = az0 + (u - 0.5) * 2 * Math.PI; pos.push(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); uv.push(u, 0.5 + el / Math.PI); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  tx.cel.wrapS = T.RepeatWrapping; tx.cel.wrapT = T.ClampToEdgeWrapping;
  const o = new T.Mesh(g, new T.MeshBasicMaterial({ map: tx.cel, side: T.DoubleSide, fog: false, depthWrite: false })); o.scale.setScalar(4000); o.frustumCulled = false; o.renderOrder = -10; o.name = 'cel'; return o;
}

/** Reflejos del coche: el mismo cielo y un suelo oscuro (sin suelo, todo parece de plástico). */
export function reflejosDelCielo(r, tx) {
  const s = new T.Scene(), c = creaCel(tx), g = new T.Mesh(new T.CircleGeometry(900, 40), new T.MeshBasicMaterial({ color: '#5d5c50' })); g.rotation.x = -Math.PI / 2; g.position.y = -2; c.scale.setScalar(1000); s.add(c, g);
  const gen = new T.PMREMGenerator(r), t = gen.fromScene(s, 0.01, 0.1, 3000).texture; gen.dispose(); return t;
}

export function creaMar(rel, tx, calidad) {
  // Fondo del mar: una imagen pequeña con la profundidad, para el color turquesa y la espuma de la orilla
  const A = { x: 40, z: 60, an: 1240, al: 720 }, W = 310, H = 180, d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = A.x + ((i + 0.5) / W - 0.5) * A.an, z = A.z + ((j + 0.5) / H - 0.5) * A.al, y = Math.min(1, Math.max(0, (MAR - rel.altura(x, z) + 1) / 11)); d.set([y * 255, 0, 0, 255], (j * W + i) * 4); }
  const fons = new T.DataTexture(d, W, H); fons.minFilter = fons.magFilter = T.LinearFilter; fons.needsUpdate = true;
  const m = new T.ShaderMaterial({ transparent: true, uniforms: { tN: { value: tx.aigua }, tFons: { value: fons }, tT: { value: tx.taques }, uA: { value: new T.Vector4(A.x, A.z, A.an, A.al) }, uTemps: { value: 0 }, uSol: { value: SOL }, uBoira: { value: BOIRA.color }, uDens: { value: BOIRA.densidad } },
    vertexShader: 'varying vec3 vMon; void main() { vec4 w = modelMatrix * vec4(position, 1.); vMon = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D tN, tFons, tT; uniform vec4 uA; uniform float uTemps, uDens; uniform vec3 uSol, uBoira; varying vec3 vMon;
      vec3 ola(vec2 p) { return texture2D(tN, p).xyz * 2. - 1.; }
      void main() {
        vec3 v = cameraPosition - vMon; float l = length(v); v /= l; vec2 p = vMon.xz; float t = uTemps;
        vec2 q = (p - uA.xy) / uA.zw + .5; float hondo = (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) ? 10. : texture2D(tFons, q).r * 11. - 1.;
        float cerca = exp(-l / 260.); vec3 n = ola(p / 61. + t * vec2(.006, .011)) * .9 + ola(p / 23. - t * vec2(.013, -.017)) * .8 ${calidad === 'baix' ? '' : '+ ola(p.yx / 7.3 + t * vec2(.031, .022)) * .8 * cerca'};
        n = normalize(vec3(n.x * mix(.10, .22, cerca), 1., n.y * mix(.10, .22, cerca)));
        float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.); f = min(f, .62);
        vec3 r = reflect(-v, n); vec3 cel = mix(vec3(.50, .66, .78), vec3(.13, .27, .56), smoothstep(0., .55, r.y));
        float taca = texture2D(tT, p / 95.).r;
        vec3 agua = mix(vec3(.24, .60, .58), vec3(.035, .33, .43), smoothstep(.2, 3., hondo)); agua = mix(agua, vec3(.010, .115, .235), smoothstep(2.5, 8.5, hondo)); agua *= mix(.72, 1.12, smoothstep(.35, .65, taca + (.5 - smoothstep(3., 9., hondo)) * .0));
        vec3 c = mix(agua, cel, f);
        float b = pow(max(dot(r, uSol), 0.), 240.); c += vec3(1., .95, .82) * b * 1.6;                                    // brillo del sol
        vec2 e = texture2D(tT, p / 9. + t * .012).rg; float onda = sin(hondo * 5. - t * 1.1 + e.r * 5.) * .5 + .5;
        float escuma = (1. - smoothstep(.05, .55, hondo)) * smoothstep(.35, .62, e.g + .15) + (1. - smoothstep(.5, 1.5, hondo)) * smoothstep(.86, 1., onda) * smoothstep(.42, .6, e.r) * .8;
        c = mix(c, vec3(.88, .92, .92), clamp(escuma, 0., 1.) * .85);
        float alfa = mix(.35, 1., smoothstep(0., 1.6, hondo)); alfa = max(alfa, clamp(escuma, 0., 1.)) * smoothstep(-.25, .05, hondo);
        float bo = 1. - exp(-pow(l * uDens, 2.)); gl_FragColor = vec4(mix(c, uBoira, bo), alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const g = new T.CircleGeometry(3900, 64); g.rotateX(-Math.PI / 2); const o = new T.Mesh(g, m); o.position.set(0, MAR, 0); o.renderOrder = 1; o.name = 'mar'; return o;
}
