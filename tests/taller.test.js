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
console.log("Lámina 24, con los criterios de Andy");
{
  const C = require("../conocimiento.js"), P = require("../partida.js");
  const e = T.find(x => x.id === "taller-practica-l24-c"), o = I.opcionesIA(e), de = f => o.opciones.find(x => x.ficha === f);
  t("la app juega 2-3", o.opciones[0].ficha === "2-3");
  t("el 1-5 y el 1-6 no cuentan como ir por debajo: suben la mano", ["1-5", "1-6"].every(f =>
    !de(f).razones.some(r => r.principio === "P7/P8") && de(f).contras.some(r => /^sube la mano.*te quedas sin mas$/.test(r.texto))));
  ["clasico", "moderno", "combinado"].forEach(s => {
    const p = JSON.parse(JSON.stringify(e.partida)); p.jugadores = { S: { sistema: s }, N: { sistema: s } };
    t("en " + s + ", SPP", C.sugerirJugada(P.estadoPara(p, e.n - 1, 2)).pensada.marca === "SPP");
  });
  const sin = JSON.parse(JSON.stringify(e)); sin.partida.manos.N = ["2-3", "3-4", "0-0", "1-1", "1-5", "1-6", "0-4"];
  t("sin fuerza en el 3, la llave se sigue guardando", I.opcionesIA(sin).opciones.find(x => x.ficha === "2-3").contras.some(r => r.principio === "llave" && r.peso < 0));
}
console.log(fallos ? "\n" + fallos + " FALLOS" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
