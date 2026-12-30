// GP1: COSTA DE DÍA. Junta el sol, el terreno, el mar y el decorado de este circuito.
// Los tres archivos gp1.js, gp2.js y gp3.js devuelven lo mismo, y escena.js no necesita saber cuál es.
import * as T from 'three';
import { creaRelieve, cargaTexturas, creaTerreny, creaCarretera, creaBarreres, modo, SOL, BOIRA } from './terreny.js';
import { creaCel, creaMar, reflejosDelCielo } from './mar.js';
import { creaDecorat } from './decorat.js';

export async function creaMon({ r, s, pista, calidad }) {
  const ultra = modo.directe = calidad === 'ultra', RADIO = 70;     // ultra: sombras en directo a RADIO metros del coche
  s.fog = new T.FogExp2(BOIRA.color, BOIRA.densidad * (ultra ? 0.62 : 1));   // bruma: lo lejano se funde con el cielo. En ultra se mezcla antes de ajustar el tono y se nota más
  s.add(new T.HemisphereLight('#c4dcf6', '#9a8f72', 1.75));
  const sol = new T.DirectionalLight('#ffefd2', 3.3);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(ultra ? 4096 : 1024);
  Object.assign(sol.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
  if (ultra) { Object.assign(sol.shadow.camera, { left: -RADIO, right: RADIO, top: RADIO, bottom: -RADIO, near: 1, far: 320 }); sol.shadow.normalBias = 0.05; sol.shadow.bias = -0.0004; sol.shadow.radius = 1.6; }
  s.add(sol, sol.target);

  const relieve = creaRelieve(pista), tx = await cargaTexturas(r, calidad);
  const barreres = creaBarreres(pista), mar = creaMar(relieve, tx, calidad), decorat = await creaDecorat(pista, relieve, tx, calidad);
  s.add(creaCel(tx), creaTerreny(relieve, tx, calidad), creaCarretera(pista, tx, calidad), barreres, mar, decorat.grupo);
  decorat.ombra(r, [barreres]); if (ultra) barreres.castShadow = barreres.receiveShadow = true;
  if (ultra) s.traverse(o => { if (o.name === 'carretera') o.renderOrder = 1; if (o.name === 'terreny') o.renderOrder = 2; });   // primero lo de delante: la tarjeta se ahorra el suelo tapado
  return {
    sol, decorat, altura: relieve.altura, reflejos: reflejosDelCielo(r, tx), directa: ultra && RADIO,
    bido: [decorat.piezas.bido.color, decorat.materiales.color], fum: { asfalto: '#dcdcd8', barro: '#8a6446', hierba: '#b5a888' },
    actualiza(cam, reloj) { mar.material.uniforms.uTemps.value = reloj; decorat.actualiza(cam); },
  };
}
