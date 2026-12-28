# Guardar en la nube: propuesta

Propuesta, sin aprobar y sin construir. Hoy todo se guarda en el dispositivo.

## Idea

- La app sigue funcionando sin cuenta y sin conexión. Leer nunca pide registro.
- Con cuenta, lo tuyo se copia a la nube y aparece en tus otros dispositivos.
- El dispositivo conserva su copia; al volver la conexión se envía lo pendiente.
- Las cuentas del simulador son independientes de DominoPro. Se podrán unir por
  el correo, cuando esté comprobado y la persona lo pida.

## Qué se guarda

| Hoy en el dispositivo | En la nube | Quién lo ve |
|---|---|---|
| `partidas_v1` | `partidas`: id, dueño, título, datos, visibilidad, fechas | privada, con enlace o pública |
| `ejercicios_v1` | `ejercicios`: lo mismo, más etiquetas | privado, con enlace o público |
| `intentos_v1` | `intentos`: id, ejercicio, autor, respuesta, pensada, segundos | su autor; de los demás, solo el recuento |
| `mesa_ajustes_v1` | `ajustes`: uno por persona | solo su dueño |
| no existe | `comentarios`: id, partida o ejercicio, autor, texto, fecha | quien vea la partida |
| `taller.js` | se queda en la app | todos |

`datos` es el mismo JSON que ya usa la app. Los ids no cambian, así que subir dos
veces lo mismo actualiza y no duplica (`migrar`, en `nube.js`).

## Reglas

- Si algo cambió en dos dispositivos, gana lo último y lo otro queda como copia.
- Borrar marca como borrado durante un tiempo, para poder deshacer.
- El correo no se muestra a nadie; se ve un nombre elegido.
- Cada persona puede descargar y borrar todo lo suyo.

## Dónde

- **A. Servicio propio del simulador** (recomendada): una base de datos aparte,
  con sus cuentas. No toca DominoPro y se puede cambiar después.
- **B. El servidor de DominoPro**: las cuentas serían las mismas desde el primer
  día, pero hay que modificarlo, y quien se registre para aprender aparecería
  en la búsqueda de jugadores.

## Pasos

1. Cuentas, y tus partidas, ejercicios e intentos en todos tus dispositivos.
2. Publicar ejercicios y ver cómo los resolvieron otros.
3. Comentarios.
4. Unir la cuenta con DominoPro.
