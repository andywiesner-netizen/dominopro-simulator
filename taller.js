"use strict";
/* ================= EJEMPLOS DEL TALLER =================
   Taller de domino, Practica: las laminas de Andy, tal como estan. Cada linea
   es una decision; `nota` copia lo que dicen sus notas y `autor`, lo que Andy aclaro
   despues (el 29 de diciembre de 2026). Lo que la lamina no
   dice (sistema, tanteo, manos ajenas) queda sin poner.

   A, B, C y D se sientan en ese orden: Sur, Este, Norte y Oeste.
   antes: lo jugado, «jugador ficha@numero que castiga pensada». Sin @ si solo
   cabe por un sitio o da igual. */
const EJERCICIOS_TALLER = (() => {
  const nodo = typeof module !== "undefined" && module.exports;
  const E = nodo ? require("./ejercicios.js") : { desdeJugada: desdeJugada };
  const A3 = "3-3 3-4 4-1 0-4 0-5 1-6 2-2", B6 = "0-0 1-5 3-1 3-0 5-6 2-4 2-5", A13 = "3-3 3-4 4-1 1-6 0-5 0-6 2-4";
  const L = [
    { l: 3, j: "A", t: "Doble en cuarta", mano: "1-1 1-2 1-3 1-4 0-5 0-6 2-4", sol: "1-1 SPP" },
    { l: 3, j: "B", t: "Indicar los seises", mano: "1-0 1-5 1-6 6-2 6-6 6-5 3-3", antes: "A 1-1 SPP", sol: "1-6 SPP", nota: "Más importante indicar los 6", temas: ["indicar"], informa: ["gusta-6"] },
    { l: 4, j: "A", t: "Doble en tercera", mano: "1-0 1-5 1-3 6-2 6-6 6-0 3-3", sol: "6-6 SPP" },
    { l: 4, j: "B", t: "Indicar los seises", mano: "1-6 1-2 1-1 1-4 3-6 5-6 2-4", antes: "A 6-6 SPP", sol: "1-6 CPP", nota: "Más importante indicar los 6", temas: ["indicar"], informa: ["gusta-6"] },
    { l: 5, j: "A", t: "Doble en tercera", mano: "1-0 1-5 1-3 1-1 2-6 6-0 3-3", sol: "1-1 SPP" },
    { l: 5, j: "B", t: "Respuesta al 1-1", mano: "1-6 1-2 6-6 1-4 3-6 5-6 2-4", antes: "A 1-1 SPP", sol: "1-6 SPP" },
    { l: 6, j: "A", t: "Doble en segunda", mano: A3, sol: "3-3 CPP" },
    { l: 6, j: "B", t: "Respuesta al 3-3", mano: B6, antes: "A 3-3 CPP", sol: "1-3 CPP", app: "Las láminas 8 y 9 repiten esta mano y dicen «3-1 ni ni»." },
    { l: 6, j: "C", t: "Mostrar los seises", mano: "3-6 6-2 4-6 5-1 2-0 3-5", antes: "A 3-3 CPP, B 1-3 CPP", sol: "3-6@3 SPP", nota: "Mostrando los 6", temas: ["indicar"], informa: ["gusta-6"], app: "La lámina repite el 2-6: se muestran las seis fichas distintas." },
    { l: 7, j: "C", t: "Más corta", mano: "3-6 0-2 2-6 4-6 5-1 3-5", antes: "A 3-3 CPP, B 1-3 CPP", sol: "3-5@3 CPP", nota: "Más corta", app: "La lámina repite el 0-2: se muestran las seis fichas distintas." },
    { l: 8, j: "C", t: "Mayoría de 3", mano: "3-6 3-2 1-6 4-6 5-1 2-0 3-5", antes: "A 3-3 CPP, B 1-3", sol: "1-6@1 CPP", nota: "3-2? No. Hay mayoría de 3",
      autor: "Para no tapar el 3, porque tenemos mayoría de 3. El 1-6 es la mejor piedra que acompaña al 1.", temas: ["no-tapar"], no: { "2-3": "Tapa el 3, y tenemos mayoría de 3." } },
    { l: 9, j: "C", t: "Por el 1 o por el 3", mano: "3-6 3-2 1-0 4-6 5-1 2-6 3-5", antes: "A 3-3 CPP, B 1-3", sol: "1-5@1 CPP", tambien: "2-3@3 CPP",
      autor: "La lámina dice 1-0, y es un error: das un blanco que no sabes de quién es y te quedas sin blancos. Lo correcto es 1-5 CPP o 3-2 CPP.", no: { "0-1": "Das un blanco que no sabes de quién es y te quedas sin blancos." } },
    { l: 10, j: "A", t: "Salida sin doble", mano: "3-5 3-4 4-1 0-4 0-5 1-6 2-2", sol: "3-5 CPP" },
    { l: 10, j: "B", t: "Respuesta al 3-5", mano: "0-0 5-5 3-1 3-0 5-6 2-4 2-5", antes: "A 3-5 CPP", sol: "5-5 CPP" },
    { l: 11, j: "A", t: "Salida sin doble", mano: "3-5 3-4 4-1 1-3 0-5 1-6 2-2", sol: "3-5 CPP" },
    { l: 11, j: "B", t: "Respuesta al 3-5", mano: "0-0 5-5 3-6 3-0 5-6 2-4 2-5", antes: "A 3-5 CPP", sol: "5-5 CPP" },
    { l: 11, j: "C", t: "La última de su palo", mano: "3-0 4-2 1-0 4-0 5-1 2-6 1-6", antes: "A 3-5 CPP, B 5-5 CPP", sol: "0-3@3 SPP", nota: "Indicando que no hay más 3", temas: ["indicar"], informa: ["no-tengo-3"] },
    { l: 12, j: "A", t: "Salida sin doble", mano: "3-6 3-4 4-1 1-6 0-5 0-6 2-2", sol: "3-6 CPP" },
    { l: 12, j: "B", t: "Mostrar los quintos", mano: "6-6 6-5 2-5 5-5 5-1 0-4", antes: "A 3-6 CPP", sol: "5-6@6 SPP", nota: "Mostrando los 5. Si tuviese otro 6 también. Si tuviese dos 6 más juega 6-6", temas: ["indicar"], informa: ["gusta-5"], app: "La lámina repite el 2-5: se muestran las seis fichas distintas." },
    { l: 13, j: "A", t: "Salida", mano: A13, sol: "3-3 CPP" },
    { l: 13, j: "B", t: "¿3-1 o 3-2?", mano: "3-2 2-2 3-1 0-5 5-1 0-4 1-4", antes: "A 3-3 CPP", sol: "1-3 CPP", nota: "Es un poco más fuerte que el 3-2 porque se puede repetir el 1" },
    { l: 14, j: "B", t: "Juego alto", mano: "3-6 6-6 3-1 4-5 5-1 2-5", antes: "A 3-3 CPP", sol: "3-6 CPP", nota: "Hay un juego alto. En este caso indicar que tiene el 6-6 muy probablemente", temas: ["indicar"], app: "La lámina repite el 4-5: se muestran las seis fichas distintas." },
    { l: 15, j: "A", t: "Salida complicada", mano: "6-6 5-5 4-4 0-1 0-0 0-2 2-3", sol: "6-6 CPP larga", temas: ["tiempo"] },
    { l: 16, j: "A", t: "Salida complicada", mano: "0-1 0-6 4-4 2-5 2-3 0-2 2-1", sol: "0-2" },
    { l: 17, j: "A", t: "Salida complicada", mano: "0-1 0-6 0-3 0-0 0-2 5-5 1-4", sol: "0-0", nota: "¿Pero qué pasa con la tantera, si se está ganando por mucho o perdiendo por mucho?", temas: ["tantera"] },
    { l: 19, j: "A", t: "Pegar a su salida", mano: "5-5 5-4 5-1 5-2 6-2 0-1 2-3", antes: "A 5-5 SPP, B 3-5, C 3-3@3 SPP, D 3-6@3 SPP", sol: "2-5@5", tambien: "1-5@5", nota: "5-2 o quizá 5-1. Pero si no tuviese otro 2, mejor 5-1, para no quedarse mingo con el 2-6", temas: ["pegar-su-piedra"] },
    { l: 20, j: "D", t: "Pegar con la falla", mano: "1-6 1-4 3-6 3-2 3-5 4-4 2-5", antes: "A 3-3, B pasa, C 1-3", sol: "3-6@3", nota: "¿Qué pasaría si es 3-0 en vez de 3-6? Peligroso el 3-0", temas: ["pegar-falla"] },
    { l: 22, j: "A", t: "Irse de la falla", mano: "3-3 3-1 6-5 6-0 5-2", antes: "A 3-3 CPP, B 3-6 SPP, C 2-6@6, D 2-3@2, A 1-3, B 1-6@1 SPP, C 0-3@3, D 0-4@0", sol: "0-6@6", nota: "Para irse de la falla", temas: ["irse-falla", "matar-doble"], app: "La lámina solo da estas fichas de A, y dice que no tiene más 0 ni 3." },
    { l: 24, j: "C", t: "Pegar a la salida del compañero", mano: "2-3 3-3 3-4 3-0 1-5 1-6 0-4", antes: "A 2-2, B 1-2", sol: "2-3@2 SPP", nota: "Mostrando los 3", temas: ["indicar"], informa: ["gusta-3", "no-tengo-2"],
      autor: "Al dar el 2-3 SPP informas que o bien no tienes más 2, o que te gustan los 3, o ambos, como es el caso.",
      no: { "1-5": "Te quedas sin 5 y subes la mano: contradice jugar por debajo de la salida de tu pareja.", "1-6": "Te quedas sin 6 y subes la mano: contradice jugar por debajo de la salida de tu pareja." } },
    { l: 25, j: "A", t: "Protección", mano: "5-3 5-4 5-1 3-0 1-3 2-1 6-0", antes: "A 3-5, B 5-5@5, C 3-3@3, D 3-6@3", sol: "1-5@5 CPP", nota: "Para no quedarse sin 6", temas: ["proteccion"],
      manos: { B: "5-5 5-0 1-1 3-4 1-6 1-4 4-2", C: "3-3 0-2 4-0 0-0 4-6 5-6 4-4", D: "2-2 2-5 2-3 2-6 6-6 6-3 1-0" } },
    { l: 26, j: "A", t: "Jugar con el compañero (1)", mano: "5-5 5-4 5-3 5-0 1-1 2-1", antes: "A 5-5 SPP, B 2-5, C 2-4@2 SPP, D 1-4@4", sol: "4-5@5 CPP", nota: "Para jugar con el compañero", temas: ["con-companero"], app: "La lámina solo da seis fichas de A." },
    { l: 27, j: "D", t: "Jugar con el compañero (2)", mano: "2-3 6-6 6-5", antes: "A 3-3 SPP, B 3-5 SPP, C 2-5@5, D 2-3@2, A 1-3 CPP, B 1-5@1 SPP, C 3-6@3", sol: "5-6@6 CPP", nota: "Ya que B le ha informado 2 veces que le gusta el 5", temas: ["con-companero"], app: "La lámina solo da estas fichas de D." },
    { l: 28, j: "D", t: "Jugar con el compañero (3)", mano: "2-3 6-6 6-5", antes: "A 3-3 SPP, B 3-5 SPP, C 2-5@5, D 2-3@2, A 1-3 CPP, B 1-5@1 CPP, C 3-6@3", sol: "6-6@6", nota: "En este caso, ya que al jugar B el 1-5 CPP indica que solo le queda el 5-5", temas: ["con-companero"], app: "La lámina solo da estas fichas de D, y dice que no tiene más 5." },
    { l: 29, j: "C", t: "Jugar con el compañero (4)", mano: "5-4 6-6 4-4 4-3 2-2 0-0", antes: "A 3-3 SPP, B 3-5, C 4-5@5 SPP, D 2-3@3, A 2-4@2, B 4-6 CPP", sol: "3-4@4", nota: "Repitiendo el 3 de su compañero. C tiene un juego muy malo", temas: ["con-companero", "repetir-companero"], app: "La lámina solo da seis fichas de C." },
  ];
  const SEAT = { A: "S", B: "E", C: "N", D: "O" };
  const norma = f => f.split("-").sort().join("-"), mano = t => t.split(" ").map(norma);
  /* «3-6@3 CPP larga» sobre las puntas de ahora */
  function jugada(t, ends) {
    const [f, marca, larga] = t.split(" "), [k, cast] = f.split("@"), a = norma(k).split("-").map(Number);
    const cabe = i => a.indexOf(ends[i]) >= 0 && (cast === undefined || ends[i] === +cast);
    const i = !ends ? null : cabe(1) ? 1 : 0;
    if (ends && !cabe(i)) throw new Error(t + " no cabe en " + ends);
    const j = { ficha: norma(k), lado: i === null ? null : i ? "D" : "I", pensada: marca || null, veredicto: null, comentario: "" };
    if (larga) j.larga = true;
    const fin = ends ? ends.slice() : a.slice();
    if (ends) fin[i] = a[0] === ends[i] ? a[1] : a[0];
    return { j: j, ends: fin };
  }
  return L.map(x => {
    let ends = null; const jugadas = [];
    const pon = (quien, r) => { ends = r.ends; jugadas.push(Object.assign({ n: jugadas.length + 1, jugador: SEAT[quien] }, r.j)); };
    (x.antes ? x.antes.split(", ") : []).forEach(t => {
      const q = t[0], resto = t.slice(2);
      if (resto === "pasa") jugadas.push({ n: jugadas.length + 1, jugador: SEAT[q], pase: true });
      else pon(q, jugada(resto, ends));
    });
    const tambien = x.tambien ? jugada(x.tambien, ends).j : null;
    pon(x.j, jugada(x.sol, ends));
    const manos = { S: null, E: null, N: null, O: null };
    Object.keys(x.manos || {}).forEach(q => { manos[SEAT[q]] = mano(x.manos[q]); });
    manos[SEAT[x.j]] = mano(x.mano);
    const id = "taller-practica-l" + String(x.l).padStart(2, "0") + "-" + x.j.toLowerCase();
    const ej = E.desdeJugada({ version: 1, id: null, titulo: "", manos: manos, salidor: "S", jugadas: jugadas, jugadores: {} }, jugadas.length, {
      id: id, titulo: "Taller " + x.l + " · " + x.t, origen: "taller",
      explicacion: [x.nota ? "Nota de la lámina: «" + x.nota + "»." : x.autor ? "" : "La lámina da la jugada, sin explicarla.",
        x.autor ? "Andy: «" + x.autor + "»" : "", x.app].filter(Boolean).join(" "),
      clasificacion: { origen: "taller", sistema: null, temas: (x.temas || []).map(t => "tema-" + t), informa: x.informa || [] },
    });
    ej.autor = "Andy";
    if (x.no) ej.descartadas = x.no;
    if (tambien) ej.solucion.tambien = [{ ficha: tambien.ficha, lado: tambien.lado }];
    ej.taller = { archivo: "Taller de dominó, Práctica", lamina: x.l, jugador: x.j };
    return ej;
  });
})();
/* Lamina 30, «Jugar cerrada»: las cuatro manos, sin pregunta. Para jugarla. */
const MANOS_TALLER = [{ id: "taller-practica-l30", titulo: "Taller 30 · Jugar cerrada", manos: [
  "3-3 3-2 4-5 5-2 0-5 1-6 2-2", "3-4 4-2 3-0 6-5 6-2 6-6 3-1", "4-4 2-0 4-0 4-6 2-1 4-1 1-0", "3-5 0-6 3-6 5-5 1-1 0-0 5-1",
].map(t => t.split(" ").map(f => f.split("-").sort().join("-"))) }];
if (typeof module !== "undefined" && module.exports) module.exports = { EJERCICIOS_TALLER, MANOS_TALLER };
