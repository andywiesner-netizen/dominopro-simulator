"use strict";
/* ================= ANALISIS DE LA MANO (logica pura, sin DOM) =================
   Que se puede saber desde un asiento, con SU mano, lo jugado y los pases.
   Recibe el estado de estadoPara (partida.js), que no trae las manos ajenas:
   aqui no se puede hacer trampa ni por descuido.

   Tres cosas distintas, que en pantalla no se mezclan:
   · lo SEGURO: contar fichas y pases. Es exacto, no una estimacion.
   · lo PROBABLE: de todos los repartos que cuadran con lo seguro, en cuantos
     pasa algo. Tambien es exacto; da igual peso a cada reparto.
   · lo que DICEN las pensadas: vale si quien jugo informa como se lee.

   No añade doctrina: las lecturas y la definicion de fuerza son las de
   conocimiento.js. Funciona en el navegador y en Node. */
const Analisis = (function () {
  const nodo = typeof module !== "undefined" && module.exports;
  const C = nodo ? require("./conocimiento.js")
    : { analizarMano, cabezaDe, jugadaDeCabeza, cuadreInformativo, pensadaPara, leerPensadas, creenciaSistemas, configJugador, convenioSalida, pesoModernoEn, avanceYDominio };
  const num = k => k.split("-").map(Number);
  const lleva = (k, v) => { const t = num(k); return t[0] === v || t[1] === v; };
  const TODAS = [];
  for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) TODAS.push(a + "-" + b);

  /* ---- las fichas que no se ven y quien puede tener cada una ---- */
  function abrir(estado) {
    const yo = estado.yo, otros = [1, 2, 3].map(d => (yo + d) % 4);
    const jugadas = estado.secuencia.map(s => s.ficha);
    const vistas = new Set(jugadas.concat(estado.miMano));
    const quedan = otros.map(p => 7 - estado.secuencia.filter(s => s.jugador === p).length);
    const falla = [new Set(), new Set(), new Set(), new Set()];
    estado.pases.forEach(p => (p.ends || []).forEach(v => falla[p.jugador].add(v)));
    const fuera = TODAS.filter(k => !vistas.has(k));
    const puede = fuera.map(k => otros.map(p => !num(k).some(v => falla[p].has(v))));
    return { yo: yo, otros: otros, jugadas: jugadas, quedan: quedan, falla: falla, fuera: fuera, puede: puede };
  }

  /* ---- contar repartos ----
     Ficha a ficha, llevando cuantas tiene ya cada uno. atras[i][a][b] = de
     cuantas maneras se reparten las fichas desde la i si al primero le faltan
     a y al segundo b (al tercero, el resto). */
  function tabla(m, puede) {
    const N = m.fuera.length, A = m.quedan[0], B = m.quedan[1], cap = m.quedan[2];
    const f = Array.from({ length: N + 1 }, () => Array.from({ length: A + 1 }, () => new Float64Array(B + 1)));
    f[N][0][0] = 1;
    for (let i = N - 1; i >= 0; i--) for (let a = 0; a <= A; a++) for (let b = 0; b <= B; b++) {
      const c = N - i - a - b;                 // las que faltan al tercero
      if (c < 0 || c > cap) continue;
      const q = puede[i];
      f[i][a][b] = (q[0] && a ? f[i + 1][a - 1][b] : 0) + (q[1] && b ? f[i + 1][a][b - 1] : 0) + (q[2] && c ? f[i + 1][a][b] : 0);
    }
    return f;
  }
  const total = (m, puede) => tabla(m, puede)[0][m.quedan[0]][m.quedan[1]];
  const con = (m, cambia) => m.puede.map((q, i) => q.map((x, j) => x && cambia(m.fuera[i], j)));

  /* De cuantas maneras el otro j tiene exactamente c fichas del numero v. */
  function reparto(m, j, v) {
    const r = [], A = m.quedan[0], B = m.quedan[1], cap = m.quedan[2], N = m.fuera.length;
    let f = new Map([[A + "," + B + ",0", 1]]);
    for (let i = 0; i < N; i++) {
      const g = new Map(), es = lleva(m.fuera[i], v);
      f.forEach((n, k) => {
        const [a, b, c] = k.split(",").map(Number), z = N - i - a - b;
        const pon = (x, y, quien) => { const kk = x + "," + y + "," + (c + (es && quien === j ? 1 : 0)); g.set(kk, (g.get(kk) || 0) + n); };
        if (z > cap || z < 0) return;
        if (m.puede[i][0] && a) pon(a - 1, b, 0);
        if (m.puede[i][1] && b) pon(a, b - 1, 1);
        if (m.puede[i][2] && z) pon(a, b, 2);
      });
      f = g;
    }
    f.forEach((n, k) => { const x = k.split(","); if (x[0] === "0" && x[1] === "0") r[+x[2]] = (r[+x[2]] || 0) + n; });
    return r;
  }

  /* Lo que se sabe desde ese asiento. null si lo jugado no cuadra con ningun
     reparto (una partida mal anotada). */
  function saber(estado) {
    const m = abrir(estado), T = total(m, m.puede);
    if (!T) return null;
    const jugadores = m.otros.map((p, j) => {
      const numeros = [];
      for (let v = 0; v < 7; v++) {
        const d = reparto(m, j, v), hay = d.map((n, c) => n ? c : -1).filter(c => c >= 0);
        numeros.push({ v: v, min: Math.min(...hay), max: Math.max(...hay), p: 1 - (d[0] || 0) / T });
      }
      const prob = {};
      m.fuera.forEach((k, i) => { prob[k] = m.puede[i][j] ? total(m, con(m, (x, q) => x !== k || q === j)) / T : 0; });
      const de = f => m.fuera.filter(f);
      return { jugador: p, quedan: m.quedan[j], fallas: [...m.falla[p]].sort(), numeros: numeros, prob: prob,
               seguras: de(k => prob[k] === 1), descartadas: de((k, i) => !m.puede[i][j]), posibles: de(k => prob[k] > 0) };
    });
    // cada numero: donde estan las siete
    const numeros = [0, 1, 2, 3, 4, 5, 6].map(v => {
      const fuera = m.fuera.filter(k => lleva(k, v));
      const pueden = jugadores.filter(x => fuera.some(k => x.prob[k] > 0)).map(x => x.jugador);
      return { v: v, jugadas: m.jugadas.filter(k => lleva(k, v)), mias: estado.miMano.filter(k => lleva(k, v)), fuera: fuera, pueden: pueden };
    });
    return { yo: m.yo, mundo: m, repartos: T, jugadores: jugadores, numeros: numeros };
  }
  const de = (s, p) => s.jugadores.find(x => x.jugador === p);

  /* Probabilidad de que un jugador no pueda contestar a esas dos puntas. */
  function probPasa(s, p, ends) {
    const j = s.mundo.otros.indexOf(p);
    return total(s.mundo, con(s.mundo, (k, q) => q !== j || !ends.some(v => lleva(k, v)))) / s.repartos;
  }

  /* Que deja cada jugada en la mesa y si el siguiente puede contestar. */
  function trasJugar(estado, s, m) {
    const t = num(m.ficha);
    let ends;
    if (!estado.ends) ends = t.slice();
    else { ends = estado.ends.slice(); const i = m.lado === "D" ? 1 : 0; ends[i] = t[0] === ends[i] ? t[1] : t[0]; }
    return { ends: ends, pasa: s.mundo.otros.map(p => ({ jugador: p, p: probPasa(s, p, ends) })) };
  }

  /* ---- lo que dicen las pensadas, en fichas ----
     «Fuerza» se pregunta a analizarMano, para no tener aqui otra definicion:
     se prueba con 1, 2, 3... fichas del numero, con el doble y sin el. */
  function limitesFuerza(v, ficha, antes, doblePosible) {
    const otras = TODAS.filter(k => lleva(k, v) && k !== v + "-" + v && k !== ficha && antes.indexOf(k) < 0);
    let min = 9, max = 0;
    [false, true].forEach(d => {
      if (d && !doblePosible) return;
      for (let n = d ? 2 : 1; n <= otras.length + (d ? 2 : 1); n++) {
        const mano = [ficha].concat(d ? [v + "-" + v] : [], otras.slice(0, n - (d ? 2 : 1)));
        if (C.analizarMano(mano, antes).porPalo[v].fuerza) min = Math.min(min, n); else max = Math.max(max, n);
      }
    });
    return { min: min, max: max };
  }
  function puntasAntes(sec, i) {
    let e = null;
    sec.slice(0, i).forEach(x => {
      const t = num(x.ficha);
      if (!e) { e = t.slice(); return; }
      const k = x.punta === "D" ? 1 : 0;
      e[k] = t[0] === e[k] ? t[1] : t[0];
    });
    return e;
  }
  /* Quien esta encabezado por una punta (cabezaDe, en conocimiento.js), y
     quien tiene el doble que se puede ahorcar. */
  const cabezaEn = (sec, v) => C.cabezaDe(sec.map(x => x.ficha), v);
  const quienes = (s, k) => s.jugadores.filter(x => x.prob[k] > 0).map(x => ({ jugador: x.jugador, p: x.prob[k] }));
  function encabezados(estado, s) {
    if (!estado.ends) return [];
    return estado.ends.filter((v, i, a) => a.indexOf(v) === i).map(v => {
      const c = cabezaEn(estado.secuencia, v);
      if (!c) return null;
      const mio = k => estado.miMano.indexOf(k) >= 0;
      return Object.assign(c, { mio: mio(c.ficha), pueden: quienes(s, c.ficha),
        dobleMio: !!c.doble && mio(c.doble), dobleEn: c.doble ? quienes(s, c.doble) : [],
        otra: estado.ends[0] === v ? estado.ends[1] : estado.ends[0] });
    }).filter(Boolean);
  }
  /* Lo que dice la pensada de quien estaba encabezado (Andy):
       larga y juega por el otro lado -> no le interesa jugar la cabeza;
       se va de la cabeza con CPP     -> probablemente no tiene del otro lado, y no le gusta la que da;
       se va de la cabeza con SPP     -> no tiene del otro lado, y le gusta la que da. */
  function lecturaCabeza(estado, s, x, i) {
    const e = puntasAntes(estado.secuencia, i), antes = estado.secuencia.slice(0, i), luego = estado.secuencia.slice(i + 1);
    const v = x.castiga, otra = e[0] === v ? e[1] : e[0], q = x.jugador;
    const c = C.jugadaDeCabeza(antes.map(y => y.ficha), x.ficha, v, otra, x.larga);
    if (!c || !x.pensada) return null;
    if (c.tipo === "larga") {
      const y = luego.find(z => z.ficha === c.ficha), p = y ? +(y.jugador === q) : de(s, q).prob[c.ficha] || 0;
      return p ? { tipo: "larga", v: otra, ficha: c.ficha, p: p } : null;
    }
    const da = c.da;
    const tenia = luego.some(z => z.jugador === q && lleva(z.ficha, otra)) || de(s, q).numeros[otra].min > 0;
    const y = c.doble && luego.find(z => z.ficha === c.doble);
    const suyo = !c.doble ? null : y ? +(y.jugador === q) : de(s, q).prob[c.doble] || 0;
    return { tipo: x.pensada === "SPP" ? "spp" : "corta", v: v, otra: otra, da: da, ficha: x.ficha,
             cuadra: !tenia, ahorca: c.doble && suyo < 1 ? c.doble : null, ahorcaSeguro: suyo === 0 };
  }
  /* Las lecturas de los demas, cada una con lo que implicaria AHORA: entre
     cuantas y cuantas fichas de ese numero le quedan, y si eso cabe en lo que
     ya se sabe seguro. */
  function lecturas(estado, s) {
    const todas = C.creenciaSistemas(estado.secuencia, estado.pases), cre = {};
    [1, 3].forEach(d => { const p = (estado.yo + d) % 4; cre[p] = todas[p]; });
    const notas = C.leerPensadas(estado.secuencia, estado.sistemas, { yo: estado.yo, convenio: estado.convenio, creencias: cre }).notas;
    const marcadas = {};
    estado.secuencia.forEach((x, i) => { marcadas[x.jugador + x.ficha] = i; });
    return notas.filter(n => n.jugador !== estado.yo).map(n => {
      const i = marcadas[n.jugador + n.ficha], x = estado.secuencia[i], t = num(n.ficha);
      const r = { jugador: n.jugador, ficha: n.ficha, pensada: n.pensada, esSalida: n.esSalida, dice: n.dice, opciones: [] };
      if (n.esSalida) return r;
      if (x.larga) r.larga = true;
      const cab = lecturaCabeza(estado, s, x, i);
      if (cab) r.cabeza = cab;
      const cua = C.cuadreInformativo(estado.secuencia.slice(0, i), n.jugador, n.ficha, x.genera[0]);
      if (cua) r.cuadre = cua;
      const doble = t[0] === t[1], antes = estado.secuencia.slice(0, i).map(y => y.ficha);
      const suyas = v => estado.secuencia.slice(i + 1).filter(y => y.jugador === n.jugador && lleva(y.ficha, v));
      const ops = n.cabeza ? (n.numero === null ? [] : [{ sistema: "moderno", numero: n.numero, peso: 1, dice: n.dice }]) : n.opciones || [{ sistema: doble ? null : n.sistema, numero: n.numero, peso: 1, dice: n.dice }];
      r.opciones = ops.map(o => {
        const v = o.numero, sabe = de(s, n.jugador).numeros[v], desde = suyas(v).length;
        let min = 0, max = 7;
        if (o.sistema === "moderno") {
          // el doble pudo ser suyo si no lo tengo yo, no estaba en la mesa ni lo ha jugado otro
          const d = v + "-" + v, luego = estado.secuencia.slice(i).find(y => y.ficha === d);
          const pudo = estado.miMano.indexOf(d) < 0 && antes.indexOf(d) < 0 && (!luego || luego.jugador === n.jugador) &&
            (!!luego || de(s, n.jugador).prob[d] > 0);
          const l = limitesFuerza(v, n.ficha, antes, pudo);
          if (n.pensada === "SPP") min = l.min - 1 - desde; else max = l.max - 1 - desde;
        } else if (n.pensada === "CPP") min = 1 - desde;
        else max = 0 - desde;
        min = Math.max(0, min);
        return { sistema: o.sistema, numero: v, peso: o.peso, dice: o.dice, min: min, max: Math.min(max, 7),
                 cuadra: min <= sabe.max && max >= sabe.min };
      });
      return r;
    });
  }

  /* Reventadas (Andy, sobre su ejemplo del 3-3 con dos pases): los numeros que
     generaria el unico que puede jugar una punta, con cuantas mias hay de cada. */
  function reventadas(estado, s) {
    const puntas = estado.ends ? estado.ends.filter((v, i, a) => a.indexOf(v) === i) : [];
    return puntas.filter(v => s.numeros[v].pueden.length === 1).map(v => ({
      punta: v, jugador: s.numeros[v].pueden[0],
      genera: s.numeros[v].fuera.map(k => { const t = num(k), g = t[0] === v ? t[1] : t[0];
        return { ficha: k, v: g, mias: s.numeros[g].mias }; }),
    }));
  }

  /* Tus dobles: cuantas quedan fuera para poder soltarlos y quien las tiene. */
  function dobles(estado, s, lect) {
    const comp = (estado.yo + 2) % 4;
    return estado.miMano.filter(k => { const t = num(k); return t[0] === t[1]; }).map(k => {
      const v = num(k)[0], n = s.numeros[v], abierto = !!estado.ends && estado.ends.indexOf(v) >= 0;
      const dicho = Math.max(0, ...lect.filter(l => l.jugador === comp)
        .map(l => Math.max(0, ...l.opciones.filter(o => o.numero === v && o.cuadra).map(o => o.min))));
      return { ficha: k, v: v, abierto: abierto, mias: n.mias.length - 1, fuera: n.fuera.length,
               companero: de(s, comp).numeros[v].min, companeroDice: dicho,
               muerto: !abierto && !n.fuera.length && n.mias.length === 1 };
    });
  }

  /* ================= LA IA, CON LO QUE SE SABE =================
     Reparte las fichas que no se ven de muchas maneras posibles, prefiere las
     que explican las pensadas, y juega cada una hasta el final con cada
     jugada. No conoce las manos: las imagina. */
  function unReparto(m, f, azar) {
    const r = m.otros.map(() => []);
    let a = m.quedan[0], b = m.quedan[1];
    for (let i = 0; i < m.fuera.length; i++) {
      const q = m.puede[i], x = q[0] && a ? f[i + 1][a - 1][b] : 0, y = q[1] && b ? f[i + 1][a][b - 1] : 0;
      const u = azar() * f[i][a][b], j = u < x ? 0 : u < x + y ? 1 : 2;
      r[j].push(m.fuera[i]); if (j === 0) a--; else if (j === 1) b--;
    }
    return r;
  }
  /* Cuanto explica un reparto las pensadas de los demas: para cada jugada, la
     marca que habria puesto esa mano. Al combinado se le pesan las dos
     lecturas; del contrario se usa la creencia sobre su sistema. ERROR es lo
     que se admite de quien marca otra cosa: nada se descarta del todo.
     La salida no cuenta, salvo por calidad: lo demas es ambiguo. */
  const ERROR = 0.1;
  /* Quien se va de la cabeza no suele tener del otro lado (Andy). En 1.600 manos
     de la app, quien si tenia se fue una de cada cuatro veces. */
  const SE_VA_TENIENDO = 0.25;
  function explicador(estado) {
    const cre = C.creenciaSistemas(estado.secuencia, estado.pases), comp = (estado.yo + 2) % 4, marcas = [];
    estado.secuencia.forEach((x, i) => {
      if (x.jugador === estado.yo || !x.pensada) return;
      const cfg = C.configJugador(estado.sistemas[x.jugador]), salida = x.castiga === null;
      const base = { ficha: x.ficha, numeroCastigado: salida ? null : x.castiga, numeroGenerado: x.genera[0], jugadas: estado.secuencia.slice(0, i).map(y => y.ficha) };
      const luego = estado.secuencia.slice(i).filter(y => y.jugador === x.jugador).map(y => y.ficha);
      const e = puntasAntes(estado.secuencia, i), otra = e && (e[0] === x.castiga ? e[1] : e[0]);
      const cabeza = salida ? null : C.jugadaDeCabeza(base.jugadas, x.ficha, x.castiga, otra, x.larga);
      let w;
      if (salida) {
        if (C.convenioSalida(estado.convenio, cfg) !== "calidad") return;
        w = { calidad: 1 };
      } else if (cabeza) {
        /* encabezado: la larga dice que tiene la cabeza; irse, si le gusta la que da */
        marcas.push({ p: x.jugador, marca: x.pensada, base: base, luego: luego, cabeza: cabeza, w: {} });
        return;
      } else {
        const ctx = C.avanceYDominio(estado.secuencia.slice(0, i), x.jugador), pm = C.pesoModernoEn(ctx.avance, ctx.dominio);
        const q = x.jugador === comp ? { [cfg.sistema]: 1 } : cre[x.jugador].prob;
        w = { clasico: (q.clasico || 0) + (q.combinado || 0) * (1 - pm), moderno: (q.moderno || 0) + (q.combinado || 0) * pm, nada: q.ninguno || 0 };
      }
      marcas.push({ p: x.jugador, marca: x.pensada, base: base, luego: luego, w: w });
    });
    return manos => marcas.reduce((peso, x) => {
      const mano = manos[x.p].concat(x.luego);
      const dice = (sistema, salida) => C.pensadaPara(Object.assign({ mano: mano, sistema: sistema, salida: salida }, x.base)) === x.marca ? 1 : 0;
      const v = x.cabeza ? x.cabeza.tipo === "larga" ? +(mano.indexOf(x.cabeza.ficha) >= 0)
        : dice("moderno") * (mano.some(k => k !== x.cabeza.ficha && lleva(k, x.cabeza.otra)) ? SE_VA_TENIENDO : 1) : x.w.calidad ? dice("clasico", "calidad") : x.w.nada * .5 + (x.w.clasico ? x.w.clasico * dice("clasico") : 0) + (x.w.moderno ? x.w.moderno * dice("moderno") : 0);
      return peso * (ERROR + (1 - ERROR) * v);
    }, 1);
  }
  /* n repartos posibles, ya escogidos segun lo bien que explican las pensadas. */
  function repartos(estado, s, n, azar) {
    const m = s.mundo, f = tabla(m, m.puede), r = azar || Math.random, peso = explicador(estado), bolsa = [];
    let suma = 0;
    for (let i = 0; i < n * 2; i++) {
      const u = unReparto(m, f, r), manos = [];
      manos[m.yo] = estado.miMano; m.otros.forEach((p, j) => { manos[p] = u[j]; });
      suma += peso(manos); bolsa.push({ manos: manos, hasta: suma });
    }
    const sale = []; let i = 0;
    for (let k = 0; k < n; k++) {
      const u = (k + r()) / n * suma;
      while (bolsa[i].hasta < u) i++;
      sale.push(bolsa[i].manos);
    }
    return sale;
  }

  const api = { saber, de, probPasa, trasJugar, lecturas, dobles, reventadas, encabezados, repartos, TODAS, lleva };
  if (nodo) module.exports = api;
  return api;
})();
