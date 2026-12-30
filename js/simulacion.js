// LA SIMULACIÓN: cómo se mueve el coche y las reglas de la carrera.
// Aquí no se dibuja nada. El tiempo avanza siempre en pasitos iguales de 1/120 de segundo,
// así que el coche se conduce igual en un ordenador rápido y en uno lento.

export const DT = 1 / 120;
const LARGO = 3.9, ANCHO = 1.75;            // medidas del coche para los choques (metros)
const GRADO = Math.PI / 180;

const limita = (v, a, b) => Math.max(a, Math.min(b, v));
const giraA = a => Math.atan2(Math.sin(a), Math.cos(a));   // deja un ángulo entre -180 y 180
const suave = (a, b, v) => { const t = limita((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Simulacion {
  constructor(ajustes, circuito, coche = 'inicial') {
    this.aj = ajustes;
    this.pista = circuito;
    this.coche = coche;
    this.mejorVuelta = { inicial: null, prova: null, mejorado: null };
    this.topeMonedes = 0;    // monedas que se pueden coger en esta carrera (0 = no hay)
    this.fi = null;          // la vuelta lanzada de la final: { abans: metros antes de la línea; gasto, bidon y aviso: por cuánto se multiplican }
    this.avisos = [];        // cosas que han pasado, para que la pantalla las enseñe
    this.reinicia();
  }

  get p() { return this.aj.coches[this.coche]; }
  get litros() { return this.gasolina * this.p.deposito; }
  get turbosQuedan() { return Math.max(0, Math.round(this.p.usosTurbo) - this.turbosGastados); }
  get vueltas() { return this.fi ? 1 : this.pista.vueltas; }
  get llocsBido() { return this.fi ? this.pista.bidonsTots : this.pista.bidones; }      // en la final hay alguno más
  get enReserva() { return this.gasolina <= 0; }
  get kmh() { return Math.hypot(this.vx, this.vz) * 3.6; }

  // Aviso de poca gasolina: null si no hace falta. Dice también dónde está el siguiente bidón.
  get avisoGasolina() {
    if (this.estado !== 'corre') return null;
    const g = this.aj.gasolina, P = this.pista, L = P.largo, s = this.lugar.s, ultima = P.abierto || this.vuelta >= this.vueltas;
    // Justo antes de la meta en la salida, la vuelta 1 aún no ha empezado
    const quedan = P.abierto ? (P.meta - s) / (P.meta - P.inicio) : this.vueltas - this.tiempos.length - (this.esperado === 1 && s > L / 2 ? 0 : s / L);
    if (this.litros > g.avisoPoca * (this.fi?.aviso || 1) || (!this.enReserva && this.litros > quedan * P.gasto * (this.fi?.gasto || 1))) return null;
    let bidon = null;
    this.llocsBido.forEach((b, i) => {
      const delante = b.s > s;
      if (delante ? !this.bidones[i] : ultima) return;      // los de detrás vuelven a salir en la vuelta siguiente
      const metros = delante ? b.s - s : b.s - s + L;
      if (!bidon || metros < bidon.metros) bidon = { metros, lado: b.d > 0 ? 'izquierda' : 'derecha' };
    });
    return { reserva: this.enReserva, bidon };
  }

  reinicia() {
    const P = this.pista, { s, d } = this.fi ? { s: (P.abierto ? P.inicio : P.largo) - this.fi.abans, d: 0 } : this.casella || { s: P.salida, d: -2.5 }, sal = P.enPista(s, d);   // casella: su sitio en la parrilla, si hay rivales
    Object.assign(this, {
      x: sal.x, z: sal.z, angulo: sal.angulo, vx: 0, vz: 0, w: 0, giroSuave: 0,
      gasolina: 1, turbosGastados: 0, turboResta: 0, empuja: false, bidonesCogidos: 0,
      estado: 'salida', espera: this.aj.carrera.cuentaAtras, parado: 0,
      llancant: !!this.fi,      // vuelta lanzada: hasta pasar por la línea no corren ni el reloj ni la gasolina
      tiempo: 0, tiempoVuelta: 0, vuelta: 1, tiempos: [], vueltaMezclada: false,
      esperado: 1, contrario: false, tContrario: 0,
      deriva: 0, superficie: 'asfalto', choque: 0, tocando: false, arrima: null, acelera: 0, frena: 0,
      acumulado: 0, pasos: 0, recorre: P.abierto ? s - P.inicio : s - P.largo,      // recorre: metros desde la salida, sumando vueltas
      bidones: this.llocsBido.map(() => true),
      monedes: this.pista.monedes.map(() => true), monedesCogides: 0,
    });
    this.lugar = P.proyecta(this.x, this.z, P.indice(s));
    this.guardaAnterior();
  }

  guardaAnterior() { this.xAnt = this.x; this.zAnt = this.z; this.anguloAnt = this.angulo; }

  // Recibe el tiempo real que ha pasado y da los pasitos que tocan.
  avanza(tiempo, mandos) {
    this.acumulado += Math.min(tiempo, 0.25);
    while (this.acumulado >= DT) { this.acumulado -= DT; this.pasito(mandos); }
    return this.acumulado / DT;  // cuánto falta para el siguiente (para dibujar sin saltos)
  }

  // ---------- Botones de una sola pulsación ----------
  usaTurbo() {
    if (this.estado !== 'corre' || this.parado > 0 || this.turboResta > 0 || this.turbosQuedan < 1 || this.enReserva || this.frena) return false;
    this.turbosGastados++;
    this.turboResta = this.p.duracionTurbo;
    this.avisos.push('turbo');
    return true;
  }

  vuelveAPista() {
    if (this.estado !== 'corre' || this.parado > 0) return;
    const q = this.pista.enPista(this.lugar.s, 0);
    Object.assign(this, { x: q.x, z: q.z, angulo: q.angulo, vx: 0, vz: 0, w: 0, giroSuave: 0, turboResta: 0, deriva: 0, contrario: false, tContrario: 0 });
    this.parado = this.aj.carrera.penalizacion;
    this.lugar = this.pista.proyecta(q.x, q.z, this.lugar.i);
    this.guardaAnterior();
  }

  cambiaCoche(otro = this.coche === 'inicial' ? 'mejorado' : 'inicial') {
    this.coche = otro;
    this.vueltaMezclada = this.tiempoVuelta > 0; // una vuelta con los dos coches no cuenta como mejor vuelta
  }

  // ---------- Un pasito de 1/120 de segundo ----------
  pasito(m) {
    this.guardaAnterior();
    this.pasos++;
    if (this.estado === 'salida') {
      this.espera -= DT;
      if (this.espera <= 0) { this.estado = 'corre'; this.avisos.push('ja'); }
      return;
    }
    if (this.estado === 'corre' && !this.llancant) { this.tiempo += DT; this.tiempoVuelta += DT; }
    if (this.parado > 0) { this.parado -= DT; return; }
    if (this.estado === 'final' && !this.rival) m = { gas: 0, freno: this.kmh > 3 ? 1 : 0, giro: m.giro };

    this.mueve(m);
    this.despegaDeBarrera();
    this.chocaConBarreras();
    if (this.pista.abierto) this.cierraExtremos();
    const antes = this.lugar;
    this.lugar = this.pista.proyecta(this.x, this.z, antes.i);
    this.superficie = this.pista.superficie(this.lugar);
    if (this.estado === 'corre') {
      this.gastaGasolina();
      this.cogeBidones();
      this.cogeMonedes();
      this.cuentaVueltas(antes);
    }
  }

  mueve(m) {
    const p = this.p, c = this.aj.conduccion, tb = this.aj.turbo;
    const sen = Math.sin(this.angulo), cos = Math.cos(this.angulo);
    // Velocidad separada en «hacia delante» (vf) y «de lado, a la izquierda» (vl)
    let vf = this.vx * sen + this.vz * cos;
    let vl = this.vx * cos - this.vz * sen;
    const barro = this.superficie === 'barro', hierba = this.superficie === 'hierba';

    // --- Motor y frenos ---
    // El turbo solo empuja (y solo gasta de más) con el acelerador pisado. Frenar lo corta.
    if (m.freno) this.turboResta = 0;
    const turbo = this.turboResta > 0 && !!m.gas;
    if (this.turboResta > 0) this.turboResta = Math.max(0, this.turboResta - DT);
    this.empuja = turbo;
    let vmax = p.velocidad / 3.6;
    if (this.enReserva && this.estado === 'corre') vmax *= this.aj.gasolina.reserva;
    if (turbo) vmax *= tb.velocidadExtra;
    if (barro) vmax *= p.barro / 100; else if (hierba) vmax *= c.hierba / 100;
    const gas = m.gas;
    this.acelera = gas; this.frena = m.freno;

    if (vf > vmax) {                                   // va más rápido de lo que el suelo permite
      vf -= (vf - vmax) * (barro ? c.frenaBarro : hierba ? c.frenaHierba : c.frenaExceso) * DT;
    } else if (gas && !m.freno) {
      const fuerza = p.aceleracion * (turbo ? p.empujeTurbo : 1);
      vf += (vf < 0 ? p.frenada : fuerza * (1 - (vf / vmax) ** 2) + 0.15) * DT;
    }
    if (m.freno) {
      if (vf > 0.3) { // frena también lo que va de lado, para no derrapar más al frenar
        const v0 = vf;
        vf = Math.max(0, vf - p.frenada * (barro ? 0.7 : 1) * DT);
        vl *= vf / v0;
      }
      else vf = Math.max(-c.marchaAtras / 3.6, vf - p.aceleracion * 0.7 * DT);
    } else if (!gas) {
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), c.frenoMotor * DT);
    }

    // --- Volante ---
    const rapidez = Math.abs(m.giro) > 0.01 && Math.sign(m.giro) === Math.sign(this.giroSuave || m.giro) ? 5.5 : 9;
    this.giroSuave += limita(m.giro - this.giroSuave, -rapidez * DT, rapidez * DT);
    const v = Math.abs(vf);
    const agarreSuelo = barro ? c.agarreBarro : hierba ? c.agarreHierba : 1;
    // Con mucho «derrape», el volante pide más giro del que las ruedas aguantan: el coche se va de atrás
    const pide = p.agarre * agarreSuelo * (0.4 + 0.3 * p.giro) * (1 + c.derrapeGiro * p.derrape / 100);
    let w = this.giroSuave * Math.min(p.giro * Math.min(1, v / 7), pide / Math.max(v, 1)) * (vf < 0 ? -1 : 1);

    // --- Derrape ---
    const desliza = v > 2 && vf > 0 ? Math.atan2(vl, vf) : 0;   // ángulo entre el morro y hacia donde va
    w += (p.enderezar + (m.freno ? c.enderezarFreno : 0)) * desliza; // frenar ayuda a enderezar
    const tope = c.anguloMaximo * GRADO;
    if (Math.abs(desliza) > tope) w += Math.sign(desliza) * (Math.abs(desliza) - tope) * 9;
    this.w += (w - this.w) * (1 - Math.exp(-13 * DT));

    const perdido = c.derrapeAgarre * p.derrape / 100 * suave(4 * GRADO, 14 * GRADO, Math.abs(desliza));
    const agarre = p.agarre * agarreSuelo * (1 - perdido);
    const antesTotal = Math.hypot(vf, vl);
    vl -= Math.sign(vl) * Math.min(Math.abs(vl) * 14 * DT, agarre * DT, Math.abs(vl));
    const perdida = antesTotal - Math.hypot(vf, vl);
    if (vf > 3) vf += perdida * c.velocidadEnDerrape;
    this.deriva = desliza;

    // --- Mover ---
    this.vx = sen * vf + cos * vl;
    this.vz = cos * vf - sen * vl;
    this.angulo = giraA(this.angulo + this.w * DT);
    this.x += this.vx * DT;
    this.z += this.vz * DT;
  }

  // Mira las cuatro esquinas del coche. Si alguna pasa la barrera, lo empuja fuera,
  // le quita la velocidad que iba contra ella y lo gira un poco para que resbale.
  chocaConBarreras() {
    this.tocando = false;
    this.choque *= 0.96;
    const c = this.aj.conduccion, P = this.pista;
    for (let vez = 0; vez < 2; vez++) {
      const sen = Math.sin(this.angulo), cos = Math.cos(this.angulo);
      let peor = null;
      for (const a of [1, -1]) for (const b of [1, -1]) {
        const x = this.x + sen * a * LARGO / 2 + cos * b * ANCHO / 2;
        const z = this.z + cos * a * LARGO / 2 - sen * b * ANCHO / 2;
        const q = P.proyecta(x, z, this.lugar.i, 7), j = P.mod(q.i + 1);
        const lado = q.d > 0 ? 1 : -1, muro = lado > 0 ? P.muroIzq : P.muroDer;
        const A = muro[q.i], B = muro[j], l = Math.hypot(B.x - A.x, B.z - A.z) || 1;
        const tx = (B.x - A.x) / l, tz = (B.z - A.z) / l;
        const nx = -lado * tz, nz = lado * tx;                       // hacia dentro de la pista
        const dentro = (x - A.x) * nx + (z - A.z) * nz;
        if (dentro < 0 && (!peor || dentro < peor.dentro)) peor = { dentro, nx, nz, tx, tz };
      }
      if (!peor) return;
      const { nx, nz, tx, tz } = peor;
      this.tocando = true;
      this.x -= nx * peor.dentro; this.z -= nz * peor.dentro;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        const golpe = -vn;
        let vt = this.vx * tx + this.vz * tz;
        vt -= Math.sign(vt) * Math.min(Math.abs(vt), golpe * this.p.choque);
        const sale = golpe > 1.5 ? golpe * c.rebote : 0;
        this.vx = tx * vt + nx * sale; this.vz = tz * vt + nz * sale;
        if (golpe > 2 && this.choque < 0.3) this.avisos.push('choque');
        this.choque = Math.max(this.choque, Math.min(1, golpe / 15));
        // Apunta hacia dónde queda «paralelo» a la barrera; abajo se gira el morro hacia ahí
        let meta = Math.atan2(tx, tz);
        if (Math.abs(giraA(meta - this.angulo)) > 100 * GRADO) meta = giraA(meta + Math.PI);
        this.arrima = { meta, nx, nz, resta: 0.4 };
        this.w *= 0.9;
      }
    }
  }

  // En el rally la carretera se acaba: en los dos extremos el coche se para
  cierraExtremos() {
    const { s, tx, tz } = this.lugar, final = s > this.pista.largo - 4 ? 1 : s < 4 ? -1 : 0, va = (this.vx * tx + this.vz * tz) * final;
    if (!final || va <= 0) return;
    this.vx -= tx * va * final; this.vz -= tz * va * final;
    this.x = this.xAnt; this.z = this.zAnt;
  }

  // Durante un momento tras tocar la barrera, ayuda a poner el morro paralelo a ella,
  // pero solo si sigue apuntando contra ella: si el jugador ya gira para salir, no molesta.
  despegaDeBarrera() {
    const a = this.arrima;
    if (!a || (a.resta -= DT) <= 0) { this.arrima = null; return; }
    if (Math.sin(this.angulo) * a.nx + Math.cos(this.angulo) * a.nz < 0.03)
      this.angulo = giraA(this.angulo + giraA(a.meta - this.angulo) * (1 - Math.exp(-6.5 * DT)));
  }
  gastaGasolina() {
    if (this.gasolina <= 0 || this.llancant) return;
    const g = this.aj.gasolina;
    const v = limita(this.kmh / this.p.velocidad, 0, 1);
    let gasto = g.consumo * (this.pista.consumo || 1) * (g.ralenti + (1 - g.ralenti) * v) * (g.sinAcelerar + (1 - g.sinAcelerar) * this.acelera);
    if (this.fi) gasto *= this.fi.gasto;
    if (this.empuja) gasto = this.fi ? gasto + gasto / this.fi.gasto * (g.extraTurbo - 1) : gasto * g.extraTurbo;      // en la final, cada turbo gasta lo mismo que en una carrera normal
    if (this.superficie === 'barro') gasto *= g.extraBarro;
    this.gasolina = Math.max(0, this.gasolina - gasto * DT / this.p.deposito);
    if (this.gasolina === 0) { this.turboResta = 0; this.avisos.push('reserva'); }
  }

  cogeBidones() {
    this.llocsBido.forEach((b, i) => {
      if (!this.bidones[i]) return;
      if (Math.hypot(this.x - b.x, this.z - b.z) < this.pista.margenBidon) {
        this.bidones[i] = false;
        this.bidonesCogidos++;
        this.gasolina = Math.min(1, this.gasolina + this.aj.gasolina.bidon * (this.fi?.bidon || 1) / this.p.deposito);
        this.avisos.push('bidon');
      }
    });
  }

  // Monedas: solo se cuentan. No cambian nada de la conducción
  cogeMonedes() {
    if (this.monedesCogides >= this.topeMonedes) return;
    this.pista.monedes.forEach((m, i) => {
      if (!this.monedes[i] || this.monedesCogides >= this.topeMonedes || Math.hypot(this.x - m.x, this.z - m.z) > 2.5) return;
      this.monedes[i] = false; this.monedesCogides++;
      this.avisos.push(this.monedesCogides === this.topeMonedes ? 'bossa' : 'moneda');
    });
  }

  cuentaVueltas(antes) {
    const L = this.pista.largo, N = this.aj.carrera.puntosControl, s = this.lugar.s;
    let avance = s - antes.s;
    if (avance > L / 2) avance -= L; else if (avance < -L / 2) avance += L;
    this.recorre += avance;
    if (this.llancant && this.recorre >= 0) { this.llancant = false; this.avisos.push('linia'); }
    const morro = Math.sin(this.angulo) * this.lugar.tx + Math.cos(this.angulo) * this.lugar.tz; // 1 = mira hacia delante
    const vf = this.vx * Math.sin(this.angulo) + this.vz * Math.cos(this.angulo);
    const bien = avance > 0 && morro > 0 && vf > 0;

    if (this.pista.abierto) {
      // De A a B: hay que pasar por todos los puntos de control, en orden, y cruzar la meta
      const { inicio, meta } = this.pista, u = (s - inicio) / (meta - inicio) * N;
      if (this.esperado > 0) { if (bien && u >= this.esperado && u < this.esperado + 1) this.esperado = (this.esperado + 1) % N; }
      else if (bien && antes.s < meta && s >= meta) this.cierraVuelta();
    } else if (this.esperado > 0) {
      // Vale en cualquier sitio entre este punto de control y el siguiente
      const a = L * this.esperado / N, b = L * (this.esperado + 1) / N;
      if (bien && s >= a && s < b) this.esperado = (this.esperado + 1) % N;
    } else if (bien && antes.s > L / 2 && s < L / 2) {
      // La meta hay que cruzarla de verdad, hacia delante y con los demás puntos hechos
      this.esperado = 1;
      this.cierraVuelta();
    }

    // Aviso de dirección contraria: circular del revés, o ir marcha atrás mucho rato
    const delReves = morro < -0.25 && vf > 2.5, atras = avance / DT < -2;
    this.tContrario = delReves ? this.tContrario + DT : atras ? this.tContrario + DT / 4 : 0;
    this.contrario = this.tContrario > 0.5;
  }

  cierraVuelta() {
    const t = this.tiempoVuelta, record = this.mejorVuelta[this.coche];
    this.tiempos.push(t);
    const esRecord = !this.vueltaMezclada && (record === null || t < record);
    if (esRecord) this.mejorVuelta[this.coche] = t;
    this.tiempoVuelta = 0;
    this.vueltaMezclada = false;
    this.bidones = this.llocsBido.map(() => true);   // los bidones y las monedas vuelven a salir en cada vuelta
    this.monedes = this.pista.monedes.map(() => true);
    if (this.tiempos.length >= this.vueltas) { this.estado = 'final'; this.turboResta = 0; this.avisos.push('final'); }
    else { this.vuelta++; this.avisos.push(esRecord && this.tiempos.length > 1 ? 'record' : 'vuelta'); }
  }
}
