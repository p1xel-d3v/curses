// EFECTOS DE PANTALLA de la calidad ultra: desenfoque de velocidad y resplandor.
// Las otras calidades no cargan este archivo.
import * as T from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function creaEfectes(r, s, cam, resplandor = 0.22) {
  const op = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
  const escena = new T.WebGLRenderTarget(4, 4, { ...op, samples: 4 }); escena.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const mezcla = new T.WebGLRenderTarget(4, 4, { ...op, depthBuffer: false }), llum = new UnrealBloomPass(new T.Vector2(4, 4), resplandor, 0.55, 1.0);   // tamaño, fuerza, radio, umbral
  const LLUNY = new T.Matrix4().makeTranslation(1e6, 1e6, 1e6), cotxe = [0, 1, 2, 3].map(() => LLUNY.clone()), antes = new T.Matrix4(), ahora = new T.Matrix4(), sitio = new T.Vector3(), vista = new T.Matrix4(), uno = new T.Vector3(1, 1, 1); let primera = true;

  // Desenfoque: cada punto se emborrona según lo que se ha movido desde la imagen anterior. El coche queda nítido.
  // Solo cuenta el avance, no el giro de la cámara: así lo cercano corre y la curva que viene se ve siempre clara.
  const borroso = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: escena.texture }, tD: { value: escena.depthTexture }, uInv: { value: new T.Matrix4() }, uAntes: { value: antes }, uCotxe: { value: cotxe }, uFuerza: { value: 0 } }, vertexShader: VERT,
    fragmentShader: `uniform sampler2D tC, tD; uniform mat4 uInv, uAntes, uCotxe[4]; uniform float uFuerza; varying vec2 vUv;
      vec3 mon(vec2 q) { vec4 p = uInv * vec4(vec3(q, texture2D(tD, q).r) * 2. - 1., 1.); return p.xyz / p.w; }
      float dins(mat4 m, vec3 p) { vec3 l = (m * vec4(p, 1.)).xyz; return step(abs(l.x), 1.12) * step(abs(l.z + .05), 2.45) * step(.025, l.y) * step(l.y, 1.95); }
      float esCotxe(vec3 p) { return min(1., dins(uCotxe[0], p) + dins(uCotxe[1], p) + dins(uCotxe[2], p) + dins(uCotxe[3], p)); }
      void main() {
        vec4 c = texture2D(tC, vUv); vec3 p = mon(vUv);
        if (uFuerza <= 0. || esCotxe(p) > .5) { gl_FragColor = c; return; }
        vec4 a = uAntes * vec4(p, 1.); vec2 v = a.w > 0. ? (vUv - (a.xy / a.w * .5 + .5)) * uFuerza : vec2(0.); float l = length(v); if (l > .045) v *= .045 / l;
        float azar = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), w = 1.; vec3 t = c.rgb;
        if (l > .0006) for (int i = 0; i < 11; i++) { vec2 q = vUv + v * ((float(i) + azar) / 11. - .5); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) continue; float k = 1. - esCotxe(mon(q)); t += min(texture2D(tC, q).rgb, vec3(6.)) * k; w += k; }
        gl_FragColor = vec4(t / w, 1.); }` });
  const final = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: mezcla.texture } }, vertexShader: VERT,
    fragmentShader: `uniform sampler2D tC; varying vec2 vUv; void main() { vec3 c = texture2D(tC, vUv).rgb; vec2 q = vUv - .5; c *= 1.07 * (1. - .16 * smoothstep(.25, .85, dot(q, q) * 1.7));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const plano = new T.Mesh(new T.PlaneGeometry(2, 2), borroso), hoja = new T.Scene(), ojo = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); plano.frustumCulled = false; hoja.add(plano);
  const tam = new T.Vector2();

  return { llum, borroso,
    tamano() { r.getDrawingBufferSize(tam); escena.setSize(tam.x, tam.y); mezcla.setSize(tam.x, tam.y); llum.setSize(tam.x, tam.y); primera = true; },
    /** grups = el coche del jugador y los tres rivales más cercanos; dt = segundos desde la imagen anterior; salto = la cámara ha cambiado de golpe */
    dibuja(grups, dt, salto) {
      cam.updateMatrixWorld(); cotxe.forEach((m, i) => { const g = grups[i]; if (g) { g.updateMatrixWorld(); m.copy(g.matrixWorld).invert(); } else m.copy(LLUNY); }); ahora.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); borroso.uniforms.uInv.value.copy(ahora).invert();
      antes.multiplyMatrices(cam.projectionMatrix, vista.compose(sitio, cam.quaternion, uno).invert()); sitio.copy(cam.position);
      // Como un obturador de 1/110 s: el mismo desenfoque a 60 que a 144 imágenes por segundo
      borroso.uniforms.uFuerza.value = primera || salto || dt <= 0 || dt > 0.1 ? 0 : Math.min(1.5, 1 / 110 / dt); primera = false;
      r.setRenderTarget(escena); r.render(s, cam);
      const sombra = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      plano.material = borroso; r.setRenderTarget(mezcla); r.render(hoja, ojo);
      llum.render(r, null, mezcla, dt, false);
      plano.material = final; r.setRenderTarget(null); r.render(hoja, ojo); r.shadowMap.autoUpdate = sombra;
    } };
}
