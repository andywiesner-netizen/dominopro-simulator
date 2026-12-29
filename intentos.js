"use strict";
/* ================= EL EJERCICIO EN DOS TIEMPOS =================
   Modulo PURO: sin DOM, sin red, sin estado propio.

   Primero responde el alumno; despues se compara. No hay acierto ni error: se
   enseña que diria la IA, con sus razones y de donde sale cada una. Son
   principios, no dogmas ni leyes (Teoria, lamina 10).

   EL INTENTO es lo que se guarda, y esta pensado para subirse mañana sin
   traducirlo: JSON plano, con ids que no cambian y que no dependen del
   dispositivo ni del orden. Las etiquetas van aparte, una lista por parametro;
   son abiertas: un parametro nuevo viaja sin tocar este fichero. */
const Intentos = (function () {
  const nodo = (typeof window === "undefined" && typeof require !== "undefined");
  const C = nodo ? require("./conocimiento.js")
    : { sugerirJugada, analizarMano, asesorSalida, pensadaSugerida, configJugador, convenioSalida };
  const P = nodo ? require("./partida.js") : { estadoPara };
  const E = nodo ? require("./ejercicios.js") : { posicionEjercicio };

  const VERSION = 1;
  const ASI = ["S", "E", "N", "O"];
  const POSICIONES = ["salidor", "segundo", "tercero", "cuarto"];
  const norm = f => String(f).split("-").map(Number).sort((a, b) => a - b).join("-");

  /* ---------- las jugadas posibles ----------
     clave = ficha + numero que castiga. No lleva la punta: con las dos puntas
     iguales, izquierda y derecha son la misma jugada. */
  const clave = (ficha, castiga) =>
    norm(ficha) + ":" + (castiga === null || castiga === undefined ? "salida" : castiga);

  function jugadasPosibles(mano, ends) {
    const r = [];
    (mano || []).forEach(f => {
      const k = norm(f), t = k.split("-").map(Number);
      if (!ends) { r.push({ clave: clave(k, null), ficha: k, lado: null, castiga: null, genera: null }); return; }
      ["I", "D"].forEach((lado, i) => {
        const castiga = ends[i];
        if (t[0] !== castiga && t[1] !== castiga) return;
        const c = clave(k, castiga);
        if (r.some(x => x.clave === c)) return;
        r.push({ clave: c, ficha: k, lado: lado, castiga: castiga, genera: t[0] === castiga ? t[1] : t[0] });
      });
    });
    return r;
  }

  /* ---------- de donde sale cada razon ----------
     Solo se atribuye al Taller lo que esta escrito en sus laminas, con sus
     palabras. Lo demas es criterio de la app, y se dice. */
  const PRINCIPIOS = {
    1: "Tiempo de la jugada",
    2: "Repetir los palos iniciados por el compañero",
    3: "Castigar los palos iniciados por el contrario",
    4: "Indicar lo que se tiene",
    5: "Castigar por encima de la salida del contrario",
    6: "Iniciar palos por encima de la salida del contrario",
    7: "Castigar por debajo de la salida del compañero",
    8: "Iniciar palos por debajo de la salida del compañero",
    9: "Crear facilidades al compañero",
    10: "Crear dificultades al contrario",
  };
  const deLaApp = { origen: "app", texto: "Criterio de la app, sin lámina del Taller" };
  function fuenteDe(razon) {
    const p = String((razon && razon.principio) || "");
    const nums = (p.match(/P(\d+)/g) || []).map(x => +x.slice(1)).filter(n => PRINCIPIOS[n]);
    if (nums.length)
      return { origen: "taller", texto: "Taller, Teoría, lámina 10: " +
        nums.map(n => "principio " + n + ", «" + PRINCIPIOS[n] + "»").join("; ") };
    if (p === "pensada")
      return { origen: "taller", texto: "Taller, Teoría, lámina 11: «Sistemas de información»" };
    if (p === "cuadre") return { origen: "taller", texto: "Taller, Práctica, lámina 27: «cuadrando al salidor (indicando que le gustan los 5)», y criterio de Andy" };
    // "falla" lo usa el sugeridor para dos cosas; solo una es la del Taller
    if (p === "falla" && /^se va de la falla/.test(razon.texto || ""))
      return { origen: "taller", texto: "Taller, Teoría, lámina 12: «Irse de la falla»" };
    /* "salida" tampoco: el asesor junta en un texto varias reglas suyas, y no
       distingue cuales tienen lamina detras. */
    return deLaApp;
  }
  const conFuente = r => ({ texto: r.texto, principio: r.principio, peso: r.peso, fuente: fuenteDe(r) });

  /* Con que pensada iria esa jugada. Un combinado puede informar en moderno o
     en clasico: se dan las dos lecturas en vez de elegir por el. */
  function pensadasDe(estado, jugada) {
    const sis = C.configJugador((estado.sistemas || {})[estado.yo]).sistema;
    // en la salida manda el convenio; si es "fuerza o calidad", van las dos
    if (jugada.castiga === null) {
      const conv = C.convenioSalida(estado.convenio, null), a = C.asesorSalida(estado.miMano);
      const dos = conv === "fuerza-o-calidad";
      return (dos ? ["fuerza", "calidad"] : [conv])
        // por fuerza el motor calcula la marca para la ficha del asesor, no para otra
        .filter(c => c !== "fuerza" || (a && norm(a.ficha) === jugada.ficha))
        .map(c => {
          const p = C.pensadaSugerida(Object.assign({}, estado, { convenio: c }), jugada, estado.secuencia);
          return p && { sistema: null, convencion: dos ? c : null, marca: p.marca, texto: p.texto };
        }).filter(Boolean);
    }
    const cuales = sis === "combinado" ? ["moderno", "clasico"] : [sis];
    const r = cuales.map(s => {
      const p = C.pensadaSugerida(Object.assign({}, estado, {
        sistemas: Object.assign({}, estado.sistemas, { [estado.yo]: s }) }), jugada, estado.secuencia);
      return p && { sistema: s, marca: p.marca, texto: p.texto };
    }).filter(Boolean);
    // el doble dice lo mismo en los dos: una sola linea
    return r.length === 2 && r[0].texto === r[1].texto
      ? [Object.assign({}, r[0], { sistema: null })] : r;
  }

  /* ---------- lo que diria la IA ----------
     Solo con lo que sabe quien resuelve (sugerirJugada). null si no se conoce
     su mano. En la salida no hay puntos: van la que da el asesor y las
     otras que contempla. */
  function opcionesIA(ej) {
    const estado = P.estadoPara(ej.partida, ej.n - 1, ej.jugador);
    if (!estado) return null;
    const s = C.sugerirJugada(estado);
    if (!s) return null;
    const legales = jugadasPosibles(estado.miMano, estado.ends);
    const monta = (o, razones, contras) => {
      const castiga = !estado.ends ? null : estado.ends[o.punta === "D" ? 1 : 0];
      const j = legales.find(x => x.clave === clave(o.ficha, castiga));
      return Object.assign({}, j, { puntos: o.puntos === undefined ? null : o.puntos,
        // peso 0 es un "podria, pero": no empuja a favor. null = sin puntuar
        razones: razones.filter(r => r.peso === null || r.peso > 0).map(conFuente),
        contras: contras.concat(razones.filter(r => r.peso !== null && r.peso <= 0)).map(conFuente),
        pensadas: pensadasDe(estado, j) });
    };
    const otras = estado.ends ? s.alternativas || []
      : (C.asesorSalida(estado.miMano).alternativas || []).map(a =>
          ({ ficha: a.ficha, razones: [{ peso: null, principio: "salida", texto: a.nota }] }));
    const opciones = [monta(s.recomendada, s.razones, s.contras || [])]
      .concat(otras.map(a => monta(a, a.razones || [], [])))
      // el asesor de salida puede nombrar la misma ficha por dos motivos
      .filter((o, i, l) => l.findIndex(x => x.clave === o.clave) === i);
    return { recomendada: opciones[0].clave, opciones: opciones, confianza: s.confianza,
             desempate: s.desempate ? s.desempate.texto : null,
             aviso: (s.pensada && s.pensada.aviso) || null, legales: legales };
  }

  /* ---------- etiquetas ----------
     Una lista por parametro. Se deduce lo que consta y manda lo que traiga el
     ejercicio en ej.etiquetas, con los parametros que quiera. "Equilibrada" no
     se escribe: el motor aun no aplica la definicion de Andy. */
  function etiquetasDe(ej) {
    const c = ej.clasificacion || {};
    const lista = v => (v === undefined || v === null || v === "" ? [] : [].concat(v));
    const mano = ((ej.partida || {}).manos || {})[ej.jugador];
    const a = Array.isArray(mano) && mano.length === 7 ? C.analizarMano(mano) : null;
    const r = {
      momento: lista(c.momento), tema: lista(c.temas), sistema: lista(c.sistema),
      dificultad: lista(c.dificultad), origen: lista(c.origen),
      posicion: [POSICIONES[(ASI.indexOf(ej.jugador) - ASI.indexOf(ej.partida.salidor) + 4) % 4]],
      cantidad_mano: a ? [a.categoria.toLowerCase()] : [],
      calidad_mano: a ? a.etiquetas.filter(x => x !== "Equilibrada").map(x => x.toLowerCase()) : [],
    };
    Object.keys(ej.etiquetas || {}).forEach(k => { r[k] = lista(ej.etiquetas[k]); });
    return r;
  }

  /* ---------- el intento ----------
     d = { id, autor_id, fecha, numero, clave, pensada, pidio_recomendacion,
           recomendada, segundos }. Sin clave = «No sé, muéstrame». */
  function crear(ej, d) {
    const pos = E.posicionEjercicio(ej);
    const j = d.clave ? jugadasPosibles(pos.manos[ej.jugador], pos.ends).find(x => x.clave === d.clave) : null;
    if (d.clave && !j) return null;                       // no es una jugada posible
    const i = {
      version: VERSION,
      id: d.id,
      ejercicio_id: ej.id,
      autor_id: d.autor_id,
      fecha: d.fecha,
      numero: d.numero || 1,                              // 1 = la primera vez que lo resuelve
      respuesta: j ? "jugada" : "no-se",
      clave: j ? j.clave : null,
      ficha: j ? j.ficha : null,
      lado: j ? j.lado : null,
      castiga: j ? j.castiga : null,
      genera: j ? j.genera : null,
      pensada: j && (d.pensada === "CPP" || d.pensada === "SPP") ? d.pensada : null,
      pidio_recomendacion: !!d.pidio_recomendacion,
      recomendada: d.recomendada || null,                 // lo que decia la IA ese dia
      segundos: d.segundos === undefined ? null : d.segundos,
      etiquetas: etiquetasDe(ej),
    };
    if (i.pensada === "CPP" && d.larga) i.larga = true;
    return i;
  }

  /* ---------- como lo resolvieron otros ----------
     Cuenta la PRIMERA respuesta de cada persona, sin la propia. null si no hay
     ninguna: hoy, sin nube, siempre. No se inventa ni se rellena. */
  function repartoDeOtros(intentos, ejercicioId, autorId) {
    const primero = {};
    (intentos || []).filter(i => i && i.ejercicio_id === ejercicioId && i.autor_id && i.autor_id !== autorId)
      .forEach(i => { const p = primero[i.autor_id]; if (!p || i.numero < p.numero) primero[i.autor_id] = i; });
    const l = Object.keys(primero).map(k => primero[k]);
    if (!l.length) return null;
    const n = {};
    l.forEach(i => { if (i.clave) n[i.clave] = (n[i.clave] || 0) + 1; });
    return { total: l.length, no_se: l.filter(i => !i.clave).length,
             jugadas: Object.keys(n).map(k => ({ clave: k, ficha: k.split(":")[0], n: n[k] }))
               .sort((a, b) => b.n - a.n || (a.clave < b.clave ? -1 : 1)) };
  }

  /* La mesa como esta puesta, de izquierda a derecha. La secuencia viene en
     orden de juego: lo jugado por la izquierda va delante. */
  function enOrdenDeMesa(secuencia) {
    return (secuencia || []).reduce((l, s) => (s.punta === "I" ? [s].concat(l) : l.concat([s])), []);
  }

  return { VERSION, PRINCIPIOS, clave, jugadasPosibles, fuenteDe, opcionesIA, etiquetasDe,
           crear, repartoDeOtros, enOrdenDeMesa };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Intentos;
