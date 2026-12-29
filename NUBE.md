# Guardar en la nube: propuesta

Decidido por Andy (28 de diciembre de 2026): **primero se termina el simulador**,
suelto, y después se une a DominoPro. No hay nada construido. Hoy todo se guarda
en el dispositivo, con copia de seguridad en un archivo (`copia.js`).

## Idea

- La app sigue funcionando sin cuenta y sin conexión. Leer nunca pide registro.
- Con cuenta, lo tuyo se copia a la nube y aparece en tus otros dispositivos.
- El dispositivo conserva su copia; al volver la conexión se envía lo pendiente.
- Cada app puede tener su dominio y abrirse desde otra, si la persona está
  autorizada. Quien no esté activo en DominoPro no sale en su búsqueda.
- Más adelante, suscripción a una, dos o las tres apps, según el paquete.
- Mientras tanto, el simulador no tendrá cuentas propias: serían dos listas de
  las mismas personas que habría que unir.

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

## Al unirlo (propuesta, sin aprobar)

La misma tecnología que DominoPro, Python y Postgres, que es también la del
dominó en línea. Hay que ver la lista exacta de cambios antes de tocar nada.

1. Una cuenta común, con un estado por app: activo o no. «Activo» y «pagó» van
   aparte: a algunos jugadores los inscribe un organizador.
2. Guardar partidas, ejercicios e intentos en esa cuenta, y subir lo que haya en
   cada dispositivo.
3. Publicar ejercicios y ver cómo los resolvieron otros. Comentarios.
4. Pasar de una app a otra sin volver a entrar.
