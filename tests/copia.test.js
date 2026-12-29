/* La copia de seguridad: node tests/copia.test.js */
"use strict";
const C = require("../copia.js"), E = require("../ejercicios.js"), I = require("../intentos.js");
const { EJERCICIOS_TALLER, MANOS_TALLER } = require("../taller.js");
let fallos = 0;
const t = (nombre, cond, extra) => { if (!cond) fallos++; console.log((cond ? "  ok     " : "  FALLA  ") + nombre + (cond || !extra ? "" : "\n          " + extra)); };
const clon = x => JSON.parse(JSON.stringify(x));
const m = MANOS_TALLER[0].manos;
const partida = id => ({ version: 1, id: id, titulo: "Con <b> y «ñ»", fecha: "2026-12-28T10:00:00Z", modo: "simulador", etiquetas: ["club"], notas: "",
  salidor: "S", convenio: "fuerza", manos: { S: m[0], E: m[1], N: m[2], O: m[3] },
  jugadores: { S: { nombre: null, sistema: "combinado" } },
  jugadas: [{ n: 1, jugador: "S", ficha: "3-3", lado: null, pensada: "CPP", larga: true, veredicto: "dudosa", comentario: "por qué" },
    { n: 2, jugador: "E", ficha: "3-4", lado: "D", pensada: "SPP", veredicto: null, comentario: "" }] });
const entrada = id => { const p = partida(id); return { id: id, titulo: p.titulo, fecha: p.fecha, etiquetas: p.etiquetas, modo: p.modo, clasificacion: null, jugadas: 2, partida: p }; };
const ejer = id => { const e = E.desdeJugada(partida("p1"), 2, { titulo: "Mío", explicacion: "x" }); e.id = id; e.fecha = "2026-12-28T10:00:00Z"; return e; };
const intento = (id, autor) => I.crear(EJERCICIOS_TALLER[0], { id: id, autor_id: autor, fecha: "2026-12-28", numero: 1, clave: "1-1:salida", pensada: "SPP" });
const pc = { autor: "a-pc", partidas: [entrada("p1"), entrada("p2")], ejercicios: [ejer("e-1")], intentos: [intento("i-1", "a-pc"), intento("i-2", "a-otro")] };
const vacio = { autor: "a-tel", partidas: [], ejercicios: [], intentos: [] };
const abre = x => C.leer(C.crear(x));

const l = abre(pc);
t("ida sin perder nada", !l.error && l.malos === 0);
const tel = C.juntar(vacio, l.copia);
t("todo llega al otro dispositivo", tel.partidas.length === 2 && tel.ejercicios.length === 1 && tel.intentos.length === 2);
t("partida y ejercicio idénticos, con la larga y las notas", JSON.stringify(tel.partidas[0].partida) === JSON.stringify(pc.partidas[0].partida) &&
  JSON.stringify(tel.ejercicios[0]) === JSON.stringify(pc.ejercicios[0]));
t("mis respuestas siguen siendo mías; las ajenas, ajenas", tel.intentos[0].autor_id === "a-tel" && tel.intentos[1].autor_id === "a-otro");

const suma = r => Object.values(r.nuevos).reduce((a, b) => a + b, 0);
const otra = C.juntar(Object.assign({ autor: "a-tel" }, tel), l.copia);
t("abrirla dos veces no repite nada", suma(otra) === 0 && otra.partidas.length === 2);
const vuelta = C.juntar(pc, abre(Object.assign({ autor: "a-tel" }, tel)).copia);
t("de vuelta al primero, tampoco", suma(vuelta) === 0);

const cambiado = clon(pc); cambiado.partidas[0].partida.jugadas[0].comentario = "otra razón";
const antes = JSON.stringify(cambiado);
const dos = C.juntar(cambiado, l.copia);
t("si cambió en los dos, quedan las dos", dos.dobles === 1 && dos.partidas.length === 3 && dos.partidas[0].partida.jugadas[0].comentario === "otra razón" &&
  /de la copia/.test(dos.partidas[2].titulo) && dos.partidas[2].id === dos.partidas[2].partida.id);
t("lo recibido no se toca", JSON.stringify(cambiado) === antes);
t("y repetirla no añade una tercera", suma(C.juntar(Object.assign({ autor: "a-pc" }, dos), l.copia)) === 0);

const conNotas = Object.assign({}, pc, { notas: [{ id: "taller-practica-l03-a", clasificacion: { temas: ["tema-indicar", "<b>"], informa: ["gusta-1"] }, explicacion: "x", descartadas: { "1-2": "porque no", "<b>": "x" } }] });
conNotas.ejercicios = [Object.assign(ejer("e-9"), { autor: "Andy", descartadas: { "0-0": "no" } })];
const cn = abre(conNotas), jn = C.juntar(vacio, cn.copia);
t("viajan quién lo puso, el porqué y las notas del Taller, limpias", cn.malos === 0 && jn.ejercicios[0].autor === "Andy" && jn.ejercicios[0].descartadas["0-0"] === "no" &&
  JSON.stringify(jn.notas[0]) === JSON.stringify({ id: "taller-practica-l03-a", clasificacion: { temas: ["tema-indicar"], informa: ["gusta-1"] }, explicacion: "x", descartadas: { "1-2": "porque no" } }), JSON.stringify(jn.notas));

t("otro archivo: lo dice", !!C.leer("hola").error && !!C.leer("{}").error && !!C.leer("null").error);
t("versión futura: lo dice", /más nueva/.test(C.leer(JSON.stringify({ tipo: C.TIPO, version: 2 })).error));
const mala = clon(pc); mala.partidas[0].id = '"><img src=x>'; mala.partidas[1].partida.jugadas[1].ficha = "0-0"; mala.ejercicios[0].solucion.ficha = "<b>";
mala.intentos[0].clave = "<b>"; mala.intentos.push(null);
const lm = abre(mala);
t("lo dañado se queda fuera y se cuenta", lm.malos === 5 && lm.copia.partidas.length === 0 && lm.copia.intentos.length === 1, lm.malos + "");
const sucia = clon(pc); sucia.partidas[0].partida.jugadas[0].pensada = "<img>"; sucia.partidas[0].jugadas = "<img>"; sucia.partidas[0].partida.jugadas[0].n = "<img>";
t("un valor raro no llega a la pantalla", !/<img/.test(JSON.stringify(abre(sucia).copia)));
console.log(fallos ? "\n" + fallos + " FALLOS" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
