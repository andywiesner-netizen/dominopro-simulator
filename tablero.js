"use strict";
/* ================= TABLERO (logica pura de la mesa, sin DOM) =================
   La mano en la mesa es SIEMPRE una partida (partida.js) y un cursor: n jugadas
   hechas. Retroceder, avanzar, reproducir y jugar trabajan sobre eso, asi que
   no hay otro estado que sincronizar.

   Aqui esta lo que se puede probar sin pantalla: la posicion, las jugadas
   posibles, añadir una jugada, el ritmo y la colocacion de la cadena.
   Funciona en el navegador (script clasico, tras partida.js) y en Node. */
const Tablero = (function () {
  const nodo = typeof module !== "undefined" && module.exports;
  const P = nodo ? require("./partida.js") : { posicionEn, truncar };
  const L4 = ["S", "E", "N", "O"];
  const num = k => k.split("-").map(Number);
  const norm = (a, b) => Math.min(a, b) + "-" + Math.max(a, b);

  /* Cuanto tarda cada jugada, en milisegundos. SPP va rapido y CPP lento: el
     ritmo tambien informa. A prueba: para cambiarlo, solo aqui. */
  const RITMO = { SPP: 800, CPP: 2800, larga: 5500, sinMarca: 1500, pase: 950 };
  function tempo(j, conRitmo) {
    if (!conRitmo || j.pase) return RITMO.pase;
    return RITMO[j.larga ? "larga" : j.pensada] || RITMO.sinMarca;
  }

  /* 28 fichas en cuatro manos de 7. */
  function repartir(azar) {
    const r = azar || Math.random, f = [];
    for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) f.push(a + "-" + b);
    for (let i = 27; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; }
    return [0, 1, 2, 3].map(p => f.slice(p * 7, p * 7 + 7).sort());
  }

  /* La posicion tras n jugadas: la de partida.js mas las manos por numero de
     asiento (null si no se conocen) y si la mano ya termino. */
  function posicion(partida, n) {
    const pos = P.posicionEn(partida, n);
    pos.m = L4.map(L => pos.manos[L]);
    pos.fichas = L4.map((L, p) => pos.m[p] ? pos.m[p].length
      : 7 - pos.hist.filter(h => h.jugador === p && !h.paso).length);
    pos.ganador = pos.fichas.indexOf(0);          // quien se quedo sin fichas; -1 si nadie
    pos.fin = pos.ganador >= 0 ? "domino" : pos.passes >= 4 ? "tranca" : null;
    return pos;
  }

  /* Lo que puede poner un asiento. Con las dos puntas iguales, izquierda y
     derecha son la misma jugada: sale una vez. En la salida no hay lado. */
  function jugadasDe(pos, p) {
    const r = [];
    (pos.m[p] || []).forEach(k => {
      if (!pos.ends) { r.push({ ficha: k, lado: null }); return; }
      const t = num(k);
      ["I", "D"].forEach((lado, i) => {
        if (t.indexOf(pos.ends[i]) < 0 || (lado === "I" && pos.ends[0] === pos.ends[1])) return;
        r.push({ ficha: k, lado: lado });
      });
    });
    return r;
  }

  /* Añade una jugada en el cursor y devuelve la partida resultante.
     Al final de la mano, se añade sobre la misma. Mas atras se sigue por otro
     camino en una COPIA: la original queda entera para poder deshacer. Si la
     original esta guardada o es de otro (variante), la copia lleva id propio. */
  function poner(partida, n, jugada, variante) {
    let p = partida;
    if (variante) p = P.truncar(partida, n, { id: variante.id, fecha: variante.fecha });
    else if (n < partida.jugadas.length) {
      p = JSON.parse(JSON.stringify(partida));
      p.jugadas.length = n;
      delete p.resultado; delete p.marcador;
    }
    const j = { n: n + 1, jugador: L4[jugada.jugador] };
    if (jugada.pase) j.pase = true;
    else Object.assign(j, { ficha: jugada.ficha, lado: jugada.lado || null,
      pensada: jugada.pensada || null, veredicto: null, comentario: "" }, jugada.larga ? { larga: true } : null);
    p.jugadas.push(j);
    return p;
  }

  /* ---------- la cadena ----------
     brazos: la salida y lo puesto a cada lado, en orden. Cada ficha lleva a =
     el numero que castiga y b = el que deja; i = su sitio en partida.jugadas. */
  function brazos(pos) {
    const r = { ini: null, der: [], izq: [] };
    let ends = null;
    pos.hist.forEach((h, i) => {
      if (h.paso) return;
      const t = num(h.ficha), o = { i: i, ficha: h.ficha, jugador: h.jugador, pensada: h.pensada, larga: h.larga };
      if (!ends) { ends = t.slice(); r.ini = Object.assign(o, { a: t[0], b: t[1] }); return; }
      const s = h.punta === "I" ? 0 : 1;
      r[s ? "der" : "izq"].push(Object.assign(o, une(h.ficha, ends[s])));
      ends[s] = o.b;
    });
    return r;
  }
  const une = (k, castiga) => { const t = num(k); return { a: castiga, b: t[0] === castiga ? t[1] : t[0] }; };

  /* serpiente(brazos, extra, W): donde va cada ficha, con el ancho de una
     ficha como unidad y el origen en la salida. W = media anchura disponible.
     El brazo derecho gira hacia abajo y el izquierdo hacia arriba (es el mismo
     recorrido, reflejado). extra = fichas de muestra {lado, a, b, ...}. */
  function serpiente(br, extra, W) {
    if (!br.ini) return [];
    const d0 = br.ini.a === br.ini.b, medio = d0 ? .5 : 1;
    const r = [{ x: -medio, y: d0 ? -1 : -.5, w: medio * 2, h: d0 ? 2 : 1, v: d0, a: br.ini.a, b: br.ini.b, o: br.ini }];
    [[br.der, 1, "D"], [br.izq, -1, "I"]].forEach(([fichas, signo, lado]) => {
      let borde = medio, y = 0, dir = 1, trasGiro = false;
      fichas.concat((extra || []).filter(e => e.lado === lado)).forEach(o => {
        const libre = dir > 0 ? W - borde : borde + W;
        let w = 2, alto = 1, y0 = y - .5, v = false, giro = false, inv = dir < 0;
        if (trasGiro) trasGiro = false;                                   // la primera tras el giro va tumbada
        else if (o.a === o.b && libre >= 2) { w = 1; alto = 2; y0 = y - 1; v = true; inv = false; }
        else if (libre < 3) { w = 1; alto = 2; v = true; giro = true; inv = false; }
        const x0 = dir > 0 ? borde : borde - w;
        borde = dir > 0 ? x0 + w : x0;
        if (giro) { y += 2; dir = -dir; trasGiro = true; }
        const q = { x: x0, y: y0, w: w, h: alto, v: v, o: o };
        if (signo < 0) { q.x = -x0 - w; q.y = -y0 - alto; inv = !inv; }
        q.a = inv ? o.b : o.a; q.b = inv ? o.a : o.b;
        r.push(q);
      });
    });
    return r;
  }

  return { L4, RITMO, tempo, repartir, posicion, jugadasDe, poner, brazos, une, serpiente, num, norm };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Tablero;
