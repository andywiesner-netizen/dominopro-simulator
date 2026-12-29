"use strict";
/* ================= CLASIFICACION DE PARTIDAS Y EJERCICIOS =================
   Modulo PURO: sin DOM, sin estado propio. Es la UNICA fuente de los cuatro
   ejes. La interfaz, los filtros y las hojas impresas leen de aqui, de modo
   que anadir un tema sea tocar una linea de este fichero y nada mas.

   Ejes:
     momento     uno   en que parte de la mano ocurre
     temas       varios  que principios entrena
     sistema     uno   con que sistema de informacion se juega
     dificultad  uno   que hace falta para resolverlo
     informa     varios  que le dice la jugada al compañero, y de que numero
   Y aparte de los ejes: de donde sale (taller o partida propia) y, si es
   propia, de que partida y jugada; quien lo puso (item.autor, texto libre) y
   lo que se calcula solo (deducir): posicion, piedra, salida y tipo de mano. */

var _clasNode = (typeof window === "undefined" && typeof require !== "undefined");
var _analizar = _clasNode ? require("./conocimiento.js").analizarMano : null;

const MOMENTOS = [
  { id: "salida",    nombre: "Salida",          ayuda: "la mesa esta vacia" },
  { id: "primera",   nombre: "Primera vuelta",  ayuda: "las primeras cuatro jugadas" },
  { id: "medio",     nombre: "Medio juego",     ayuda: "la mano ya esta abierta" },
  { id: "cierre",    nombre: "Cierre",          ayuda: "quedan pocas fichas" },
];

/* Los temas salen de los principios del taller. Anadir uno es anadir una
   linea aqui: nada mas los escribe a mano. */
/* Los ids llevan el prefijo tema- a proposito: sin el, "tranca" chocaria con
   el tipo de final de ronda y el guardia de que nadie los escriba a mano se
   volveria inutil. */
const TEMAS = [
  { id: "tema-repetir-companero",  nombre: "Repetir al compañero" },
  { id: "tema-castigar-contrario", nombre: "Castigar al contrario" },
  { id: "tema-indicar",            nombre: "Indicar lo que se tiene" },
  { id: "tema-encima-debajo",      nombre: "Por encima / por debajo" },
  { id: "tema-facilidades",        nombre: "Facilidades al compañero" },
  { id: "tema-dificultades",       nombre: "Dificultades al contrario" },
  { id: "tema-tiempo",             nombre: "Tiempo de la jugada" },
  { id: "tema-irse-falla",         nombre: "Irse de la falla" },
  { id: "tema-llave",              nombre: "La llave" },
  { id: "tema-dejar-correr",       nombre: "Dejar correr" },
  { id: "tema-pegar-falla",        nombre: "Pegar con la falla" },
  { id: "tema-matar-doble",        nombre: "Matar el doble" },
  { id: "tema-proteccion",         nombre: "Protección" },
  { id: "tema-cuadres",            nombre: "Cuadres" },
  { id: "tema-tranca",            nombre: "La tranca" },
  { id: "tema-con-companero",      nombre: "Jugar con el compañero" },
  { id: "tema-cerrada",            nombre: "Jugar cerrada" },
  { id: "tema-lectura-pensada",    nombre: "Lectura de la pensada" },
  { id: "tema-tantera",            nombre: "Tantera" },
  // pedidos por Andy el 29 de diciembre de 2026, o sacados de sus razones
  { id: "tema-irse-cabeza",        nombre: "Irse de la cabeza" },
  { id: "tema-cuadre-informativo", nombre: "Cuadre informativo" },
  { id: "tema-pegar-su-piedra",    nombre: "Pegar a su piedra" },
  { id: "tema-soltar-doble",       nombre: "Soltar el doble" },
  { id: "tema-no-tapar",           nombre: "No tapar con mayoría" },
];

/* Lo que una jugada le dice al compañero. Se guarda con el numero: "gusta-3". */
const DICE = [
  { id: "gusta",    nombre: "Me gustan los" },
  { id: "no-gusta", nombre: "No me gustan los" },
  { id: "tengo",    nombre: "Tengo más" },
  { id: "no-tengo", nombre: "No tengo más" },
  { id: "doble",    nombre: "Solo me queda el doble de" },
];

/* ---- lo que se calcula: nadie lo escribe ---- */
const POSICION = [
  { id: "1", nombre: "1 (sale)" }, { id: "2", nombre: "2" }, { id: "3", nombre: "3" }, { id: "4", nombre: "4" },
];
const PIEDRA = [
  { id: "1", nombre: "Primera" }, { id: "2", nombre: "Segunda" }, { id: "3", nombre: "Tercera" }, { id: "4", nombre: "Cuarta o más" },
];
const SALIDA = [
  { id: "mixta",   nombre: "Ficha mixta" },
  { id: "pelo",    nombre: "Doble en pelo" },
  { id: "segunda", nombre: "Doble en segunda" },
  { id: "tercera", nombre: "Doble en tercera" },
  { id: "cuarta",  nombre: "Doble en cuarta" },
  { id: "quinta",  nombre: "Doble en quinta o más" },
  { id: "doble",   nombre: "Doble, sin ver su mano" },
];
const CALIDAD = ["Mala", "Regular", "Buena", "Poderosa", "Equilibrada"].map(n => ({ id: n.toLowerCase(), nombre: n }));
const CANTIDAD = [
  { id: "baja", nombre: "Baja (15 a 32)" }, { id: "media", nombre: "Media (33 a 49)" }, { id: "alta", nombre: "Alta (50 a 69)" },
];
const DEDUCIDOS = ["posicion", "piedra", "salida", "calidad", "cantidad"];

const SISTEMAS_CLAS = [
  { id: "ninguno",   nombre: "Ninguno" },
  { id: "clasico",   nombre: "Clásico" },
  { id: "moderno",   nombre: "Moderno" },
  { id: "combinado", nombre: "Combinado" },
];

const DIFICULTADES = [
  { id: "basico",    nombre: "Básico",   ayuda: "un solo principio decide" },
  { id: "medio",     nombre: "Medio",     ayuda: "hay que leer información" },
  { id: "avanzado",  nombre: "Avanzado",  ayuda: "dos principios compiten" },
];

const ORIGENES = [
  { id: "taller",  nombre: "Del taller" },
  { id: "propia",  nombre: "De una partida propia" },
];

const EJES = { momento: MOMENTOS, tema: TEMAS, sistema: SISTEMAS_CLAS,
               dificultad: DIFICULTADES, origen: ORIGENES, informa: DICE,
               posicion: POSICION, piedra: PIEDRA, salida: SALIDA, calidad: CALIDAD, cantidad: CANTIDAD,
               app: [{ id: "si", nombre: "Juega lo mismo" }, { id: "no", nombre: "Juega otra" }] };

/* "gusta-3" -> "Me gustan los 3" */
const partesInforma = x => /^(.+)-([0-6])$/.exec(String(x));
function nombreInforma(x) {
  const m = partesInforma(x), n = m && nombreDe("informa", m[1]);
  return n ? n + " " + m[2] : null;
}
const quienLoPuso = item => String((item && (item.autor || (item.partida || {}).autor)) || "").trim();

/* item = ejercicio, partida o entrada de la biblioteca. En una partida se mira
   la mano de Sur. La salida con doble de otro jugador se queda en «doble»: decir
   como lo tenia acompañado contaria su mano a quien va a resolver. */
function deducir(item) {
  const p = (item && item.partida) || item || {}, asi = "SENO", J = (item && item.jugador) || "S", n = (item && item.n) || null;
  const jug = p.jugadas || [], r = { posicion: [], piedra: [], salida: [], calidad: [], cantidad: [] };
  if (asi.indexOf(p.salidor) >= 0) r.posicion.push(String((asi.indexOf(J) - asi.indexOf(p.salidor) + 4) % 4 + 1));
  if (n) r.piedra.push(String(Math.min(4, jug.slice(0, n - 1).filter(j => j.jugador === J && !j.pase).length + 1)));
  const mano = q => { const m = (p.manos || {})[q]; return Array.isArray(m) && m.length === 7 ? m : null; };
  const f = jug[0] && !jug[0].pase && /^([0-6])-([0-6])$/.exec(jug[0].ficha);
  if (f && f[1] !== f[2]) r.salida.push("mixta");
  else if (f) {
    const m = !n || p.salidor === J ? mano(p.salidor) : null;
    r.salida.push(!m ? "doble" : ["pelo", "segunda", "tercera", "cuarta", "quinta"][Math.min(5, Math.max(1, m.filter(k => k.indexOf(f[1]) >= 0).length)) - 1]);
  }
  const analiza = _analizar || (typeof analizarMano === "function" ? analizarMano : null);
  const a = mano(J) && analiza ? analiza(mano(J)) : null;
  if (a) {
    r.calidad = a.etiquetas.filter(x => x !== "Equilibrada").map(x => x.toLowerCase());
    // Andy: sin fallas y sin mucha fuerza en ningun palo, maximo 3 de un palo
    if (!a.fallas.n && a.porPalo.every(x => x.n <= 3)) r.calidad.push("equilibrada");
    r.cantidad = [String(a.categoria).toLowerCase()].filter(x => esValido("cantidad", x));
  }
  return r;
}
const _deducido = new WeakMap();
function deducidoDe(item) {
  if (!item || typeof item !== "object") return deducir(null);
  if (!_deducido.has(item)) _deducido.set(item, deducir(item));
  return _deducido.get(item);
}

/* ---------- consultas ---------- */
const idsDe = lista => lista.map(x => x.id);
function nombreDe(eje, id) {
  const l = EJES[eje] || [];
  const x = l.find(y => y.id === id);
  return x ? x.nombre : null;
}
const esValido = (eje, id) => !!nombreDe(eje, id);
function nombresTemas(ids) {
  return (ids || []).map(id => nombreDe("tema", id)).filter(Boolean);
}

/* ---------- la clasificacion de una jugada, ejercicio o partida ----------
   Siempre la misma forma, venga de donde venga. Un valor que no este en las
   listas se descarta: asi nadie cuela un tema escrito a mano. */
function normalizarClas(c) {
  const o = c || {};
  const temas = (Array.isArray(o.temas) ? o.temas : [])
    .filter(t => esValido("tema", t))
    .filter((t, i, a) => a.indexOf(t) === i);
  return {
    momento:    esValido("momento", o.momento) ? o.momento : null,
    temas:      temas,
    sistema:    esValido("sistema", o.sistema) ? o.sistema : null,
    dificultad: esValido("dificultad", o.dificultad) ? o.dificultad : null,
    origen:     esValido("origen", o.origen) ? o.origen : null,
    informa:    (Array.isArray(o.informa) ? o.informa : []).filter((x, i, a) => nombreInforma(x) && a.indexOf(x) === i),
  };
}
// true si no dice nada: asi no se guardan clasificaciones vacias
function clasVacia(c) {
  const n = normalizarClas(c);
  return !n.momento && !n.temas.length && !n.sistema && !n.dificultad && !n.origen && !n.informa.length;
}
/* Devuelve la clasificacion lista para guardar, o null si no dice nada.
   Guardar {momento:null, temas:[]} seria ensuciar el formato. */
function paraGuardar(c) {
  if (clasVacia(c)) return null;
  const n = normalizarClas(c);
  const r = {};
  if (n.momento) r.momento = n.momento;
  if (n.temas.length) r.temas = n.temas;
  if (n.sistema) r.sistema = n.sistema;
  if (n.dificultad) r.dificultad = n.dificultad;
  if (n.origen) r.origen = n.origen;
  if (n.informa.length) r.informa = n.informa;
  return r;
}
function erroresClas(c) {
  const o = c || {}, err = [];
  if (o.momento && !esValido("momento", o.momento)) err.push("momento desconocido: " + o.momento);
  (Array.isArray(o.temas) ? o.temas : []).forEach(t => {
    if (!esValido("tema", t)) err.push("tema desconocido: " + t);
  });
  if (o.sistema && !esValido("sistema", o.sistema)) err.push("sistema desconocido: " + o.sistema);
  if (o.dificultad && !esValido("dificultad", o.dificultad)) err.push("dificultad desconocida: " + o.dificultad);
  if (o.origen && !esValido("origen", o.origen)) err.push("origen desconocido: " + o.origen);
  (Array.isArray(o.informa) ? o.informa : []).forEach(x => { if (!nombreInforma(x)) err.push("informa desconocido: " + x); });
  return err;
}

/* ---------- lo que se puede deducir ----------
   Se sugiere, no se impone: quien anota puede cambiarlo. */
function momentoSugerido(nJugada, fichasEnMano) {
  if (!nJugada || nJugada <= 1) return "salida";
  if (nJugada <= 4) return "primera";
  if (fichasEnMano !== undefined && fichasEnMano !== null && fichasEnMano <= 3) return "cierre";
  return nJugada >= 17 ? "cierre" : "medio";
}

/* Un cuadre informativo (cuadreInformativo, en conocimiento.js) ya dice su tema
   y lo que informa. */
function clasDeCuadre(c, pensada) {
  if (!c) return {};
  return { temas: ["tema-cuadre-informativo"],
           informa: !c.alSalidor ? ["no-gusta-" + c.palo] : ["gusta-" + c.palo].concat(pensada === "SPP" ? ["gusta-" + c.a] : []) };
}

/* ---------- filtros ----------
   filtros = {momento, temas:[], sistema, dificultad, origen, texto}
   Un eje vacio no filtra. Los temas son conjuncion: pide TODOS los marcados,
   que es lo util para armar una hoja de un tema concreto. */
function pasa(item, filtros) {
  const f = filtros || {};
  const c = normalizarClas((item && item.clasificacion) || item);
  if (f.momento && c.momento !== f.momento) return false;
  if (f.sistema && c.sistema !== f.sistema) return false;
  if (f.dificultad && c.dificultad !== f.dificultad) return false;
  if (f.origen && c.origen !== f.origen) return false;
  if (Array.isArray(f.temas) && f.temas.length &&
      !f.temas.every(t => c.temas.indexOf(t) >= 0)) return false;
  if (f.informa && !c.informa.some(x => partesInforma(x)[1] === f.informa)) return false;
  if (f.autor && quienLoPuso(item) !== f.autor) return false;
  if (f.app && (item || {}).app !== f.app) return false;
  if (DEDUCIDOS.some(k => f[k])) {
    const d = deducidoDe(item);
    if (DEDUCIDOS.some(k => f[k] && d[k].indexOf(f[k]) < 0)) return false;
  }
  if (f.texto) {
    const t = String(f.texto).toLowerCase();
    const donde = [(item && item.titulo) || "", (item && item.enunciado) || "",
                   (item && item.explicacion) || ""].join(" ").toLowerCase();
    if (donde.indexOf(t) < 0) return false;
  }
  return true;
}
function filtrar(lista, filtros) {
  return (lista || []).filter(x => pasa(x, filtros));
}
// cuantos quedarian por cada valor de un eje, con el resto de filtros puestos
function cuenta(lista, filtros, eje) {
  const r = {};
  (EJES[eje] || []).forEach(v => {
    const f = Object.assign({}, filtros);
    if (eje === "tema") f.temas = ((filtros || {}).temas || []).concat([v.id]);
    else f[eje] = v.id;
    r[v.id] = filtrar(lista, f).length;
  });
  return r;
}
const hayFiltro = f => !!(f && (f.momento || f.sistema || f.dificultad || f.origen ||
                                (f.temas && f.temas.length) || f.texto || f.informa || f.autor || f.app ||
                                DEDUCIDOS.some(k => f[k])));

/* ---------- texto, para el formato de partida ----------
   "medio | clasico | medio juego" seria ilegible; se escriben los ids, que son
   estables, y la interfaz pone los nombres. */
function clasATexto(c) {
  const n = paraGuardar(c);
  if (!n) return "";
  const p = [];
  if (n.momento) p.push("momento " + n.momento);
  if (n.temas && n.temas.length) p.push("temas " + n.temas.join(","));
  if (n.sistema) p.push("sistema " + n.sistema);
  if (n.dificultad) p.push("dificultad " + n.dificultad);
  if (n.origen) p.push("origen " + n.origen);
  if (n.informa) p.push("informa " + n.informa.join(","));
  return p.join(" · ");
}
function clasDesdeTexto(txt) {
  const c = {};
  String(txt || "").split(/\s*[·|]\s*/).forEach(tr => {
    const q = tr.trim().split(/\s+/);
    if (q.length < 2) return;
    const clave = q[0].toLowerCase(), val = q.slice(1).join(" ");
    if (clave === "informa") c.informa = val.split(",").map(x => x.trim()).filter(Boolean);
    else if (clave === "temas") c.temas = val.split(",").map(x => x.trim()).filter(Boolean);
    else if (["momento", "sistema", "dificultad", "origen"].indexOf(clave) >= 0) c[clave] = val.toLowerCase();
  });
  return paraGuardar(c);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DICE, DEDUCIDOS, nombreInforma, quienLoPuso, deducir, MOMENTOS, TEMAS, SISTEMAS_CLAS, DIFICULTADES, ORIGENES, EJES,
                     idsDe, nombreDe, esValido, nombresTemas,
                     normalizarClas, clasVacia, paraGuardar, erroresClas, momentoSugerido, clasDeCuadre,
                     pasa, filtrar, cuenta, hayFiltro, clasATexto, clasDesdeTexto };
}
