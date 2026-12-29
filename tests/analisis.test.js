/* El analisis de la mano sin pantalla: node tests/analisis.test.js */
"use strict";
const A = require("../analisis.js"), T = require("../tablero.js"), P = require("../partida.js");
let fallos = 0;
const t = (nombre, cond, extra) => {
  if (!cond) { fallos++; console.log("  FALLA  " + nombre + (extra ? "\n          " + extra : "")); }
  else console.log("  ok     " + nombre);
};
const eq = (nombre, a, b) => t(nombre, JSON.stringify(a) === JSON.stringify(b),
  "obtenido " + JSON.stringify(a) + "\n          esperado " + JSON.stringify(b));
function azar(semilla) { let x = semilla; return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; }; }
/* solo se conoce la mano de Sur, como en la mesa */
function mesa(mano, hist, salidor, sistemas) {
  const quedan = mano.filter(k => !hist.some(h => h.jugador === 0 && h.ficha === k));
  const p = P.desdeEstado({ hand: new Set(quedan), hist: hist }, { salidor: salidor, sistemas: sistemas || {}, modo: "vivo", id: "x" });
  return P.estadoPara(p, hist.length, 0);
}
const j = (jugador, ficha, punta, pensada) => ({ jugador, ficha, punta: punta || null, pensada: pensada || null });
const pasa = jugador => ({ jugador, paso: true });
const comb = { 0: "combinado", 1: "combinado", 2: "combinado", 3: "combinado" };

console.log("Caso 1 de Andy: salgo 3-6 y el segundo pasa");
{
  const e = mesa(["3-6", "0-0", "1-2", "3-4", "5-6", "2-5", "1-1"], [j(0, "3-6"), pasa(1)], 0);
  const s = A.saber(e), d = A.de(s, 1);
  eq("se descartan todos los treses y seises que no veo", d.descartadas, ["0-3", "0-6", "1-3", "1-6", "2-3", "2-6", "3-3", "3-5", "4-6", "6-6"]);
  t("no tiene ni treses ni seises", d.numeros[3].max === 0 && d.numeros[6].max === 0);
  t("los demas los pueden tener", A.de(s, 2).numeros[3].p > 0 && A.de(s, 3).numeros[6].p > 0);
}
console.log("Caso 2 de Andy: salgo 3-3 y pasan el segundo y el tercero");
{
  const e = mesa(["3-3", "1-3", "3-5", "0-0", "1-2", "2-5", "4-4"], [j(0, "3-3"), pasa(1), pasa(2)], 0);
  const s = A.saber(e), c = A.de(s, 3);
  eq("el cuarto tiene seguro los treses que faltan", c.seguras, ["0-3", "2-3", "3-4", "3-6"]);
  eq("y son cuatro, ni mas ni menos", [c.numeros[3].min, c.numeros[3].max], [4, 4]);
  eq("solo el puede tenerlos", s.numeros[3].pueden, [3]);
  const r = A.reventadas(e, s);
  eq("las reventadas son lo que generan esos treses", [r.length, r[0].jugador, r[0].genera.map(g => g.v)], [1, 3, [0, 2, 4, 6]]);
  eq("con las mias de cada una", r[0].genera.map(g => g.mias.length), [1, 2, 1, 0]);
  t("cada quien tiene siete en la cuenta", s.jugadores.every(x => Math.abs(Object.values(x.prob).reduce((a, b) => a + b, 0) - x.quedan) < 1e-9));
}
console.log("Caso 3 de Andy: 3-3 SPP a mi derecha, mi compañero 3-6 SPP, y tengo el 6-6");
{
  const hist = [j(1, "3-3", null, "SPP"), j(2, "3-6", "D", "SPP")];
  const e = mesa(["6-6", "0-1", "1-2", "2-4", "0-5", "4-5", "1-1"], hist, 1, comb);
  const s = A.saber(e), l = A.lecturas(e, s), o = l[1].opciones.find(x => x.sistema === "moderno");
  eq("le quedan al menos tres seises", [o.numero, o.min, o.cuadra], [6, 3, true]);
  const d = A.dobles(e, s, l).find(x => x.ficha === "6-6");
  eq("y el 6-6 lo recoge", d.companeroDice, 3);
  const sin = mesa(["1-6", "0-1", "1-2", "2-4", "0-5", "4-5", "1-1"], hist, 1, comb);
  eq("sin tener yo el 6-6 bastan dos, porque puede llevar el doble", A.lecturas(sin, A.saber(sin))[1].opciones.find(x => x.sistema === "moderno").min, 2);
  // los repartos que imagina la IA respetan esa lectura mas que el azar
  const media = r => r.reduce((a, m) => a + m[2].filter(k => A.lleva(k, 6)).length, 0) / r.length;
  const ciego = mesa(e.miMano, hist.map(h => Object.assign({}, h, { pensada: null })), 1, comb);
  const a = media(A.repartos(e, s, 600, azar(5))), b = media(A.repartos(ciego, A.saber(ciego), 600, azar(5)));
  t("la IA le da mas seises que sin la pensada", a > b + .5, a.toFixed(2) + " frente a " + b.toFixed(2));
}
console.log("Cuadre informativo, con el ejemplo de Andy: 3-3, 3-5, 5-2 y el 2-3 en la mano del cuarto");
{
  const K = require("../conocimiento.js"), E = require("../ejercicios.js");
  const antes = (p, q) => [j(1, "3-3", null, "SPP"), j(2, q || "3-5", "D", p), j(3, "2-5", "D", "CPP")];
  const c = (a, p) => K.cuadreInformativo(antes(p), 0, "2-3", a), dice = (a, pen, p) => K.textoCuadre(c(a, p), pen);
  eq("habla del 5, el palo del compañero", [c(3).palo, c(3).alSalidor, c(2).alSalidor], [5, true, false]);
  t("al salidor CPP: le interesan los 5", /: le interesan los 5/.test(dice(3, "CPP")) && !/también/.test(dice(3, "CPP")));
  t("al salidor SPP: puede que los 5, pero también los 3", /puede que le interesen los 5.*también los 3/.test(dice(3, "SPP")));
  t("a 2: no le interesan los 5", /no le interesan los 5/.test(dice(2, "CPP")));
  t("si el compañero jugó el 5 SPP, es para que los repita", /repetirlos/.test(dice(3, "CPP", "SPP")) && !/repetirlos/.test(dice(3, "CPP", "CPP")));
  t("otra ficha, otro puesto o un pase no lo son", !K.cuadreInformativo(antes(), 0, "3-4", 4) && !K.cuadreInformativo(antes(), 1, "2-3", 3) && !K.cuadreInformativo(antes().slice(0, 2), 0, "2-3", 3));
  const mano = ["2-3", "0-5", "1-5", "0-1", "4-6", "0-4", "1-1"], h = pen => antes("SPP").concat([j(0, "2-3", "D", pen)]);
  const parte = pen => P.desdeEstado({ hand: new Set(mano.slice(1)), hist: h(pen) }, { salidor: 1, sistemas: comb, modo: "vivo", id: "x" });
  eq("al guardarla de ejercicio ya va etiquetada", [E.desdeJugada(parte("CPP"), 4, {}).clasificacion.temas, E.desdeJugada(parte("CPP"), 4, {}).clasificacion.informa, E.desdeJugada(parte("SPP"), 4, {}).clasificacion.informa],
    [["tema-cuadre-informativo"], ["gusta-5"], ["gusta-5", "gusta-3"]]);
  // visto por el compañero: la lectura lo trae
  const e = mesa(["3-5", "5-5", "0-5", "1-2", "1-4", "4-6", "0-0"], [j(3, "3-3", null, "SPP"), j(0, "3-5", "D", "SPP"), j(1, "2-5", "D", "CPP"), j(2, "2-3", "D", "CPP")], 3, comb);
  const l = A.lecturas(e, A.saber(e)).find(x => x.ficha === "2-3");
  eq("y el compañero lo lee", [l.cuadre.palo, l.cuadre.alSalidor], [5, true]);
}
console.log("La app juega con el cuadre informativo");
{
  const K = require("../conocimiento.js");
  const hist = pen => [j(1, "3-3", null, "SPP"), j(2, "3-5", "D", pen), j(3, "2-5", "D", "CPP")];
  const mira = (mano, pen) => {
    const e = mesa(mano, hist(pen), 1, comb), s = K.sugerirJugada(e), P0 = K.PESOS_SUGERENCIA, r = {};
    const todas = [Object.assign({ razones: s.razones.concat(s.contras) }, s.recomendada)].concat(s.alternativas).filter(x => x.ficha === "2-3");
    todas.forEach(x => { r[e.ends[x.punta === "I" ? 1 : 0]] = x.puntos; });
    const a = P0.cuadreInformativo, b = P0.cuadreEnganoso; P0.cuadreInformativo = P0.cuadreEnganoso = 0;
    const z = K.sugerirJugada(e), sin = {};
    [z.recomendada].concat(z.alternativas).filter(x => x.ficha === "2-3").forEach(x => { sin[e.ends[x.punta === "I" ? 1 : 0]] = x.puntos; });
    P0.cuadreInformativo = a; P0.cuadreEnganoso = b;
    return [Math.sign(r[3] - sin[3]), Math.sign(r[2] - sin[2])];
  };
  eq("con tres cincos, empuja a cuadrar a 3", mira(["2-3", "0-5", "1-5", "4-5", "4-6", "0-4", "1-1"], "CPP"), [1, -1]);
  eq("con el 5-5 solo, tambien", mira(["2-3", "5-5", "0-2", "0-1", "4-6", "0-4", "1-1"], "CPP"), [1, -1]);
  eq("con dos cincos sin el doble, a 2", mira(["2-3", "0-5", "1-5", "0-1", "4-6", "0-4", "1-1"], "CPP"), [-1, 1]);
  eq("sin cincos, a 2", mira(["2-3", "0-6", "1-2", "0-1", "4-6", "0-4", "1-1"], "CPP"), [-1, 1]);
  eq("sin cincos, pero el compañero los jugó SPP: a 3", mira(["2-3", "0-6", "1-2", "0-1", "4-6", "0-4", "1-1"], "SPP"), [1, -1]);
  const cuadra = (mano, dada, tapa, pen) => {
    const e = mesa(mano, [j(1, "3-3", null, "CPP"), j(2, dada, "D", pen), j(3, tapa, "D", "CPP")], 1, comb), r = K.sugerirJugada(e);
    return [r.recomendada].concat(r.alternativas).filter(x => x.ficha === "2-3").sort((a, b) => b.puntos - a.puntos).map(x => e.ends[x.punta === "I" ? 1 : 0])[0];
  };
  // solo las fichas de D que dan las laminas
  eq("lámina 22 (3-6 SPP y 6-2): D cuadra a 3", cuadra(["2-3", "4-5", "0-4"], "3-6", "2-6", "SPP"), 3);
  eq("láminas 27 y 28 (3-5 SPP y 5-2): D cuadra a 3 con un solo cinco", cuadra(["2-3", "6-6", "5-6"], "3-5", "2-5", "SPP"), 3);
  eq("si el compañero no marcó, el criterio calla", mira(["2-3", "0-6", "1-2", "0-1", "4-6", "0-4", "1-1"], null), [0, 0]);
  // el compañero escucha: tras el cuadre a 3 o a 2, abrir el 5 vale distinto
  const oye = (punta, pen) => {
    const e = mesa(["3-5", "2-2", "4-5", "1-2", "1-3", "4-6", "0-0"], [j(3, "3-3", null, "SPP"), j(0, "3-5", "D", "CPP"), j(1, "2-5", "D", "CPP"), j(2, "2-3", punta, pen), j(3, punta === "D" ? "3-4" : "2-4", "D", "CPP")], 3, comb);
    // lo que pesa: los puntos del 4-5 con las lecturas del compañero y sin ellas
    const P0 = K.PESOS_SUGERENCIA, vale = () => { const s = K.sugerirJugada(e); return [s.recomendada].concat(s.alternativas).find(y => y.ficha === "4-5" && y.punta === "D").puntos; };
    const con = vale(), a = P0.lecturaCompanero, b = P0.lecturaCompaneroNo;
    P0.lecturaCompanero = P0.lecturaCompaneroNo = 0;
    const sin = vale(); P0.lecturaCompanero = a; P0.lecturaCompaneroNo = b;
    return +(con - sin).toFixed(2);
  };
  const oido = [oye("D", "CPP"), oye("D", "SPP"), oye("I", "CPP")];
  eq("y su compañero lo escucha: CPP más que SPP, y a 2 en contra", oido, [6, 3, -3]);
}
console.log("Una lectura que no cabe en lo que se sabe");
{
  // tengo cinco seises: mi compañero no puede tener fuerza ahi
  const e = mesa(["6-6", "1-6", "2-6", "4-6", "5-6", "1-1", "0-0"], [j(1, "3-3", null, "SPP"), j(2, "3-6", "D", "SPP")], 1, comb);
  const o = A.lecturas(e, A.saber(e))[1].opciones.find(x => x.sistema === "moderno");
  eq("se marca que no cuadra", o.cuadra, false);
}
console.log("La pensada larga");
{
  const h = [j(1, "3-3", null, "SPP"), j(2, "3-6", "D", "CPP"), j(3, "2-3", "I", "SPP"), pasa(0), j(1, "2-6", "I", "SPP"), j(2, "4-6", "D", "CPP")];
  const con = larga => { const x = h.map(y => Object.assign({}, y)); x[5].larga = larga; x[1].larga = larga;
    return mesa(["0-0", "0-1", "1-3", "3-4", "0-5", "4-5", "1-1"], x, 1, comb); };
  const e = con(true), sin = con(false), quita = l => l.map(x => { const y = Object.assign({}, x); delete y.larga; delete y.cabeza; return y; });
  const l = A.lecturas(e, A.saber(e));
  eq("sigue siendo una CPP para todo lo demas", quita(l), A.lecturas(sin, A.saber(sin)));
  const t1 = T.tempo({ pensada: "SPP" }, true), t2 = T.tempo({ pensada: "CPP" }, true), t3 = T.tempo({ pensada: "CPP", larga: true }, true);
  t("al jugar tarda mas que la CPP, y esta mas que la SPP", t1 < t2 && t2 < t3);
  const p = P.desdeEstado({ hand: new Set(["0-0"]), hist: [Object.assign(j(0, "6-6", null, "CPP"), { larga: true })] }, { salidor: 0, modo: "vivo", id: "x" });
  const v = P.desdeTexto(P.aTexto(p));
  eq("se guarda y se recupera en texto", [v.jugadas[0].pensada, v.jugadas[0].larga], ["CPP", true]);
}
console.log("Encabezado, como lo define Andy: la septima del palo");
{
  const c = (jug, k, l, m, larga) => Object.assign(j(jug, k, l, m || "SPP"), { larga: larga });
  const mano = ["1-2", "3-6", "0-0", "1-1", "2-2", "6-6", "4-4"];
  // el 5-5 ya jugado: solo falta el 4-5
  const con = [c(1, "5-5"), c(2, "0-5", "D"), c(3, "1-5", "I"), c(0, "1-2", "I"), c(1, "2-5", "I"), c(2, "3-5", "I"), c(3, "3-3", "I"), c(0, "3-6", "I"), c(1, "5-6", "I")];
  // el 5-5 sin jugar
  const sin = [c(1, "0-5"), c(2, "1-5", "D"), c(3, "1-1", "D"), c(0, "1-2", "D"), c(1, "2-5", "D"), c(2, "3-5", "D"), c(3, "3-3", "D"), c(0, "3-6", "D"), c(1, "5-6", "D")];
  const ver = (m, h) => { const e = mesa(m, h, 1, comb), s = A.saber(e); return { e: e, s: s, c: A.encabezados(e, s), l: A.lecturas(e, s) }; };
  const resumen = x => x.c.map(y => [y.v, y.ficha, y.mio, y.doble, y.dobleMio]);
  const con45 = ["1-2", "3-6", "0-0", "4-5", "2-2", "6-6", "4-4"], con55 = ["1-2", "3-6", "0-0", "4-5", "5-5", "6-6", "4-4"];
  eq("doble jugado y tengo la ultima", resumen(ver(con45, con)), [[5, "4-5", true, null, false]]);
  eq("tengo el doble y la ultima", resumen(ver(con55, sin)), [[5, "4-5", true, "5-5", true]]);
  eq("tengo la ultima y el doble esta fuera: se puede ahorcar", resumen(ver(con45, sin)), [[5, "4-5", true, "5-5", false]]);
  eq("si no la tengo, digo quien puede", ver(mano, con).c[0].pueden.map(x => x.jugador), [1, 2, 3]);
  eq("con dos por jugar nadie esta encabezado", ver(mano, con.slice(0, 5)).c.length, 0);
  const tras = (h, x) => ver(h === sin ? ["1-2", "3-6", "0-0", "0-3", "2-2", "6-6", "4-4"] : mano, h.concat([x])).l.pop().cabeza;
  const spp = tras(con, c(2, "4-5", "I"));
  eq("se va SPP: no tenia del otro lado y le gusta la que da", [spp.tipo, spp.otra, spp.da, spp.cuadra, spp.ahorca], ["spp", 0, 4, true, null]);
  eq("se va con pensada corta", tras(con, c(2, "4-5", "I", "CPP")).tipo, "corta");
  const larga = tras(con, c(2, "0-6", "D", "CPP", true));
  eq("piensa largo y juega por el otro lado", [larga.tipo, larga.v, larga.ficha, larga.p > 0 && larga.p < 1], ["larga", 5, "4-5", true]);
  eq("si la cabeza la tengo yo, su larga no habla de eso", ver(con45, con.concat([c(2, "0-6", "D", "CPP", true)])).l.pop().cabeza, undefined);
  const ah = tras(sin, c(2, "4-5", "D"));
  eq("con el doble fuera, puede haberlo ahorcado", [ah.ahorca, ah.ahorcaSeguro], ["5-5", false]);
  const mio = ver(["1-2", "3-6", "0-0", "5-5", "2-2", "6-6", "4-4"], sin.concat([c(2, "4-5", "D")]));
  eq("y si el doble es mio, seguro que me lo ahorco", [mio.l.pop().cabeza.ahorcaSeguro, A.dobles(mio.e, mio.s, []).find(x => x.ficha === "5-5").muerto], [true, true]);
  const luego = ver(mano, con.concat([c(2, "4-5", "I"), c(3, "2-4", "I"), c(0, "2-2", "I"), c(1, "0-2", "D"), c(2, "2-6", "D")])).l;
  eq("jugar despues otra cosa no lo desmiente", luego.find(x => x.ficha === "4-5").cabeza.cuadra, true);
  const des = ver(mano, con.concat([c(2, "4-5", "I"), c(3, "2-4", "I"), c(0, "2-2", "I"), c(1, "1-2", "I")].slice(0, 3)).concat([pasa(1), c(2, "0-6", "D")])).l;
  eq("pero jugar luego del otro lado si", des.find(x => x.ficha === "4-5").cabeza.cuadra, false);
}
console.log("Las señales de Andy al marcar, encabezado");
{
  const C = require("../conocimiento.js");
  // el 5-5 jugado y el 4-5 en mi mano: puntas 5 y 0
  const h = [j(1, "5-5", null, "SPP"), j(2, "0-5", "D", "SPP"), j(3, "1-5", "I", "SPP"), j(0, "1-2", "I", "SPP"), j(1, "2-5", "I", "SPP"), j(2, "3-5", "I", "SPP"), j(3, "3-3", "I", "SPP"), j(0, "3-6", "I", "SPP"), j(1, "5-6", "I", "SPP"), j(2, "2-3", "I", "SPP")].slice(0, 9).concat([pasa(2), pasa(3)]);
  const marca = (mano, f, castiga, genera, larga, sistema) => {
    const e = mesa(["1-2", "3-6"].concat(mano), h, 1, { 0: sistema || "clasico", 1: "combinado", 2: "combinado", 3: "combinado" });
    if (larga) e.larga = true;
    const p = C.pensadaSugerida(e, { ficha: f, castiga: castiga, genera: genera }, e.secuencia);
    return p && [p.marca, !!p.larga, !!p.aviso];
  };
  const fuerte = ["4-5", "4-4", "2-4", "3-4", "1-1"], floja = ["4-5", "1-1", "2-2", "6-6", "1-6"], tiene = ["4-5", "0-1", "2-2", "6-6", "1-6"];
  eq("me voy y me gusta el 4: SPP", marca(fuerte, "4-5", 5, 4), ["SPP", false, false]);
  eq("me voy y no me gusta: CPP", marca(floja, "4-5", 5, 4), ["CPP", false, false]);
  eq("me voy teniendo del otro lado: avisa", marca(tiene, "4-5", 5, 4), ["CPP", false, true]);
  eq("por el otro lado, si existe la larga: larga", marca(tiene, "0-1", 0, 1, true), ["CPP", true, false]);
  eq("si no existe, lo de su sistema", marca(tiene, "0-1", 0, 1, false), ["SPP", false, false]);
  eq("quien no marca sigue sin marcar", marca(fuerte, "4-5", 5, 4, true, "ninguno"), null);
  const lee = x => C.leerPensadas(mesa(["1-2", "3-6", "0-0", "1-1", "2-2", "6-6", "4-4"], h.slice(0, 9).concat([x]), 1, comb).secuencia, comb, { yo: 0 });
  const l = lee(j(2, "4-5", "I", "SPP")), n = l.notas[l.notas.length - 1];
  t("quien lo lee cuenta con su fuerza en el 4, sin deducir si es clasico o moderno", l.por[2].fuerte.get(4) === 1 && n.cabeza.tipo === "sale" && !n.deducida);
}
console.log("Tras jugar");
{
  const e = mesa(["3-6", "0-3", "0-6", "3-4", "5-6", "2-5", "1-1"], [j(0, "3-6"), pasa(1), j(2, "2-3", "I"), j(3, "1-2", "I")], 0);
  const s = A.saber(e);
  eq("cerrar con 0-6 y 1: el segundo solo pasa si no tiene unos ni blancas", A.trasJugar(e, s, { ficha: "0-6", lado: "D" }).ends, [1, 0]);
  const x = mesa(["3-6", "1-3", "0-6", "3-4", "5-6", "2-5", "1-1"], [j(0, "3-6"), pasa(1), j(2, "2-3", "I"), j(3, "1-2", "I")], 0);
  eq("dejar 3 y 6 hace pasar seguro al que fallo", A.trasJugar(x, A.saber(x), { ficha: "1-3", lado: "I" }).pasa[0], { jugador: 1, p: 1 });
}
console.log("Cien manos al azar, contra las manos de verdad");
{
  let falso = 0, malos = 0, vistos = 0, marcaMal = 0;
  for (let i = 1; i <= 100; i++) {
    const r = azar(i * 31), m = T.repartir(r);
    let p = P.desdeEstado({ hands: m.map(x => new Set(x)), hist: [] }, { salidor: i % 4, sistemas: comb, id: "p" + i, modo: "simulador" });
    for (let n = 0; ; n++) {
      const pos = T.posicion(p, n); if (pos.fin) break;
      if (n % 3 === 0) {
        const yo = n % 4, e = P.estadoPara(p, n, yo), s = A.saber(e); vistos++;
        if (!s) { falso++; continue; }
        s.jugadores.forEach(x => {
          const real = pos.m[x.jugador];
          if (x.seguras.some(k => real.indexOf(k) < 0) || x.descartadas.some(k => real.indexOf(k) >= 0)) falso++;
          x.numeros.forEach(q => { const c = real.filter(k => A.lleva(k, q.v)).length; if (c < q.min || c > q.max) falso++; });
        });
        if (n % 9 === 0) A.repartos(e, s, 10, r).forEach(manos => {
          if (new Set([].concat(...manos, e.secuencia.map(q => q.ficha))).size !== 28) malos++;
          s.jugadores.forEach(x => { if (manos[x.jugador].length !== x.quedan || manos[x.jugador].some(k => !x.prob[k])) malos++; });
        });
      }
      const l = T.jugadasDe(pos, pos.current);
      p = T.poner(p, n, l.length ? Object.assign({ jugador: pos.current, pensada: r() < .5 ? "CPP" : "SPP" }, l[Math.floor(r() * l.length)]) : { jugador: pos.current, pase: true });
    }
  }
  eq("nada de lo que da por seguro es falso (" + vistos + " posiciones)", falso, 0);
  eq("todo reparto imaginado cuadra con lo jugado", malos, 0);
}
console.log(fallos ? "\n" + fallos + " FALLAS" : "\nTodo bien");
process.exitCode = fallos ? 1 : 0;
