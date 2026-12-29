# Simulador didáctico de dominó por parejas

App para aprender a jugar dominó doble-6 en pareja: repartir y jugar una mano
sobre la mesa, analizarla, pedir una sugerencia con sus razones, guardar
partidas y convertir jugadas en ejercicios.

Es una app didáctica separada de DominoPro (torneos), parte del mismo
ecosistema y pensada para los mismos usuarios. Hoy funciona en local y sin
conexión, sin cuentas ni servidor: lo que guardas se queda en el dispositivo.
La nube con cuenta vendrá después.

Se publica con GitHub Pages desde `main`:
https://andywiesner-netizen.github.io/dominopro-simulator/

## Abrirla en local

HTML, CSS y JavaScript sin build ni dependencias. Basta un servidor estático:

```bash
python3 -m http.server 8080
```

Y abrir http://localhost:8080/. En Windows también vale `scripts/serve.ps1`.
Con `file://` no se registra el service worker, así que no hay modo sin conexión.

## Tests

Hace falta Node; no hay nada que instalar. Desde la raíz del repo, en bash:

```bash
for f in tests/*.test.js; do echo "== $f"; node "$f"; done
```

| Suite | Qué cubre |
|---|---|
| `analisis.test.js` | qué se deduce de lo jugado, los pases y las pensadas, contra las manos reales |
| `copia.test.js` | la copia de seguridad: ida y vuelta, sin duplicar ni pisar |
| `taller.test.js` | los ejemplos del Taller que trae la app |
| `clasificacion.test.js` | ejes, temas y filtros de la clasificación |
| `combinado.test.js` | lectura del sistema combinado |
| `creencia.test.js` | deducción del sistema que usa cada jugador |
| `intentos.test.js` | ejercicio en dos tiempos: respuesta guardada, opciones de la IA con su fuente, reparto de otros |
| `lectura-pensadas.test.js` | lectura de las pensadas (CPP/SPP) |
| `nube.test.js` | enlace para compartir partidas |
| `partida.test.js` | formato de partida, texto y validación |
| `pensada.test.js` | cálculo de la pensada de una jugada |
| `piloto-taller.test.js` | cinco láminas del Taller (`tests/piloto/casos-taller.json`): integridad y comparación con el motor |
| `sugerir-pensada.test.js` | pensada que acompaña a la sugerencia |
| `sugerir.test.js` | sugeridor contra los ejercicios del Taller |
| `tablero.test.js` | la mano en la mesa: jugadas legales, seguir por otro camino y colocación de la cadena |

`lectura-pensadas` y `sugerir` terminan siempre con código 0: hay que leer su
salida. En `lectura-pensadas` hay hoy una comprobación que sale como `FALLA`
(«cada nota lleva el sistema con el que se jugo»).

`piloto-taller` solo falla por integridad. Las diferencias entre el motor y el
Taller las lista al final, para arbitraje: no cuentan como error ni como acierto.

`tests/calibrar.js`, `tests/mecanismo.js` y `tests/torneo.js` no son pruebas:
miden y reportan. La interfaz no tiene tests.

## La mesa

La barra de arriba tiene la navegación (inicio, atrás, adelante, reproducir y
final; el contador abre el historial), la pensada de tu próxima jugada y los
paneles. Los paneles se cierran con ESC y se arrastran por el título.

- **Análisis**: se queda abierto mientras juegas o te mueves por la mano. «Qué se
  sabe» separa lo seguro (fichas y pases), lo probable y lo que dicen las
  pensadas; «Qué jugar» compara tus jugadas en repartos posibles, sin ver las
  manos. También dice quién está encabezado (tiene la séptima ficha de un
  palo que está en una punta) y qué cuenta su pensada. No cambia el sugeridor ni cómo juegan los otros tres.
- La pensada puede ser SPP, CPP o **Larga**. La larga se guarda como una CPP con
  `larga: true` («CPP larga» en texto): los sistemas la leen como CPP y el
  análisis añade lo que dice de más. Se puede quitar en «Mesa».
- **Marcas**: cuándo se ven CPP y SPP (siempre, hasta la siguiente jugada o
  nunca, para practicar la retención) y si se juega al ritmo de la pensada. Los
  tiempos están en `Tablero.RITMO`, en `tablero.js`.
- **Mesa**: reparto, quién sale, convenio de salida, sistema de cada jugador,
  estrella ★ de la IA que ve las cuatro manos, simulaciones y asistente en vivo.
- **Partidas**: guardar la partida o solo la jugada como ejercicio, y la
  biblioteca. Jugar desde una jugada anterior sigue por otro camino; si la
  partida estaba guardada, no cambia. «Copia de seguridad» guarda en un archivo
  las partidas, los ejercicios propios y las respuestas; abrirla en otro
  dispositivo suma, sin borrar nada. Los ajustes de «Mesa» no van en ella.

Los otros tres jugadores mueven con el sugeridor, solo con lo que cada uno sabe.

## Crear un ejercicio

En «Partidas» → «Guardar» hay dos maneras: guardar la última jugada, con su ficha
como respuesta, o «Crear un ejercicio desde aquí», que toma la mesa como está y
te deja elegir la respuesta. Esta vale también antes de la primera ficha.

## Clasificar, y decir por qué

En «Clasificar» se marca **por qué se juega así** (temas), **qué informa** al
compañero («Me gustan los 3», «No tengo más 2») y **por qué no las otras**
fichas. Sirve para tus ejercicios y para los del Taller; lo anotado sobre estos
se guarda aparte (`taller_notas_v1`) y va en la copia de seguridad.

El **cuadre informativo** se reconoce solo. Es el ejemplo de Andy: sale 3-3, el
segundo juega 3-5, el tercero 5-2 y el cuarto tiene el 2-3. Si cuadra al salidor
(a 3) le interesan los 5 de su compañero (CPP), o puede que los 5 y también los 3
(SPP); si cuadra a 2, no le interesan los 5. Lo explican «Análisis» y la jugada
en el historial. La app también juega con este criterio (Taller, Práctica,
láminas 22, 27 y 28): prefiere cuadrar a 3 si tiene tres o más 5, o el 5-5, o si
su compañero los jugó SPP, y a 2 si no. Pesa junto a los demás, no obliga. Y
escucha el cuadre de su compañero.

La app calcula sola la posición (1 a 4), la piedra que juega, la salida y el
tipo de mano (Taller, Teoría, láminas 3, 4 y 12). Todo se puede filtrar, también
quién lo puso y si la app jugaría lo mismo. La app **no cambia sus pesos sola**:
los ejercicios con su porqué son los casos con los que se corrige y se mide.

## Resolver un ejercicio

En **Ejercicios → Resolver** el alumno decide primero, sobre la misma mesa y sin
ver nada de la IA. Puede pedir la recomendación antes de responder, o contestar
«No sé». Al responder ve en la mesa la suya, la del autor y la de la IA; en «Por
qué» están las opciones de la IA con sus razones y la fuente de cada una: la
lámina del Taller, o «criterio de la app» si no hay lámina. No se puntúa ni se
adapta a ningún nivel.

Cada respuesta se guarda en el dispositivo (`intentos_v1`) como JSON plano, con
ids que no cambian y las etiquetas en una lista por parámetro, para poder
subirlas más adelante. «Cómo lo resolvieron otros» solo aparece si hay
respuestas de otras personas; hoy, sin nube, no las hay.

## Estructura

- `index.html`, `styles.css`, `mesa.css` — página y estilos; los de la mesa, la barra y el panel, en `mesa.css`.
- `engine.js` — reglas de la mesa, jugadas legales e IA que ve las cuatro manos.
- `conocimiento.js` — criterios del Taller: análisis de mano, salida, pensadas y sugeridor.
- `clasificacion.js` — ejes y temas con que se clasifican partidas y ejercicios.
- `partida.js` — la partida como JSON y como texto, y su validación.
- `ejercicios.js` — un ejercicio como partida recortada hasta una decisión.
- `intentos.js` — el ejercicio en dos tiempos: la respuesta del alumno y con qué se compara.
- `torneo.js` — partidas simuladas entre jugadores movidos por el sugeridor.
- `nube.js` — compartir una partida dentro del enlace; hoy sin servidor.
- `tablero.js` — la mano en la mesa como partida más cursor, el ritmo y la colocación de la cadena; sin pantalla.
- `analisis.js` — lo que se puede deducir desde un asiento y los repartos posibles; sin pantalla. `panel-analisis.js` lo muestra.
- `taller.js` — los ejemplos de la presentación de Práctica, como ejercicios.
- `copia.js` — la copia de seguridad en un archivo.
- `ui.js` — paneles, biblioteca, ejercicios y asistente en vivo.
- `reparto.js` — reparto a mano sobre la mesa.
- `mesa.js` — la mesa y su barra: jugar, navegar, reproducir y resolver ejercicios. Se carga el último y arranca la app.
- `sw.js` — service worker: guarda la app para usarla sin conexión.

Al añadir un archivo que cargue `index.html`, añádelo también a `ASSETS` en
`sw.js`. Al publicar cambios, sube allí la versión de caché (`domino-vN`).

Más detalle en `DEPLOY.md`, `INTEGRATION.md` y `scripts/README.md`.
