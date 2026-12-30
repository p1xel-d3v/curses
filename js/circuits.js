// LOS TRES GRANDES PREMIOS: por dónde pasa cada pista. Solo números, no dibuja nada.
// Las medidas (ancho, barreras, vueltas y gasolina) están en ajustes.js, en el bloque «circuits».
// Cada punto es [x, z] en metros. Se unen con una curva suave.
import { creaCircuito } from './circuito.js';

export const FORMES = {
  gp1: {
    nom: 'Costa de dia',
    puntos: [
      [-95, 0], [40, 0], [165, 0],                          // recta de meta
      [262, 21], [309, 90], [302, 176], [245, 238],         // curva rápida larga
      [157, 249], [76, 220], [0, 217], [-76, 249],          // eses rápidas
      [-150, 259], [-215, 258], [-253, 242], [-269, 204], [-253, 166], [-215, 149],  // curva media
      [-150, 143], [-76, 143], [-28, 140],                  // recta corta
      [-10, 121], [-28, 102],                               // curva cerrada
      [-95, 100], [-180, 98], [-245, 97], [-279, 83], [-293, 49], [-279, 15], [-245, 1], [-180, 0], // vuelta a meta
    ],
    // Bidones: recta de meta, después de las eses y recta de antes de la última curva (parte de la vuelta)
    bidones: [0.115, 0.495, 0.8],
    bidonsFi: [0.34, 0.66],                                 // los que se añaden en la vuelta de la final
    turbo: [[1895, 1940], [1518, 1545]],                    // dónde lo usa el piloto automático: a la salida de las curvas lentas
  },

  // Rally de A a B. Sale de un pueblo, sube al puerto con curvas cerradas y baja hacia el mar, de cara a la puesta de sol.
  gp2: {
    nom: 'Serra amb tempesta',
    abierto: true, antes: 46, despues: 230,                 // metros de carretera antes de la salida y después de la meta
    puntos: [
      [1060, -262], [960, -262], [860, -258], [770, -236], [700, -196], [625, -176], [550, -196], [480, -232], [405, -236], // salida del pueblo y olivares
      [335, -200], [285, -146], [222, -112], [150, -116], [85, -128], [28, -118],                       // primera rampa
      [0, -92], [16, -64], [62, -56], [130, -58], [190, -46],                                           // horquilla 1 (izquierda) y vuelta al este
      [218, -20], [200, 8], [150, 18], [80, 22], [20, 28],                                              // horquilla 2 (derecha)
      [-18, 46], [-8, 74], [40, 82], [110, 86], [170, 92],                                              // horquilla 3 (izquierda)
      [202, 114], [188, 144], [140, 154], [60, 156], [-20, 160],                                        // horquilla 4 (derecha)
      [-80, 182], [-140, 206], [-205, 208], [-270, 188], [-335, 164], [-405, 164], [-465, 194],         // el puerto, rápido, con el mar a la derecha
      [-530, 214], [-592, 196], [-632, 152], [-680, 122], [-738, 116],                                  // empieza a bajar
      [-776, 94], [-768, 60], [-724, 42], [-650, 36], [-576, 26],                                       // horquilla 5 (derecha)
      [-540, 0], [-554, -32], [-606, -44], [-676, -46], [-746, -56],                                    // horquilla 6 (izquierda)
      [-784, -80], [-776, -114], [-732, -128], [-662, -134], [-600, -142],                              // horquilla 7 (derecha)
      [-564, -168], [-580, -200], [-632, -212], [-690, -210], [-750, -216],                             // horquilla 8 (izquierda)
      [-812, -244], [-868, -284], [-930, -298], [-996, -280], [-1058, -248], [-1126, -240], [-1196, -262], // eses rápidas de la bajada
      [-1266, -290], [-1344, -298], [-1434, -292], [-1534, -288], [-1650, -288],                        // recta final hacia el monasterio
    ],
    altura: (x, z) => 0.40 * (z + 640),                     // la ladera sube de norte (mar) a sur; el resto del relieve está en gp2.js
    bidones: [0.13, 0.27, 0.42, 0.55, 0.645, 0.82],
  },

  // Palma de noche: paseo marítimo, avenidas y casco antiguo.
  gp3: {
    nom: 'Palma de nit',
    puntos: [
      [-230, 0], [-60, 0], [110, 0], [240, 0],              // paseo marítimo: el puerto a la derecha y la catedral a la izquierda
      [306, -10], [346, -46], [358, -104],                  // primera curva
      [358, -170], [340, -218], [296, -244],                // avenida y segunda curva
      [220, -250], [150, -262], [92, -300], [30, -330],     // eses del Born
      [-40, -334], [-118, -330], [-166, -304], [-168, -262], [-128, -238], // plaza: curva larga a la izquierda
      [-66, -230], [-36, -204], [-52, -172],                // curva cerrada a la derecha
      [-110, -160], [-190, -162], [-268, -170],             // calle recta
      [-336, -160], [-384, -118], [-392, -62], [-358, -16], [-300, -1], // última curva, hacia el paseo
    ],
    bidones: [0.115, 0.44, 0.77],
    bidonsFi: [0.22, 0.56],
  },
};

/** La pista de un GP con sus medidas de ajustes.js. */
export function creaPista(aj, gp = 'gp1') {
  return creaCircuito({ ...aj.circuito, ...aj.circuits[gp] }, { ...FORMES[gp], gp });
}
