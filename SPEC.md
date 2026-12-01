# La Loba — Especificación

Juego de cartas La Loba, web y en línea en tiempo real. Las reglas están en [REGLAS.md](REGLAS.md).

## Producto

### Entrar a jugar
- Sin cuentas: solo **nombre** y el **link o código** de la mesa.
- Flujo de la mesa:
  1. El creador recibe un link y un código.
  2. Los demás entran y se sientan **en el orden en que llegan**.
  3. Con 2 a 6 jugadores, el creador aprieta **"Arrancar"**.
- **Reconexión**: con el mismo link, el jugador vuelve a su lugar, identificado por un token guardado en el navegador.

### Turnos
- **60 segundos** por turno. Si se acaba el tiempo, el servidor roba y tira la carta robada por el jugador.
- El jugador desconectado sigue en la mesa y sus turnos se resuelven solos con el tiempo límite.

### La mesa (solo computadora)
- **Disposición**:
  - Tu mano abajo.
  - Los demás jugadores alrededor de una mesa ovalada, hasta 6.
  - El mazo y el pozo en el centro.
  - Las jugadas que bajó cada uno, frente a su lugar.
- **Todo tiene que verse claramente**: de quién es el turno, cuánto tiempo le queda y cuántas cartas tiene cada uno.
- **Mouse**:
  - **Ordenar la mano**: arrastrando, o con botones para ordenar por palo o por número.
  - **Bajar**: clic en las cartas y después el botón "Bajar".
  - **Sopar**: arrastrar la carta (o las cartas) sobre una jugada de la mesa.
  - **Mover un joker libre**: arrastrándolo dentro de su escalera.
- **Planilla**: siempre a mano, dibujada como la hoja de papel, con los puntos de cada mano y el total.
- **Fin de la partida**: pantalla con el ganador y botón **"Revancha"** con la misma gente.

### Animaciones (v1)
- Repartir: las cartas vuelan del mazo a cada lugar.
- Robar, tirar al pozo, bajar una jugada.
- Sopar en una pata: la carta toca la pata y sigue al pozo.
- Sopar en una escalera: las cartas se suman en la punta.
- El joker se corre de lugar.
- **El corte**: ritual con festejo si sale exacto.
- **Tapar**: la carta se da vuelta y suena un aullido.
- Eliminación cuando alguien llega a 100.

### Sonido
- **Música de fondo**: guitarra criolla y bombo legüero en 6/8 (zamba-chacarera en La menor), generada en el navegador con Web Audio. No hay archivos de audio, así que no hay licencias que cuidar.
- **Efectos**, también sintetizados:
  - el juego: mezclar, cortar, repartir, robar, bajar, sopar, tirar, pasar sin tirar, y el aullido al tapar;
  - festejos: el del corte justo, quedar afuera y ganar la partida;
  - avisos: cuando te toca, y el tic del reloj en tus últimos 10 segundos.
- Volumen de música y de efectos por separado, con botón para silenciar (parlantito arriba a la derecha, se guarda en el navegador).
- El sonido arranca con el primer clic o tecla, como exigen los navegadores.

### Reacciones
- "¡Uh!", "¡Qué suerte!", "¡Dale que va!", "¡Te cerré!", un mate (con el sorbo del final) y un aullido.
- Cada una con su sonido. No hay chat de texto ni de voz.

### Arte
- Estilo 2D de pueblo, de noche, hecho a mano: casas bajas, iglesia, banderines, farol, mate.
- La v1 se dibuja por código con rough.js, como la portada. Más adelante se puede reemplazar por dibujos escaneados.
- Portada de referencia: https://claude.ai/artifact/3KZfDTW6Mrxe9V8xGirqTp (privada).

## Arquitectura

```
la-loba/
  server/     Go: motor de reglas, salas, WebSockets, sirve web/dist
  web/        React + TypeScript + Vite + Motion
  REGLAS.md
  SPEC.md
```

### Servidor (Go)
- **El servidor es la autoridad**: valida cada jugada y el cliente solo dibuja y manda intenciones.
- **WebSockets** con `github.com/coder/websocket`.
- **Salas en memoria**: un `map[código]*Mesa` y una goroutine por mesa que procesa las acciones en orden, sin locks repartidos.
- **Motor de reglas** en un paquete puro (`server/game`), sin red, con tests de tabla para cada regla de REGLAS.md.
- **Azar**: un RNG por mano con semilla registrada, para poder reproducir partidas en los tests.
- **Manos ocultas**: cada jugador recibe su mano completa y de los demás solo la cantidad de cartas.
- En producción sirve el build de `web/` como archivos estáticos: un solo servicio y un solo dominio.

### Cliente (React)
- **Estado** recibido por WebSocket: el servidor manda el estado completo de la mesa más **eventos** para animar (por ejemplo `carta_robada` o `sope_pata`).
- **Animación**: el cliente encola los eventos y los anima en orden con Motion. Al terminar, muestra el estado final.
- **Escena**: las cartas son componentes HTML y SVG. Fondo y adornos en canvas con rough.js.

### Protocolo

Los tipos se definen en Go y se generan en TypeScript con `tygo`.

| Del cliente al servidor | Datos |
|---|---|
| `crear_mesa` | nombre |
| `unirse` | código, nombre, token? |
| `arrancar` | — |
| `cortar` | posición elegida (0–1) |
| `robar_mazo` | — |
| `levantar_pozo` | jugada o sope que usa esa carta (atómico) |
| `bajar` | cartas, con la posición de cada joker |
| `sopar` | id de la jugada, cartas, posición de los jokers |
| `mover_joker` | id de la jugada, nueva posición |
| `descartar` | carta |
| `pasar_sin_tirar` | regla especial de tapar |
| `reaccion` | tipo |
| `revancha` | — |

| Del servidor al cliente | Datos |
|---|---|
| `estado` | estado público de la mesa más tu mano |
| `evento` | lo que pasó, para animar |
| `error` | jugada rechazada, con el motivo en castellano |

### Decisiones de implementación de las reglas
- **Levantar del pozo** es una acción atómica: se manda junto con la jugada o el sope que usa esa carta. Si no es válida, se rechaza entera.
- **Pasar sin tirar** solo se permite si toda la mano se puede bajar o sopar completa y quedaría sin carta para tapar.
- **Corte online**: el jugador elige un punto del mazo y el servidor le suma un margen al azar de ±8 cartas. El corte exacto queda en alrededor del 3–6% de las manos. El valor es ajustable.
- **Mazo agotado**: se mezcla el pozo, menos la carta de arriba, y pasa a ser el mazo.

## Deploy
- **Railway**: un servicio con un Dockerfile multi-stage. Primero compila `web/` con Node, después el binario de Go, y la imagen final es chica.
- El healthcheck es `/healthz`.
- Si se reinicia el servidor, se pierden las partidas en curso. Persistir en Postgres queda para más adelante.

## Plan de trabajo

| # | Hito | Listo cuando |
|---|---|---|
| 0 | Esqueleto del repo: Go, Vite, tygo, Dockerfile, deploy "hola" en Railway | La URL de Railway muestra la portada |
| 1 | Motor de reglas en Go con tests | Todos los casos de REGLAS.md pasan como tests |
| 2 | Salas y WebSockets: crear, unirse, turnos, 60 s, reconexión | Dos navegadores juegan una mano completa (sin arte) |
| 3 | Mesa en React: layout, mano, bajar, sopar, pozo, planilla | Se juega una partida entera con el mouse |
| 4 | Arte rough.js y animaciones de la lista | Cada acción tiene su animación |
| 5 | Sonido, música y reacciones | Volúmenes separados funcionando |
| 6 | Prueba con la familia y ajustes | Una partida de 4 o más sin errores |
