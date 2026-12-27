/* ================= PILOTO: CINCO LÁMINAS DEL TALLER =================
   Dos cosas distintas, a propósito:
   1) INTEGRIDAD de los casos (tests/piloto/casos-taller.json). Si algo no
      cuadra, la suite falla.
   2) COMPARACIÓN con el motor. Una diferencia NO hace fallar la suite ni
      cuenta como acierto: se lista para que la arbitre Andy.

   Las láminas no declaran sistema. La ficha se compara jugando todos con
   cada uno de los cuatro sistemas, y la pensada también: así se ve si la
   respuesta del motor depende de algo que la lámina no dice. */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../conocimiento.js");

const crudo = fs.readFileSync(path.join(__dirname, "piloto", "casos-taller.json"), "utf8");
const { casos } = JSON.parse(crudo);
const J = ["A", "B", "C", "D"], SISTEMAS = ["ninguno", "clasico", "moderno", "combinado"];
const norm = f => { const [a, b] = f.split("-").map(Number); return a <= b ? a + "-" + b : b + "-" + a; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const orden = a => a.slice().sort((x, y) => x - y);

let fallos = 0;
function t(nombre, ok, detalle) {
  if (!ok) fallos++;
  console.log((ok ? "  ok     " : "  FALLA  ") + nombre + (ok || !detalle ? "" : "\n           " + detalle));
}

// La mesa justo antes de la decisión. En la lámina 3 la segunda decisión
// parte de la respuesta del Taller a la primera.
function historiaDe(caso, d) {
  const previas = caso.decisiones.slice(0, caso.decisiones.indexOf(d))
    .map(x => ({ jugador: x.jugador, ficha: x.respuesta.ficha, castiga: x.respuesta.castiga, pensada: x.respuesta.pensada }));
  return caso.historia.concat(previas);
}
/* Aplica una jugada por la punta que dice el caso (el número que castiga). */
function poner(ends, x) {
  const [a, b] = x.ficha.split("-").map(Number);
  if (ends === null) { if (x.castiga !== null) throw new Error(x.ficha + ": la salida no castiga"); return { ends: [a, b], punta: null }; }
  const i = ends.indexOf(x.castiga);
  if (i < 0 || (a !== x.castiga && b !== x.castiga)) throw new Error(x.ficha + " no pega al " + x.castiga + " en [" + ends + "]");
  const n = ends.slice(); n[i] = a === x.castiga ? b : a;
  return { ends: n, punta: i === 0 ? "I" : "D" };
}
const quedan = (caso, j, puestas) => caso.manos[j].fichas.map(norm).filter(f => !puestas.has(f));
function mesaAntes(caso, d) {
  let ends = null; const jug = [], puestas = new Set();
  historiaDe(caso, d).forEach((x, i) => {
    if (J[(J.indexOf(caso.salidor) + i) % 4] !== x.jugador) throw new Error("no le toca a " + x.jugador);
    if (x.pasa) {
      // de una mano parcial solo se sabe lo que trae: con eso basta para pillar un pase ilegal
      const pega = ends && quedan(caso, x.jugador, puestas).find(f => ends.some(e => f.includes(String(e))));
      if (!ends || pega) throw new Error(x.jugador + " pasa" + (pega ? " teniendo " + pega : " en la salida"));
      jug.push({ jugador: J.indexOf(x.jugador), paso: true }); return;
    }
    if (puestas.has(norm(x.ficha))) throw new Error(x.ficha + " ya está en la mesa");
    puestas.add(norm(x.ficha));
    const r = poner(ends, x); ends = r.ends;
    jug.push({ jugador: J.indexOf(x.jugador), ficha: x.ficha, punta: r.punta, pensada: x.pensada });
  });
  const mesa = C.reconstruirMesa(jug);
  mesa.secuencia.forEach(s => { s.pensada = jug[s.orden].pensada || null; });
  return mesa;
}
function manoAhora(caso, d) {
  const usadas = historiaDe(caso, d).filter(x => x.jugador === d.jugador && x.ficha).map(x => norm(x.ficha));
  return caso.manos[d.jugador].fichas.filter(f => !usadas.includes(norm(f)));
}

console.log("=== integridad ===");
const ids = casos.flatMap(c => [c.id].concat(c.decisiones.map(d => d.id), (c.variantes || []).map(v => v.id)));
t("cinco casos, láminas 3, 15, 19, 20 y 24", igual(casos.map(c => c.fuente.lamina), [3, 15, 19, 20, 24]));
t("ids únicos", new Set(ids).size === ids.length);
t("JSON plano: ida y vuelta sin pérdida", igual(JSON.parse(JSON.stringify(casos)), casos));
for (const c of casos) {
  console.log("\n--- " + c.id + " ---");
  const todas = J.flatMap(j => c.manos[j].fichas.map(norm));
  t("ninguna ficha repetida entre manos", new Set(todas).size === todas.length, todas.join(" "));
  t("todas son fichas de un doble-6", todas.every(f => /^[0-6]-[0-6]$/.test(f)));
  t("manos de 7, o marcadas como parciales con su nota",
    J.every(j => c.manos[j].completa ? c.manos[j].fichas.length === 7 : c.manos[j].fichas.length < 7 && !!c.manos[j].nota));
  for (const j of J.filter(x => c.manos[x].completa)) {
    // el conteo, contra el motor; las categorías, contra la teoría (láminas 3 y 4)
    const k = c.manos[j].clasificacion, a = C.analizarMano(c.manos[j].fichas), nD = a.dobles.n, nF = a.fallas.n;
    const cual = [];
    if (nD >= 2 && nF >= 2) cual.push("mala");
    if (nD === 2 || nF === 2 || (nD === 1 && nF === 1)) cual.push("regular");
    if (!nD && !nF) cual.push("buena");
    t("clasificación de la mano de " + j, k.puntos === a.puntos && k.cuantitativa === a.categoria.toLowerCase() &&
      igual(k.dobles, a.dobles.lista) && igual(k.fallas, a.fallas.lista) && igual(k.cualitativa, cual) &&
      a.porPalo.every(p => k.fichas_por_palo[p.palo] === p.n), JSON.stringify(k));
  }
  t("validación de Andy pendiente o resuelta por él", typeof c.validacion_andy === "string" && !!c.validacion_andy);
  for (const d of c.decisiones) {
    try {
      const h = historiaDe(c, d), mesa = mesaAntes(c, d), r = d.respuesta;
      t(d.id + ": secuencia legal y turno correcto", h.length === d.tras && J[(J.indexOf(c.salidor) + h.length) % 4] === d.jugador);
      t(d.id + ": las fichas jugadas son de quien las juega",
        h.every(x => x.pasa || c.manos[x.jugador].fichas.map(norm).includes(norm(x.ficha))));
      [r].concat(r.tambien_admite).forEach(x => {
        const fin = poner(mesa.ends, x);
        t(d.id + ": " + x.ficha + " está en la mano, es legal y deja las puntas " + x.puntas_resultantes,
          manoAhora(c, d).map(norm).includes(norm(x.ficha)) && igual(orden(fin.ends), orden(x.puntas_resultantes)), "deja " + fin.ends);
      });
      t(d.id + ": etiquetas abiertas, cada una una lista", Object.values(d.etiquetas).every(Array.isArray));
    } catch (e) { t(d.id + ": secuencia legal", false, e.message); }
  }
}

console.log("\n=== motor frente a Taller (para arbitraje, no hace fallar la suite) ===");
const difieren = [];
for (const c of casos) for (const d of c.decisiones) {
  const mesa = mesaAntes(c, d), r = d.respuesta, h = historiaDe(c, d);
  const validas = [r].concat(r.tambien_admite).map(x => norm(x.ficha));
  console.log("\n--- " + d.id + ": " + d.jugador + ", puntas " + (mesa.ends ? mesa.ends.join(" y ") : "mesa vacía") + " ---");
  console.log("  Taller: " + r.ficha + (r.tambien_admite.length ? " (o quizá " + r.tambien_admite.map(x => x.ficha).join(", ") + ")" : "") +
    " · pensada " + (r.pensada ? r.pensada + (r.pensada_duracion ? " " + r.pensada_duracion : "") : "no la dice"));
  const sugiere = (s, pensadaSalida) => C.sugerirJugada({ yo: J.indexOf(d.jugador), miMano: manoAhora(c, d), ends: mesa.ends,
      secuencia: mesa.secuencia, pases: mesa.pases, salidor: J.indexOf(c.salidor), pasesSeguidos: 0,
      salida: h.length ? { ficha: h[0].ficha, jugador: J.indexOf(c.salidor), pensada: pensadaSalida } : null,
      sistemas: { 0: s, 1: s, 2: s, 3: s } });
  // si Andy ya dijo de qué punta habla la pensada, el sistema que habla de la
  // otra (clásico: castiga; moderno: genera) no sirve para compararla
  const arb = (c.arbitrajes || []).find(a => a.decision === d.id && a.pensada_informa_de);
  const ajeno = !arb ? null : arb.pensada_informa_de.punta === "genera" ? "clasico" : "moderno";
  for (const s of SISTEMAS) {
    const g = sugiere(s, h.length ? h[0].pensada : null);
    const f = g.recomendada, marca = g.pensada ? g.pensada.marca : null;
    const okF = validas.includes(norm(f.ficha));
    const okP = !r.pensada || !marca || s === ajeno ? null : marca === r.pensada;
    console.log("  motor, todos " + s.padEnd(9) + " -> " + f.ficha + (f.castiga === undefined ? "" : " al " + f.castiga) + " " + (marca || "sin marca") +
      " · ficha " + (okF ? "coincide" : "DIFIERE") + " · pensada " + (okP === null ? "no comparable" : okP ? "coincide" : "DIFIERE") +
      " · confianza " + g.confianza + (f.puntos === undefined ? "" : " · " + f.puntos + " ptos"));
    if (!okF || okP === false) difieren.push(d.id + " · todos " + s + " · Taller " + r.ficha + " " + (r.pensada || "—") + " · motor " + f.ficha + " " + (marca || "—"));
    if (s === "ninguno" || !okF) {
      g.razones.forEach(x => console.log("      + " + (x.peso === null ? "" : x.peso + " ") + "[" + x.principio + "] " + x.texto));
      g.contras.forEach(x => console.log("      " + x.peso + " [" + x.principio + "] " + x.texto));
      if (g.desempate) console.log("      desempate " + g.desempate.principio + ": " + g.desempate.texto);
      g.alternativas.slice(0, 3).forEach(x => console.log("      alternativa " + x.ficha + ": " + x.puntos));
    }
  }
  // si la lámina no dice cómo se salió, cuánto cambia el motor según se suponga
  if (h.length && !h[0].pensada) ["SPP", "CPP"].forEach(p => {
    const f = sugiere("ninguno", p).recomendada;
    console.log("  si " + h[0].jugador + " hubiera salido " + p + " (la lámina no lo dice) -> " + f.ficha + " · " + f.puntos + " ptos · ficha " +
      (validas.includes(norm(f.ficha)) ? "coincide" : "DIFIERE"));
  });
}
console.log("\n=== discrepancias para Andy: " + difieren.length + " ===");
difieren.forEach(x => console.log("  · " + x));
const arbitrajes = casos.flatMap(c => c.arbitrajes || []);
console.log("\n=== ya arbitradas: " + arbitrajes.length + " ===");
arbitrajes.forEach(a => console.log("  · " + a.decision + " · " + a.arbitro + ": " +
  (a.ficha ? a.ficha + " (salida " + a.vale_si_la_salida_fue.join(" o ") + ")"
    : "la pensada informa del " + a.pensada_informa_de.numero + " que " + a.pensada_informa_de.punta) + " · «" + a.texto_literal + "»" +
  (a.criterios || []).map(k => "\n      si la salida fue " + k.si_la_salida_fue + ": «" + k.texto_literal + "»").join("")));

console.log(fallos ? "\n" + fallos + " FALLOS de integridad" : "\nIntegridad correcta");
process.exit(fallos ? 1 : 0);
