/* La logica de la mesa sin pantalla: node tests/tablero.test.js */
"use strict";
const T = require("../tablero.js");
const P = require("../partida.js");

let fallos = 0;
const t = (nombre, cond, extra) => {
  if (!cond) { fallos++; console.log("  FALLA  " + nombre + (extra ? "\n          " + extra : "")); }
  else console.log("  ok     " + nombre);
};
const eq = (nombre, a, b) => t(nombre, JSON.stringify(a) === JSON.stringify(b),
  "obtenido " + JSON.stringify(a) + "\n          esperado " + JSON.stringify(b));
function azar(semilla) { let x = semilla; return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; }; }
function mano(semilla) {
  const m = T.repartir(azar(semilla)), manos = {};
  T.L4.forEach((L, i) => { manos[L] = m[i]; });
  return P.desdeEstado({ hands: m.map(x => new Set(x)), hist: [] },
    { salidor: semilla % 4, sistemas: {}, id: "p" + semilla, modo: "simulador" });
}
/* juega una mano entera al azar */
function jugada(semilla) {
  const r = azar(semilla + 99); let p = mano(semilla), n = 0;
  for (;;) {
    const pos = T.posicion(p, n); if (pos.fin) return p;
    const l = T.jugadasDe(pos, pos.current);
    p = T.poner(p, n, l.length ? Object.assign({ jugador: pos.current, pensada: "CPP" }, l[Math.floor(r() * l.length)])
      : { jugador: pos.current, pase: true });
    n++;
  }
}

console.log("Reparto y ritmo");
{
  const m = T.repartir(azar(7));
  eq("cuatro manos de 7 y 28 fichas distintas", [m.map(x => x.length), new Set([].concat(...m)).size], [[7, 7, 7, 7], 28]);
  t("SPP va mas rapido que CPP", T.tempo({ pensada: "SPP" }, true) < T.tempo({ pensada: "CPP" }, true));
  eq("sin ritmo, todas tardan lo mismo", T.tempo({ pensada: "SPP" }, false), T.tempo({ pensada: "CPP" }, false));
}

console.log("Jugar, retroceder y seguir por otro camino");
{
  const malas = [];
  for (let s = 1; s <= 60; s++) { const v = P.validar(jugada(s)); if (!v.ok) malas.push(s + ": " + v.errores[0].texto); }
  eq("60 manos enteras son partidas validas", malas, []);

  const p = jugada(3), copia = JSON.stringify(p), n = 4, pos = T.posicion(p, n);
  const l = T.jugadasDe(pos, pos.current);
  const j = Object.assign({ jugador: pos.current }, l.length ? l[0] : { pase: true });
  const q = T.poner(p, n, j);
  eq("jugar desde atras no toca la original", JSON.stringify(p), copia);
  eq("la nueva se queda con lo jugado hasta ahi, mas la jugada", [q.jugadas.length, q.id], [5, p.id]);
  t("y es valida", P.validar(q).ok);
  const v = T.poner(p, n, j, { id: "otro", fecha: "hoy" });
  eq("si estaba guardada, la nueva lleva id propio y dice de donde sale", [v.id, v.variante_de], ["otro", { id: p.id, n: 4 }]);
  eq("al final de la mano se añade sobre la misma", T.poner(q, 5, { jugador: 0, pase: true }) === q, true);
}
{
  const pos = { ends: [3, 3], m: [["1-3", "2-2"]] };
  eq("con las dos puntas iguales, una sola jugada", T.jugadasDe(pos, 0), [{ ficha: "1-3", lado: "D" }]);
  const p = mano(5); p.manos.E = null;
  const f = T.posicion(p, 0);
  eq("una mano que no se conoce cuenta fichas pero no da jugadas", [f.fichas[1], T.jugadasDe(f, 1)], [7, []]);
}

console.log("La cadena en la mesa");
{
  // cada ficha toca a la siguiente con el mismo numero y no pisa a ninguna
  const problemas = [];
  for (let s = 1; s <= 60; s++) for (const W of [2.6, 3.4, 5.2, 9]) {
    const p = jugada(s), pos = T.posicion(p), b = T.brazos(pos), L = T.serpiente(b, [], W);
    if (L.length !== p.jugadas.filter(j => !j.pase).length) problemas.push(s + "/" + W + ": faltan fichas");
    L.forEach((a, i) => L.slice(i + 1).forEach(c => {
      const dx = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), dy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      if (dx > .01 && dy > .01) problemas.push(`${s}/${W}: ${a.o.ficha} pisa a ${c.o.ficha}`);
    }));
    [b.der, b.izq].forEach(l => { let punta = l === b.der ? b.ini.b : b.ini.a;
      l.forEach(o => { if (o.a !== punta) problemas.push(`${s}: ${o.ficha} no casa`); punta = o.b; }); });
    /* el numero que casa cae junto a la vecina: centro de esa mitad a una
       unidad (o unidad y media si una es un doble cruzado) */
    const centro = (q, valor) => { const m = [[q.a, 0], [q.b, 1]].filter(x => x[0] === valor)
      .map(x => q.v ? [q.x + .5, q.y + .5 + x[1]] : [q.x + .5 + x[1], q.y + .5]);
      if (q.a === q.b) m.push([q.x + q.w / 2, q.y + q.h / 2]); return m; };
    [b.der, b.izq].forEach(l => { let ant = L[0];
      l.forEach(o => { const q = L.find(x => x.o === o);
        const d = Math.min(...centro(ant, o.a).flatMap(u => centro(q, o.a).map(w => Math.hypot(u[0] - w[0], u[1] - w[1]))));
        if (d > 1.6) problemas.push(`${s}/${W}: ${ant.o.ficha} y ${o.ficha} no se tocan por el ${o.a} (${d.toFixed(1)})`);
        ant = q; }); });
    if (L.some(q => q.x < -W - .6 || q.x + q.w > W + .6)) problemas.push(`${s}/${W}: se sale`);
  }
  eq("240 cadenas sin huecos, cruces ni numeros mal casados", problemas.slice(0, 5), []);
}

console.log(fallos ? `\n${fallos} FALLOS` : "\nTodo bien");
process.exit(fallos ? 1 : 0);
