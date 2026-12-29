"use strict";
/* ================= COPIA DE SEGURIDAD =================
   Un archivo con lo guardado en este dispositivo: partidas, ejercicios propios
   y respuestas. Para no perderlo y para llevarlo a otro dispositivo.

   Abrir una copia SUMA: no borra ni pisa nada de lo que ya hay. Lo que es igual
   no se repite; si algo cambio en los dos sitios, se quedan las dos versiones.
   Puro, sin pantalla ni almacen: eso esta en ui.js. */
const Copia = (() => {
  const nodo = typeof module !== "undefined" && module.exports;
  const P = nodo ? require("./partida.js") : { validar };
  const E = nodo ? require("./ejercicios.js") : { validarEjercicio };
  const K = nodo ? require("./clasificacion.js") : { paraGuardar };
  const TIPO = "dominopro-copia", VERSION = 1, LISTAS = ["partidas", "ejercicios", "intentos", "notas"];
  const idBueno = id => typeof id === "string" && /^[\w-]{1,80}$/.test(id);
  const uno = (v, l) => (l.indexOf(v) >= 0 ? v : null);
  const texto = v => (typeof v === "string" ? v : "");
  const clon = x => JSON.parse(JSON.stringify(x));

  function crear(d) {
    const r = { tipo: TIPO, version: VERSION, fecha: d.fecha, autor: d.autor };
    LISTAS.forEach(k => { r[k] = d[k] || []; });
    return JSON.stringify(r);
  }

  /* Lo que se pinta sale de un archivo que pudo tocar cualquiera: los valores
     cerrados tienen que ser de los nuestros. */
  function marcas(j) {
    if ("pensada" in j) j.pensada = uno(j.pensada, ["SPP", "CPP"]);
    if ("veredicto" in j) j.veredicto = uno(j.veredicto, ["correcta", "dudosa", "error"]);
    if ("sistema" in j) j.sistema = uno(j.sistema, ["clasico", "moderno", "combinado", "ninguno"]);
    if ("larga" in j && j.larga !== true) delete j.larga;
    if ("comentario" in j) j.comentario = texto(j.comentario);
    return j;
  }
  function partidaLimpia(p) {
    p.titulo = texto(p.titulo); p.notas = texto(p.notas); if ("autor" in p) p.autor = texto(p.autor);
    p.etiquetas = (Array.isArray(p.etiquetas) ? p.etiquetas : []).filter(x => typeof x === "string");
    p.jugadas.forEach((j, i) => { j.n = i + 1; marcas(j); });
    return p;
  }
  function descarta(e) {
    const no = {};
    Object.keys(e.descartadas || {}).forEach(f => { if (/^[0-6]-[0-6]$/.test(f) && texto(e.descartadas[f])) no[f] = e.descartadas[f]; });
    if (Object.keys(no).length) e.descartadas = no; else delete e.descartadas;
  }
  const PRUEBA = {
    partidas(e) {
      if (!P.validar(e.partida).ok) return null;
      const p = partidaLimpia(e.partida); p.id = e.id;
      e.titulo = texto(e.titulo); e.fecha = texto(e.fecha); e.etiquetas = p.etiquetas; e.jugadas = p.jugadas.length;
      e.modo = texto(e.modo);
      return e;
    },
    ejercicios(e) {
      if (e.taller || !E.validarEjercicio(e).ok) return null;
      const u = e.partida.jugadas[e.n - 1];
      if (u.pase || u.ficha !== e.solucion.ficha) return null;
      partidaLimpia(e.partida); marcas(e.solucion);
      delete e.solucion.tambien;
      e.titulo = texto(e.titulo); e.explicacion = texto(e.explicacion);
      if ("autor" in e) e.autor = texto(e.autor);
      descarta(e);
      return e;
    },
    // lo anotado sobre los ejemplos del Taller
    notas(x) {
      const r = { id: x.id, clasificacion: K.paraGuardar(x.clasificacion), explicacion: texto(x.explicacion), descartadas: x.descartadas };
      descarta(r); r.descartadas = r.descartadas || {};
      return /^taller-/.test(x.id) ? r : null;
    },
    intentos(i) {
      const clave = c => c === null || /^[0-6]-[0-6]:([0-6]|salida)$/.test(c);
      const ficha = c => c === null || /^[0-6]-[0-6]$/.test(c);
      return typeof i.ejercicio_id === "string" && typeof i.autor_id === "string" && Number.isInteger(i.numero) &&
        clave(i.clave) && clave(i.recomendada) && ficha(i.ficha) && (i.segundos === null || typeof i.segundos === "number")
        ? marcas(i) : null;
    },
  };

  /* texto del archivo -> { copia, malos } o { error } */
  function leer(t) {
    let d = null;
    try { d = JSON.parse(t); } catch (e) { /* se dice abajo */ }
    if (!d || d.tipo !== TIPO) return { error: "Este archivo no es una copia del simulador." };
    if (d.version !== VERSION) return { error: "La copia es de una versión más nueva. Actualiza la app y prueba otra vez." };
    const copia = { autor: idBueno(d.autor) ? d.autor : null, fecha: texto(d.fecha) };
    let malos = 0;
    LISTAS.forEach(k => {
      copia[k] = [];
      (Array.isArray(d[k]) ? d[k] : []).forEach(x => {
        let r = null;
        try { r = x && idBueno(x.id) ? PRUEBA[k](x) : null; } catch (e) { r = null; }
        if (r) copia[k].push(r); else malos++;
      });
    });
    return { copia: copia, malos: malos };
  }

  /* igual aunque las claves vengan en otro orden */
  const orden = x => (Array.isArray(x) ? x.map(orden) : x && typeof x === "object"
    ? Object.keys(x).sort().reduce((r, k) => { r[k] = orden(x[k]); return r; }, {}) : x);
  const huella = x => JSON.stringify(orden(x));
  function resumen(t) {
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /* mio = { autor, partidas, ejercicios, intentos }. Devuelve las listas
     juntas y cuantos entraron. No cambia lo que recibe. */
  function juntar(mio, copia) {
    const r = { nuevos: {}, dobles: 0 };
    LISTAS.forEach(k => {
      const lista = (mio[k] || []).slice(), hay = new Map(lista.map(x => [x.id, x]));
      r.nuevos[k] = 0;
      copia[k].forEach(orig => {
        const x = clon(orig);
        // mis respuestas en el otro dispositivo son mias tambien en este
        if (k === "intentos" && copia.autor && x.autor_id === copia.autor) x.autor_id = mio.autor;
        const ya = hay.get(x.id);
        if (ya) {
          if (k === "intentos" || k === "notas") return;  // una respuesta no se edita; de una nota manda la de aqui
          // lo mio puede ser de antes de la limpieza: se compara limpio
          const limpio = PRUEBA[k](clon(ya));
          if (huella(limpio || ya) === huella(x)) return;
          x.id = x.id.slice(0, 60) + "-c" + resumen(huella(x));   // siempre el mismo: repetir la copia no duplica
          if (hay.has(x.id)) return;
          x.titulo = (x.titulo || "(sin título)") + " (de la copia)";
          if (k === "partidas") { x.partida.id = x.id; x.partida.titulo = x.titulo; }
          r.dobles++;
        }
        lista.push(x); hay.set(x.id, x); r.nuevos[k]++;
      });
      r[k] = lista;
    });
    return r;
  }
  return { TIPO, VERSION, crear, leer, juntar };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Copia;
