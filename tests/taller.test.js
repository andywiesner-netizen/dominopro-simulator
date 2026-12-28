/* Los ejemplos del Taller que trae la app: node tests/taller.test.js */
"use strict";
const { EJERCICIOS_TALLER: T, MANOS_TALLER: M } = require("../taller.js"), E = require("../ejercicios.js"), I = require("../intentos.js");
const { casos } = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "piloto", "casos-taller.json"), "utf8"));
let fallos = 0;
const t = (nombre, cond, extra) => { if (!cond) fallos++; console.log((cond ? "  ok     " : "  FALLA  ") + nombre + (cond || !extra ? "" : "\n          " + extra)); };
const norm = f => f.split("-").sort().join("-");

t("33 decisiones, ids únicos", T.length === 33 && new Set(T.map(e => e.id)).size === 33, T.length + "");
t("la lámina 30 reparte las 28 fichas", M[0].manos.every(m => m.length === 7) && new Set(M[0].manos.flat()).size === 28);
T.forEach(e => {
  const v = E.validarEjercicio(e), pos = E.posicionEjercicio(e), mano = E.manoDeEjercicio(e), orden = "SENO";
  const mia = e.partida.manos[e.jugador], ajenas = e.partida.jugadas.filter(j => !j.pase && j.jugador !== e.jugador).map(j => j.ficha);
  const turnos = e.partida.jugadas.every((j, i) => j.jugador === orden[i % 4]);
  const suyas = e.partida.jugadas.filter(j => j.jugador === e.jugador && !j.pase).every(j => mia.includes(j.ficha));
  const sinPase = e.partida.jugadas.every((j, i) => !j.pase || j.jugador !== e.jugador);
  const una = I.crear(e, { clave: I.clave(e.solucion.ficha, pos.ends ? pos.ends[e.solucion.lado === "I" ? 0 : 1] : null), pensada: "CPP", larga: true });
  const mesa = e.partida.jugadas.filter(j => !j.pase).map(j => j.ficha);
  t(e.id + " " + e.solucion.ficha, v.ok && turnos && suyas && sinPase && !!una && una.larga && !!I.opcionesIA(e) &&
    new Set(mia).size === mia.length && new Set(mesa).size === mesa.length && !ajenas.some(f => mia.includes(f)) &&
    (mia.length === 7 || /solo da|repite/.test(e.explicacion)) && mano.includes(e.solucion.ficha), v.errores.join("; "));
});
console.log("Contra el piloto, que ya se revisó");
casos.forEach(c => c.decisiones.forEach(d => {
  const e = T.find(x => x.id === d.id), r = d.respuesta;
  t(d.id, e && e.solucion.ficha === norm(r.ficha) && (e.solucion.pensada || null) === (r.pensada || null) &&
    !!e.solucion.larga === (r.pensada_duracion === "larga") && JSON.stringify((e.solucion.tambien || []).map(x => x.ficha)) === JSON.stringify(r.tambien_admite.map(x => norm(x.ficha))) &&
    JSON.stringify(e.partida.manos[e.jugador].slice().sort()) === JSON.stringify(c.manos[d.jugador].fichas.map(norm).sort()));
}));
t("la solución de texto dice las dos que admite la lámina 19", E.solucionTextoEjercicio(T.find(e => e.id === "taller-practica-l19-a")) === "2-5 por la izquierda (o quizá 1-5)", E.solucionTextoEjercicio(T.find(e => e.id === "taller-practica-l19-a")));
console.log(fallos ? "\n" + fallos + " FALLOS" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
