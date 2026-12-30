// =====================================================================
//  AJUSTES DEL JUEGO: todos los números que se pueden tocar están aquí.
//  Cambia un número, guarda el archivo y recarga la página (F5).
//  El botón «Desa els valors» del panel escribe en los bloques
//  «inicial» y «mejorado» de este mismo archivo.
//  (No cambies los nombres de la izquierda, solo los números.)
// =====================================================================

export const AJUSTES = {

  // ---------------- LOS DOS COCHES DE PRUEBA ----------------
  coches: {

    // Todo a nivel 0
    inicial: {
      velocidad: 175,      // velocidad máxima en km/h
      giro: 1.9,           // rapidez con la que gira el morro (más = más nervioso)
      agarre: 13,          // cuánto se pega al asfalto en las curvas (más = más rápido en curva)
      derrape: 70,         // de 0 a 100: facilidad para irse de atrás y dificultad para recuperarlo
      barro: 32,           // % de la velocidad máxima que mantiene en el barro
      deposito: 24,        // litros de gasolina con los que sale
      aceleracion: 9,      // empuje del motor
      frenada: 15,         // fuerza de los frenos
      enderezar: 0.55,     // rapidez con la que se endereza solo después de derrapar
      choque: 0.55,        // velocidad que pierde al rozar o chocar (0 = nada, 1 = mucha)
      usosTurbo: 1,        // turbos por carrera
      duracionTurbo: 3.5,  // segundos que dura cada turbo (frenar lo corta)
      empujeTurbo: 2.0,    // cuánto multiplica la aceleración mientras empuja
    },

    // Todo a nivel 10
    mejorado: {
      velocidad: 218,      // velocidad máxima en km/h
      giro: 2.3,           // rapidez con la que gira el morro
      agarre: 21,          // cuánto se pega al asfalto en las curvas
      derrape: 12,         // de 0 a 100: facilidad para irse de atrás
      barro: 52,           // % de la velocidad máxima que mantiene en el barro
      deposito: 56,        // litros de gasolina con los que sale
      aceleracion: 12.5,   // empuje del motor
      frenada: 33,         // fuerza de los frenos
      enderezar: 4,        // rapidez con la que se endereza solo después de derrapar
      choque: 0.15,        // velocidad que pierde al rozar o chocar
      usosTurbo: 4,        // turbos por carrera
      duracionTurbo: 4.5,  // segundos que dura cada turbo
      empujeTurbo: 2.5,    // cuánto multiplica la aceleración
    },
  },

  // ---------------- LA CARRERA ----------------
  carrera: {
    penalizacion: 2,       // segundos parado al pulsar la R
    cuentaAtras: 3,        // segundos de espera en la salida
    puntosControl: 8,      // puntos de control invisibles por vuelta
    punts: [12, 10, 8, 6, 4, 3, 2, 1],   // puntos del primero al octavo
  },

  // ---------------- LA GASOLINA ----------------
  gasolina: {
    consumo: 0.345,        // litros por segundo a fondo y a velocidad máxima
    ralenti: 0.45,         // parte del consumo que se gasta aunque vaya despacio (0 a 1)
    sinAcelerar: 0.2,      // parte del consumo que se gasta sin pisar el acelerador (0 a 1)
    extraTurbo: 4,         // con el turbo puesto, gasta tantas veces más
    extraBarro: 2.2,       // en el barro, gasta tantas veces más
    reserva: 0.5,          // sin gasolina, parte de la velocidad máxima que le queda
    avisoPoca: 6,          // litros a los que sale el aviso de poca gasolina (da para casi media vuelta)
    curvaDeposito: 1.5,    // reparto de litros entre niveles: 1 = todos igual; más = los primeros dan menos y los últimos más
    bidon: 6,              // litros que da cada bidón (vuelven a salir en cada vuelta)
  },

  // ---------------- EL TURBO ----------------
  turbo: {
    nivelesUso: [3, 6, 10], // niveles que dan un turbo más; los demás lo hacen más largo y más fuerte
    velocidadExtra: 1.18,  // multiplica la velocidad máxima
  },

  // ---------------- CONDUCCIÓN COMÚN ----------------
  conduccion: {
    marchaAtras: 38,       // velocidad máxima marcha atrás en km/h
    frenoMotor: 2.6,       // lo que frena al soltar el acelerador
    frenaExceso: 1.5,      // lo rápido que vuelve a su velocidad máxima al acabarse el turbo
    hierba: 62,            // % de la velocidad máxima que se mantiene en la hierba
    agarreHierba: 0.8,     // parte del agarre que queda en la hierba
    agarreBarro: 0.65,     // parte del agarre que queda en el barro
    frenaBarro: 2.4,       // lo rápido que frena el barro al entrar
    frenaHierba: 0.9,      // lo rápido que frena la hierba al entrar
    derrapeGiro: 0.9,      // con derrape 100, cuánto se pasa de giro el morro (0.9 = un 90 % más de lo que agarran las ruedas)
    derrapeAgarre: 0.5,    // con derrape 100, parte del agarre que se pierde al deslizar. Si sube mucho, parece hielo
    velocidadEnDerrape: 0.45, // parte de la velocidad que se conserva al derrapar (0 a 1)
    enderezarFreno: 2.2,   // ayuda extra para enderezarse mientras se frena
    anguloMaximo: 38,      // grados máximos de derrape: evita los trompos
    rebote: 0.28,          // cuánto rebota en las barreras (0 = nada, 1 = como una pelota)
  },

  // ---------------- EL CIRCUITO ----------------
  circuito: {
    ancho: 13,             // metros de asfalto de lado a lado
    barreraInterior: 8,    // metros del centro a la barrera en el interior de las curvas
    barreraExterior: 17,   // metros del centro a la barrera donde hay barro
    barreraRecta: 13,      // metros del centro a la barrera en las rectas
  },

  // Lo que cambia en cada Gran Premio (lo que no se pone aquí sale del bloque de arriba)
  // monedes: grupos de monedas por vuelta (o en todo el rally) y cuántas lleva cada grupo
  circuits: {
    gp1: { voltes: 3, gastoVuelta: 14, monedes: { grups: 6, de: 4 } },     // gastoVuelta: litros que se gastan más o menos en una vuelta (para el aviso)
    gp2: {                                   // rally: va de A a B, así que gastoVuelta es el tramo entero
      gastoVuelta: 42, consumo: 1.35,        // consumo: cuánto gasta de más que en los otros (es más corto y todo subidas y bajadas)
      ancho: 10.5, barreraInterior: 6.8, barreraExterior: 13, barreraRecta: 8.6, monedes: { grups: 14, de: 4 },
    },
    gp3: { voltes: 3, gastoVuelta: 14, ancho: 13, barreraInterior: 7.8, barreraExterior: 15, barreraRecta: 11, monedes: { grups: 8, de: 3 } },
  },

  // ---------------- LAS MONEDAS Y LA COMPRA DE MEJORAS ----------------
  // Cuentas: 30 al empezar + 4 carreras de 30 + 4 de 36 + 3 de 45 = 429 monedas, o sea 42 niveles de los 50.
  monedes: {
    preu: 10,              // monedas que cuesta subir un nivel de cualquier mejora
    inicials: 30,          // monedas con las que se empieza la partida
    topeCursa: { gp1: 30, gp2: 36, gp3: 45 },  // las que se pueden ganar en una carrera. En la pista hay algunas más, por si se escapa alguna
    topall: { gp1: 3, gp2: 6, gp3: 10 },       // nivel máximo de cada mejora en cada Gran Premio
  },

  // ---------------- EL DISEÑO DEL COCHE ----------------
  disseny: {
    fix: false,            // true: se elige una sola vez, se confirma y ya no se cambia. false: se cambia cuando se quiera
  },

  // ---------------- LOS SIETE RIVALES ----------------
  // La dificultad de cada carrera son dos tiempos, en segundos: lo que tarda el rival más rápido y lo que tarda el más lento.
  // Los otros cinco quedan repartidos en medio. Bajar un número = rivales más rápidos = carrera más difícil.
  rivals: {
    //      carrera:  1    2    3    4
    primer: { gp1: [167, 169, 177, 186],     // la 1 es imposible de ganar; la 2, casi; la 3, muy difícil; la 4, posible
              gp2: [118, 121, 130, 140],
              gp3: [143, 146, 156, 166] },
    darrer: { gp1: [200, 200, 202, 206],     // el más lento: con quién se pelea por no quedar último
              gp2: [150, 150, 152, 156],
              gp3: [182, 180, 181, 184] },
    voltes: 3,             // los tiempos de los circuitos cerrados son para estas vueltas. Si cambias «voltes» abajo, se ajustan solos
    repartiment: 1,        // 1 = repartidos por igual; más = más rivales cerca del primero
    recupera: 0.03,        // cuánto aprietan si un choque los retrasa (0.03 = un 3 % más rápido). No miran cómo va el jugador
    nivell: { gp1: 3, gp2: 6, gp3: 10 },     // nivel de las mejoras que llevan sus coches (aspecto y manera de correr)
    // Niveles de mejora que se espera que lleve el jugador en cada carrera, si consigue casi todas las monedas. Lo usa la carrera libre.
    esperats: { gp1: [3, 6, 9, 12], gp2: [15, 19, 22, 25], gp3: [29, 33, 38, 42] },
  },

  // ---------------- LA FINAL: UNA VUELTA LANZADA EN CADA CIRCUITO ----------------
  // En una sola vuelta se gasta más o menos la gasolina de una carrera entera: quien no haya mejorado el depósito tiene que ir a por bidones.
  // El GP2 ya es una sola pasada, así que gasta lo de siempre.
  final: {
    repetir: true,                                // con la partida acabada se puede volver a correr la final con el mismo coche
    intents: 2,                                   // veces que se puede correr cada circuito; cuenta el mejor tiempo
    abans: { gp1: 120, gp2: 38, gp3: 120 },       // metros antes de la línea desde los que se sale
    gasto: { gp1: 4, gp2: 1, gp3: 3.2 },          // cuántas veces más se gasta que en una carrera. Con 4 o 3,2 y el depósito a 10 se llega sin bidones; a 6 hace falta uno, y a 3 o menos, dos
    bidon: { gp1: 2, gp2: 1, gp3: 2 },            // cuántas veces más llena cada bidón
    aviso: { gp1: 1.5, gp2: 1, gp3: 1.5 },        // cuánto antes sale el aviso de poca gasolina
    // Tiempos de los siete rivales, en segundos: el más rápido y el más lento de cada circuito. El mejor suma unos 3:15
    primer: { gp1: 44, gp2: 104.5, gp3: 45 },
    darrer: { gp1: 54, gp2: 126, gp3: 55 },
    sort: 0.008,                                  // cuánto cambian de una partida a otra (0.008 = un 0,8 % arriba o abajo)
  },

  // ---------------- GRÁFICOS AUTOMÁTICOS (no cambian la conducción) ----------------
  qualitat: {
    primera: 'mitja',      // calidad con la que se prueba un ordenador nuevo
    maxima: 'ultra',       // lo más alto que puede poner el juego solo
    minim: 48,             // imágenes por segundo: por debajo de esto se nota y baja los gráficos
    be: 56,                // imágenes por segundo: por encima de esto va fino
    sobra: 11,             // milésimas de segundo: si una imagen de la calidad siguiente costaría menos que esto, la sube
    massa: 20,             // milésimas de segundo: si la primera vez una imagen cuesta más que esto, empieza en la calidad más baja
    encareix: [1.6, 1.35, 2.6],      // cuántas veces más cuesta una imagen al pasar de baja a media, de media a alta y de alta a ultra (medido, con margen)
    dies: 3,               // días que espera antes de volver a probar una calidad que iba lenta
  },

  // ---------------- LA MÚSICA DE LOS MENÚS (en carrera no suena) ----------------
  musica: {
    estil: 'costa',        // 'costa' (sintetizadores), 'taller' (funk) o 'capvespre' (tranquila). Se escuchan en /sons.html
    volum: 0.5,            // de 0 a 1, aparte del volumen general
  },

  // ---------------- LA CÁMARA (no cambia la conducción) ----------------
  camara: {
    distancia: 7.2,        // metros por detrás del coche
    altura: 2.9,           // metros por encima
    suavidad: 5.5,         // más = sigue al coche más pegada
    angulo: 62,            // apertura de la imagen parado
    anguloExtra: 20,       // cuánto se abre a velocidad máxima (sensación de velocidad)
  },
};
