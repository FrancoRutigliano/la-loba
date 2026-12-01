# La Loba

El juego de cartas del pueblo, web y en línea en tiempo real.

- [REGLAS.md](REGLAS.md): cómo se juega. Es la fuente de verdad del motor.
- [SPEC.md](SPEC.md): producto, arquitectura y plan de trabajo.

## Estructura

- `server/`: Go. Sirve la web, y desde el Hito 2 maneja las mesas por WebSocket.
- `web/`: React + TypeScript + Vite + Motion. La escena se dibuja con rough.js.

## Desarrollo

Requisitos: Go 1.26 y Node 24.

```bash
cd web && npm install
```

```bash
make dev
```

Abrí http://localhost:5173. Vite le pasa `/ws` y `/healthz` al servidor de Go en :8080.

```bash
make test
```

Si cambiás `server/protocol`, regenerá los tipos de TypeScript:

```bash
make types
```

## Deploy

Railway usa el `Dockerfile`. Es un solo servicio: Go sirve la web compilada y responde `/healthz`.

La configuración del servicio vive en `.railway/railway.ts` (Infrastructure as Code). Para cambiarla: `npm install` en la raíz, editar el archivo, y después `railway config plan` y `railway config apply`. Para subir una versión: `railway up --detach --service la-loba`.
