# Manual del programador · Aptio SCORM

**Versión 1.20 · 12 de diciembre de 2026**

Guía para quien desarrolla y mantiene Aptio SCORM: cómo preparar el entorno, cómo está organizado el monorepo, el stack, el contrato OpenAPI, los comandos, las pruebas, las migraciones de Prisma, los patrones obligatorios y cómo extender el sistema sin romper lo existente.

Documentos relacionados: la arquitectura, la seguridad y la operación están en [`Manual-Sistema.md`](Manual-Sistema.md); los servicios externos y sus variables, en [`Manual-APIs.md`](Manual-APIs.md); el uso de las pantallas, en [`Manual-Usuario.md`](Manual-Usuario.md). Las reglas del proyecto están en `CLAUDE.md` y el estado vivo en `docs/ESTADO.md`.

## Índice

1. [Requisitos](#1-requisitos)
2. [Primer arranque](#2-primer-arranque)
3. [Monorepo](#3-monorepo)
4. [Stack](#4-stack)
5. [Comandos](#5-comandos)
6. [Flujo de trabajo](#6-flujo-de-trabajo)
7. [Contrato OpenAPI](#7-contrato-openapi)
8. [Base de datos y migraciones (Prisma)](#8-base-de-datos-y-migraciones-prisma)
9. [Pruebas](#9-pruebas)
10. [Integración continua](#10-integración-continua)
11. [Patrones obligatorios](#11-patrones-obligatorios)
12. [Cómo extender](#12-cómo-extender)
13. [Variables de entorno principales](#13-variables-de-entorno-principales)
14. [Problemas frecuentes](#14-problemas-frecuentes)
- [Historial](#historial)

## 1. Requisitos

| Herramienta | Versión | Para qué |
| --- | --- | --- |
| Node.js | 24 (`.nvmrc`; mínimo 22) | API, worker, web y scripts |
| pnpm | 10 (`packageManager` en `package.json`) | Monorepo con workspaces |
| Docker | reciente | PostgreSQL 16, Redis 7, LocalStack (S3 y KMS) y Mailpit |
| ffmpeg y ffprobe | cualquiera reciente | Transcripción de video y audio (HU-0305) |
| Chromium de Playwright | el de la versión fijada | Pruebas de flujos de la web |

## 2. Primer arranque

```bash
pnpm i
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp packages/db/.env.example packages/db/.env   # DATABASE_URL
pnpm dev:infra                                 # PostgreSQL, Redis, LocalStack y Mailpit (docker compose)
pnpm db:migrate && pnpm db:seed                # esquema y datos de ejemplo
pnpm almacen:preparar                          # bucket y clave KMS en LocalStack
pnpm dev                                       # api :3000, web :5173 y worker
```

- **Usuarios de ejemplo:** `admin@`, `instruccional@`, `grafico@`… `@aulaseducativas.test`, con la clave de desarrollo `Aptio-local-2026` (o la de `SEED_CLAVE`).
- **Correo:** los correos de invitación y recuperación llegan a Mailpit (bandeja web del contenedor `mailpit`).
- **Proveedores de IA:** por defecto `PROVEEDORES_MODO=simulado` responde con las salidas grabadas del caso LOTO (`packages/ai/casos/loto/`), sin red ni costo. Para usar Anthropic y Google, pon `PROVEEDORES_MODO=real` y las claves en los `.env` (nunca en el repositorio).

## 3. Monorepo

```text
apps/
  api/        NestJS · REST /api/v1 · OpenAPI en /api/v1/docs
  web/        React 19 + Vite · interfaz (prototipo: docs/diseno/prototipo-unificado.html)
  worker/     BullMQ · colas ia, voz, media, export y mantenimiento
packages/
  db/         Prisma: esquema, migraciones y datos de ejemplo (@aptio/db)
  schema/     esquema JSON del curso, tipos generados, validador y tipos compartidos (@aptio/schema)
  ai/         proveedores de IA, prompts versionados, esquemas de salida, costos (@aptio/ai)
  colas/      nombres de colas, conexión a Redis y eventos en vivo (@aptio/colas)
  almacen/    S3 cifrado con KMS, URLs firmadas, tipos permitidos, saneo de SVG (@aptio/almacen)
  ui/         tokens visuales, estilos base y estructura de la interfaz (@aptio/ui)
  player/     reproductor único del curso: vista previa y paquete, con las 8 interacciones (@aptio/player)
  exporters/  SCORM 1.2, HTML autocontenido, validación previa, créditos y kit de gamificación (@aptio/exporters)
  respaldo/   copias de seguridad de la base y de los objetos, y su restauración (@aptio/respaldo)
  sitio/      HTML pre-renderizado del sitio comercial, fuentes, cabeceras y Lighthouse (@aptio/sitio)
infra/        AWS CDK: pilas base, WAF (us-east-1) y entorno (sa-east-1), con sus pruebas (@aptio/infra, HU-1405)
docker/       imágenes de la API, el worker y la web, y el punto de entrada
docs/         especificación: módulos, historias, API, ADR, diseño, ESTADO.md
```

`@aptio/schema` se importa por subrutas (`@aptio/schema/generacion`, `@aptio/schema/proyecto`, `@aptio/schema/marca`, `@aptio/schema/voz`, `@aptio/schema/revision`) para que la web cargue solo lo que usa.

Los paquetes se consumen como fuente TypeScript (`workspace:*`), sin compilar: la API corre con `@swc-node/register` y el worker con `tsx`. Un cambio en un paquete se ve en todas las apps sin publicar nada.

## 4. Stack

| Capa | Tecnología | Versión fijada | Dónde |
| --- | --- | --- | --- |
| Lenguaje | TypeScript estricto (`exactOptionalPropertyTypes`) | 7 | Todo el repositorio |
| Entorno | Node.js | 24 en `.nvmrc` (mínimo 22) | API, worker, scripts |
| Monorepo | pnpm workspaces | 10.28 | Raíz (`pnpm-workspace.yaml`) |
| API | NestJS | 12 | `apps/api` |
| Colas | BullMQ sobre Redis 7 (ioredis 6) | 6 | `apps/worker`, `@aptio/colas` |
| Base de datos | PostgreSQL 16 con Prisma | Prisma 6.19 | `@aptio/db` |
| Almacenamiento | AWS SDK v3 contra S3 con KMS (LocalStack en local), o un almacén compatible con S3 sin KMS con `ALMACEN_CIFRADO=sse` (ADR-016) | — | `@aptio/almacen` |
| Web | React 19 + Vite | Vite 8 | `apps/web`, `@aptio/ui` |
| Reproductor | TypeScript sin dependencias | — | `@aptio/player` |
| Sitio público | `react-dom/server` sin JSX | — | `@aptio/sitio` |
| Esquema del curso | JSON Schema + Ajv | — | `@aptio/schema` |
| IA | Anthropic, Google TTS/STT, ElevenLabs por `fetch` | — | `@aptio/ai` |
| Pruebas | Vitest, Playwright con axe | Vitest 4, Playwright 1.63 | Cada paquete, `apps/web/e2e` |
| Lint | oxlint sin avisos | — | Raíz |
| Infraestructura | AWS CDK | — | `infra/` |

Las decisiones del stack están en `CLAUDE.md` («Decisiones tomadas») y en `docs/01-arquitectura.md`. No se reabren sin un ADR nuevo.

## 5. Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | API, web y worker en modo desarrollo |
| `pnpm lint` | oxlint en todo el repositorio, sin avisos permitidos |
| `pnpm typecheck` | TypeScript estricto en todos los paquetes |
| `pnpm test` | Vitest de todos los paquetes (usa PostgreSQL y Redis reales) |
| `pnpm ci` | Lint, cliente de Prisma, tipos, pruebas y casos de IA. Córrelo con `pnpm --workspace-concurrency=1 run ci` y las variables de `packages/db/.env` cargadas (`set -a; . packages/db/.env; set +a`) |
| `pnpm web:e2e` | Playwright contra la API simulada de `apps/web/e2e/api-simulada.ts` |
| `pnpm ia:casos` | Valida las salidas grabadas del caso LOTO contra sus esquemas |
| `pnpm openapi:lint` | Lint del contrato `docs/api/openapi.yaml` (hoy: 0 errores y 7 avisos aceptados) |
| `pnpm sitio:inicial` | Carga la landing inicial (`packages/db/src/sitio-inicial.ts`): Inicio, Precios, Agendar demo y Contacto con sus bloques, el contenido de las colecciones, el menú y el pie, todo en BORRADOR y en una transacción. Solo corre si el sitio no tiene páginas, elementos ni enlaces; si no, avisa y sale con 0. Las cifras y los testimonios van con `ficticio: true` |
| `pnpm sitio:lighthouse` | Lighthouse de la portada pre-renderizada en celular: LCP < 2,5 s, SEO ≥ 90 y accesibilidad ≥ 90 (informe en `packages/sitio/lighthouse/`) |
| `pnpm db:migrate` / `db:seed` / `db:generate` | Migraciones en desarrollo, datos de ejemplo y cliente de Prisma |
| `pnpm db:deploy` | `prisma migrate deploy`: aplica las migraciones pendientes sin borrar nada (la única forma en pruebas y producción) |
| `pnpm respaldo:restaurar <fecha> --base … --bucket …` | Restaura una copia de seguridad en una base y un bucket nuevos (ver `Manual-Sistema.md`) |
| `pnpm usuarios:prueba` | Crea un usuario de prueba por rol (`packages/db/src/usuarios-prueba.ts`): `prueba-superadmin@aptio.test` (sin organización), `prueba-admin`, `prueba-instruccional`, `prueba-grafico`, `prueba-productor` y `prueba-revisor` (`@aptio.test`), en la «Organización de pruebas» con su «Cliente de pruebas». No borra ni cambia nada: un correo que ya existe se deja como está. Clave: `USUARIOS_PRUEBA_CLAVE`; fuera de producción, por defecto la de desarrollo (`Aptio-local-2026`); en producción es obligatoria, de 16 caracteres o más y distinta de la de desarrollo |
| `pnpm --filter @aptio/db restablecer-segundo-factor -- <correo> "<motivo>"` | Borra el segundo factor de un superadmin y cierra sus sesiones (HU-1515); sale con 0 si lo hizo y con 1 si no |

Para las pruebas de almacenamiento en local: `AWS_ENDPOINT=http://localhost:9000 AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test pnpm ci`.

## 6. Flujo de trabajo

1. Lee `docs/ESTADO.md` y la historia en `docs/16-historias-y-pruebas.md` (con sus casos CP-###), el módulo en `docs/14-modulos.md` y el contrato en `docs/api/openapi.yaml`.
2. Trabaja solo en el sprint vigente (`docs/18-plan-sprints.md`).
3. Crea una rama `feat/HU-####-nombre` desde `main`; un PR por historia (o por grupo pequeño), con Conventional Commits.
4. Escribe las pruebas de los CP de la historia: Vitest para la lógica y Playwright para los flujos.
5. Antes del PR: `pnpm --workspace-concurrency=1 run ci`, `pnpm --dir apps/web exec playwright test --workers=2 --trace off`, `pnpm sitio:lighthouse` y `pnpm openapi:lint` (7 advertencias) en verde.
6. Al cerrar, actualiza `docs/ESTADO.md` (cambios, supuestos SUP-##, pendientes), el contrato OpenAPI y **los manuales** de `docs/manuales/` (usuario, programador, sistema y APIs).

## 7. Contrato OpenAPI

`docs/api/openapi.yaml` es el contrato de la API y se mantiene a mano, en la misma rama que el cambio de código.

1. **Cada ruta nueva o cambiada** entra en el contrato con `summary`, `operationId` (`<verbo>_<ruta>` con `_` en lugar de `/` y llaves), `description` con la historia (HU-####), los roles, los códigos de error y sus `codigo` (por ejemplo, `422 SIN_MATERIAL`, `429 DEMASIADAS_SOLICITUDES`).
2. **Los esquemas** van en `components/schemas` y se reutilizan con `$ref`. Un campo que puede ser `null` lleva `type` y `nullable: true`.
3. **Los errores** siguen siempre `{ codigo, mensaje, detalles }`.
4. **Lint:** `pnpm openapi:lint` (Redocly 2.77) debe dar **0 errores y las mismas 7 advertencias** aceptadas. Una advertencia nueva suele ser un componente sin usar o un `nullable` sin `type`.
5. **Fuera de producción**, la API publica el OpenAPI generado en `/api/v1/docs`; el contrato de referencia sigue siendo el YAML.

La web usa funciones tipadas en `apps/web/src/api.ts`; cuando cambia un cuerpo o una respuesta, se actualiza ahí y en la API simulada de Playwright (`apps/web/e2e/api-simulada.ts`).

## 8. Base de datos y migraciones (Prisma)

El esquema está en `packages/db/prisma/schema.prisma` y las migraciones en `packages/db/prisma/migrations/<AAAAMMDDHHMMSS>_<nombre>/migration.sql`.

### 8.1 Crear una migración

```bash
set -a; . packages/db/.env; set +a
# 1. Cambia schema.prisma.
# 2. Genera la migración sin aplicarla, para revisarla:
pnpm --filter @aptio/db exec prisma migrate dev --create-only --name <nombre_corto>
# 3. Revisa el SQL: nada de DROP sin plan de datos; índices y valores por defecto explícitos.
# 4. Verifica que las migraciones reproducen exactamente el esquema, con una base sombra vacía:
pnpm --filter @aptio/db exec prisma migrate diff --from-migrations prisma/migrations \
  --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW_DATABASE_URL" --exit-code
# 5. Aplica:
pnpm db:deploy
pnpm db:generate
```

`--exit-code` termina en 0 cuando no hay diferencias. `SHADOW_DATABASE_URL` apunta a una base vacía de uso exclusivo (por ejemplo `aptio_sombra` en el PostgreSQL local).

### 8.2 Reglas

- **Nunca** `prisma migrate reset` ni `prisma db push` sobre una base con datos (ni en local si tiene datos que importan). En la nube y en el VPS solo se usa `migrate deploy`.
- Una migración publicada no se edita: se corrige con otra.
- Todo modelo raíz nuevo lleva `organizacionId`; `pnpm --filter @aptio/db verificar-organizaciones` debe dar 0 filas huérfanas (corre en cada despliegue).
- Los campos JSON se leen con `as unknown as Tipo`.
- Las funciones que comparten la API y el worker (por ejemplo, la retención de leads o la publicación programada) viven en `@aptio/db/src` y reciben `bd` o `tx` para poder probarse con un reloj controlado.

## 9. Pruebas

- **Vitest** usa PostgreSQL y Redis reales. Sin ellos, las pruebas que los necesitan se saltan en local, pero **en CI fallan** para no dar un falso verde.
- **Playwright** usa la API simulada. Corre con `npx playwright test --trace off` desde `apps/web`.
- La lógica pura de la web va en archivos `*.ts` con su `*.test.ts` en `apps/web/src`; `pnpm --filter web test` corre `vitest run --dir src` (los `e2e/*.spec.ts` quedan fuera).
- La transcripción se prueba con ffmpeg real sobre un video generado en la misma prueba (`apps/worker/test/transcribir.test.ts`).
- Accesibilidad: `apps/web/e2e/accesibilidad.spec.ts` recorre el HTML exportado solo con teclado y corre axe (`@axe-core/playwright`, WCAG 2.2 A y AA) en cada pantalla. Antes de axe espera las animaciones, también las del Shadow DOM (`shadowRoot.getAnimations()`), porque a mitad del fundido el contraste baja. El curso con las 8 interacciones está en `packages/player/test/catalogo.ts`. Las pruebas de foco del reproductor usan happy-dom (`// @vitest-environment happy-dom`); ahí `URL` es la del navegador simulado, así que lee archivos con rutas, no con `new URL`.
- Kit de gamificación (HU-1205): `packages/exporters/test/kit-gamificacion.test.ts` (CP-095 con el kit de Minera Andina), el caso KIT_GAMIFICACION de `apps/worker/test/exportar.test.ts` (PNG reales de 512 px), el de `apps/api/test/exportaciones.e2e.test.ts` y el de `apps/web/e2e/entrega.spec.ts` con axe.
- Copias (HU-1403): `packages/respaldo/test` copia y purga contra PostgreSQL y LocalStack con buckets propios; `apps/api/test/respaldo.e2e.test.ts` (CP-108) restaura con `pnpm respaldo:restaurar` en una base nueva y levanta la API con `node --import @swc-node/register/esm-register src/main.ts` sobre ella.
- Segundo factor (HU-1515): el superadmin no recibe sesión solo con la clave. En las pruebas de la API, `ingresarCookie(servidor, correo, clave)` de `apps/api/test/ingreso-apoyo.ts` completa el segundo factor (lo configura la primera vez) y devuelve la cookie `sesion`; en Playwright, `simularApi(page, { rol: 'SUPERADMIN', segundoFactor })` acepta el código `123456` y el de recuperación `ABCDE-FGHJK`. En local, el superadmin de la semilla configura su aplicación en el primer ingreso.
- Límites por IP (SUP-359): `apps/api/test/limites-por-archivo.ts` es un `setupFile` de Vitest que da a cada archivo de pruebas su propio `LIMITES_PREFIJO`, para que no se cuenten entre ellos en Redis. `apps/api/src/comun/limitador.test.ts` prueba dos instancias contra el mismo Redis y la caída a memoria. Para empezar de cero un grupo en una prueba: `app.get(LimitadorService).reiniciar('<grupo>')`.
- Retención (SUP-139, SUP-237): `apps/worker/test/retencion.test.ts` usa un reloj controlado para el material sin proyecto y los leads vencidos; `apps/api/test/leads.casos.ts` cubre el borrado a pedido del titular.
- **Prohibido** saltarse, desactivar o poner en cuarentena una prueba para obtener verde.

## 10. Integración continua

`.github/workflows/ci.yml` corre en cada PR y en cada push a `main`:

- **Lint, tipos y pruebas:**
  - lint y tipos;
  - migraciones y datos de ejemplo sobre PostgreSQL 16 y Redis 7;
  - LocalStack;
  - ffmpeg (se instala si falta);
  - el cliente de PostgreSQL 16 para las copias de seguridad (se instala si falta);
  - Vitest, `ia:casos` y lint de OpenAPI.
- **Flujos de la web:** Playwright con Chromium.
- **Sitio público (Lighthouse):** `pnpm sitio:lighthouse` con el Google Chrome del runner; sube el informe como artefacto.
- **Imágenes Docker:** construye `docker/api.Dockerfile`, `docker/worker.Dockerfile` y `docker/web.Dockerfile` sin publicarlas y revisa que la API y el worker corran con el uid 10001 y que el worker tenga ffmpeg, Rhubarb, `pg_dump` 16 y fuentes (HU-1405).

`.github/workflows/deploy-pruebas.yml` («Despliegue a pruebas») corre cuando el CI termina bien en un push a `main`, o a mano. Usa el entorno `pruebas` de GitHub y su variable `AWS_ROLE_ARN`; sin ella se salta con un aviso. Pasos: OIDC, imágenes a ECR con el SHA del commit, `infra/scripts/migrar.sh` (tarea efímera con `pnpm db:deploy` y `verificar-organizaciones`), `cdk deploy` de `AptioPruebas`, la web al bucket con invalidación de `/index.html` y la comprobación de `/api/v1/salud` por HTTPS. La primera vez crea la pila con `-c replicas=0`, migra y luego sube a 1. Detalle en `docs/24-puesta-en-marcha-aws.md`.

### 10.1 Infraestructura (`infra/`)

- `pnpm --filter @aptio/infra test` corre las pruebas de la plantilla con `aws-cdk-lib/assertions` (HTTPS, buckets privados con KMS, cero secretos en las tareas, comportamientos de CloudFront, tamaño y OIDC). Entran en `pnpm test` y `pnpm typecheck` del CI.
- `infra/test/vps.test.ts` vigila el piloto en el VPS (ADR-022, SUP-387): `docker-compose.vps.yml` sin claves escritas (exige `POSTGRES_PASSWORD` y `REDIS_PASSWORD` de `.env.vps`), sin LocalStack, con Mailpit detrás del perfil `correo-local` y puertos solo en `127.0.0.1`; PM2 con `TRUST_PROXY=1` y `WORKER_CONCURRENCIA=2`; y que ningún archivo de configuración versionado (los `docker-compose`, los `.env.example`, `.env.vps.example`, `ecosystem.config.cjs` y `apiskey.md`) tenga un valor con formato de llave. Si agregas un archivo de configuración con variables, súmalo a esa lista.
- `pnpm --filter @aptio/infra exec cdk synth` arma las plantillas; necesita credenciales de la cuenta para resolver la lista de prefijos de CloudFront y las zonas.
- Parámetros por contexto (`-c` o `infra/cdk.json`): `entorno`, `etiquetaImagen`, `dominio` con `certificadoCloudFrontArn` (us-east-1), `dominioOrigen` con `certificadoAlbArn` (sa-east-1), `modoProveedores`, `replicas`, `repositorioGithub` y `proteccionBorrado`.
- Una variable nueva de la app que sea secreta se agrega a `llavesAplicacion` (`infra/src/config.ts`, que arma la lista según el entorno) y a `apiskey.md`; una que no lo sea, a `entornoComun` (`infra/src/entorno.ts`). Las pruebas fallan si una variable de entorno de las tareas parece un secreto.
- Las imágenes se construyen desde la raíz: `docker build -f docker/worker.Dockerfile -t aptio-worker .` y la web como archivos con `docker build -f docker/web.Dockerfile --target exportar --output type=local,dest=web-dist .`.

Para que un PR en rojo no se pueda fusionar, el administrador del repositorio debe exigir esos controles en la protección de `main` (desde HU-1405, también los tres de imágenes).

## 11. Patrones obligatorios

### 11.1 API (NestJS)

- **Prefijo y contrato:** todo cuelga de `/api/v1`, y cada ruta nueva se agrega a `docs/api/openapi.yaml`.
- **Validación:** los DTO usan class-validator y la validación global rechaza propiedades desconocidas.
- **Errores:** siempre `{ codigo, mensaje, detalles }` (`apps/api/src/comun/filtro-errores.ts`). Usa 422 para datos inválidos con un `codigo` en mayúsculas (por ejemplo, `SIN_MATERIAL`), 404 cuando no existe o no es de la organización, y 409 para conflictos (`GENERACION_ACTIVA`, `KIT_DESACTUALIZADO`).
- **Sesión y roles:** toda ruta exige sesión salvo `@Publico()`, y `@Roles(...)` la limita por rol (`guarda-roles.ts`).
- **Alcance por organización:** toda consulta filtra por `organizacionId` (`organizacionDe(u)`). El `REVISOR_CLIENTE` además queda limitado a su `clienteId`.
- **Superadmin (ADR-011):** `SUPERADMIN` no tiene organización (`organizacionId` null). Las rutas de la fase comercial (`/sitio/*`, y más adelante `/ventas/*`) llevan `@Roles('SUPERADMIN')` en el controlador (`apps/api/src/sitio/`); en la web, el grupo «Sitio web» de `menu.ts` se muestra solo a `VEN_SITIO` y `App.tsx` lleva al superadmin a `/sitio` desde cualquier otra ruta.
- **Entregar un proyecto (ADR-009):** `POST /proyectos/{proyectoId}/entregar` (`ProyectosService.entregar`) pasa de REVISION a ENTREGADO con un `updateMany` condicionado al estado, y en la misma `$transaction` llama a `RetencionService.programarBorrado(organizacionId, proyectoId, entregadoEn, tx)` y escribe `PROYECTO_ENTREGADO` en Auditoría. Exige una exportación COMPLETADO que no sea `KIT_GAMIFICACION`; los 409 son `YA_ENTREGADO`, `ESTADO_NO_VALIDO` y `SIN_EXPORTACION`. Pruebas en `apps/api/test/recursos.e2e.test.ts` y `apps/web/e2e/entrega.spec.ts`.
- **Rutas públicas y límites por IP (SUP-359):** `/publico/*` lleva `@Publico()` y pasa por `LimitePublicoMiddleware` (60 peticiones por minuto por IP). Todo límite por IP usa `LimitadorService` (`apps/api/src/comun/limitador.ts`, módulo global): `await this.limitador.exigir('<grupo>', ip, { envios, ventanaMs }, mensaje)` responde 429 `DEMASIADAS_SOLICITUDES` con `reintentarEn`. Cuenta en Redis con una ventana fija atómica (script Lua con `INCR`, `PEXPIRE` y `PTTL`), compartida por todas las instancias; si Redis no responde, cuenta en memoria sin esperar. Grupos actuales: `chatbot`, `popups`, `leads`, `visitas`, `agenda-lecturas`, `agenda-reservas`, `pago` y `cupones`. Un grupo nuevo es solo un nombre nuevo: no agregues contadores en memoria propios.
- **Retención de leads (SUP-237, Ley 29733):** `@aptio/db/src/leads-retencion.ts` tiene `borrarLeadsVencidos` (lo llama el worker cada día) y `eliminarDatosTitular(tx, correo)` (lo llama `POST /captacion/leads/eliminar-titular`, solo SUPERADMIN): borra el lead, anonimiza sus citas con `CITA_ANONIMA`, cancela las futuras y devuelve las copias en los CRM. La auditoría guarda `huellaCorreo` (SHA-256), nunca el correo.
- **Versiones del sitio (HU-1507):** `SitioVersion` (migración `20261113140000_sitio_versiones`) guarda instantáneas inmutables del sitio completo. Las funciones puras viven en `@aptio/schema/sitio-versiones` (`armarPagina`, `armarInstantanea`, `hayPendientes` con JSON canónico, `ficticiosDeInstantanea`, `paginaServida`, `leerInstantanea`); `@aptio/db` lee las tablas con `armarInstantaneaActual`, `ultimaVersion` y `crearVersion` (transacción con número siguiente y reintento ante P2002), que usan `VersionesService` de la API y `publicarProgramadas` del worker (origen `programada`). `VersionesController` expone `POST /sitio/publicar`, `GET /sitio/versiones`, `POST /sitio/versiones/{numero}/restaurar` y `GET /sitio/paginas/{paginaId}/vista-previa`; `SitioService` crea una versión con origen `pagina` al publicar o retirar una página, y `/publico/paginas`, `/publico/navegacion` y el sitemap leen `ultimaVersion`. En la web, `vistas/publicacion-sitio.ts` (hook `usePublicacionSitio`), `SitioVersiones.tsx` (`AccionPublicar`, `AvisosPublicacion`, `TarjetaVersiones`) y `SitioVistaPrevia.tsx`. Como las versiones son globales, el CI corre Vitest con `pnpm --workspace-concurrency=1 test` y las pruebas de la API publican antes de mirar el sitio público.
- **Sitio público pre-renderizado (HU-1508, DA-08):** el paquete `@aptio/sitio` arma el HTML con `react-dom/server` (`renderToStaticMarkup`) y `createElement`, sin JSX, porque la API y el worker consumen los paquetes como fuente TypeScript. `renderizarSitio(instantanea, opciones)` devuelve cada página (`index.html` por ruta, inglés bajo `en/`), `404.html`, `sitemap.xml` y `robots.txt`; las opciones salen de `opcionesRenderDesdeEnv` (`SITIO_ENTORNO`, `SITIO_URL`, `SITIO_BASE`). Los estilos están en `estilos.ts` (CSS crítico en línea) y los textos fijos de los bloques en `textos.ts`. Las fuentes vienen de @fontsource y se publican como `{familia}-{peso}-{sha8}.woff2` (`fuentes()`, `leerFuente`). `servir.ts` traduce la ruta pedida (`resolverPedido`, que rechaza todo lo que no sea minúsculas, números y guiones) y da las cabeceras (`cabecerasSitio`, `noModificado`). En el worker, `apps/worker/src/sitio-prerender.ts` atiende la tarea `sitio-prerender` de la cola `mantenimiento` (`TAREA_PRERENDER`, `idPrerender(n)` en `@aptio/colas`): sube `sitio/v{n}/…`, las fuentes que falten y al final el puntero `sitio/actual.json`, que solo avanza; el estado queda en `SitioVersion.prerenderEstado`, `prerenderEn` y `prerenderError` (migración `20261113150000_sitio_prerender`). En la API, `PrerenderService` encola desde `VersionesService.nuevaVersion` (si Redis no responde en 2 s, la versión queda en error) y `SitioPublicoController` sirve `GET /s/*` fuera del prefijo (`setGlobalPrefix` con `exclude`), con `SitioPublicoService`, que guarda el puntero 5 s y los archivos por versión en memoria. Vite reenvía `/s/` a la API. En la web, `App.tsx` manda la raíz sin sesión a la landing (`RUTA_LANDING = '/s/'`) y el ingreso vive en `/ingresar` (`RUTA_INGRESO` en `render.ts`, botón «Ingresar» de la cabecera del sitio); en la nube lo hace antes la función de visor de CloudFront (`CODIGO_RUTAS_SPA`). `pnpm sitio:lighthouse` mide la portada de ejemplo (usa `CHROME_PATH` o el Chromium de Playwright).
- **Ajustes del sitio (HU-1509, PNT-38):** una fila `SitioAjustes` (`id` = `sitio`, `datos` JSON; migración `20261113160000_sitio_ajustes`) que lee `leerAjustesSitio` de `@aptio/db`. Las reglas viven en `@aptio/schema/sitio-ajustes` (`aplicarCambiosAjustes`, `ajustesPublicados`, `enlaceWhatsapp`, `nombreArchivoMarca`) y las usan la API, la vista `SitioAjustes.tsx` y la simulación de Playwright. `armarInstantanea` recibe `ajustes` y suma `sitio` a la instantánea solo si hay fila, así una versión anterior no marca cambios. En la API, `AjustesService` y `AjustesController` (`/sitio/ajustes`, solo SUPERADMIN) con `CorreoService` para el correo de prueba y `tls.connect` para «Comprobar» (`puertoTls` se cambia en las pruebas). Logo y favicon llegan como cuerpo crudo: `app.ts` registra `useBodyParser('raw', { type: ['image/svg+xml', 'image/png'], limit: '200kb' })` (más grande, 413) y se guardan con `claveMarca` en `sitio/marca/`. `SitioPublicoController` consulta `AjustesService.paraSitio()` (5 s de caché) y, con el mantenimiento activo, responde 503 con `renderizarMantenimiento` salvo a `req.usuario` SUPERADMIN, que recibe la página con `AVISO_SUPERADMIN` y `privada`. En `@aptio/sitio`: `marcaDe`, `conDominio`, `CARPETA_MARCA` (`/_marca/`), el pedido `marca` en `resolverPedido` y `cabecerasSitio(tipo, cuerpo, { archivo, privada })` con el tipo `503` y `Retry-After`. Las pruebas de la API que tocan el sitio son globales: `apps/api/test/sitio.e2e.test.ts` importa al final `sitio-publico.casos.ts`, `sitio-ajustes.casos.ts` y `sitio-sectores.casos.ts` (los `*.casos.ts` no los toma el patrón de Vitest) para correr en serie.
- **Sitio en español e inglés (HU-1510, REQ-069, CP-122):** `SitioElemento` y `SitioEnlace` suman `idioma` (`es` por defecto; migración `20261113180000_sitio_idiomas`, índices `(coleccion, idioma, orden)` y `(zona, idioma, padreId, orden)`). En `@aptio/schema/sitio-contenido` están `IDIOMAS_SITIO`, `idiomaDeFila` (sin campo, español) y `delIdioma`; `validarUbicacion(zona, padre, idioma)` devuelve PADRE_DE_OTRO_IDIOMA. Los servicios de elementos y navegación filtran, ordenan y compactan por `{coleccion|zona, padreId, idioma}`, y un enlace de una columna toma el idioma de su padre si no se indica. En la instantánea, `armarPagina` usa los elementos del idioma de la página, `navegacion` es la del español y `navegacionEn` solo existe si hay enlaces en inglés (`navegacionDe(inst, idioma)`); `ajustesPublicados` guarda `mostrarSelectorIdioma: false` solo si está apagado, para no marcar pendientes en versiones viejas. En `@aptio/sitio`, `TEXTOS[idioma]` lleva los textos fijos (SUP-212), `selectorDe` arma el selector ES · EN, `alternasHref` los `hreflang` (con `alternasDe`, solo si la ruta está publicada en los dos idiomas) y `sitemapXml` los `xhtml:link`. `GET /publico/navegacion?idioma=` devuelve `NavegacionPublicadaDto` con `mostrarSelectorIdioma`. En la web, `SelectorIdiomaSitio` (`src/vistas/IdiomaSitio.tsx`) se usa en Contenido y en `SitioNavegacion`, y `TarjetaIdiomas` en Ajustes. Pruebas: `packages/schema/test/sitio-idiomas.test.ts`, `packages/sitio/test/idiomas.test.ts`, `apps/api/test/sitio-idiomas.casos.ts` y `apps/web/e2e/sitio-idiomas.spec.ts`.
- **Blog desde WordPress (HU-1511, REQ-070, PNT-28, CP-123, CP-154 a CP-156, CP-159):** tablas `SitioBlog` (`id` = `blog`), `WpCategoria` y `WpArticulo` (ids de WordPress; migración `20261113190000_sitio_blog`), leídas con `leerConexionBlog` y `leerBlogPublico` de `@aptio/db`. Las reglas viven en `@aptio/schema/sitio-blog`, que también corre en el navegador (sin `node:`): `validarUrlBlog` y `esIpPrivada`, `aplicarCambiosBlog`, `leerCategoriaWp` y `leerArticuloWp` (solo `publish` sin clave, `textoDeHtml`, imagen ≤ 800 px de `_embedded`), `blogPublico`, `articulosDeCategoria`, `categoriaInicial`, `mimeDeImagen` y `enlaceEditarWp`. El blog no va en la instantánea: `OpcionesRender.blog` lo pasa al render, y `opcionesPrerender(bd, env)` del worker lo lee de la base. En el worker, `apps/worker/src/blog.ts` (`sincronizarBlog(bd, almacen, datos, { obtener, resolver, ahora })`, inyectables en las pruebas) atiende `TAREA_BLOG` (`blog-sincronizar`, cada `CADA_BLOG_MS`, y `ID_BLOG_MANUAL` para «Sincronizar ahora») en la cola `mantenimiento`: resuelve el dominio y rechaza IP internas antes de cada pedido, usa `redirect: 'error'` y 10 s de espera, sube las imágenes con `claveBlog` y, con cambios, encola el pre-render con `idRehacerPrerender(n)`. En la API, `BlogService` y `BlogController` (`/sitio/blog`, solo SUPERADMIN) y `GET /publico/blog` en `PublicoController`; `PrerenderService.encolar(n, { rehacer: true })` y `sincronizarBlog`. `SitioPublicoService` sirve `/_blog/` (`CARPETA_BLOG`, pedido `blog` en `resolverPedido`, `mimeBlog`). En `@aptio/sitio`, `SeccionBlog` (radios y listas por filtro) y `cssBlog(blog)` (CSS por página en `Documento.cssExtra`), la columna del pie y `robotsTxt` con `wp-sitemap.xml`; `blogDeEjemplo()` da los datos del prototipo. En la web, `SitioBlog.tsx` y las llamadas `blogSitio`, `guardarBlogSitio`, `sincronizarBlog`, `ordenarCategoriasBlog`, `mostrarCategoriaBlog` y `mostrarArticuloBlog`; la simulación acepta `blogSitio` y `wordpress` (artículos nuevos o `caido`). Pruebas: `packages/schema/test/sitio-blog.test.ts`, `packages/sitio/test/blog.test.ts`, `apps/worker/test/blog.test.ts`, `apps/api/test/sitio-blog.casos.ts` y `apps/web/e2e/sitio-blog.spec.ts`.
- **SEO técnico (HU-1512, REQ-071, PNT-26, PNT-29, CP-124, CP-125):** `SitioPagina` suma `metaDescripcion`, `canonical`, `indexar` y `datosEstructurados`; tablas `SitioRedireccion` (`desde` único) y `SitioSeo` (`id` = `seo`, exportado como `ID_SEO`; migración `20261113200000_sitio_seo`). Las reglas puras viven en `@aptio/schema/sitio-seo` (`LIMITES_SEO`, `aplicarCambiosSeo`, `validarCanonical`, `tituloDePagina`, `rutaServida`, `validarRedireccion`, `redireccionDe`, `validarRobotsExtra`, `analizarSeo`) y las usan la API y la web. La instantánea suma `seo` por página (solo cuando difiere del valor por defecto, para que las versiones viejas no marquen cambios), `redirecciones` activas y `robotsExtra`. `@aptio/sitio` arma Open Graph y JSON-LD con `datosEstructurados` y `jsonLdSeguro`; las pruebas que buscan `<script>` usan `sinJsonLd(html)` o `script:not([type="application/ld+json"])`. `renderizarSitio` escribe `ARCHIVO_REDIRECCIONES` (`_redirecciones.json`) y `SitioPublicoService.servir` devuelve `{ estado: 301, hacia }` antes del 404. `SeoService` y `SeoController` (`/sitio/seo`, solo SUPERADMIN); `SitioService.redirigirRutaAnterior` crea la 301 al cambiar la ruta de una publicada. Web: `FichaSeo` (pestaña SEO de `EditorPaginaSitio`, abierta con `?seo`) y `SitioSeo` (`/sitio/seo`).
- **Integración con CRM (HU-1602, REQ-075, PNT-34, CP-129, CP-130, RN-17-2):** modelos `CrmConexion` y `LeadEnvio` (migración `20261116220000_crm`). `@aptio/schema/crm` es puro y corre también en la web (`TIPOS_CRM`, `CAMPOS_LEAD_CRM`, `validarMapeo`, `MAPEO_POR_DEFECTO`, `mapeoDe`, `propiedadesCrm`, `validarUrlWebhook`, `motivoSeguro`, `resumenCrm`); `@aptio/schema/crm-envio` es solo Node y no se importa en la web (`firmar`, `verificarFirma`, `generarSecreto`, `cuerpoWebhook`, `enviarACrm`, `probarCrm`, `ErrorCrm` con `reintentable`; todos reciben `DependenciasCrm` con `obtener`, `resolver`, `entorno` y `ahora` para probarlos sin red). En `@aptio/colas`, `COLA_CRM`, `TAREA_CRM`, `ESPERAS_CRM_MS`, `esperaCrm` y `opcionesTareaCrm` (backoff de tipo `crm`). En el worker, `src/crm.ts` (`procesarEnvioCrm` y `crearTrabajadorCrm`, que acepta esperas cortas para las pruebas; un error no reintentable pasa a `UnrecoverableError`). En la API, `CrmService` (conexiones, clave, prueba y `encolar`, que nunca hace fallar la captura) y `CrmController`; `LeadsService` encola al capturar y al cambiar la etapa (`ultimoEnvio` para las pruebas). En la web, `vistas/CaptacionCrm.tsx` con las tres tarjetas. Pruebas: `packages/schema/test/crm.test.ts`, `apps/worker/test/crm.test.ts` (BullMQ y Redis reales), `apps/api/test/crm.casos.ts` (con su propio `COLAS_PREFIJO`) y `apps/web/e2e/captacion-crm.spec.ts`.
- **Popups (HU-1603, REQ-076, PNT-31, CP-131, CP-132, RN-17-3):**
  - **Modelo:** `SitioPopup`, con la migración `20261116230000_popups`.
  - **Reglas:** `@aptio/schema/popups` es puro y corre también en la web y en el sitio. Expone `TIPOS_POPUP`, `DISPARADORES_POPUP`, `ACCIONES_POPUP`, `UNIDAD_DISPARADOR`, `validarPopup`, `rutaInterna`, `patronPaginas`, `rutaCoincide`, `esRutaPago`, `debeMostrarse`, `textoDisparador`, `textoPaginas`, `tasaConversion` y `aPopupPublico`.
  - **Sitio (`@aptio/sitio`):** `src/popups.ts` define `SCRIPT_POPUPS`, `CSS_POPUPS`, `ARCHIVO_POPUPS`, `ARCHIVO_POPUPS_JSON`, `RUTA_EVENTO_POPUP` y `CLAVE_POPUPS`.
    - El script aplica en el navegador las mismas reglas que `debeMostrarse`; si cambias una, cambia la otra.
    - `renderizarSitio` suma `_popups.js` a toda versión y `Documento` lo carga en las páginas (`popups: true`).
    - `sinScriptsOpcionales` quita ese script para comprobar que una página no necesita JavaScript.
    - `popupsDeEjemplo` es la barra activa con la que se mide Lighthouse (`scripts/lighthouse.ts`). Además de LCP, SEO y accesibilidad, falla si el CLS no está en verde o si algún desplazamiento viene de un popup.
  - **API:**
    - `PopupsService` cubre el CRUD, el orden, el reinicio, `publicos()`, `registrar()` con su límite en memoria (`reiniciarLimite` para las pruebas) y `convertirPorCorreo`.
    - `PopupsController` es el del superadmin. `PopupsPublicoController` atiende `GET /s/_popups.json` y `POST /s/_popup`, este último excluido del prefijo en `app.ts`.
    - `CaptacionModule` va antes que `SitioModule` en `app.module.ts`, para que la ruta comodín no tome `/s/_popups.json`.
    - `LeadsService.capturar` suma la conversión con `popupId`.
  - **Web:** `vistas/CaptacionPopups.tsx` en `/captacion/popups`, y `popupsSitio` y `eventosPopupSim` en la API simulada.
  - **Pruebas:** `packages/schema/test/popups.test.ts`, `packages/sitio/test/popups.test.ts`, `apps/api/test/popups.casos.ts` y `apps/web/e2e/captacion-popups.spec.ts`.
- **Resumen del sitio (HU-1607, REQ-080, PNT-24, CP-138):**
  - **Modelo:** `SitioVisitaDia` (día DATE de Lima, ruta, idioma, `visitas`, `paginasVistas`, único por día, ruta e idioma), con la migración aditiva `20261117020000_visitas_sitio`.
  - **Reglas:** `@aptio/schema/resumen-sitio` es puro. Expone `PERIODOS_RESUMEN`, `ventanaResumen` (tramos con `desde`/`hasta` de Lima y sus instantes `inicio`/`fin`), `diasDe`, `variacion`, `indicador`, `repartoOrigen` (mayor resto), `conversionPaginas`, `serieDiaria`, `contarPorDia`, `validarVisita` (normaliza la ruta con `normalizarPagina` de leads) y `esBot`.
  - **Sitio (`@aptio/sitio`):** `src/visitas.ts` con `SCRIPT_VISITA`, `ARCHIVO_VISITA` (`_visita.js`), `RUTA_VISITA` y `CLAVE_VISITA`; `renderizarPagina` lo carga con `visita: true` y `renderizarSitio` lo sube en toda versión; `sinScriptsOpcionales` lo quita.
  - **API:** `ResumenService` (`resumen()` con `Promise.all` sobre `SitioVisitaDia`, `Lead` y `AgendaCita`; `registrar()` con el límite por IP en memoria y un `INSERT … ON CONFLICT` con `$executeRaw`), `ResumenController` (`GET /sitio/resumen`, solo SUPERADMIN) y `VisitasPublicoController` (`POST /s/_visita`, excluido del prefijo en `app.ts`).
  - **Web:** `vistas/SitioResumen.tsx` en `/sitio`, `api.resumenSitio(periodo)` y la simulación de `/sitio/resumen` y `POST /s/_visita` en `e2e/api-simulada.ts` (`visitasSitio`, `visitasRecibidasSim`).
  - **Pruebas:** `packages/schema/test/resumen-sitio.test.ts`, `packages/sitio/test/visitas.test.ts`, `apps/api/test/sitio-resumen.casos.ts` y `apps/web/e2e/sitio-resumen.spec.ts`; `scripts/lighthouse.ts` responde 204 a la visita.
- **Portal de facturación de la organización (HU-1711, REQ-091, CP-153, PNT-40):**
  - **Base de datos:** migración `20261117140000_datos_facturacion` con `DatosFacturacionOrg` (única por organización, CHECK del RUC y de la factura con RUC, cascada al borrar la organización); se suma a `TABLAS_ORGANIZACION`.
  - **Reglas:** `@aptio/schema/facturacion-org` (export `./facturacion-org`): `validarDatosFacturacion` (usa `rucValido` y `esTextoPlano`) y `validarMedioPrueba` (solo `TARJETAS_PRUEBA`, rechaza `cvv` y `cvc`, devuelve `ultimos4Digitos`).
  - **Worker:** `receptorDe` en `apps/worker/src/comprobantes.ts` lee primero `DatosFacturacionOrg` y luego la solicitud del alta; `crearComprobante` guarda la dirección.
  - **API:** `ventas/facturacion-org.service.ts`, `facturacion-org.controller.ts` (`@Controller('organizacion')`, `@Roles('ADMINISTRADOR')`, `@PermitidoSuspendida()`) y `facturacion-org.dto.ts`. Reutiliza `CON_REFERENCIA` de `comprobantes.service.ts` y `CuotasService.cuota`. Descargas con `StreamableFile`, `Content-Disposition` y `no-store`; la búsqueda siempre filtra por `organizacionId`.
  - **Web:** `vistas/FacturacionOrg.tsx` en `/facturacion` (menú Empresa, solo el administrador), `api.facturacionOrg()`, `guardarDatosFacturacion`, `cambiarMedioPago` y `archivoComprobanteOrg` (la descarga comparte el helper `archivo()` con Ventas › Facturación). Simulación en `e2e/facturacion-org-simulada.ts` (`facturacionOrgSitio` en `simularApi`; el consumo sale de `cuotaSitio`).
  - **Pruebas:** `packages/schema/test/facturacion-org.test.ts`, el caso HU-1711 de `apps/worker/test/comprobantes.test.ts`, `apps/api/test/facturacion-org.casos.ts` (al final de `sitio.e2e.test.ts`, con S3 de LocalStack) y `apps/web/e2e/facturacion-org.spec.ts`.
- **Panel de ingresos (HU-1710, REQ-090, CP-152, PNT-35):**
  - **Reglas:** `@aptio/schema/ingresos` (export `./ingresos`), pura y sin migración: `mesLima`, `limitesMes`, `mesAnterior`, `mesSiguiente`, `normalizarMes`, `vigenteEn`, `ingresoMensual`, `resumenMes` y `panelIngresos(suscripciones, mes, ahora)`. Usa `descontar` y `renuevaConDescuento` de `@aptio/schema/cupones`.
  - **API:** `ventas/ingresos.service.ts` (lee `Suscripcion` de todas las organizaciones con un `select` mínimo), `ingresos.controller.ts` (`GET /ventas/ingresos`, SUPERADMIN) e `ingresos.dto.ts`.
  - **Web:** `vistas/VentasIngresos.tsx` (`IndicadoresIngresos`, con las clases `res-indicadores` del Resumen del sitio) arriba de `VentasPlanes.tsx`; `api.ingresos(mes)`. Simulación en `e2e/ingresos-simulados.ts` (`ingresosSitio` en `simularApi`).
  - **Pruebas:** `packages/schema/test/ingresos.test.ts`, `apps/api/test/ingresos.casos.ts` (al final de `sitio.e2e.test.ts`, con los datos en marzo de 2001 para no depender de otras pruebas) y `apps/web/e2e/ingresos.spec.ts` (con `page.clock`).
- **Cupones y convenios (HU-1709, REQ-089, CP-151, PNT-37):**
  - **Modelo:** migración `20261117130000_cupones` con `TipoCupon` y `Cupon` (código único con CHECK de mayúsculas y patrón, porcentaje 1..100, ciclos, vigencia con orden, límite y usos con CHECK, `planesPermitidos` y `dominiosCorreo` como `text[]`); `SolicitudSuscripcion` + `cuponId`, `subtotalListaSinIgv`, `descuentoSinIgv`, `porcentajeDescuento`; `Suscripcion` + `cuponId`, `porcentajeDescuento`, `ciclosDescuentoRestantes` (`Suscripcion_descuento_check`); `Renovacion` + `porcentajeDescuento`, `descuentoSinIgv`.
  - **Reglas:** `@aptio/schema/cupones` (export `./cupones`): `validarCupon(entrada, actual?)` (PATCH sobre el actual), `normalizarCodigo`, `inicioDiaLima`, `finDiaLima`, `diaLima`, `aplicarCupon(cupon, {plan, correo, yaUsado, ahora}, resumen)` con `MOTIVOS_CUPON` y el resumen intacto al rechazar, `descontar`, `ciclosRestantesTrasAlta`, `renuevaConDescuento`, `descontarCiclo` y `beneficioDe`. `montoRenovacion(s, programado, porcentajeDescuento)` en `@aptio/schema/cobranza` devuelve también `listaSinIgv` y `descuentoSinIgv`.
  - **API:** `ventas/cupones.service.ts` (`listar`, `crear`, `editar`, `aplicar`, `usarEnAlta` con `FOR UPDATE`), `cupones.controller.ts` (SUPERADMIN) y `cupones.dto.ts`. `SuscripcionesService` suma `vistaCupon` (`POST /publico/checkout/cupon`, límite propio `LIMITE_CUPON`), revalida el cupón en `crearCheckout` y llama a `usarEnAlta` en el webhook del alta. Los campos extra de un rechazo van en `detalles[0]` porque el filtro global de errores solo deja `codigo`, `mensaje` y `detalles`.
  - **Worker y renovaciones:** `crearRenovacion` pasa `renuevaConDescuento(s) ? s.porcentajeDescuento : null`; `resolverPagoRenovacion` (`packages/db/src/renovaciones.ts`) aplica `descontarCiclo` al aprobar.
  - **Sitio y web:** `packages/sitio/src/pago.ts` (`formaCupon`, `aplicarCupon`, `quitarCupon`, `#pg-cupon-m` con `aria-live`, textos es/en); `apps/web/src/vistas/VentasCupones.tsx` como tercera pestaña de `VentasFacturacion.tsx`; `api.cupones()`, `crearCupon()` y `editarCupon()`. Simulación en `e2e/cupones-simulados.ts` con las mismas reglas.
  - **Pruebas:** `packages/schema/test/cupones.test.ts`, `apps/api/test/cupones.casos.ts` (al final de `sitio.e2e.test.ts`), los casos HU-1709 de `apps/worker/test/cobranza.test.ts` y `apps/web/e2e/cupones.spec.ts`.
- **Cobranza y suspensión (HU-1708, REQ-088, CP-150, RN-18-8, PNT-36):**
  - **Modelo:** migración `20261117120000_cobranza` con `EstadoSuscripcion` + PAGO_PENDIENTE y SUSPENDIDA, `Renovacion` (organización, suscripción, período con `(suscripcionId, periodoInicio)` único, montos `Decimal(10,2)`, intentos, `proximoIntento`, motivo del rechazo, PENDIENTE, APROBADA o VENCIDA, `eventoPagoId` único) y `Cobro.renovacionId`; `Cobro_origen_check` se recrea con los cuatro orígenes. `Renovacion` está en `TABLAS_ORGANIZACION`.
  - **Reglas:** `@aptio/schema/cobranza` (`DIAS_INTENTOS`, `DIA_SUSPENSION`, `fechaDelPaso`, `siguientePaso`, `montoRenovacion`, `periodoRenovado`, `periodoAlPagar`, `precioCicloPublicado`), pura. `CambioPlanService` usa `precioCicloPublicado`.
  - **Base de datos:** `packages/db/src/renovaciones.ts` con `precioPublicado` y `resolverPagoRenovacion(tx, renovacionId, pago, ahora)`, compartido por la API (webhook) y el worker (cobro automático de pruebas); devuelve el desenlace (`renovada`, `reactivada`, `rechazada`, `sin-renovacion`, `monto-distinto`, `duplicado`) y el cobro.
  - **Colas y worker:** `@aptio/colas` suma `TAREA_RENOVAR_SUSCRIPCIONES`, `CADA_RENOVAR_MS`, `TAREA_INTENTO_RENOVACION` y `opcionesTareaIntento`. `apps/worker/src/cobranza.ts` con `renovarSuscripciones`, `crearRenovacion`, `avanzarRenovacion`, `intentoManual` y los correos; `index.ts` registra el programador con `upsertJobScheduler` y le pasa una `Queue` de `comprobantes`. `procesarVencimiento` acepta también PAGO_PENDIENTE y SUSPENDIDA y vence la renovación abierta.
  - **API:** `comun/guarda-suspension.ts` (`GuardaSuspension`, segundo `APP_GUARD` después de `GuardaRoles`) y `@PermitidoSuspendida()` en `comun/roles.ts`, puesto en `AuthController`, `ExportacionesController` y `SuscripcionOrgController`. Para permitir otra escritura en solo lectura, marca su controlador o su método con `@PermitidoSuspendida()`. `ventas/cobranza.service.ts` (`suspendida`, `estado`, `pagar`, `listar`, `reintentar`), `cobranza.comun.ts`, `cobranza.dto.ts` (el `RenovacionDto` vive en `cambio-plan.dto.ts` para no hacer un import circular) y, en `cambio-plan.controller.ts`, `CobranzaOrgController` y `SuscripcionesVentasController`. `SuscripcionesService` suma `pagarPruebaRenovacion` y `enviarTokenRenovacion`.
  - **Web:** `src/cobranza.ts` (`CobranzaContexto`, `useSoloLectura`, `avisarCobranza`); `App.tsx` pide `api.cobranza()` salvo para el superadmin y muestra `vistas/AvisoCobranza.tsx`; `Proyectos.tsx`, `ProyectoDetalle.tsx` y `EditorVista.tsx` ocultan crear, generar y editar con `useSoloLectura()`. `PlanSuscripcion.tsx` suma la sección de la renovación y la vuelta `?renovacion=`. `vistas/VentasSuscripciones.tsx` en `/ventas/suscripciones`. Simulación en `e2e/cobranza-simulada.ts` (opción `cobranzaSitio`).
  - **Pruebas:** `packages/schema/test/cobranza.test.ts`, `apps/worker/test/cobranza.test.ts`, `apps/api/test/cobranza.casos.ts` (al final de `sitio.e2e.test.ts`) y `apps/web/e2e/cobranza.spec.ts`.
- **Comprobantes electrónicos SUNAT (HU-1707, REQ-087, CP-148, CP-149, RN-18-4, RN-18-5, RN-18-9):**
  - **Modelo:** migración `20261117110000_comprobantes` con `Comprobante` (`(cobroId, tipo)` y `(serie, numero)` únicos, `Comprobante_referencia_check` para que solo la nota de crédito tenga referencia, montos `Decimal(10,2)`, estado, motivo, claves S3 e intentos), `SerieComprobante` (correlativo por serie), `EventoOse` y `DatosFiscales` (fila `principal`). `Comprobante` está en `TABLAS_ORGANIZACION` con su regla de cobro de otra organización.
  - **Reglas:** `@aptio/schema/comprobantes` (`rucValido`, `tipoPara`, `desglosar`, `detraccionDe`, `serieDe`, `numeroCompleto`, `montoEnLetras`, `xmlUbl`, `nombreArchivo`, `leerEventoOse`, `PROVEEDORES_OSE`, `validarDatosFiscales`, `validarReceptor`), pura.
  - **Worker:** `apps/worker/src/comprobantes.ts` con el contrato `ProveedorOse { codigo; emitir(envio) }`, `oseSimulado()` y `proveedoresOseDesdeEntorno` (DA-09), `pdfComprobante` con `pdf-lib`, `siguienteNumero(tx, serie, tipo)` con `FOR UPDATE`, `procesarComprobante(bd, datos, deps)` (idempotente; el correo se reclama con `updateMany` sobre `correoEnviadoEn`) y `crearTrabajadorComprobantes`. `Correo` admite `adjuntos`. Para sumar un proveedor real: implementar `ProveedorOse` con la firma del XML, leer sus secretos del entorno, registrarlo en `proveedoresOseDesdeEntorno` y en `PROVEEDORES_OSE`, y su webhook en `ComprobantesService.secreto`.
  - **Colas:** `DatosComprobante` suma `tipo: 'NOTA_CREDITO'` y `comprobanteId`; `opcionesTareaComprobante(cobroId, jobId)`, `idTareaNotaCredito` e `idTareaReenvio`.
  - **API:** `apps/api/src/ventas/comprobantes.service.ts` (su propia `Queue` de `comprobantes`, `listar`, `archivo`, `reenviar`, `datosFiscales`, `guardarDatosFiscales`, `recibirWebhook`, `encolarNotaCredito`) y `comprobantes.controller.ts` (`ComprobantesController`, `DatosFiscalesController` y `WebhooksOseController`, con `cuerpoCrudo` en `/webhooks/ose`). `CobrosService.reembolsar` encola la nota de crédito. `AlmacenService` se provee también en `VentasModule`.
  - **Web:** `vistas/VentasFacturacion.tsx` (`/ventas/facturacion`, superadmin), `api.comprobantes`, `api.archivoComprobante` (descarga con `fetch` y `Blob`), `api.reenviarComprobante`, `api.datosFiscales` y `api.guardarDatosFiscales`; la simulación en `e2e/comprobantes-simulados.ts` (`facturacionSitio`).
  - **Pruebas:** `packages/schema/test/comprobantes.test.ts`, `apps/worker/test/comprobantes.test.ts`, `apps/api/test/comprobantes.casos.ts` (al final de `sitio.e2e.test.ts`) y `apps/web/e2e/ventas-facturacion.spec.ts`.
- **Cambio de plan y cancelación (HU-1706, REQ-086, CP-147, RN-18-7):**
  - **Modelo:** migración `20261117100000_cambio_plan` con `CambioPlan` (planes de origen y destino, días, montos `Decimal(10,2)`, PENDIENTE, APROBADO o RECHAZADO, `eventoPagoId` único) y, en `Suscripcion`, `cancelarAlFin`, `canceladaEn`, `planProgramadoId` (relación `PlanProgramado`; la del plan pasa a `PlanSuscripcion`) y el estado CANCELADA. `Cobro` suma `cambioPlanId` y `Cobro_origen_check` se recrea con `num_nonnulls(...) = 1` sobre los tres orígenes. `TABLAS_ORGANIZACION` suma `CambioPlan`.
  - **Reglas:** `@aptio/schema/cambio-plan` (`diasDelPeriodo`, `prorrateo`, `validarCambio`, `ESTADOS_CAMBIO_PLAN`), pura.
  - **API:** `apps/api/src/ventas/cambio-plan.service.ts` (`suscripcion`, `cambiar`, `cambio`, `cancelar`, `reanudar` y `procesarCambio(tx, …)` que usa el webhook; tiene su propia `Queue` de `suscripciones` y la cierra en `onModuleDestroy`) y `cambio-plan.controller.ts` en `organizacion/suscripcion`. `SuscripcionesService` suma `pagarPruebaCambio` y `enviarTokenCambio`, y `procesar` cae en el cambio después de la solicitud y la compra. `CuotasService` exporta `estaCancelada` (la comprobación perezosa) y responde 402 SUSCRIPCION_CANCELADA.
  - **Colas y worker:** `@aptio/colas` suma `TAREA_VENCER_SUSCRIPCION`, `idTareaVencer` y `opcionesTareaVencer`; `apps/worker/src/suscripciones.ts` despacha por `job.name` y `procesarVencimiento` aplica la cancelación con un `updateMany` condicional.
  - **Web:** `vistas/PlanSuscripcion.tsx` (`/plan`, solo ADMINISTRADOR en `App.tsx` y `menu.ts`); las utilidades de pago compartidas (`fecha`, `mensajeDe`, `cargarCulqi`) pasan a `vistas/pagos.ts`. El método del cliente es `api.cambiarDePlan` (`api.cambiarPlan` es el de Ventas › Planes). La simulación vive en `e2e/cuotas-simuladas.ts` con `cuotaSitio.plan` (`PLANES_SIM`, hoy fijo en el 25 de noviembre, 15 de 30 días).
  - **Pruebas:** `packages/schema/test/cambio-plan.test.ts`, `apps/worker/test/suscripciones.test.ts`, `apps/api/test/cambio-plan.casos.ts` (al final de `sitio.e2e.test.ts`) y `apps/web/e2e/plan.spec.ts`.
- **Cuotas (HU-1705, REQ-085, CP-146, RN-18-6):**
  - **Modelo:** migración `20261117090000_cuotas` con `ConsumoCapsula` (`proyectoId` único, ventana, origen CUOTA o ADICIONAL) y `CompraCapsulas` (cantidad 1..10 con CHECK, montos, pasarela, estado, `eventoPagoId` único, ventana de acreditación). `Cobro.solicitudSuscripcionId` pasa a opcional y suma `compraCapsulasId` (1:N, `RESTRICT`), con el CHECK `Cobro_origen_check` (una de las dos). `TABLAS_ORGANIZACION` suma las dos tablas.
  - **Reglas:** `@aptio/schema/cuotas` (`ventanaMensual`, `calcularCuota`, `origenDelConsumo`, `validarCantidadAdicionales`, `precioUnitarioAdicional`, `precioAdicionales`, `LIMITES_ADICIONALES`), pura.
  - **API:** `apps/api/src/ventas/cuotas.service.ts` (`cuota`, `consumir(tx, …)` que llama `GeneracionesService.lanzar` tras el bloqueo del proyecto, `comprar`, `compra`, `procesarCompra` que usa el webhook) y `cuotas.controller.ts` en `organizacion/cuota`. `VentasModule` exporta `CuotasService` y `GeneracionesModule` lo importa. `SuscripcionesService` suma `pagarPruebaCompra` y `enviarTokenCompra`, y `procesar` cae en la compra si no hay solicitud. `CobroDto` suma `compraCapsulasId` y `concepto`.
  - **Web:** `vistas/CuotaCapsulas.tsx` (`IndicadorCuota`, `CompraAdicionales`, `AvisoCuotaAgotada`, `CuotaProyectos` con la vuelta `?compra=`); `Proyectos.tsx` la muestra salvo al revisor del cliente y al superadmin; `GeneracionScorm.tsx` lee el 402 CUOTA_AGOTADA. Simulación en `e2e/cuotas-simuladas.ts` (opción `cuotaSitio` de `simularApi`).
  - **Pruebas:** `packages/schema/test/cuotas.test.ts`, `apps/api/test/cuotas.casos.ts` (al final de `sitio.e2e.test.ts`, también la concurrencia) y `apps/web/e2e/cuotas.spec.ts`.
- **Pasarelas (HU-1704, REQ-084, REQ-110, CP-144, CP-145):**
  - **Modelo:** migración `20261117080000_pasarelas` con `Cobro` (`eventoPagoId` único, FK a la solicitud `RESTRICT` y a la suscripción `SET NULL`), `PasarelaConfig` y los precios USD de `Plan`. Una prueba que borra solicitudes tiene que borrar antes sus cobros.
  - **Reglas:** `@aptio/schema/pasarelas` (`CATALOGO_PASARELAS`, `PASARELAS_POR_DEFECTO`, `validarCambioPasarela`, `validarOrdenPasarelas`, `completarPasarelas`, `elegirPasarela`, `monedasConPasarela`); `@aptio/schema/suscripciones` suma `MONEDAS`, `monedasDelPlan`, `monto2` y `centimos`, y `resumenCheckout` recibe la moneda; `PASARELA_PRUEBA` vale `'pruebas'`.
  - **API:** `apps/api/src/ventas/pasarelas/` con el contrato (`contrato.ts`) y un adaptador por pasarela (`pruebas.ts`, `stripe.ts`, `culqi.ts`, con sus funciones puras de firma y lectura). `PasarelasService` las registra y elige; `reemplazar(adaptador)` permite simular una pasarela en las pruebas e2e. `CobrosService` lista y reembolsa. Para agregar una pasarela: su código en `CODIGOS_PASARELA` y `CATALOGO_PASARELAS`, un adaptador con el contrato y su registro en `PasarelasService`.
  - **Colas:** `COLA_COMPROBANTES`, `TAREA_EMITIR_COMPROBANTE` y `opcionesTareaComprobante(cobroId)` en `@aptio/colas` (sin worker hasta la HU-1707).
  - **Sitio y web:** `politicaContenido(cookies, { pago })` y `CSP_CULQI` en `packages/sitio/src/servir.ts`; `pago.ts` con el selector de moneda y el paso 3 por tipo de pago. La vista `VentasPasarelas.tsx`; simulación en `e2e/pasarelas-simuladas.ts`.
  - **Pruebas:** `apps/api/test/pasarelas.test.ts` (firmas y lectura de las tres pasarelas), `apps/api/test/pasarelas.casos.ts` (al final de `sitio.e2e.test.ts`), `packages/schema/test/pasarelas.test.ts`, `apps/web/e2e/ventas-pasarelas.spec.ts` y los casos USD y Stripe de `suscripcion-pago.spec.ts`.
- **Suscripciones (HU-1703, REQ-083, CP-143, RN-18-2, RN-18-3):**
  - **Modelo:** migración `20261117070000_suscripciones` con `Suscripcion` (`organizacionId` único, `precioPactadoSinIgv`, `solicitudId` único) y `SolicitudSuscripcion` (`eventoPagoId` único, montos `Decimal(10,2)`, `atribucion` JSON con el `EnvioLead`). Las FK a `Plan` son `RESTRICT`: una prueba que borra planes tiene que borrar antes sus solicitudes y suscripciones.
  - **Reglas:** `@aptio/schema/suscripciones` (`rucValido`, `validarEmpresa`, `tipoComprobanteDe`, `resumenCheckout`, `sumarMeses`, `finPeriodo`, `slugOrganizacion`, `leerEventoPrueba`, `soles2`, `TARJETAS_PRUEBA`, `PASARELA_PRUEBA`). `@aptio/schema/planes` suma `RUTA_PAGO` y `enlacePlan`.
  - **API:** `apps/api/src/ventas/suscripciones.service.ts` (`crearCheckout`, `estado`, `pagarPrueba`, `recibirWebhook`, `firmar`, `firmaValida`) con `CheckoutPublicoController` y `WebhooksPagoController` (`@Publico()`). `configurarApp` monta `cuerpoCrudo(64 KB)` en `/api/v1/webhooks/pago` antes de los parsers: deja `req.body` como Buffer y marca la petición como leída. `VentasModule` importa `AuthModule` y `CaptacionModule` (que exporta `LeadsService`, con `guardarEnTransaccion` y `trasGuardar`). `TokensService` exporta `nuevoToken` y `VIGENCIA_BIENVENIDA_MS`.
  - **Colas y worker:** `COLA_SUSCRIPCIONES`, `TAREA_BIENVENIDA`, `DatosBienvenida` y `opcionesTareaBienvenida` en `@aptio/colas`; `apps/worker/src/suscripciones.ts` (`procesarBienvenida`, `correoBienvenida`, `crearTrabajadorSuscripciones`).
  - **Sitio:** `packages/sitio/src/pago.ts` (`SCRIPT_CHECKOUT`, `CSS_PAGO`, `TEXTOS_PAGO`, `ARCHIVO_CHECKOUT`); `renderizarPago` y `tienePago` en `render.ts`; `resolverPedido` sirve `_checkout.js`. `scripts/lighthouse.ts` mide `/pago?plan=productora` (SEO informativo: no se indexa).
  - **Web (simulación):** `e2e/suscripciones-simuladas.ts` (`checkoutsSim`) atiende `/publico/planes/*` y `/publico/checkout*` en `simularApi`.
  - **Pruebas:** `packages/schema/test/suscripciones.test.ts`, `packages/sitio/test/pago.test.ts`, `apps/worker/test/suscripciones.test.ts`, `apps/api/test/suscripciones.casos.ts` (al final de `sitio.e2e.test.ts`; en las pruebas el cuerpo del webhook va como texto, no como Buffer, para que supertest no lo serialice) y `apps/web/e2e/suscripcion-pago.spec.ts`.
- **Planes (HU-1702, REQ-082, PNT-35, CP-141, CP-142):**
  - **Modelo:** migración `20261117060000_planes` con `Plan` y `PlanesAjustes` (registro único `ID_PLANES_AJUSTES = 'planes'`, exportado por `@aptio/db`). La semilla hace upsert por slug de `PLANES_DE_EJEMPLO` con `ficticio: true`.
  - **Reglas:** `@aptio/schema/planes` (`validarPlan(v, { parcial })`, `validarPlanCompleto`, `validarAjustesPlanes`, `precioAnualDe`, `ahorroAnualDe`, `conIgv`, `soles`, `planesPublicos`, `RUTA_AGENDAR_PLAN`). En `sitio-versiones`, `Instantanea.planes` lo arma `armarPlanes` solo si `muestraPlanes(paginas)`; `planesServidos(inst, entorno)` es lo que se sirve (sin ficticios en producción); `ficticiosDeInstantanea` suma los planes.
  - **API:** `apps/api/src/ventas/` (`VentasModule`): `PlanesController` (`@Roles('SUPERADMIN')`) y `PlanesPublicoController` (`@Publico()`, `GET /publico/planes/:slug` desde `ultimaVersion`). `VersionesService.revisarFicticios` suma los planes ficticios visibles si hay bloques `planes` o `precios` visibles en páginas publicadas.
  - **Sitio:** `packages/sitio/src/planes.ts` (`SeccionPlanes`, `CSS_PLANES`, `TEXTOS_PLANES`), con los casos `planes` y `precios` en `render.ts`; `instantaneaDeEjemplo(entorno, { planes: true })` suma /precios, que mide `scripts/lighthouse.ts`.
  - **Web:** `vistas/VentasPlanes.tsx`, el grupo «Ventas» del menú (superadmin), `api.planes()`, `crearPlan`, `cambiarPlan`, `ordenarPlanes` y `guardarAjustesPlanes`; la simulación en `e2e/planes-simulados.ts` (`planesSitio` en `simularApi`).
  - **Pruebas:** `packages/schema/test/planes.test.ts`, `packages/sitio/test/planes.test.ts`, `apps/api/test/planes.casos.ts` (cargado al final de `sitio.e2e.test.ts`; respalda y repone los planes, que son globales) y `apps/web/e2e/ventas-planes.spec.ts`.
- **Organizaciones (HU-1701, REQ-081, CP-139, CP-140, ADR-012):**
  - **Modelo:** sin tablas nuevas. La migración `20261117050000_organizacion_base` es un `INSERT … ON CONFLICT ("slug") DO NOTHING` que crea «AulasEducativas» (`aulas-educativas`) si falta; es idempotente.
  - **`@aptio/db`:** `src/organizaciones.ts` exporta `TABLAS_ORGANIZACION` (13 tablas raíz y si su `organizacionId` es opcional), `verificarOrganizaciones(bd)` (`{ conteos, inconsistencias, integra }`) y `organizacionDeIds(bd, ids)` (entidad y organización de cada UUID, en raíces e hijas, con un `UNION ALL` por `id = ANY($1::uuid[])`). Todo el SQL usa nombres fijos; los ids van como parámetro.
  - **Comando:** `pnpm --filter @aptio/db verificar-organizaciones` (`prisma/verificar-organizaciones.ts`) imprime los conteos y sale con 0 (íntegro), 1 (inconsistencias) o 2 (sin base).
  - **API:** `comun/acceso-cruzado.ts` con `AuditorAccesoCruzado` e `idsDeRuta`. `FiltroErrores` lo recibe en el constructor (`configurarApp` le pasa `BaseDatosService.cliente`) y, después de enviar un 404, llama `revisar(req)`: si el usuario tiene organización y algún UUID de `req.params` es de otra, crea la fila `ACCESO_OTRA_ORGANIZACION` con `organizacionId` null. Un servicio nuevo no tiene que hacer nada: basta con responder 404 al filtrar por `organizacionDe(u)`.
  - **Pruebas:** `packages/db/src/organizaciones.test.ts` (crea bases temporales `aptio_cp140_*` con `migrate deploy` y las borra) y `apps/api/test/organizaciones.e2e.test.ts` (matriz de 15 peticiones cruzadas).
- **Cookies (HU-1606, REQ-079, PNT-38, CP-137, RN-17-6):**
  - **Reglas:** `@aptio/schema/cookies` es puro y corre en la API, la web, el sitio y las pruebas. Expone `CATEGORIAS_COOKIES`, `CATEGORIA_ETIQUETA` (ga4 y gtm → analitica, metaPixel → publicidad), `CLAVE_COOKIES` (`aptio.cookies`), `VIGENCIA_MESES` (12), `cookiesPublicadas` (null sin IDs o con el aviso oculto), `leerDecision`, `venceEn`, `motivoParaPreguntar`, `etiquetasACargar`, `nuevaDecision`, `DOMINIOS_ETIQUETA` y `dominiosCsp`.
  - **Ajustes:** `AjustesSitio.cookies` (`visible`, `version`) en la columna Json de `SitioAjustes`, sin migración; `CambiosAjustes.cookies` acepta `visible` y `subirVersion`. `ajustesPublicados` suma `sitio.cookies` a la instantánea, y `CAMPOS_PUBLICADOS` del servicio incluye `analitica` y `cookies` para los pendientes.
  - **Sitio (`@aptio/sitio`):** `src/cookies.ts` con `SCRIPT_COOKIES`, `CSS_COOKIES`, `TEXTOS_COOKIES`, `ARCHIVO_COOKIES` (`_cookies.js`), `ARCHIVO_COOKIES_JSON` (`_cookies.json`, no se sirve; lo lee la API para la CSP), `ANCLA_COOKIES` y `atributosCookies`. `renderizarPagina` y `renderizarGracias` suman el script con sus `data-*` y el enlace del pie (no la 404); `servir.ts` agrega `politicaContenido(cookies)` y la opción `cookies` de `cabecerasSitio` (solo `pagina`).
  - **API:** `SitioPublicoService` lee `_cookies.json` de la versión (con caché por versión) y el controlador lo pasa a `cabecerasSitio`.
  - **Web:** `TarjetaPrivacidad` en `vistas/SitioAjustes.tsx`; la API simulada pasa las cookies de la última versión a las cabeceras.
  - **Pruebas:** `packages/schema/test/cookies.test.ts`, `packages/sitio/test/cookies.test.ts`, los casos de ajustes en `apps/api/test/sitio-ajustes.casos.ts`, `apps/web/e2e/sitio-cookies.spec.ts` (CP-137 con la red interceptada) y `apps/web/e2e/sitio-ajustes.spec.ts`; `scripts/lighthouse.ts` mide con el aviso visible.
- **Chatbot (HU-1604, REQ-077, PNT-32, CP-133, CP-134, RN-17-4, IA-20):**
  - **Modelo:** `SitioChatbot` (fila `chatbot`), `SitioChatRapida`, `SitioChatFuente` y `SitioConversacion` (mensajes en JSON, resultado y `expiraEn`), con la migración `20261117010000_chatbot`.
  - **Reglas:** `@aptio/schema/chatbot` es puro y corre en la API, la web, el sitio y las pruebas. Expone `LIMITES_CHAT`, `AJUSTES_CHATBOT_POR_DEFECTO`, `validarAjustesChatbot`, `enHorario` y `textoHorario` (hora de Lima, fin excluido), `validarRapida`, `validarFuente`, `fuentesDeInstantanea` (ids `pagina:<ruta>` y `pregunta:<id>`, sin ficticios en producción), `fuentesManuales` (`manual:<id>`), `seleccionarFuentes` (6 fuentes y 12 000 caracteres), `validarEntradaChat`, `subirResultado`, `expiraEn`, `respuestaControlada`, `prepararSalidaChatbot`, `erroresSalidaChatbot`, `respuestaDeSalida` y `chatbotPublico`. `validarReserva` de `@aptio/schema/agenda` acepta `via: chatbot` (`VIAS_RESERVA`) y entonces exige el nombre.
  - **IA-20:** `packages/ai/prompts/IA-20.v1.md`, `esquemas/IA-20.salida.schema.json` (estricto) y `casos/loto/salidas/X-IA-20-chatbot.json`; `fuentesChatParaPrompt` arma el bloque de fuentes y `chatbotSimulado` responde en modo simulado citando la primera fuente.
  - **API:**
    - `ChatbotService`: el panel con auditoría CHATBOT_*, `conversaciones()` (borra las vencidas), `publico()`, `conversar()` con el límite de 10 por minuto en memoria (`reiniciarLimite` para las pruebas) y `responder()`, que nunca lanza: corre IA-20 con `ejecutarTarea`, un `TrabajoIA` de la plataforma, el tope de gasto y la espera de 20 s (`esperaIaMs` y `proveedor` se cambian en las pruebas), y cae en `respuestaControlada`.
    - `ChatbotController` es el del superadmin; `ChatbotPublicoController` atiende `POST /publico/chat` y `GET /s/_chatbot.json` y va primero en `CaptacionModule`.
    - `LeadsService` y `AgendaService` llaman a `ChatbotService.marcar` cuando llega `via: chatbot` con `conversacionId` (lead y demo).
  - **Sitio (`@aptio/sitio`):** `src/chat.ts` con `SCRIPT_CHAT`, `CSS_CHAT`, `TEXTOS_CHAT_SITIO`, `ARCHIVO_CHAT`, `ARCHIVO_CHATBOT_JSON`, `RUTA_CHAT_API`, `CLAVE_CHAT` y `ANCLA_CHAT`. `renderizarSitio` suma `_chat.js` a toda versión, `Documento` lo carga (`chat: true`) y `sinScriptsOpcionales` lo quita. El script arma todo con `textContent` (el único `innerHTML` es el ícono), usa `credentials: 'omit'` y no se carga en `/pago*`. `chatbotDeEjemplo` alimenta Lighthouse, que también falla si un desplazamiento viene de `.ch-*`.
  - **Web:** `vistas/CaptacionChatbot.tsx` en `/captacion/chatbot` (Captación queda Popups, Chatbot, Agendamiento, Leads); `e2e/chatbot-simulado.ts` reproduce el chatbot con las mismas funciones y `chatbotSitio` lo configura en la API simulada.
  - **Pruebas:** `packages/schema/test/chatbot.test.ts`, `packages/ai/test/chatbot-ia.test.ts`, `packages/sitio/test/chat.test.ts`, `apps/api/test/chatbot.casos.ts` y `apps/web/e2e/captacion-chatbot.spec.ts`.
- **Agendamiento (HU-1605, REQ-078, PNT-33, CP-135, CP-136, RN-17-5):**
  - **Modelo:** `AgendaTipo`, `AgendaAsesor` (muchos a muchos implícito), `AgendaAjustes` (fila `agenda`) y `AgendaCita`, con la migración `20261117000000_agenda`. El índice único parcial `AgendaCita_asesor_inicio_confirmada_key` solo está en la migración: Prisma no declara índices parciales, así que `migrate diff` sale vacío y no hay que agregarlo al `schema.prisma`.
  - **Reglas:** `@aptio/schema/agenda` es puro (sin Node) y corre en la API, el worker, la web y las pruebas. Expone la hora de Lima (`fechaLima`, `horaLima`, `deLima`, UTC−5 fijo), `feriadosPeru` con `pascua`, `franjasLibres`, `asesoresLibres`, `elegirAsesor`, `validarAjustesAgenda`, `validarTipo`, `validarAsesor`, `validarReserva` (reusa `validarEnvioLead` con `via: agendador`), `etapaTrasAgendar`, `recordatoriosPorProgramar`, `textoFechaCita`, `invitacionIcs` y `enlaceGoogleCalendar`.
  - **Cola:** `@aptio/colas` suma `COLA_AGENDA`, `TAREA_AGENDA`, `AVISOS_AGENDA`, `idTareaAgenda` (id fijo por cita y aviso, para quitar los recordatorios al cancelar) y `opcionesTareaAgenda`.
  - **Worker:** `src/agenda.ts` con `procesarAvisoAgenda` (vuelve a leer la cita, `motivoParaOmitir`, envía y marca la fecha) y `crearTrabajadorAgenda`. `Correo` admite `copia` y `calendario` (nodemailer `cc` e `icalEvent`).
  - **API:**
    - `AgendaService`: el panel (ajustes, tipos con orden, asesores, citas), `publica()`, `reservar()` (transacción con `pg_advisory_xact_lock` por asesor en orden y el P2002 del índice como 409), `porToken`, `cancelarPorToken` y la cola con plazo de 3 s.
    - `AgendaController` es el del superadmin. `AgendaPublicoController` atiende `POST /publico/citas`, `POST /publico/citas/cancelar`, `GET /s/_agenda.json` y `GET` y `POST /s/_cita`; el `POST` se excluye del prefijo en `app.ts`.
    - `LeadsService.registrarAgendado` guarda el lead, aplica `etapaTrasAgendar` y lo encola al CRM.
  - **Sitio (`@aptio/sitio`):** `src/agenda.ts` con `SCRIPT_AGENDA`, `CSS_AGENDA`, `TEXTOS_AGENDA` y las rutas. El bloque `agendador` reserva `min-height` y deja el respaldo en `<noscript>`; `tieneAgendador` decide si la versión trae `_agenda.js`; `renderizarCita` arma la página del enlace. `agendaDeEjemplo` alimenta Lighthouse, que ahora mide también `/agendar-demo`.
  - **Web:** `vistas/CaptacionAgendamiento.tsx` en `/captacion/agendamiento`; `e2e/agenda-simulada.ts` reproduce el agendador con las mismas funciones y `agendaSitio` lo configura en la API simulada.
  - **Pruebas:** `packages/schema/test/agenda.test.ts`, `packages/sitio/test/agenda.test.ts`, `apps/worker/test/agenda.test.ts`, `apps/api/test/agenda.casos.ts` y `apps/web/e2e/captacion-agendamiento.spec.ts`.
- **Leads con origen y UTM (HU-1601, REQ-074, PNT-34, CP-128, RN-17-1):** modelo `Lead` (migración `20261113220000_leads`). Las reglas viven en `@aptio/schema/leads` (`ORIGENES_LEAD`, `VIAS_LEAD`, `ETAPAS_LEAD`, `leerUtm`, `resumenUtm`, `atribuir`, `validarEnvioLead`, `leadNuevo`, `fusionarLead`, `leadsACsv`, `celdaCsv`). En `@aptio/sitio`, `captacion.ts` (`SCRIPT_CAPTACION`, `CLAVE_SESION`, `RUTA_LEAD`, `RUTA_GRACIAS`) y en `render.ts` el bloque `formulario_contacto`, `renderizarGracias` y `renderizarErrorFormulario`; `POLITICA_CONTENIDO` permite `script-src 'self'`. En la API, el módulo `captacion` (`LeadsService` con el límite en memoria y el aviso por `CorreoService`, `LeadsController` solo SUPERADMIN y `LeadsPublicoController` con `POST /publico/leads` y `POST /s/_lead`, excluida del prefijo en `app.ts`). En la web, la vista `CaptacionLeads` y el grupo «Captación» de `menu.ts` (el superadmin ya no se redirige a `/sitio` desde `/captacion/*`). Pruebas: `packages/schema/test/leads.test.ts`, `packages/sitio/test/captacion.test.ts`, `apps/api/test/leads.casos.ts` (importado al final de `sitio.e2e.test.ts`, en serie) y `apps/web/e2e/captacion-leads.spec.ts`; Playwright no intercepta el pedido que sigue a un 303, así que se mira la respuesta y después se abre la página de gracias.
- **SEO para IA (HU-1513, REQ-072, PNT-30, CP-126, CP-127, IA-19):** `SitioSeo` suma `llmsTxt` y `rastreadoresBloqueados`; tablas `SitioPreguntaIa` y `SitioPropuestaIa`; `TrabajoIA.organizacionId` es opcional (migración `20261113210000_sitio_seo_ia`). Las reglas viven en `@aptio/schema/sitio-seo-ia` (`RASTREADORES_IA`, `aplicarRastreadores`, `robotsDeRastreadores`, `validarLlmsTxt`, `armarLlmsTxt`, `aplicarMenciones`, `validarPreguntaObjetivo`, `erroresPropuestasIa`, `propuestasNuevas`) y las usan igual la API y la web. `robotsTxt` de `@aptio/sitio` recibe los bloqueados y `renderizarSitio` escribe `llms.txt` (`ARCHIVO_LLMS`) solo si tiene contenido. `SeoIaService` ejecuta IA-19 con `ejecutarTarea` dentro de la solicitud, sin cola: su campo `proveedor` se reemplaza en las pruebas para simular una salida no válida. Un campo nuevo de la instantánea se agrega solo cuando no tiene su valor por defecto, para que las versiones anteriores no muestren cambios pendientes. En la web, `SitioSeoIa.tsx` (`/sitio/seo-ia`) y `seoIaSitio` en la API simulada de Playwright.
- **Landings por sector (HU-1514, REQ-092, RN-16-9):** `SitioPagina` suma `tipo` (`general` o `sector`), `sector`, `portada` (JSON `{ titulo, texto }`), `metaTitulo` y `blogCategoriaInicial` (migración `20261113170000_sitio_landings_sector`). Las reglas viven en `@aptio/schema/sitio-sectores`: `slugSector` y `rutaSector`, `aplicarCambiosSector` (mezcla y valida; vacío = null; «General» no vale), `faltantesParaPublicar`, `PLANTILLA_SECTOR`, `sectorPublicado` y `testimoniosDeSector`; las usan `SitioService` (`crearLanding` en una transacción con los bloques de la plantilla ocultos, y en `cambiar` los 422 NO_ES_LANDING y LANDING_INCOMPLETA), las vistas `SitioPaginas.tsx` (`NuevaLanding`), `FichaLanding.tsx` y `SitioContenido.tsx` (el select de sector) y la simulación de Playwright. `armarPagina` pone `sector` en la página, filtra los testimonios por sector y deja pasar las preguntas de `/` con `elementosDeBloque(…, otrasRutas)`. En `@aptio/sitio`, `landingsDe(inst, idioma)` alimenta el bloque `sectores` y la columna del pie; la portada y el `<title>` salen de `sector`. El sitio de ejemplo (`instantaneaDeEjemplo`) trae las landings del prototipo, que la base no tiene.
- **Menú y pie (HU-1506):** `SitioEnlace` (migración `20261113130000_sitio_enlaces`) guarda el menú (`zona` `menu`, sin padre) y el pie (`zona` `pie`: columnas sin padre y enlaces con `padreId`, borrado en cascada). Las reglas viven en `@aptio/schema/sitio-navegacion`: `validarRuta`, `validarTextoEnlace`, `validarUbicacion`, `hermanosDe`, `arbolNavegacion` y `navegacionPublica`; el orden reutiliza `validarOrden` de `sitio-bloques`, por grupo de hermanos (`zona` y `padreId`). `NavegacionService` y `NavegacionController` sirven `/sitio/navegacion`, y `PublicoController` suma `GET /publico/navegacion`. La web lo muestra en `SitioNavegacion.tsx`, dentro de `SitioPaginas.tsx`, y la API simulada acepta la opción `enlacesSitio`.
- **Datos ficticios (HU-1505):** `entornoSitio`, `ficticiosVisibles`, `bloqueaPublicacion` y `elementosParaPublico` viven en `@aptio/schema/sitio-ficticios`. La API lee el entorno con `entornoActual()` (`apps/api/src/sitio/entorno-sitio.ts`, en cada uso, así las pruebas cambian `process.env.SITIO_ENTORNO`) y el worker pasa el entorno a `publicarProgramadas(bd, ahora, entorno)`. En la API simulada, la opción `entornoSitio` (por defecto `produccion`).
- **Contenido del sitio (HU-1504):** las colecciones y sus campos (`COLECCIONES_CONTENIDO`), `validarDatos` (texto plano, RN-16-7), `mezclarDatos` y `elementosDeBloque` viven en `@aptio/schema/sitio-contenido`; las usan `ElementosService`, `SitioService.publica`, `SitioContenido.tsx` y la API simulada. Sumar un campo es agregarlo ahí (sin migración, `datos` es JSON) y al texto de `DatosElemento` del OpenAPI.
- **Bloques del sitio (HU-1503):** el catálogo cerrado (`CATALOGO_BLOQUES`, `TIPOS_BLOQUE`) y las funciones puras de orden (`ordenAlFinal`, `validarOrden`, `aplicarOrden`, `moverBloque`, `compactarOrden`, `bloquesPublicos`) viven en `@aptio/schema/sitio-bloques`; las usan `BloquesService` de la API y `EditorPaginaSitio.tsx`. Sumar un tipo de bloque es agregarlo ahí (y al enum `TipoBloque` del OpenAPI). En la base el tipo es texto; lo valida el DTO con `IsIn(TIPOS_BLOQUE)`.
- **Páginas del sitio (HU-1502):** la regla de la ruta (`RUTA_SITIO`) y la publicación de las programadas (`publicarProgramadas(bd, ahora)`) viven en `@aptio/db/src/sitio.ts`, para que la API y el worker usen las mismas; las pruebas la llaman con un reloj controlado.
- **Auditoría:** las acciones relevantes dejan una fila en `Auditoria` (por ejemplo, `MATERIAL_AGREGADO` o `RECURSO_SUBIDO`).

### 11.2 Trabajos en segundo plano

- **Nada pesado en la petición.** La API encola con `ColasService.encolar(cola, { trabajoId, organizacionId, tarea })` y el worker despacha por `tarea` en `apps/worker/src/index.ts`:

  | Tarea | Cola | Qué hace |
  | --- | --- | --- |
  | `EXTRAER_TEXTO` | `media` | Extrae el texto por página |
  | `TRANSCRIBIR` | `media` | Transcribe video y audio |
  | `GENERAR` | `ia` | Corre la generación por etapas |

- **Organización:** el worker vuelve a buscar cada entidad con la `organizacionId` del trabajo y nunca procesa datos de otra organización.
- **Si no se puede encolar,** la entidad queda en `error` con un motivo legible y nunca en `pendiente` para siempre.
- **Avance en vivo:** se publica con `publicarEvento` (`@aptio/colas`) y la API lo reenvía por SSE.
- **Id del trabajo:** BullMQ descarta un trabajo con un id repetido y no acepta «:» en un id propio. La generación usa `{generacionId}-{intento}`; `GeneracionesService.intento()` cuenta las auditorías `GENERACION_CONTINUADA` y `NARRACIONES_REGENERADAS`.

### 11.3 Tareas de IA

- Prompts versionados en `packages/ai/prompts/IA-xx.vN.md`. **Cambiar un prompt = nueva versión** (`.v2.md`), sin editar la anterior.
- Toda salida se valida contra `packages/ai/esquemas/IA-xx.salida.schema.json` antes de usarse. `ejecutarTarea` reintenta con los errores hasta 3 intentos y, si sigue fallando, lanza `SalidaNoValida`: **nunca se guarda una salida a medias**.
- El modelo ve el esquema: `ejecutarTarea` agrega al mensaje de sistema el resultado de `esquemaSalida(tarea)` dentro de `<esquema_salida>`. `esquemaSalida` (`packages/ai/src/simulado.ts`) copia los `$ref` al esquema del curso en `$defs` con el prefijo `curso_`, porque el prompt debe ser autocontenido. No cambies el prompt para describir el esquema a mano: si cambias un esquema, el prompt lo recibe solo. `describirError` arma los mensajes del reintento (campo que sobra con los permitidos, campo que falta, valores de un `enum`); necesita Ajv con `verbose: true`.
- Las reglas propias de una etapa van como `validarExtra` (devuelven `string[]` de errores, que vuelven al modelo en el reintento). Se aplican solo con un proveedor real, porque el simulado responde siempre el caso LOTO.
- Todo texto del cliente va neutralizado dentro de `<material_cliente>`: `paginasParaPrompt`, `materialParaPrompt` y `textoSeguro`. El texto del cliente nunca puede cambiar las instrucciones.
- Cada llamada queda en `TrabajoIA` con proveedor, modelo, versión del prompt, consumo, intentos y costo, también si falla (`tareaRegistrada` en `apps/worker/src/ia.ts`). Las tarifas están en `TARIFAS` (`packages/ai/src/texto.ts`).

### 11.4 Web

- Referencia visual: `docs/diseno/prototipo-unificado.html` y `docs/diseno/DESIGN.md`. Usa solo los tokens de `@aptio/ui`, la escala de 6 tamaños de letra y márgenes de 32 px (16 px en celular, sin desborde horizontal a 390 px).
- Los archivos de componentes solo exportan componentes (regla de oxlint). Las funciones auxiliares van a `apps/web/src/formato.ts`.
- Cada vista nueva se prueba en Playwright con la API simulada (`apps/web/e2e/api-simulada.ts`), que imita el avance del worker en cada consulta.
- Las interacciones funcionan con dedo, ratón y teclado, y cumplen la accesibilidad de `docs/05-interacciones.md`.

### 11.5 Reproductor (`@aptio/player`)

- Es el mismo código en la vista previa y en el paquete (decisión 3). Sin dependencias: no agregues librerías, el empaquetado debe seguir bajo 300 KB comprimido (`test/paquete.test.ts`, CP-085; hoy pesa 12 KB).
- Entrada: `montar(contenedor, curso, { kit, revision, inicio, marco, urlRecurso, alCambiar })`. Con `marco: false` dibuja solo la pantalla, sin barra, pie ni atajos de teclado (lo usa la Revisión). Se monta en un Shadow DOM propio; los estilos viven en `src/estilos.ts` con variables `--ap-*` que salen del kit.
- Las reglas de avance (`src/navegacion.ts`) y el seguimiento (`src/seguimiento.ts`) son funciones puras: cualquier patrón nuevo las reutiliza.
- Patrones (HU-1103): `src/patrones.ts` (`patronDe`, `estaciones`, `estadoEstacion`, `entradaEstacion`) y el marco en `reproductor.ts`, que pone `data-patron` en la raíz. Un patrón cambia solo el marco: Anterior y Siguiente se mantienen (mismo nombre accesible, `aria-describedby="ap-motivo"` en Siguiente; úsalo en las pruebas en lugar de clases) y todo pasa por `irA` y `motivoBloqueo`. Los elementos flotantes (zonas, marcador, botones) reservan espacio en `.ap-escena` para no tapar el foco. `estado()` trae `patronAplicado` y `enMapa`.
- Marco (HU-1104): `marcoDe(nav)` devuelve `{ base, cabecera, progreso, avance, menu, marcador, barra }` desde la tabla `MARCOS` de la base y, si el patrón es `personalizado`, sobrescribe solo las opciones válidas. El reproductor dibuja desde el marco, nunca preguntando por el nombre del patrón: si agregas una opción, súmala a `Marco` y a `MARCOS`. La raíz lleva `data-barra`, `data-cabecera` y `data-marcador` para los estilos. `estado().marco` lo expone a las pruebas.
- Cada interacción es una función `(datos, ctx) => HTMLElement` en `src/interacciones/` que llama `ctx.terminar({ completada, puntaje })`. Todo con botones; el orden barajado usa `barajar(lista, clave)` con el id de la pantalla para que vista previa y paquete coincidan.
- Reanudación (HU-1105): `montar(..., { reanudar: { pantallaId, vistas, resultados, preguntar }, alReanudar })` restaura el avance y, con `preguntar`, muestra el aviso «¿Continuar donde lo dejaste?» dentro del Shadow DOM. La decisión y la restauración son funciones puras en `src/reanudacion.ts`. `suspend_data` v2 vive en `src/suspend.ts` (`2|<huella>|<idioma>|<vistas>|<pos:c:p[:intentos]>`; la huella sale de `huellaCurso(curso.id, orden)`) y se sigue leyendo v1. `leerSuspend` nunca lanza: lo inválido devuelve `null`. `conectarScorm12` no hace commit al entrar, no degrada un `lesson_status` cerrado y, con `mejorNota`, no baja `score.raw`. `iniciarPaquete` no reporta nada hasta que el participante elige. Si cambias el formato, súbele la versión y conserva la lectura de las anteriores.
- Modo diagnóstico (HU-1204): `src/diagnostico.ts` (`RegistroDiagnostico`, `informeDiagnostico`, `navegadorResumido`) es lógica sin DOM; `src/panel-diagnostico.ts` es el panel. `buscarApi(ventana, registro)` y `conectarScorm12(api, { registro })` anotan solos: si agregas una llamada al LMS, pásala por `llamar(..., nota)` para que quede en el registro. Nunca leas datos del participante; si hiciera falta, agrégalos a `ELEMENTOS_PRIVADOS`. Si cambias la forma del informe, súbele `version` (lo guardan las fichas de los clientes). `DatosPaquete.diagnostico: false` lo desactiva (lo pone `construirScorm12` con `incluirDiagnostico: false`).
- HTML (HU-1203): con `DatosPaquete.modo: 'html'`, `conectarPaquete` no toca `API`, `parent` ni `opener` y no avisa; tampoco hay modo diagnóstico. No agregues `fetch` al camino del paquete: en `file://` no funciona. Los SVG y los WebVTT van en `datos.js`.
- Accesibilidad (HU-1401): no uses `disabled` en un control que puede tener el foco en ese momento (una carta emparejada usa `aria-disabled`); si una acción quita o desactiva el control enfocado, mueve el foco con `enfocar(el)` de `interacciones/comun.ts` (espera a que el elemento esté en la página). `pieResultado` ya enfoca el resultado; el texto que debe leerse al empezar o al pasar de paso lleva `tabindex=-1` y `data-enfocar` (`inicioDe` lo busca al repetir). Los colores del kit que se usan como texto pasan por `colorLegible` (`src/contraste.ts`) y se exponen como `--ap-bien-texto`, `--ap-mal-texto` y `--ap-foco`; no pongas `var(--ap-secundario)` como color de texto.
- Créditos (HU-1406): `montar(..., { creditos })` suma el botón «Créditos» a la barra (solo con marco); `src/creditos.ts` (`abrirCreditos`) dibuja el diálogo modal, deja `inert` el resto de la raíz y devuelve el foco al botón. `DatosPaquete.creditos` lo pasa desde `datos.js`. Si agregas controles al diálogo, cambia el manejo de Tab, que hoy deja el foco en «Cerrar».
- Disparadores (HU-0610): `src/disparadores.ts` es lógica pura (`cumplidos`, `visibilidad`, `elementosConDisparador`, `ultimoSegundo`). El reproductor los evalúa en `seguirReloj`, en el `ended` del audio y en `reproducir` del editor; un «ir a» pasa por `motivoBloqueo` y, en el editor, llama a `alSalto({ pantallaId, bloqueado })` en lugar de cambiar de pantalla. Las clases son `ap-oculto-el` (oculto en Capas), `ap-fuera` (fuera de su tiempo) y `ap-disparo-oculto` (ocultado por un disparador). En el esquema, `@aptio/schema/disparadores` tiene `erroresDisparadores` y `purgarDisparadores`; `disparadores` está en `CLAVES_RETOQUE`, así que un patch de IA no lo toca. En la web, la lógica del panel está en `vistas/disparadores-panel.ts` y el componente en `PanelDisparadores.tsx`.
- Video (HU-0901): `src/video.ts` tiene la lógica pura (`preguntasVideo`, `preguntaAlcanzada(marcadores, resueltas, desdeS, hastaS)`, `videoCompleto`, `aciertaVideo`) y `videoInteractivo(bloque, ctx)`, que arma el video con la capa de la pregunta. `dibujarPantalla` lo usa a través de `ctx.video`; sin él, dibuja el video solo. La pregunta salta con `timeupdate` al cruzar su tiempo (no con `seeked`). Impedir adelantar (HU-0902) se decide en `seeking` con la función pura `saltoBloqueado(marcadores, resueltas, haciaS, impedirAdelantar)`, que devuelve la primera pregunta pendiente antes del destino; el aviso es un `p.ap-video-bloqueo[role=alert]`. La API recibe `reglasVideo` en el `PATCH` y la vista lo guarda junto con las preguntas (`Version { m, i }` en `VideoVista.tsx`). En `navegacion.ts`, `PantallaPlana.conVideo` da el motivo `video`. En el esquema, `@aptio/schema/marcadores` exporta `erroresMarcadores`; en la web, la lógica está en `vistas/video-marcadores.ts` y la vista en `VideoVista.tsx`. Para Playwright, `simularApi({ conVideo: true })` sirve `e2e/fixtures/video-60s.webm` (hecho con ffmpeg) con rangos, porque sin ellos Chromium no deja mover el video. Las pausas propuestas por la IA (HU-0903) usan las reglas puras de `@aptio/schema/pausas` (`erroresPausas`, `normalizarPausas`, `aplicarPausas`), el prompt `packages/ai/prompts/IA-09.v2.md` con `cambiosTema` en su esquema y el worker `apps/worker/src/pausas.ts` (`crearPausas`, que valida con `tareaRegistrada` y `validarExtra` y crea la `Propuesta`). El trabajo trae `propuesta.bloqueId` y `propuesta.materialId` (`@aptio/colas`). En el modo simulado, IA-09 devuelve `casos/loto/salidas/X-IA-09-pausas-p18.json`; en Playwright, `simularApi({ conVideo: true })` propone `PAUSAS_60S`.
- Para el paquete: `pnpm --filter @aptio/player construir` deja `packages/player/dist/aptio-reproductor.js` con `window.AptioReproductor.montar`.

### 11.5.1 Entrega (`@aptio/exporters`)

- `construirScorm12` arma el ZIP (HU-1202) y `construirHtml` la carpeta autocontenida (HU-1203). Las dos parten de `armarContenido` y `comprimir` (ZIP determinista), así que comparten las reglas de qué recursos entran: nunca `documento` (SUP-52) ni recursos de otro idioma (SUP-49).
- `validarExportacion(formato, curso, pesosRecursos, pesoReproductor, limiteMb, { origenLimite })` valida antes de exportar (HU-1201); `validarScorm12` es su atajo para SCORM. En HTML devuelve `limiteMb`, `suspendDataCaracteres` (y en la API `origenLimite`) en `null`. Si cambias qué recursos entran en `armarContenido`, cambia también la estimación de peso.
- La validación es pura y no lanza con un documento roto: devuelve los errores de esquema y lo que se pueda calcular. Solo `errores` impide exportar; el peso nunca (RN-12-2). Los textos de las alternativas están en `ALTERNATIVAS_PESO` y siguen a `docs/08-entregas-y-lms.md`.
- Créditos (HU-1406): `armarCreditos(recursos, organizacion, idioma)` de `src/creditos.ts` arma `{ aviso, filas }` o `null`; `construirScorm12` y `construirHtml` lo reciben como `creditos`. `esDeIa` deja fuera el proveedor `aptio` (`PROVEEDOR_APTIO`). Un proveedor nuevo suma su nombre comercial en `NOMBRE_PROVEEDOR`.
- Kit de gamificación (HU-1205): `construirKitGamificacion({ curso, marca, lms, idioma, png })` de `src/kit-gamificacion.ts` es puro; el PNG lo hace la función `png(svg, lado)` que se inyecta (en el worker, `pngDesdeSvg` de `apps/worker/src/insignias.ts` con `@resvg/resvg-js`, dependencia solo del worker). `insigniasDelCurso`, `planGamificacion`, `svgInsignia` y `guiaHtml` se pueden usar por separado; los pasos por LMS están en `src/kit-guias.ts` (`pasosGuia`, `VERIFICAR`). El ZIP sale con `comprimir`, así que es determinista.
- La API (`ExportacionesService.validar`) pide las filas de `Recurso` solo para ids con forma de UUID: los ids de ejemplo del caso LOTO no son filas y salen como faltantes.

### 11.5.2 Idiomas y traducción (M08)

- `@aptio/schema/traduccion` es la base: `textosDe(doc)` recorre los textos `{ es, en }` (un objeto con solo esas claves y `es` no vacío) con su ruta JSON Pointer y su pantalla; `aplicarTraducciones(doc, { ruta: en })` devuelve una copia; `huellaTexto` es la huella del español; `sincronizarFilas` dice qué filas crear, reiniciar y borrar; `erroresGlosario` y `erroresLote` validan la salida de IA-10. Las usan la API y el worker: no repitas esa lógica.
- IA-10 v2 (`packages/ai/prompts/IA-10.v2.md`): los textos van como JSON neutralizado (`neutralizar`) en `<material_cliente>` y el glosario en el bloque común. `erroresLote` va como `validarExtra`, así el reintento lleva los errores del glosario. El modo simulado (`traduccionSimulada` en `packages/ai/src/texto.ts`) lee el glosario del sistema y responde la traducción grabada si lo respeta, o «[EN] » más el español.
- Worker (`apps/worker/src/traducir.ts`): el despacho exige `tarea: 'IA-10'` y `traduccion: { cursoId }` en los datos del trabajo. `guardarLote` aplica solo lo que sigue Pendiente y con la misma huella, con reintento si la versión del curso cambió. Si cambias el tamaño del lote, cambia `LOTE_TRADUCCION`.
- API (`apps/api/src/traducciones/`): listar sincroniza en una transacción; editar pasa por `CursosService.guardar` (ahora exportado por `CursosModule`).
- Web: `IdiomasVista.tsx` (PNT-11) sigue el patrón de Entrega para el avance (SSE `trabajo` más consulta de `/trabajos/{id}` cada 2 s).
- Desbordes (HU-0803): `limiteDe(doc, ruta)` clasifica la ruta con `componenteDe` (un bloque de texto por su `rol`; el resto por la forma de la ruta con `#` en lugar de las posiciones, en `COMPONENTES`) y devuelve el límite de `LIMITE_CARACTERES`. Un componente nuevo del esquema suma su forma en `COMPONENTES`; la prueba «el componente de cada forma de ruta de LOTO» falla si una forma cambia de tipo. En el worker, `guardarLote` devuelve los textos largos y `proponerCortas` pide su versión corta (con `erroresLimite` como validación extra) sin pedir dos veces la misma ruta en un trabajo. `sincronizarFilas` devuelve también `desbordar`.
- Paquete bilingüe (HU-0804): en `packages/player/src/reproductor.ts`, `montar` es un envoltorio que guarda el `Reproductor` de `montarUno` y lo reemplaza al cambiar de idioma (`destruir` y montar de nuevo con `reanudar` y `inicio` de la pantalla actual); el objeto devuelto delega en el actual, así quien lo guardó sigue mandando. El botón `.ap-idioma` sale con `es` y `en` en `opciones.idiomas ?? curso.idiomas`; `alCambiarIdioma(idioma, estado)` avisa. En el paquete, `iniciarPaquete` elige el idioma con `idiomaInicial` (lo guardado en suspend_data si el curso lo trae) y `ConexionScorm12.cambiarIdioma` cambia el idioma que se codifica. El exportador tiene `bilingue.ts` (`cursoBilingue`, `textosEnIngles`, `pantallasSinVozIngles`); `armarContenido` recibe `modoIdioma` y filtra los recursos por `idiomas`. `OpcionesValidacion` suma `modoIdioma` y `desbordes`. En las pruebas, `traducirLoto` (`packages/exporters/test/loto.ts`) da el LOTO con «[EN] …» y `simularApi({ cursoTraducido: true })` lo usa en la web.
- Voz en inglés (HU-0804 parte 2): las etapas `voz.ts`, `boca.ts` y `subtitulos.ts` del worker leen el idioma con `idiomaDe(ctx)` (`parametros.regenerarVoz.idioma`, `es` por defecto) y todo lo que escriben va por idioma: `porIdioma[idioma]`, la fila `Narracion`, los nombres `${pantalla}-${idioma}.mp3|vtt` y los recursos filtrados por `idioma`. `VOZ_INGLES_PREDETERMINADA` es la voz si el kit no trae `voces.en`; las `anclas` solo se recalculan en español. La API rechaza dos idiomas a la vez y `en` sin traducciones (`narracionesTraducidas`). En la web, `VozIngles.tsx` sigue la generación por SSE y consulta cada 2 s. En las pruebas: `simularApi({ cursoTraducido: true, sinIngles: [...] })` deja pantallas sin inglés y `abrirEnLms(..., { recursosExtra })` suma audios y VTT al paquete.

### 11.6 Cambios al documento del curso (M05)

- Todo cambio al curso pasa por `CursosService.guardar(u, cursoId, versionLeida, motivo, cambiar)` (`apps/api/src/cursos/`):
  - Compara la versión leída. Si otra persona guardó antes, responde 409 `VERSION_CAMBIO`.
  - Aplica `cambiar` sobre una copia del documento y la valida con `erroresCurso`. Si no valida, responde 422 y nada se guarda.
  - En una transacción, actualiza solo si la versión no cambió, crea un `CursoVersion` con el motivo y recalcula las observaciones por reglas.
- Las observaciones por reglas (`observacionesRegla`) y el origen de una pantalla (`origenDe`) viven en `@aptio/schema/revision`. Las usan el worker (al terminar la etapa 4), la API (en cada guardado) y la web. Las observaciones `origen: regla` se borran y se vuelven a crear; las de la IA y las de personas no se tocan.
- Control de calidad (HU-0505): las reglas viven en `@aptio/schema/calidad` (`observacionesRegla(doc, { paleta, desbordesEn })`, `LIMITES`, `TOPE_OBSERVACIONES_IA`, `severidadDeGravedad`, `tipoDeCategoria`); `@aptio/schema/revision` las reexporta. Para guardarlas usa siempre `recalcularReglas(bd, cursoId, documento)` de `@aptio/db` (dentro de la transacción cuando la hay): lee el kit y los desbordes por ti. Una regla nueva se agrega en `calidad.ts` con su prueba en `packages/schema/test/calidad.test.ts`, y LOTO debe seguir sin observaciones.
- IA-12: `apps/worker/src/calidad.ts` tiene `revisarCurso(bd, cursoId, llamar, alLote)`, que comparten la etapa 10 (`controlCalidad`) y el trabajo de la cola `ia` (`crearRevisorCalidad`, `data.calidad.cursoId`). La API está en `apps/api/src/cursos/calidad.service.ts` y `calidad.controller.ts`; la tarjeta web, en `apps/web/src/vistas/ControlCalidad.tsx`. Las pruebas: `apps/worker/test/calidad.test.ts`, `apps/api/test/calidad.e2e.test.ts` y `apps/web/e2e/calidad.spec.ts` (con axe).
- Alineación (HU-1001): `@aptio/schema/alineacion` tiene `elementosAlineacion`, `informeAlineacion`, `alertasObjetivo` y `aplicarNiveles` (cambia niveles en el documento y devuelve el error en palabras, para no guardar a medias), y la tabla `NIVEL_DISPOSICION`. La API está en `apps/api/src/alineacion/` (guarda con `CursosService.guardar`, motivo «alineación»); la vista, en `apps/web/src/vistas/AlineacionVista.tsx`. `validarExportacion` suma `objetivosSinAlinear`. Pruebas: `packages/schema/test/alineacion.test.ts`, `apps/api/test/alineacion.e2e.test.ts` y `apps/web/e2e/alineacion.spec.ts` (con axe).
- Corrección de la alineación (HU-1002): `@aptio/schema/alineacion` suma `TAREA_CORRECCION` (IA-17), `erroresCorreccion(doc, correccion, erroresEsquema)` (recibe `erroresCurso` para que la web no cargue Ajv) y `aplicarCorreccion` (copia nueva del curso, pantallas afectadas en borrador y `origen` IA en las preguntas, campo opcional nuevo). El patch se recorre operación por operación porque usa posiciones. El worker está en `apps/worker/src/alineacion.ts` (prompt `IA-17.v3.md`, salida grabada `X-IA-17-alineacion.json`; `idsParaPrompt` da los ids ocupados y los siguientes libres, `pantallaModelo` una evaluación del curso sin narración y `esquemaCurso('pantalla', ['narracion', 'ajustes'])` de `@aptio/ai` el esquema de la pantalla empaquetado); la API, en `PropuestasService` (tipo `alineacion`, `pantallaId` nulo, vence si cambia `Curso.version`); la web, en la franja de `AlineacionVista.tsx`. Pruebas: `packages/schema/test/alineacion.test.ts`, `apps/worker/test/alineacion.test.ts`, `apps/api/test/correccion-alineacion.e2e.test.ts` y `apps/web/e2e/alineacion.spec.ts`.
- Patrón con IA (HU-1104): `@aptio/schema/navegacion` exporta `TAREA_PATRON` (IA-14), `contextoPatron`, `normalizarPatron`, `erroresPatron(modo, datos)` y `aplicarPatron`. `ejecutarTarea` acepta `preparar`, que transforma la salida antes de validarla (aquí recorta el nombre). El worker está en `apps/worker/src/patron.ts` (prompt `IA-14.v2.md`; el proveedor simulado responde `X-IA-14-patron-tablero.json` cuando el prompt dice `Tipo de pedido: tipo = "crear"` y `04-IA-14-navegacion.json` si no); la API, en `PropuestasService` (tipo `patron`, del curso entero como `alineacion`); la web, en `FranjaPatron` de `NavegacionVista.tsx`. Pruebas: `packages/schema/test/navegacion.test.ts`, `apps/worker/test/patron.test.ts`, `apps/api/test/patron.e2e.test.ts` y `apps/web/e2e/patron-ia.spec.ts`.
- RN-05-1: aprobar exige que no haya una observación abierta `bloquea-entrega`. RN-05-2: editar deja la pantalla en `borrador`. Lo que escribe una persona cambia `origen.tipo` a `manual` y conserva el documento y la página.
- Al cambiar la narración se recalcula `hashTexto` (sha256 de texto, voz y velocidad) y el audio `generado` pasa a `desactualizado`. Así la regeneración en cascada (S5) sabe qué rehacer.

### 11.7 TypeScript

- `strict` con `exactOptionalPropertyTypes`: no asignes `undefined` a una propiedad opcional, sino que omítela con `...(x ? { x } : {})`.
- Para leer columnas `Json` de Prisma, convierte con `as unknown as Tipo`.

## 12. Cómo extender

### 12.1 Agregar una etapa del generador

Las 11 etapas están en `ETAPAS` (`packages/schema/src/generacion.ts`). Una etapa sin ejecutor queda «En espera» con `DETALLE_PROXIMAMENTE` y no cuenta en el avance: `avanceGeneracion(etapas)` divide entre las etapas sin esa marca y lo usan el worker (eventos SSE) y `aDto` de la API, para que den el mismo número (SUP-373). El proyecto pasa a `REVISION` solo con las 11 etapas `COMPLETADO`. Para habilitarla:

1. Define en `@aptio/schema/generacion` el tipo de lo que guarda (por ejemplo, `GuionCurso`) y las funciones compartidas con la web.
2. Escribe el ejecutor en `apps/worker/src/etapas/<nombre>.ts` con la firma `EjecutorEtapa`:
   - recibe `ctx` con `generacionId`, `organizacionId`, `proyectoId`, `parametros`, `anteriores` (los `datos` de las etapas terminadas), `bd`, `proveedor` e `ia<T>(tarea, variables, opciones)`;
   - devuelve `{ texto, datos? }`: `texto` es la línea que ve el usuario y `datos` se guarda en `GeneracionEtapa.detalle`;
   - para mostrar resultados parciales mientras corre, llama a `ctx.avance(texto, datos)`: guarda el avance y lo avisa por SSE, y la API lo devuelve con la etapa en curso. La etapa 4 lo usa para cada pantalla lista (encadena las llamadas para que un avance viejo no pise a uno nuevo).
3. Si falta el resultado de la etapa anterior, lanza un error claro (la etapa queda en ERROR sin llamar a la IA).
4. Regístralo en `EJECUTORES` (`apps/worker/src/etapas/index.ts`).
5. En la web, crea la vista del resultado y agrégala a `RESULTADOS` en `GeneracionScorm.tsx`. Lee los datos con `api.etapaGeneracion<T>(id, etapa)`. Con `enVivo: true` la vista se muestra sola mientras la etapa corre y recibe `clave` (el detalle de la etapa), que cambia con cada avance para volver a pedir los datos.
6. Revisión humana (ADR-017): al terminar, `crearGenerador` deja la etapa en `EN_REVISION` y detiene la generación hasta que la API recibe `aprobar` o `rehacer`; no hay que hacer nada en el ejecutor. Para que la etapa acepte «Rehacer con indicaciones»:
   - agrégala a `ETAPAS_CON_INDICACIONES` (`@aptio/schema/generacion`);
   - crea una versión nueva de su prompt con las variables `propuestaAnterior` e `indicaciones` dentro de `<propuesta_anterior>` e `<indicaciones_disenador>`, y pásalas con `...variablesRevision(ctx, anterior)` (`apps/worker/src/etapas/revision.ts`, que las neutraliza);
   - al rehacer, `ctx.indicaciones` trae lo pedido y `ctx.anterior` la propuesta guardada (no llega `ctx.parcial`). Conviene mantener los ids de la propuesta anterior, porque el diseñador los cita.
   - después de rehacer, `crearGenerador` corre IA-21 con `verificarIndicaciones` (`apps/worker/src/etapas/verificacion.ts`) y guarda el informe en `RevisionEtapa.verificacion`; no hay que hacer nada en el ejecutor. Si la etapa necesita otro contexto para detectar contradicciones, amplía `contexto()` en ese archivo. Las pruebas que no tratan de la verificación pueden pasar `verificacionIA: false`.
   - para que se puedan corregir sus textos al aprobar, agrégala a `ETAPAS_CON_EDICION` y declara sus campos en `editables()` (`@aptio/schema/generacion`): `camposEditables` arma el formulario de la web y `aplicarEdiciones` aplica los cambios sobre una copia (solo textos; los ids y la forma no cambian). La API guarda la propuesta corregida en `detalle.datos`, que es lo que reciben las etapas siguientes, y los cambios en `RevisionEtapa.ediciones`. En PANTALLAS (HU-1823) el curso ya existe: `bloqueDeCampoPantalla` dice qué bloque de texto (`<pantalla>-<sufijo>`, `<pantalla>-item-<n>`) cambia cada campo y `GeneracionesService.corregirCurso` lo escribe, marca el origen como revisado, guarda una `CursoVersion` y recalcula las observaciones por reglas en la misma transacción. `lineaItemPantalla` arma el texto de un ítem igual que `bloquesDe` del worker. Al rehacer Pantallas (HU-1822), el worker lee el curso: una pantalla con `estado` distinto de `propuesta-ia` se editó a mano y sale de `pantallasARehacer` salvo que `pantallasCitadas` la nombre; al armar el curso se copia tal como estaba y su id queda en `PantallasCurso.editadasAMano`. En la web, `PantallaDesplegada` monta el reproductor en modo revisión sobre una pantalla y lleva al editor con `?pantalla=`.
   - una etapa que se aprueba en dos tiempos usa sus `datos`: Ilustraciones (HU-1805, `apps/worker/src/etapas/ilustraciones.ts`) guarda `fase: 'muestra'`; `GeneracionesService.aprobar` ve esa fase y, en lugar de terminar la etapa, la deja `EN_COLA` con `muestraAprobada: true` (`aprobarMuestra`) y vuelve a encolar; el ejecutor lee la marca en `ctx.parcial` y dibuja el lote conservando la muestra. Rehacer siempre vuelve a una muestra (`ctx.indicaciones` → `notasDeIndicaciones`). Está en `ETAPAS_CON_INDICACIONES` pero no en `ETAPAS_VERIFICADAS`: IA-21 no la verifica.
   - en el lote, las decisiones por imagen (HU-1807, ADR-019) tampoco son una ronda: `GeneracionesService.decidirImagenes` valida con `erroresDecisiones` (`@aptio/schema/ilustraciones`), comprueba que cada recurso de `reemplazar` sea de la misma organización y cliente (si no, 404 y auditoría `RECURSO_AJENO_RECHAZADO`), guarda las decisiones en `datos.pendientes`, deja la etapa `EN_COLA` y vuelve a encolar. El ejecutor aplica `reemplazar` y `elegir` sin llamar al proveedor y rehace las de `rehacer` con el `sujeto` guardado, todas sus `indicaciones` y el estilo común (sin IA-11), quitando de `pendientes` cada una al terminarla para no cobrarla dos veces si se continúa. Las variantes (HU-1806) se piden en una sola llamada (`PedidoImagenProveedor.variantes`, la primera en `datos` y las demás en `ImagenGenerada.extras`); cada una es un `Recurso` y el `TrabajoIA` guarda `imagenes: n`. `llevarAlCurso` encuentra la escena de una exploración (INT-06) por el id del pedido o por el recurso anterior. La etapa en revisión trae `gastoImagenes` (HU-1812) y la web calcula el gasto previsto con `imagenesPrevistas`.
   - si la etapa trabaja por partes (como Pantallas), no hace falta rehacerlo todo: `pantallasARehacer` e `indicacionesDePantalla` (`@aptio/schema/generacion`) dicen qué pantallas se recomponen y qué indicaciones recibe cada una; las demás se copian de `ctx.anterior`. Control de calidad pasa a cada lote sus observaciones anteriores. Si la propuesta guarda datos pesados que la IA revisora no necesita, recórtalos en `paraVerificar()` (`verificacion.ts`).
7. Pruebas:
   - worker: con `apps/worker/test/apoyo-generacion.ts`, que trae `escenario()`, `comoReal()` (proveedor «real» sobre salidas grabadas, con consumo) y `etapaDe()`; `escenario().correr` usa `revisionHumana: false` para probar la etapa sola (la revisión se prueba en `generar.test.ts`);
   - unitarias de las reglas propias;
   - Playwright del CP.
7. Documenta: esquema en OpenAPI (`EtapaResultado`), entrada en ESTADO y supuesto si aplica.

La etapa 4 (`apps/worker/src/etapas/pantallas.ts`) es el ejemplo más completo. Encadena dos tareas por pantalla: IA-15 la compone y, si tiene actividad, IA-07 escribe sus datos (`apps/worker/src/etapas/actividades.ts`, con las fichas del catálogo y `interaccionDe`, que antepone el id de la pantalla a los ids para que no choquen). Además corre IA-15 en paralelo (`EN_PARALELO = 4`), convierte los campos en bloques con `bloquesDe` y guarda el documento del curso validado con `validarCurso` en `Curso` y `CursoVersion`.

`ctx.ia` comprueba antes de cada llamada que la etapa siga en curso: si cancelan, lanza `GeneracionCancelada` y el costo gastado se conserva. Las etapas que no llaman a la IA de texto usan `ctx.gastar(usd)` (suma el costo y luego revisa la cancelación) y `ctx.comprobar()`.

Una etapa sin ejecutor ya no frena a las siguientes: si alguna posterior sí tiene ejecutor, queda «En espera» y el bucle sigue (SUP-24).

La etapa 6 (`apps/worker/src/etapas/voz.ts`) es el modelo para etapas de medios. `crearEtapaVoz({ sintetizar, subir, esperaMs })` recibe el sintetizador y la subida al almacenamiento para que las pruebas los reemplacen. Para cada pantalla:

- calcula `hashNarracion(texto, voz, velocidad, términos)` (`@aptio/ai`, RN-07-1) y reutiliza la `Narracion` con audio y el mismo hash (si estaba DESACTUALIZADA, vuelve a ACTUALIZADA);
- aplica `aplicarPronunciacion` y reintenta hasta `INTENTOS_VOZ = 3`;
- mide la duración con `duracionAudio` (WAV y MP3);
- guarda `Recurso` y `Narracion` en una transacción, y un `TrabajoIA` con `costoVoz`.

Al final actualiza el curso con bloqueo optimista y una `CursoVersion` con motivo `voz`. En el worker se registra en `index.ts` con `sintetizadorDesdeEntorno(process.env)`.

**Regenerar (HU-0703).** `POST /cursos/{id}/narraciones/regenerar` (`GeneracionesService.regenerarNarraciones`) no crea otra generación. Bajo el mismo bloqueo de aviso que «Continuar», reabre VOZ_ES y BOCA de la última, guarda `parametros.regenerarVoz = { pantallaIds?, forzar }` (tipo `RegenerarVoz`) y encola. La etapa 6 lee ese pedido:

- una pantalla fuera de `pantallaIds` conserva su audio y su estado;
- dentro del pedido, decide el hash, salvo con `forzar`, que pide una toma nueva;
- toda narración con audio nuevo queda con `bocas: null`, para que la etapa 7 la recalcule.

La etapa 7 acepta narraciones ACTUALIZADA y DESACTUALIZADA con audio. Las marcas a DESACTUALIZADA las ponen la API al guardar el diccionario (`GlosarioService`, RN-02-4) y `CursosService.editar` cuando cambia el texto de la narración.

La etapa 7 (`apps/worker/src/etapas/boca.ts`) sigue el mismo molde: `crearEtapaBoca({ calcular, leer })` recibe un `CalculadorBocas` y la lectura del almacenamiento.
- `calculadorBocasDesdeEntorno(env)` (`src/extraer/rhubarb.ts`) devuelve `calculadorSimulado` en modo simulado o `calculadorRhubarb(RHUBARB_PATH)`, que pasa el audio por ffmpeg a WAV y corre `rhubarb -r phonetic -f json --extendedShapes GHX`.
- Las funciones puras están en `@aptio/ai`: `bocasSimuladas`, `bocasDeRhubarb` y `normalizarBocas`. Toda lista de marcas cierra con `[duraciónMs, 'X']`.
- Una narración con `bocas` no nulas se reutiliza; la etapa 6 las pone en `null` al crear otro audio.

La etapa 8 (`apps/worker/src/etapas/subtitulos.ts`, HU-0801) recibe solo `subir`: `crearEtapaSubtitulos({ subir })`.
- Las funciones puras están en `@aptio/ai` (`src/subtitulos.ts`): `subtitulosDeNarracion(texto, duracionMs)` (una frase por subtítulo, partida si pasa de `MAX_CARACTERES_SUBTITULO = 84`, tiempos por letras), `aVtt` (escapa `& < >`) y `tiempoVtt`.
- Guarda un `Recurso` SUBTITULO (`text/vtt`) y `Narracion.subtituloRecursoId`, y en el curso `porIdioma.es.subtitulosId`, el recurso `tipo: 'subtitulos'` y `estado: 'generado'` si ya hay `duracionMs` y `bocas`. Versión del curso con motivo `subtitulos`.
- Una narración con `subtituloRecursoId` se reutiliza. La etapa 6 lo pone en `null`, borra `subtitulosId` y deja la narración `pendiente` al crear otro audio. Regenerar (HU-0703) reabre VOZ_ES, BOCA y SUBTITULOS.

La regeneración en cascada (HU-0503) es un trabajo aparte, `CASCADA` en la cola `voz`, para una sola pantalla.
- `apps/worker/src/cascada.ts`: `crearCascada({ bd, voz, boca, subtitulos, esperaMs, esperaMaximaMs })` reutiliza las mismas etapas 6, 7 y 8 con un contexto sin generación (`generacionId: ''`, `parametros.regenerarVoz = { pantallaIds: [pantallaId] }`). La voz guarda `TrabajoIA.generacionId = null`. Mientras el proyecto tenga una generación EN_COLA o EN_CURSO, espera (5 s por vuelta, máximo 30 min). Si falla, la narración queda ERROR y el trabajo falla.
- En `DatosTrabajo`, `trabajoId` es el curso y `pantallaId` la pantalla. Las constantes `TAREA_CASCADA`, `ESPERA_CASCADA_MS` y `CASCADA_ES` están en `@aptio/schema/generacion`.
- La API (`CursosService.editar`) encola con `ColasService.encolarConEspera(cola, datos, jobId, esperaMs)`: un trabajo diferido de id `cascada-{curso}-{pantalla}`. Si hay uno pendiente con ese id, lo borra y lo vuelve a crear (CP-051). Si ya está activo, usa `{id}-tras`.
- La web (`RevisionVista.tsx`, `ChipsCascada`) consulta `GET /cursos/{id}/narraciones` y `GET /proyectos/{id}/generaciones` cada 2 s durante 2 min. Voz lista = ACTUALIZADA; boca = hay `bocas`; subtítulos = hay `subtitulosUrl`.

Las propuestas de la IA (HU-0504) son la tarea IA-16 v2 en la cola `ia`.
- `@aptio/schema/patch`: `aplicarPatch(doc, operaciones)` (RFC 6902, puro, lanza `ErrorPatch` con el número de operación).
- `@aptio/schema/propuesta`: `rutaProtegida` y `erroresRutas` (`/id`, `/estado`, `/narracion`), `aplicarEnPantalla` (marca `origen.tipo = ia` en los textos cambiados), `cursoConPropuesta`, `patchDe(cambios, varianteIndice)`, `huellaPantalla` (vencimiento, sin estado ni datos de voz) y `pantallaParaPrompt`.
- La API (`PropuestasService`) crea el `TrabajoIA` y encola `{ trabajoId, tarea: 'IA-16', pantallaId, propuesta: { cursoId, tipo, texto } }`. El worker (`apps/worker/src/propuesta.ts`) usa `tareaRegistrada` con `trabajoId` para no crear otro registro, y `validarExtra = erroresPropuesta`. Guarda en `Propuesta.cambios` `{ patch | variantes, huella }`.
- Aplicar usa `CursosService.guardar` y compara la huella dentro del guardado. Restaurar (`/versiones/{v}/restaurar`) copia la versión vieja pero conserva la narración de cada pantalla y `recursos`.
- En modo simulado, `ajustarAlPedido` elige la salida por `tipoPedido = "…"` de `X-IA-16-propuestas-p05.json`.

El editor (HU-0601, PNT-21) es `apps/web/src/vistas/EditorVista.tsx`, en la ruta `editor` de `menu.ts`.
- Después de `montar()`, recorre la sombra del reproductor: a cada `[data-bloque]` que `esEditable` acepta le pone `data-editable` y `tabindex=0`, e inyecta un `<style>` propio dentro de la sombra.
- Doble clic, o Enter/F2 con foco, activa `contentEditable = 'plaintext-only'`. Enter o `focusout` guardan; Esc restaura los nodos clonados.
- `edicion-texto.ts` (lógica pura, con Vitest) decide el cuerpo con `edicionDe(pantalla, bloqueId, escrito)`: `titulo`, `textos[bloque]`, `vacio` o `sin-cambios`.
- El lienzo se vuelve a montar con cada versión del curso; `guardarRef` evita montarlo de nuevo en cada render.

Los retoques (HU-0602):
- `packages/player/src/ajustes.ts`: `estiloAjuste(ajuste, tipo)` → `{ estilo, clase }` y `aplicarAjuste(el, …)`, llamados desde `dibujarPantalla` en cada elemento con `data-bloque`. Las clases `ap-anim-<animación>` y sus `@keyframes` están en `estilos.ts`. El tipo `AjusteElemento` está en `tipos.ts`.
- La web marca con `data-retocable` los textos, las imágenes y el personaje. Un clic o Espacio llama a `elegir`, que mide el tamaño visible en % del ancho de `.ap-r`, y un segundo efecto pone `data-elegido`.
- `ajustes-elemento.ts` (lógica pura, con Vitest) tiene `controlesDe`, `tamanoSiguiente`, `escalaSiguiente`, `ajusteCon` (quita `auto` y lo vacío; null restablece) y `nombreElemento`.
- `propiedades.tsx` tiene `BarraElemento` y `PanelPropiedades`, que comparten `AccionesRetoque`.
- `CursosService.editar` mezcla `dto.ajustes` en `pantalla.ajustes`, revisa los roles de color y deja el resto a `erroresCurso`.

El modo Libre (HU-0603):
- `estiloAjuste` agrega `--ap-dx`/`--ap-dy` en cqw y la clase `ap-desp`, `ap-desp-escritorio` o `ap-desp-celular`; las reglas `translate` (con `@container`) están en `estilos.ts`.
- En `EditorVista`, `pointerdown`/`pointermove`/`pointerup` en la sombra arrastran, con un umbral de `UMBRAL_ARRASTRE_PX`; durante el arrastre se ve con `el.style.translate`.
- Las flechas acumulan en `flechas` y guardan con un `setTimeout` de 1 s. `modoRef` y `moverRef` evitan montar el lienzo de nuevo.
- `ajustes-elemento.ts` tiene `pxAPorcentaje`, `desplazado` (tope ±100) y `cambioDesplazamiento`.

Deshacer, rehacer y guardado automático (HU-0607):
- `apps/web/src/vistas/historial.ts` (con Vitest) tiene `fotoDe` (título, textos, narración, disposición, ajustes y extras, copiados), `conFoto` (la pantalla como se ve en la foto, con la plantilla de su disposición), `cambioHacia(guardada, foto)` (el `PATCH`: si cambia la disposición manda todos los ajustes; si no, solo los que cambian, con `null` para los que sobran salvo los de extras que se quitan) y la pila `registrar`/`mover` con tope `MAX_HISTORIAL` (60).
- `EditorVista` registra la foto de antes en cada `enviar` correcto. `paso('deshacer' | 'rehacer')` usa refs (`historialRef`, `pendientesRef`, `cursoRef`) porque varias pulsaciones pueden llegar antes de dibujar; deja la foto en `pendientes`, que `documento` (memo) aplica para verla, y arma un temporizador de `ESPERA_GUARDADO_MS`. `guardarPendientes` manda un `PATCH` por pantalla con `motivo`; `enviar` lo llama antes de cada cambio nuevo, y también se llama al salir del editor. `fallo` con 409 recarga y vacía el historial.
- Los atajos van en `document` (`keydown`) y se ignoran si `composedPath()[0]` es un campo o un texto en edición.
- La API acepta `motivo` (`deshacer` o `rehacer`) en `PantallaCambioDto` y lo pasa a `guardar` para la `CursoVersion`.

Línea de tiempo (HU-0608, PR 1):
- `packages/schema/src/tiempos.ts` (exportado como `@aptio/schema/tiempos`, con Vitest): `marcasPalabra(texto, duracionMs)` reparte la voz por letras (SUP-47), `palabraEn`, `imantar(s, marcas, libre)` (palabra a menos de `IMAN_PALABRA_S` 0,25 s o décimas, con `anclaPalabra`), `tiemposElementos` y `duracionPantalla` (RN-06-7).
- `packages/player/src/tiempos.ts` repite esas reglas sin dependencias (el reproductor va solo en el paquete): `tiemposDe` (bloques y luego extras, escalonado de `ESCALONADO_S` 0,3 s sin `retardoS`), `activoEn`, `duracionDe` y `ultimoCambio`. Las dos copias tienen pruebas; si cambia una regla, cambia en las dos.
- El reproductor aplica los tiempos con el reloj del audio (o del sistema si no suena): `ap-fuera` oculta lo que está fuera de su rango y `ap-entra` anima la entrada escalonada. `montar(…, { sinTiempos: true })` desactiva el reloj (lo usa el lienzo del editor). Nuevos métodos: `irA(s)` deja la pantalla quieta en ese segundo (visibilidad, boca y subtítulo), `reproducir(desde, alTiempo)` corre el reloj y llama a `alTiempo(s, terminado)`, `pausar`, `verTodo` y `duracion`.
- En la web, `vistas/linea-tiempo.ts` (lógica pura, con Vitest) tiene el zoom, `tramosBoca`, `tramosSubtitulos`, `arrastrar(x, borde, dS, marcas, duracion, libre)` (devuelve el `CambioTiempo` de cuerpo, inicio o fin), `marcasRegla` y `formatoS`. El componente es `LineaTiempo.tsx` (no `linea-tiempo.tsx`: dos archivos con el mismo nombre rompen la resolución de módulos).
- `EditorVista` guarda la aguja por pantalla (`aguja`), maneja `irTiempo`, `reproducirTiempo`, `pausarTiempo` y `detenerTiempo`, y `cambiarTiempo` manda el ajuste con `enviar`, así que pasa por el historial. Espacio reproduce si el foco está en la página o en la línea de tiempo. `propiedades.tsx` suma Aparece, Sale y el ancla a una palabra.

Línea de tiempo (HU-0608, PR 2):
- `@aptio/schema/tiempos` suma `reanclar(viejo, nuevo, indice)` (alineación por la subsecuencia común más larga de palabras normalizadas con `normalizarPalabra`), `retardoDeAncla`, `reanclarAjustes` y `recalcularAnclas` (cambian los `ajustes` y devuelven los ids sin palabra), `sincronizarConVoz` (SUP-48) y el mensaje de «Revisar tiempo» (`mensajeRevisarTiempo`, `elementoRevisarTiempo`, `ORIGEN_REVISAR_TIEMPO` = `tiempo`).
- `CursosService.editar`, al cambiar la narración en español, llama a `reanclarAjustes`; tras guardar, `revisarTiempo` crea las observaciones de los perdidos y borra las de los elementos cuya entrada o ancla cambió (se compara con el ajuste anterior, porque el editor manda el ajuste entero).
- `etapas/voz.ts` llama a `recalcularAnclas` con `marcasPalabra(texto, duracionMs)` al poner un audio nuevo en el documento, y crea las observaciones en la misma transacción.
- En la web, `EditorVista` guarda la propuesta en `sincro` (por pantalla) y la pasa a `LineaTiempo` (`sincronizacion`, `alSincronizar`, `alAplicarSincronizacion`, `alDescartarSincronizacion`); las barras llevan `propuesta` y `revisar`. `recargar` lee las observaciones con origen `tiempo`. `X-IA-16-sincronizar-p05.json` es la salida de `sincronizarConVoz` y `test/sincronizar.test.ts` las compara.

Agregar elementos y capas (HU-0606):
- El reproductor dibuja `pantalla.extras` en `.ap-extras` con `dibujarExtra` (`pantalla.ts`); cada extra lleva `data-bloque` y `data-extra`, la posición base de `posicionExtra` (`left/top/width` en %) y pasa por `aplicarAjuste`, que ahora suma al estilo en vez de reemplazarlo. `TIPO_AJUSTE` reusa los ajustes de texto o de imagen; `a.oculto` agrega `ap-oculto-el`. El botón usa `accionBoton` y `ContextoPantalla.alSiguiente`; `montar(…, { sinAcciones: true })` lo deja inerte en el editor.
- `CursosService.editar` procesa `dto.extras` entre la disposición y los ajustes: valida ids (422 EXTRA_NO_VALIDO), purga los ajustes de los extras quitados y deja `extras` o lo borra si queda vacío. Los ajustes aceptan ids de extras.
- En la web, `extras.ts` (con Vitest) tiene `TIPOS_EXTRA`, `extraNuevo`, `capasDe` y `sinExtra`; `panel-izquierdo.tsx` dibuja las pestañas. `EditorVista` maneja `agregar`, `alternarOculto`, `quitar` (Supr en un extra) y `cambiarExtra`; `ESTILOS_EDICION` muestra lo oculto con `display: revert` y opacidad 0,35. `edicion-texto.ts` edita el texto de un extra devolviendo la lista `extras` nueva.
- Audio del cliente (HU-0704): la lógica pura está en `@aptio/schema/grabacion` (`subtitulosDeSegmentos`, `textoDeTranscripcion`, `hashGrabacion`, `audioAUsar`, `pistaDeGrabacion`, `esGrabacion`). La API vive en `apps/api/src/cursos/grabacion.service.ts` y `grabacion.controller.ts` (`audios-cliente`, `grabacion`, `relocutar` y `materiales/{id}/limpiar`); `CursosService.editar` salta las pistas con `voz.proveedor: cliente`. El worker tiene `src/grabacion.ts`: `crearGrabacion` (cola `voz`, tarea GRABACION) y `crearLimpieza` (cola `media`, tarea LIMPIAR_AUDIO), con `audioFfmpeg()` inyectable; la etapa 6 (`etapas/voz.ts`) salta las grabaciones y conserva su recurso. En la web, `PersonajeVozVista.tsx` (ruta `/proyectos/{id}/voz`) usa `AnaHablando` de `VozVista.tsx`. Pruebas: `grabacion.test.ts` (esquema y worker, este con ffmpeg real), `grabacion.e2e.test.ts` y `audio-cliente.spec.ts` (el simulador tiene `conAudioCliente`).
- Kit desde un curso anterior (HU-0206): la lógica pura está en `@aptio/schema/extraccion-kit` (`LIMITES_ZIP`, `entradaLeible`, `coloresEnTexto`, `fuentesEnTexto`, `familiaDePdf`, `fuenteParecida`, `erroresContraste`, `prepararPropuestaKit`, `avisosTipografia`). El worker lee el material en `src/extraer/kit.ts` (`evidenciasDeZip` con JSZip, `nodeStream` y topes; `evidenciasDePdf` con el operador list de pdf.js; `MaterialKitNoValido`) y corre IA-18 v2 en `src/kit.ts` (`crearExtraccionKit`, cola `ia`, datos `kit: { clienteId, recursoId }`), que guarda todo en `TrabajoIA.resultado`. La API vive en `apps/api/src/clientes/kit-extraccion.{dto,service,controller}.ts`; el almacén permite `application/zip`. En la web, `PropuestaKit.tsx` (`PropuestaKitPanel`) dentro de `KitMarca.tsx`. Pruebas: `extraccion-kit.test.ts`, `kit.test.ts` del worker (ZIP y PDF armados en la prueba con JSZip y pdf-lib), `kit-extraccion.e2e.test.ts` y `kit-desde-curso.spec.ts` (el simulador responde la propuesta con `PROPUESTA_KIT`).
- Resumen de costos (HU-1302): la API vive en `apps/api/src/costos/` (`CostosModule`, `CostosController` con `@Roles(ADMINISTRADOR, DISENADOR_INSTRUCCIONAL)` y `CostosService.resumen`, que agrupa `TrabajoIA` con `groupBy` por proyecto y por proveedor y tarea, lee aparte los trabajos sin proyecto para su `resultado.clienteId` e `inicioDiaLima` para los días de Lima). En la web, `vistas/Rentabilidad.tsx` (ruta `/rentabilidad`; la entrada del menú se filtra con `VEN_COSTOS` en `App.tsx`), `vistas/costos-periodo.ts` (`rangoPeriodo`, con Vitest) y `NOMBRE_TAREA` en `formato.ts`. Pruebas: `costos.e2e.test.ts` y `costos.spec.ts` (el simulador calcula el resumen desde `CONSUMOS_IA`).
- Rentabilidad y mediciones (HU-1303): el cálculo está en `@aptio/schema/rentabilidad` (`ETAPAS_NEGOCIO`, `PARAMETROS_EJEMPLO`, `normalizarParametros`, `promediosMedidos`, `calcularRentabilidad`), con Vitest en `rentabilidad.test.ts`. La API vive en `apps/api/src/negocio/` (`NegocioController` con `@Roles` por método para el `PUT`, `NegocioService` con `upsert` por `organizacionId`). En la web, `Rentabilidad.tsx` tiene `Calculadora` (formulario como texto, para no perder lo que se escribe, y `noValidate`: los errores los explica `erroresFormulario`), `Mediciones` y `CostoIA`; la lista de mediciones vive en `Rentabilidad` y la comparten la calculadora y el registro. `soles`, `decimal` y `porcentaje` están en `formato.ts`. Pruebas: `negocio.e2e.test.ts` y `rentabilidad.spec.ts` (el simulador guarda parámetros y mediciones; `mediciones` en las opciones).
- Imágenes propias y biblioteca (HU-0609): las 6 piezas están en `packages/player/src/biblioteca.ts` (`PIEZAS`, `marcadoPieza` para la galería del editor y `piezaSvg` para el reproductor), con los colores en `style` como `var(--ap-<rol>)`. `@aptio/schema/biblioteca` tiene `erroresExtras` (regla 9 del validador), `altDeArchivo` y `posicionSoltada`. En la API, `enlazarImagenes` y `soltarImagenes` (`cursos.service.ts`) suman y quitan la imagen de `recursos` dentro de `guardar`; las filas se buscan antes con `imagenesDelProyecto`. En la web, `imagenes.ts` (con Vitest) y `panel-imagenes.tsx`; `EditorVista` maneja `subirImagen`, `agregarImagen` y el soltado en `.revision-escenario`. En Playwright, `imagenes.spec.ts` suelta un PNG hecho con un canvas con `dispatchEvent` y un `DataTransfer`, y la API simulada guarda lo subido y la biblioteca.

Cambiar diseño (HU-0605):
- `@aptio/schema/marca` tiene `DISENOS_CONTENIDO`, `NOMBRE_DISENO`, `disenosPara` (vacío con actividad, video o resultados), `disenoPermitido` (además vuelve a portada, objetivos, sección, resumen o cierre) y `plantillaPara` (cambia el sufijo de la plantilla del kit).
- `CursosService.editar` aplica `dto.disposicion` antes de `dto.ajustes`: cambia disposición y plantilla, borra `ajustes` y deja `extras`. Así Deshacer es un solo `PATCH` con la disposición y los ajustes de antes.
- En la web, `disenos-pantalla.ts` (lógica, con Vitest) tiene `opcionesDiseno`, `nombreDiseno` y `cursoConDiseno`, que arma un curso de una sola pantalla para la miniatura; `disenos.tsx` dibuja `PanelDisenos` con `montar()` por miniatura (`inert`, a 640 px y reducida). `EditorVista` guarda `deshacer` con la disposición y los ajustes previos.
- El reproductor compone por la clase `ap-d-*`: reglas nuevas `.ap-d-lista .ap-parrafo/.ap-dato` (tarjetas) y `.ap-d-dato .ap-dato` (destacado grande).

Retoques separados del contenido (HU-0604):
- `packages/schema/src/retoques.ts` (`@aptio/schema/retoques`) tiene `sinRetoques` y `conservarRetoques(antes, despues)`: copia los extras siempre y los ajustes de los elementos que siguen, solo si la disposición no cambió (RN-06-3).
- En `@aptio/schema/propuesta`, `rutaProtegida` cubre `/ajustes` y `/extras`; `pantallaParaPrompt` y `huellaPantalla` usan `sinRetoques`; `aplicarEnPantalla` pasa por `conservarRetoques`; `cambiaDisposicion(patch)` dice si un patch toca `/disposicion`.
- `PropuestasService.restaurar` y la etapa 4 del worker (`pantallas.ts`, antes de `validarCurso`) llaman a `conservarRetoques` por id de pantalla.
- `FranjaPropuesta` recibe `conAjustes` y muestra el aviso (`role="note"`) si `cambiaDisposicion` es verdadero para la propuesta o la variante elegida. El simulador de e2e acepta `retoquesP05`.

En el reproductor, `packages/player/src/boca.ts` reúne `bocaEn`, `mostrarBoca`, `mostrarPose`, `animarBoca` (un `requestAnimationFrame` sobre un `RelojAudio`), `parpadear` y `svgEnLinea` (SVG en línea, sin comentarios, scripts ni `on*`, y con los colores marcadores reemplazados por el kit). Muestra las capas con `style.display = 'inline' | 'none'`, porque la plantilla trae `display="none"`. `montar()` acepta `cargarSvg` y `cargarSubtitulos`; la vista previa usa `urlsRecursos`, `svgPersonajes` y `subtitulos` de `GET /proyectos/{id}/curso`. `packages/player/src/subtitulos.ts` tiene `leerVtt` (texto plano, sin HTML) y `cueEn(cues, ms)`; mientras suena el audio, un `requestAnimationFrame` actualiza la línea de «CC». La preferencia vive en `localStorage['aptio-subtitulos']`, dentro de un try/catch.

### 12.2 Agregar un proveedor

- **Texto:** implementa `ProveedorTexto` (`nombre`, `modeloPara`, `completar`) y elígelo en `proveedorDesdeEntorno`.
- **Transcripción:** implementa `ProveedorTranscripcion` (`packages/ai/src/transcripcion.ts`) y elígelo en `transcriptorDesdeEntorno`. En modo real sin clave, el proveedor debe fallar con un motivo y no inventar texto.
- **Voz:** agrega su función en `packages/ai/src/voz.ts` (como `sintetizarGoogle` y `sintetizarElevenLabs`, con `fetch` inyectable para probar), despáchala por `pedido.proveedor` en `sintetizadorDesdeEntorno`, súmala a `PROVEEDORES_VOZ` (`etapas/voz.ts`), su tarifa a `costoVoz` y su licencia a `licenciaVoz`.
- **Actividad editada a mano (HU-1814, ADR-020):** `@aptio/schema/actividad` tiene las reglas que el esquema no dice con palabras claras (`erroresActividad`: textos vacíos, una sola correcta en selección única, decisiones que apuntan a situaciones que no existen) y `marcarRevisadas`, que deja con `origen: manual, revisado` las preguntas del quiz que cambiaron. `CursosService.editarActividad` las aplica antes de `guardar` (que valida contra el esquema del curso), deja la pantalla en borrador y audita `ACTIVIDAD_EDITADA`. El bloque de interacción no lleva `origen` en el esquema. El revisor del cliente pasa solo si `Cliente.revisorEditaActividad`; la web usa el mismo `EditorActividad` en el editor y en Revisión. Para sumar otra actividad al formulario, agrégala a `TIPOS_ACTIVIDAD_EDITABLES`, a `erroresActividad` y a `EditorActividad`.
- **SCORM dinámico (HU-1815, ADR-021):** el formato `SCORM12_DINAMICO` pasa por la misma cola `export`. El worker arma los datos con `armarContenido` (que ahora también devuelve `datos`, el objeto de `datos.js`), lee solo los SVG y los WebVTT (van como texto), guarda o actualiza la `PublicacionDinamica` del curso y modo de idioma (el token no cambia) y sube el envoltorio de `construirEnvoltorio` (`@aptio/exporters/dinamico.ts`): manifiesto, `index.html` con la URL del servidor en `data-servidor` y `aptio-envoltorio.js` (ES5, sin script en línea). El envoltorio carga `reproductor.js` y `datos.js?t=…` con `<script>` y llama a `iniciarPaquete` con `base`, la carpeta del servidor, que el reproductor antepone a cada ruta de recurso. `ScormDinamicoController` sirve `/api/v1/scorm-dinamico/{token}/…` con `@Publico()`, fuera del límite de `/publico/*`, con `Access-Control-Allow-Origin: *` y `Cross-Origin-Resource-Policy: cross-origin`; los recursos son un 302 a la descarga firmada y solo los que publicó el curso. `validar` trata el dinámico como SCORM 1.2 sin límite de peso y con el aviso `AVISO_DINAMICO`. La prueba con LMS de prueba y servidor simulado está en `apps/web/e2e/scorm-dinamico.spec.ts` (`abrirDinamicoEnLms` en `lms-prueba.ts`).
- **Imagen (HU-1805, HU-1806):** `GeneradorImagen` en `packages/ai/src/imagen.ts` (`imagenSimulada`, `generarRecraft` con `fetch` inyectable; con `variantes` devuelve las demás en `extras` y `costoImagen` cobra cada una), elegido por `pedido.proveedor` en `generadorImagenDesdeEntorno`, con su tarifa en `costoImagen` y su licencia en `licenciaImagen`. La dirección de arte (`@aptio/schema/ilustraciones`: `direccionDelCurso`, `estiloComun`, `elegirMuestra`, `pedidosDelCurso`) es independiente del proveedor: el estilo común se agrega a cada prompt en el worker.
- **Conexiones IA (HU-1304):** la lista cerrada, las opciones, los modelos con tarifa y el costo estimado viven en `@aptio/schema/conexiones` (`CONEXIONES`); un proveedor nuevo se agrega ahí con su `variableClave`. El worker lee la conexión con `conexionDe` y revisa el límite con `vigilarLimite` (`apps/worker/src/conexiones.ts`) antes de cada llamada que cuesta; `conModeloDe` (`ia.ts`) aplica el modelo de la conexión. La API está en `apps/api/src/conexiones/`; la web en `ConexionesIA.tsx`, `MedidorCostoIA.tsx` y `conexiones-ia.ts`. Pruebas: `conexiones.test.ts` del worker, `conexiones.e2e.test.ts` y `conexiones.spec.ts`.
- **OSE (HU-1712):** implementa `ProveedorOse` de `apps/worker/src/ose/contrato.ts` (`emitir`, y si el proveedor guarda sus archivos, `archivosPropios`, `consultar` y `obtenerArchivos`), como `proveedorMifact` en `ose/mifact.ts` con `fetch` inyectable, y regístralo en `proveedoresOseDesdeEntorno` y en `PROVEEDORES_OSE` (`@aptio/schema/comprobantes`). Un fallo de red debe lanzar (el worker deja `enviadoEn` y la consulta cada 10 minutos lo recoge); un error del proveedor devuelve PENDIENTE con el motivo. Las pruebas con base de datos del worker que tocan `datosFiscales 'principal'` van en un `.casos.ts` llamado desde `comprobantes.test.ts`, para que no corran en paralelo.
- Registra la tarifa y la licencia (`docs/19-proveedores-y-licencias.md`, ADR-010). Si no está verificada, déjala como supuesto.
- Todo recurso GENERADO pasa por `conProcedencia` (`apps/worker/src/procedencia.ts`) con el proveedor, el modelo que respondió y la licencia; sin alguno de los tres no se guarda (REQ-062). Lo que hace la plataforma sin IA usa `PROVEEDOR_APTIO` y no sale en los créditos.

### 12.3 Agregar un tipo de material

1. Permite el tipo en `PERMITIDOS` (`packages/almacen/src/tipos.ts`), con su verificación por contenido.
2. Decide la tarea en `MaterialesService.agregar` (`apps/api/src/proyectos/materiales.service.ts`).
3. Procésalo en el worker y guarda el resultado en `MaterialFuente` (`paginas` o `transcripcion`). Marca con `posibleInstruccion` lo que parezca una orden para la IA.

## 13. Variables de entorno principales

| Variable | Dónde | Para qué |
| --- | --- | --- |
| `DATABASE_URL` | db, api, worker | PostgreSQL |
| `REDIS_HOST`, `REDIS_PORT`, `COLAS_PREFIJO` | api, worker | Colas y eventos (el prefijo debe coincidir en ambos) |
| `REDIS_TLS`, `REDIS_PASSWORD` | api, worker | `true` y la clave AUTH de ElastiCache en la nube (HU-1405); vacías en local |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | imágenes de api y worker | Partes de la conexión que ECS entrega desde Secrets Manager; `docker/entrada.sh` arma `DATABASE_URL` si no viene definida |
| `TRUST_PROXY` | api | Proxies delante de la API (0 a 5): 2 en la nube (CloudFront y el balanceador), para que `req.ip` sea el visitante (HU-1405) |
| `SESSION_SECRET`, `SESSION_TTL_HOURS` | api | Firma y vigencia de la cookie de sesión (obligatorio en producción) |
| `LIMITE_INGRESO_POR_MINUTO` | api | Intentos de ingreso por IP y por minuto (20 por defecto). Las pruebas de la API lo suben en `vitest.config.ts` porque ingresan muchas veces; el límite se prueba en `acceso.e2e.test.ts` |
| `SEED_CLAVE` | db | Clave de los usuarios de ejemplo. Con `NODE_ENV=production` es obligatoria (16 caracteres o más) y la semilla solo corre sobre una base vacía (`src/semilla.ts`) |
| `TOTP_CLAVE_CIFRADO` | api | Cifra el secreto TOTP del superadmin y firma sus códigos de recuperación (HU-1515). Obligatoria en producción; en local, un valor de desarrollo con aviso |
| `AWS_*`, `S3_BUCKET_NAME`, `KMS_KEY_ID` | api, worker | Almacenamiento cifrado |
| `BOVEDA_KMS_ID` | api, worker | HU-1801 · Clave KMS de la bóveda de llaves (cifrado de sobre). La pone la infraestructura en la nube |
| `BOVEDA_CLAVE_MAESTRA` | api, worker | HU-1801 · Sin KMS (un VPS): clave de 32 caracteres o más, la misma en los dos. Sin ninguna de las dos, fuera de producción se usa una clave de desarrollo y en producción no se puede guardar |
| `SMTP_URL`, `CORREO_REMITENTE` | api, worker | Invitaciones, recuperación de clave, aviso de comentario nuevo (api) y aviso del límite de gasto (worker) |
| `S3_BUCKET_RESPALDOS` | worker, `respaldo:restaurar` | Bucket de las copias de seguridad (por defecto `aptio-scorm-respaldos`) |
| `API_URL_PUBLICA` | api, worker | HU-1815 · URL pública de la API (`https://<dominio>/api/v1`) que va dentro del envoltorio del SCORM dinámico. Vacía: `WEB_URL` + `/api/v1`. Si cambia después de exportar, hay que volver a subir el envoltorio |
| `SITIO_URL` | api, worker | Dominio del sitio comercial para el canonical y el sitemap (por defecto `https://aptioscorm.com`, hasta la HU-1509) |
| `SITIO_BASE` | api, worker | Base de las rutas del sitio pre-renderizado (por defecto `/s`; vacío en producción detrás de la CDN, HU-1508) |
| `SITIO_ENTORNO` | api, worker | `pruebas` o `produccion` (por defecto). En producción, los datos ficticios visibles bloquean publicar (HU-1505) |
| `STRIPE_LLAVE_SECRETA_PRUEBAS`, `STRIPE_SECRETO_WEBHOOK_PRUEBAS` (y `_PRODUCCION`) | api | Stripe (HU-1704), según el modo de la pasarela |
| `CULQI_LLAVE_PUBLICA_PRUEBAS`, `CULQI_LLAVE_SECRETA_PRUEBAS`, `CULQI_SECRETO_WEBHOOK_PRUEBAS` (y `_PRODUCCION`) | api | Culqi (HU-1704), según el modo de la pasarela |
| `PAGO_PRUEBA_SECRETO` | api | Secreto HMAC de la pasarela de pruebas (HU-1703); solo se usa con `SITIO_ENTORNO=pruebas` (sin la variable, un secreto local fijo) |
| `RECRAFT_API_KEY` | worker | HU-1805 · Ilustraciones con Recraft en modo real (`PROVEEDORES_MODO` distinto de `simulado`). Sin ella, la etapa 5 falla con el motivo; sin probar todavía con una clave real (SUP-392) |
| `MIFACT_URL` | api, worker | HU-1712 · URL del servicio de Mifact (no es secreta). En la api solo dice si Mifact está disponible; en la nube llega por el contexto `mifactUrl` (la demo por defecto fuera de producción) |
| `MIFACT_TOKEN` | worker | HU-1712 · Token de Mifact, uno por RUC emisor (rota cada 6 meses aprox.). Solo el worker lo recibe (`LLAVES_SOLO_WORKER`) |
| `OSE_PRUEBAS_SECRETO_WEBHOOK` | api | Secreto HMAC del webhook del OSE simulado (HU-1707); solo con `SITIO_ENTORNO=pruebas` (sin la variable, un secreto local fijo) |
| `PG_BIN_DIR` | worker, `respaldo:restaurar` | Carpeta de `pg_dump` y `pg_restore` de la versión del servidor (en CI, `/usr/lib/postgresql/16/bin`) |
| `PROVEEDORES_MODO` | api, worker | `simulado` o `real` |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL_*`, `ANTHROPIC_ESFUERZO` | worker | IA de texto |
| `IA_TEXTO_PROVEEDOR`, `OPENAI_API_KEY`, `OPENAI_MODEL_*`, `OPENAI_ESFUERZO` | API y worker | ADR-014 · ChatGPT como alternativa de texto: `proveedorOpenAI` (`packages/ai/src/openai.ts`, API de Responses con `json_object`); `proveedorDesdeEntorno` da el proveedor por defecto y `con(nombre)` el otro, y el worker usa el que eligió la organización en Conexiones IA (`proveedorDe` en `apps/worker/src/ia.ts`). Los modelos nuevos necesitan su tarifa en `TARIFAS` y en `MODELOS_OPENAI` |
| `GEMINI_API_KEY`, `GEMINI_MODEL_*`, `GEMINI_ESFUERZO` | API y worker | ADR-015 · Gemini como alternativa de texto: `proveedorGemini` (`packages/ai/src/gemini.ts`, `generateContent` de `@google/genai` con `responseMimeType: application/json` y `thinkingLevel`). `IA_TEXTO_PROVEEDOR=gemini` lo vuelve el de por defecto. Los modelos nuevos necesitan su tarifa en `TARIFAS` y en `MODELOS_GEMINI` |
| `GOOGLE_STT_API_KEY`, `GOOGLE_STT_MODELO` | worker | Transcripción |
| `RHUBARB_PATH` | worker | Ejecutable de Rhubarb Lip Sync para la boca en modo real (vacío = `rhubarb` del PATH) |
| `GOOGLE_TTS_API_KEY` | api, worker | Muestra de voz (api) y narración de la etapa 6 en modo real (worker) |
| `ELEVENLABS_API_KEY` | api, worker | Voz de ElevenLabs en la etapa 6 y «Probar» en Conexiones IA (HU-1304) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | api | Ingreso con Google |
| `LIMITES_EN_MEMORIA` | api | `true` cuenta los límites por IP en la memoria de cada instancia, sin Redis (solo desarrollo) |
| `LIMITES_PREFIJO` | api | Prefijo de las claves de los límites en Redis (por defecto `aptio:limite`; las pruebas usan uno por archivo) |
| `RETENCION_LEADS_DIAS` | worker | Días sin actividad tras los que se borra un lead (730 por defecto; entre 30 y 3.650) |
| `HUBSPOT_TOKEN`, `PIPEDRIVE_TOKEN`, `ZOHO_*` | api, worker | CRM de los leads (ver `Manual-APIs.md`) |

**Cifrado del almacén (ADR-016).** `ALMACEN_CIFRADO` (`kms` por defecto, `sse` o `ninguno`) se lee en `configDesdeEnv` con `modoCifradoDesdeEnv`, que detiene el arranque con un valor desconocido o con `ninguno` en producción. Todo lo que escribe en el almacén toma sus parámetros de `parametrosCifrado(config)` (`params` para PutObject y CopyObject, `cabeceras` para el navegador, que son las únicas que se firman en `urlSubida`): `Almacen`, los respaldos (`packages/respaldo/src/s3.ts`, que reciben la configuración en vez de la clave KMS) y `prepararAlmacen`. La API exige `cifradoEsperado(modo)` al confirmar una subida. Si agregas otra escritura, usa `parametrosCifrado`; nunca escribas `aws:kms` a mano.

Las variables de proveedores del catálogo `@aptio/schema/llaves` (IA, pasarelas, Mifact, CRM, `SMTP_URL` y Google OAuth) también se pueden guardar en **Configuración › Llaves** (HU-1801). Si están en la bóveda, mandan sobre el `.env`: `CapaLlaves` (`@aptio/almacen`) las escribe en `process.env` de la API al arrancar y al guardar, y la API y el worker las vuelven a leer cada minuto (`apps/worker/src/llaves.ts`). Por eso todo código que use una llave la lee de `process.env` **en cada uso**, nunca una sola vez al arrancar: ver `proveedorDesdeEntorno`, `transcriptorDesdeEntorno`, `correoDesdeEntorno`, `CorreoService` y `GoogleService`. Para sumar una llave nueva, agrégala al catálogo con su sección, su enlace y, si se puede, su prueba en `LlavesService.llamar`.

Ninguna clave real va al repositorio.

## 14. Problemas frecuentes

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| Pruebas «skipped» en local | PostgreSQL o Redis apagados | `pnpm dev:infra` (o iniciar los servicios) |
| `PrismaClientInitializationError` | Base no disponible o `DATABASE_URL` sin definir | Revisa `packages/db/.env` |
| El material de video queda en error «No se pudo extraer el audio» | El archivo no tiene pista de sonido, o falta ffmpeg | Instala ffmpeg o revisa el archivo |
| En modo real, la transcripción falla con `GOOGLE_STT_API_KEY` | Falta la clave | Agrégala al `.env` del worker |
| La etapa 6 falla con «La voz de azure todavía no está disponible» | El kit usa una voz que no es de Google | Elige una voz de Google en el kit (SUP-34) |
| La etapa 7 falla con «Rhubarb Lip Sync no está instalado» | Modo real sin Rhubarb en el worker | Instala Rhubarb 1.13 y define `RHUBARB_PATH` |
| En la vista previa se ven todas las bocas encimadas | El SVG se insertó sin `mostrarBoca(svg, 'X')` | Inserta siempre con `svgEnLinea` y deja la boca en reposo |
| `Custom Id cannot contain :` al encolar | Un id de trabajo con «:» | Usa «-» como separador |
| Una prueba de la API recibe 429 inesperado | Otra prueba del mismo archivo agotó el límite del grupo | `app.get(LimitadorService).reiniciar('<grupo>')` en el `beforeEach` |
| `openapi:lint` con más de 7 avisos | Un componente sin usar o `nullable` sin `type` | Usa el componente o agrega `type` |
| oxlint «solo exportar componentes» | Una función auxiliar en un `.tsx` | Muévela a `formato.ts` |
| El despliegue a pruebas termina con «Despliegue omitido» | El entorno `pruebas` de GitHub no tiene `AWS_ROLE_ARN` | Sigue `docs/24-puesta-en-marcha-aws.md`, pasos 1 a 3 |
| La tarea de migraciones termina con código distinto de 0 | Una migración falló o `verificar-organizaciones` encontró filas huérfanas | Lee el final del registro del despliegue o `/aptio/pruebas/migracion` en CloudWatch; los servicios no se tocaron |

## Historial

| Versión | Fecha | Cambios |
| --- | --- | --- |
| 1.20 | 12-12-2026 | HU-1815: SCORM dinámico (`construirEnvoltorio`, `PublicacionDinamica`, `ScormDinamicoController`, `DatosPaquete.base`), `GET /cursos/{id}/publicaciones`, `PATCH /publicaciones/{id}` y la variable `API_URL_PUBLICA`. |
| 1.19 | 11-12-2026 | HU-1814: `PUT /cursos/{id}/pantallas/{pantallaId}/actividad` (`editarActividad`), `@aptio/schema/actividad`, `EditorActividad` y `Cliente.revisorEditaActividad`. |
| 1.18 | 11-12-2026 | HU-1807, HU-1806 y HU-1812: `POST /generaciones/{id}/etapas/ILUSTRACIONES/imagenes` (`decidirImagenes`), `IlustracionesCurso.pendientes`, `erroresDecisiones`, `imagenesPrevistas`, variantes en `PedidoImagenProveedor.variantes` e `ImagenGenerada.extras`, y `gastoImagenes` en la etapa. |
| 1.17 | 11-12-2026 | HU-1805 y HU-1808: etapa 5 con muestra y lote (`aprobarMuestra`), `ETAPAS_VERIFICADAS`, proveedor de imagen (`imagen.ts`), `@aptio/schema/ilustraciones`, `KitMarca.direccionArte` y `RECRAFT_API_KEY`. |
| 1.16 | 11-12-2026 | HU-1821 y HU-1822: `PantallaDesplegada`, `pantallasCitadas`, `PantallasCurso.editadasAMano` y la regla de rehacer que conserva lo editado a mano. |
| 1.15 | 11-12-2026 | Corregir textos en Pantallas (HU-1823): `bloqueDeCampoPantalla`, `lineaItemPantalla` y `corregirCurso` (§12). |
| 1.14 | 11-12-2026 | Piloto en el VPS (ADR-022, SUP-387): `infra/test/vps.test.ts` y las reglas del compose sin claves (§10.1). Plan de evolución aprobado: ADR-018 a ADR-024 y las historias HU-1805 a HU-1829, HU-1901 y HU-1902, registradas en `docs/ESTADO.md` y sin implementar. |
| 1.13 | 07-12-2026 | Corregir textos al aprobar (ADR-017 fase 3 parte 2, SUP-378): `ETAPAS_CON_EDICION`, `camposEditables`, `aplicarEdiciones`, `RevisionEtapa.ediciones` (migración `20261207120000_ediciones_revision`) y el cuerpo opcional de `aprobar` (§12.1). |
| 1.12 | 03-12-2026 | Indicaciones en Pantallas y Control de calidad (ADR-017 fase 3 parte 1, SUP-377): `pantallasARehacer`, `indicacionesDePantalla`, `paraVerificar`, IA-15 v3, IA-07 v3 e IA-12 v3 (§12.1). |
| 1.11 | 03-12-2026 | IA revisora de las indicaciones (ADR-017 fase 2, SUP-376): `verificarIndicaciones`, `VerificacionEtapa` y la opción `verificacionIA` de `crearGenerador` (§12.1). |
| 1.10 | 03-12-2026 | Revisión humana en cada etapa (ADR-017, SUP-375): estado `EN_REVISION`, modelo `RevisionEtapa`, opción `revisionHumana` de `crearGenerador`, `ETAPAS_CON_INDICACIONES` y `variablesRevision` para los prompts (§12.1). |
| 1.09 | 03-12-2026 | Cifrado del almacén configurable (ADR-016, SUP-374): `ALMACEN_CIFRADO`, `parametrosCifrado` y `cifradoEsperado` en `@aptio/almacen`. |
| 1.08 | 03-12-2026 | Avance de la generación (SUP-373): `avanceGeneracion` en `@aptio/schema/generacion`, usado por el worker y por la API. |
| 1.07 | 02-12-2026 | IA-17 v3 (SUP-372): `esquemaCurso` en `@aptio/ai`, `idsParaPrompt` y `pantallaModelo` en el worker, y `erroresCurso` nombra el campo que sobra. |
| 1.06 | 02-12-2026 | Gemini (Google) como proveedor de texto (ADR-015): variables `GEMINI_*`. |
| 1.05 | 02-12-2026 | El esquema de salida va en el mensaje de sistema de cada tarea de IA (`esquemaSalida`) y los errores del reintento dicen qué campo falta o sobra (`describirError`). IA-04 pasa a v3. |
| 1.04 | 02-12-2026 | ChatGPT (OpenAI) como proveedor de texto (ADR-014): variables `IA_TEXTO_PROVEEDOR` y `OPENAI_*`. |
| 1.03 | 01-12-2026 | `pnpm usuarios:prueba` (un usuario de prueba por rol) y el módulo `apps/api/src/superadmins` (Configuración › Superadmins). |
| 1.02 | 01-12-2026 | Bóveda de llaves (HU-1801): `BOVEDA_KMS_ID` y `BOVEDA_CLAVE_MAESTRA`, y la regla de leer las llaves de `process.env` en cada uso. |
| 1.01 | 01-12-2026 | Suma `pnpm sitio:inicial` y la landing en la raíz con el ingreso en `/ingresar` (web y función de CloudFront). |
| 1.00 | 19-11-2026 | Pasa a `docs/manuales/`. Reordenado: monorepo, stack, OpenAPI y migraciones de Prisma como capítulos propios. Suma los límites por IP en Redis (SUP-359), la retención del material del kit y de los leads con borrado a pedido del titular (SUP-139, SUP-237), los comandos `db:deploy` y `respaldo:restaurar`, y las variables nuevas. |
| 0.65 y anteriores | hasta 13-11-2026 | `MANUAL-PROGRAMADOR.md` en la raíz; su historial completo está en el historial de git de ese archivo. La 0.90 se armó en la rama `docs/manuales` y no llegó a main: su contenido está incluido en esta 1.00. |
