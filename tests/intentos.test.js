/* ================= EL EJERCICIO EN DOS TIEMPOS =================
   El modelo del intento (lo que mañana se subira), las opciones de la IA con
   su fuente y el reparto de como lo resolvieron otros. */
const I = require("../intentos.js"), E = require("../ejercicios.js"), P = require("../partida.js");
const C = require("../conocimiento.js");

let fallos = 0;
const t = (nombre, cond, extra) => {
  if (!cond) { fallos++; console.log("  FALLA  " + nombre + (extra ? "\n           " + extra : "")); }
  else console.log("  ok     " + nombre);
};
const eq = (nombre, a, b) => t(nombre, JSON.stringify(a) === JSON.stringify(b),
  "obtenido " + JSON.stringify(a) + "\n           esperado " + JSON.stringify(b));

// O juega por la izquierda: la mesa queda 2-5 5-5 5-3
const partida = P.desdeTexto([
  "# Partida: de prueba",
  "Sistemas: S combinado · E clasico · N moderno · O ninguno",
  "Manos: S 5-5 5-4 5-1 1-2 2-6 0-1 2-3 · E 3-5 0-0 0-2 0-3 0-4 0-5 0-6 · N 3-3 1-1 1-3 1-4 1-6 2-2 4-4 · O 2-5 2-4 3-4 3-6 4-6 5-6 6-6",
  "Sale: S",
  "1. S 5-5 SPP", "2. E 3-5 D CPP", "3. N 3-3 D SPP", "4. O 2-5 I", "5. S 1-2 I CPP",
].join("\n"));
t("la partida de prueba es valida", P.validar(partida).ok, JSON.stringify(P.validar(partida).errores));
const ej = E.desdeJugada(partida, 5, { id: "e-prueba", clasificacion: { temas: ["tema-indicar"] } });
const salida = E.desdeJugada(partida, 1, { id: "e-salida" });

console.log("\n--- las jugadas posibles ---");
eq("la mesa se dibuja por posicion, no por orden de juego",
  I.enOrdenDeMesa(E.posicionEjercicio(ej).secuencia).map(s => s.ficha), ["2-5", "5-5", "3-5", "3-3"]);
eq("puntas 2 y 3: 2-3 vale por las dos y son dos jugadas distintas",
  I.jugadasPosibles(["2-3", "0-1", "2-6"], [2, 3]).map(j => j.clave + j.lado), ["2-3:2I", "2-3:3D", "2-6:2I"]);
eq("con las dos puntas iguales es la misma jugada",
  I.jugadasPosibles(["2-3"], [2, 2]).map(j => j.clave), ["2-3:2"]);
eq("la ficha escrita al reves es la misma", I.clave("6-2", 2), I.clave("2-6", 2));
eq("en la salida vale cualquiera", I.jugadasPosibles(["2-3", "6-6"], null).map(j => j.clave), ["2-3:salida", "6-6:salida"]);

console.log("\n--- la IA, con razones y fuente ---");
const ia = I.opcionesIA(ej), estado = P.estadoPara(ej.partida, 4, "S"), s = C.sugerirJugada(estado);
eq("la recomendada es la del sugeridor", ia.opciones[0].ficha + ia.opciones[0].lado, s.recomendada.ficha + s.recomendada.punta);
eq("estan todas las jugadas posibles", ia.opciones.map(o => o.clave).sort(), ia.legales.map(j => j.clave).sort());
const razones = ia.opciones.reduce((l, o) => l.concat(o.razones, o.contras), []);
t("toda razon lleva fuente", razones.length > 0 && razones.every(r => r.fuente && r.fuente.texto));
t("las de un principio citan la lamina 10 con sus palabras",
  I.fuenteDe({ principio: "P2+" }).texto === "Taller, Teoría, lámina 10: principio 2, «Repetir los palos iniciados por el compañero»");
eq("P5/P6 cita los dos", (I.fuenteDe({ principio: "P5/P6" }).texto.match(/principio \d+/g)), ["principio 5", "principio 6"]);
t("irse de la falla es del Taller", I.fuenteDe({ principio: "falla", texto: "se va de la falla: x" }).origen === "taller");
["llave", "seguro", "puntos", "proteccion", "dejar correr", "algo nuevo"].forEach(p =>
  t("'" + p + "' no se atribuye al Taller", I.fuenteDe({ principio: p, texto: "x" }).origen === "app"));
t("'te deja respuesta' tampoco", I.fuenteDe({ principio: "falla", texto: "te deja respuesta por una punta" }).origen === "app");
t("la razon de salida tampoco", I.fuenteDe({ principio: "salida", texto: "Tienes 3 dobles: sale el mas alto para descargarlo" }).origen === "app");
const mixta = ia.opciones.find(o => o.castiga !== null && o.ficha.split("-")[0] !== o.ficha.split("-")[1]);
eq("de un combinado se dan las dos lecturas", mixta.pensadas.map(p => p.sistema), ["moderno", "clasico"]);
const iaSal = I.opcionesIA(salida);
t("en la salida da la del asesor y las que contempla", iaSal.opciones[0].ficha === "5-5" && iaSal.opciones.every(o => o.puntos === null));
t("salida por fuerza: marca solo en la que da el asesor, y SPP es sin pensada previa",
  iaSal.opciones.every((o, i) => i ? !o.pensadas.length : o.pensadas[0].marca === "SPP" && o.pensadas[0].texto === "sales sin pensada previa"),
  JSON.stringify(iaSal.opciones.map(o => o.pensadas)));
const salVarios = JSON.parse(JSON.stringify(salida)); salVarios.partida.manos.S = ["6-6", "5-5", "4-4", "0-1", "0-0", "0-2", "2-3"];
eq("con varios dobles enseña los demas que contempla el asesor", I.opcionesIA(salVarios).opciones.map(o => o.ficha),
  ["6-6", "0-0", "5-5", "4-4"]);
salVarios.partida.manos.S = ["5-5", "0-5", "1-5", "2-5", "3-5", "0-0", "4-6"];
eq("si el asesor nombra dos veces la misma ficha, sale una", I.opcionesIA(salVarios).opciones.map(o => o.ficha), ["0-0", "5-5"]);
const sinMano = JSON.parse(JSON.stringify(ej)); sinMano.partida.manos.S = null;
t("sin conocer la mano no hay recomendacion", I.opcionesIA(sinMano) === null);
const otrasManos = JSON.parse(JSON.stringify(ej)); ["E", "N", "O"].forEach(L => { otrasManos.partida.manos[L] = null; });
eq("no mira las manos ajenas", I.opcionesIA(otrasManos), ia);

console.log("\n--- el intento ---");
const d = { id: "i-1", autor_id: "a-yo", fecha: "2026-12-27T10:00:00.000Z", clave: "1-2:2", pensada: "CPP",
            pidio_recomendacion: true, recomendada: ia.recomendada, segundos: 12 };
const intento = I.crear(ej, d);
eq("ida y vuelta por JSON", JSON.parse(JSON.stringify(intento)), intento);
t("es plano: solo las etiquetas anidan", Object.keys(intento).every(k =>
  k === "etiquetas" || intento[k] === null || typeof intento[k] !== "object"));
t("cada etiqueta es una lista de textos", Object.keys(intento.etiquetas).every(k =>
  Array.isArray(intento.etiquetas[k]) && intento.etiquetas[k].every(x => typeof x === "string")), JSON.stringify(intento.etiquetas));
eq("apunta al ejercicio, no a su posicion en la lista", intento.ejercicio_id, "e-prueba");
eq("guarda la jugada completa", [intento.ficha, intento.lado, intento.castiga, intento.genera, intento.pensada], ["1-2", "I", 2, 1, "CPP"]);
t("anota que pidio la recomendacion", intento.pidio_recomendacion === true);
const nose = I.crear(ej, Object.assign({}, d, { clave: null }));
eq("«No sé, muéstrame» es una respuesta, sin ficha ni pensada", [nose.respuesta, nose.ficha, nose.pensada], ["no-se", null, null]);
t("una jugada imposible no se guarda", I.crear(ej, Object.assign({}, d, { clave: "0-1:2" })) === null);
eq("posicion de quien resuelve", [intento.etiquetas.posicion, I.etiquetasDe(E.desdeJugada(partida, 2, {})).posicion], [["salidor"], ["segundo"]]);
const conExtra = Object.assign({}, ej, { etiquetas: { tanteo: ["igualados"], tema: ["uno", "dos"] } });
eq("un parametro nuevo viaja sin tocar el codigo", I.etiquetasDe(conExtra).tanteo, ["igualados"]);
eq("y lo que trae el ejercicio manda", I.etiquetasDe(conExtra).tema, ["uno", "dos"]);
const eq7 = JSON.parse(JSON.stringify(ej)); eq7.partida.manos.S = ["0-1", "2-3", "4-5", "0-6", "1-2", "3-4", "5-6"];
eq("Equilibrada no se escribe mientras el motor no aplique su definicion", I.etiquetasDe(eq7).calidad_mano, ["buena"]);

console.log("\n--- como lo resolvieron otros ---");
const de = (autor, clave, numero, e) => I.crear(e || ej, Object.assign({}, d, { autor_id: autor, clave: clave, numero: numero }));
eq("sin respuestas de otros, nada", I.repartoDeOtros([intento, nose], "e-prueba", "a-yo"), null);
console.log("\n--- convenio fuerza o calidad ---");
{
  const p2 = P.desdeTexto(P.aTexto(Object.assign({}, partida, { convenio: "fuerza-o-calidad" })));
  t("el convenio va y vuelve en el texto de la partida",
    P.validar(p2).ok && p2.convenio === "fuerza-o-calidad" && P.convenioDe(p2).convenio === "fuerza-o-calidad");
  const marcas = m => { const f = C.asesorSalida(m).ficha;
    return ["fuerza", "calidad", "fuerza-o-calidad"].map(c => C.pensadaPara({ ficha: f, mano: m, salida: c })); };
  eq("si las dos marcas coinciden, esa es",
    marcas(["1-1", "1-2", "1-3", "1-4", "0-5", "0-6", "2-4"]), ["SPP", "SPP", "SPP"]);
  // una mano en que no coinciden, buscada entre repartos fijos
  const F = []; for (let i = 0; i < 7; i++) for (let j = i; j < 7; j++) F.push(i + "-" + j);
  let distinta = null;
  for (let k = 0; k < 28 && !distinta; k++) {
    const m = F.map((_, i) => F[(k + i * 5) % 28]).slice(0, 7), x = marcas(m);
    if (x[0] !== x[1]) distinta = x;
  }
  t("si no coinciden, no se elige por el jugador", distinta && distinta[2] === null, JSON.stringify(distinta));
}

const mezcla = [intento, de("a-1", "1-2:2", 2), de("a-1", "2-3:3", 1), de("a-2", "2-3:3", 1), de("a-3", null, 1),
                de("a-4", "1-2:2", 1), de("a-5", "5-5:salida", 1, salida)];
eq("cuenta la primera respuesta de cada uno, sin la propia ni las de otro ejercicio",
  I.repartoDeOtros(mezcla, "e-prueba", "a-yo"),
  { total: 4, no_se: 1, jugadas: [{ clave: "2-3:3", ficha: "2-3", n: 2 }, { clave: "1-2:2", ficha: "1-2", n: 1 }] });

console.log(fallos ? "\n" + fallos + " FALLOS" : "\nTodo correcto");
process.exit(fallos ? 1 : 0);
