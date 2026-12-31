# Historias de usuario y casos de prueba

17 épicas, 110 historias y 159 casos de prueba (CP). Las épicas E15–E17 son la fase comercial (`23-sitio-comercial-y-facturacion.md`). Se generan desde la misma fuente que el archivo de Jira (`jira/`); si se cambia una historia, se cambia en los dos.

- Sin estimaciones, fechas ni responsables.
- Cada caso de prueba está escrito como **Dado / Cuando / Entonces**. Se automatiza con Vitest (lógica), Playwright (flujos) o como prueba manual de la demo del sprint.
- Una historia está **terminada** cuando cumple la Definición de Terminado de `17-guia-desarrollo.md` y sus CP pasan.

## Resumen por épica

| Épica | Nombre | Módulos | Historias |
| --- | --- | --- | --- |
| E01 | Base técnica y acceso | M01, M15 | 10 |
| E02 | Clientes y kits de marca | M02, M14 | 6 |
| E03 | Proyectos y Nuevo SCORM | M03 | 5 |
| E04 | Generador | M04 | 8 |
| E05 | Revisión y calidad | M05 | 6 |
| E06 | Editor de pantalla | M06, M14 | 10 |
| E07 | Personaje y voz | M07 | 4 |
| E08 | Idiomas y subtítulos | M08 | 4 |
| E09 | Video interactivo | M09 | 3 |
| E10 | Alineación pedagógica | M10 | 2 |
| E11 | Navegación y reproductor | M11 | 5 |
| E12 | Entrega y LMS | M12 | 5 |
| E13 | Costos, rentabilidad y conexiones IA | M13 | 4 |
| E14 | Calidad transversal y seguridad | M15 | 6 |
| E15 | Sitio comercial y contenido | M16 | 14 |
| E16 | Captación y CRM | M17 | 7 |
| E17 | Planes, suscripciones y facturación | M18 | 11 |

## E01 · Base técnica y acceso

Monorepo, entorno local, CI, base de datos, almacenamiento, colas, eventos, sesión y roles.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0101 | Como desarrollador, quiero levantar API, web, worker, PostgreSQL, Redis y MinIO con un comando para trabajar igual que todo el equipo. | S0 | Alta | REQ-108 |
| HU-0102 | Como desarrollador, quiero `packages/schema` con el esquema v0.2, tipos TypeScript y validador para que web, API y worker compartan el modelo. | S0 | Alta | REQ-101 |
| HU-0103 | Como desarrollador, quiero el esquema Prisma con migraciones y datos de ejemplo para empezar con un caso real. | S0 | Alta | — |
| HU-0104 | Como administrador, quiero crear usuarios con rol para que cada persona vea y haga solo lo que le toca. | S0 | Alta | REQ-107 |
| HU-0108 | Como usuario invitado, quiero entrar con mi cuenta de Google para no recordar otra clave. | S1 | Media | REQ-060 |
| HU-0109 | Como administrador, quiero invitar usuarios por correo, y como usuario, quiero recuperar mi clave sin pedir ayuda. | S0 | Alta | REQ-060, REQ-107 |
| HU-0110 | Como desarrollador, quiero los tokens de color, la escala de 6 tamaños de letra, los márgenes y la estructura base (barra lateral cobalto y barra superior con ruta) en packages/ui, para que todas las vistas se vean iguales al prototipo. | S0 | Alta | REQ-063 |
| HU-0105 | Como usuario, quiero ver el avance de los trabajos largos en vivo para no tener que recargar. | S0 | Alta | REQ-103 |
| HU-0106 | Como equipo, quiero ejecutar las pruebas técnicas de boca, imágenes y salidas de IA para confirmar los supuestos antes de construir. | S0 | Alta | — |
| HU-0107 | Como desarrollador, quiero que cada cambio corra lint, tipos y pruebas para no romper lo que ya funciona. | S0 | Media | — |

### HU-0101 · Entorno local con un comando

Como desarrollador, quiero levantar API, web, worker, PostgreSQL, Redis y MinIO con un comando para trabajar igual que todo el equipo.

**CP-001 · Entorno limpio**

```gherkin
Dado un equipo con Docker y Node LTS
Cuando ejecuto `pnpm i && pnpm dev:infra && pnpm dev`
Entonces la web abre en localhost:5173 y `GET /api/v1/salud` responde 200
```

Subtareas sugeridas: Infra, Backend, Documentación.

### HU-0102 · Paquete del esquema del curso

Como desarrollador, quiero `packages/schema` con el esquema v0.2, tipos TypeScript y validador para que web, API y worker compartan el modelo.

**CP-002 · Validación compartida**

```gherkin
Dado el ejemplo de cápsula
Cuando lo valido desde la API y desde el worker
Entonces ambos devuelven los mismos errores; las 17 pruebas del esquema pasan en CI
```

Subtareas sugeridas: Backend, Pruebas.

### HU-0103 · Base de datos y migraciones

Como desarrollador, quiero el esquema Prisma con migraciones y datos de ejemplo para empezar con un caso real.

**CP-003 · Migración inicial**

```gherkin
Dado una base vacía
Cuando ejecuto `pnpm db:migrate && pnpm db:seed`
Entonces existen el cliente Minera Andina con su kit, 5 usuarios de prueba y el proyecto LOTO
```

Subtareas sugeridas: Backend.

### HU-0104 · Sesión y roles

Como administrador, quiero crear usuarios con rol para que cada persona vea y haga solo lo que le toca.

**CP-004 · Ingreso correcto**

```gherkin
Dado un usuario activo
Cuando ingresa con su correo y clave
Entonces ve el menú de su rol
```

**CP-005 · Bloqueo por intentos**

```gherkin
Dado un usuario
Cuando falla la clave 5 veces
Entonces la cuenta queda bloqueada 15 minutos
```

**CP-006 · Permiso en la API**

```gherkin
Dado un PRODUCTOR
Cuando llama a `PUT /conexiones-ia/VOZ`
Entonces recibe 403
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0108 · Ingresar con Google

Como usuario invitado, quiero entrar con mi cuenta de Google para no recordar otra clave.

**CP-007 · Correo invitado**

```gherkin
Dado un usuario invitado con su correo de Google
Cuando pulsa «Ingresar con Google» y acepta
Entonces entra con su rol y su cuenta queda vinculada
```

**CP-008 · Correo no invitado**

```gherkin
Dado una cuenta de Google que nadie invitó
Cuando intenta ingresar
Entonces ve «Tu correo no tiene acceso» y no se crea ninguna cuenta
```

**CP-009 · Correo no verificado**

```gherkin
Dado Google devuelve email_verified = false
Cuando vuelve al sistema
Entonces no ingresa
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0109 · Invitación y cambio de clave

Como administrador, quiero invitar usuarios por correo, y como usuario, quiero recuperar mi clave sin pedir ayuda.

**CP-010 · Invitación**

```gherkin
Dado un administrador
Cuando invita a un correo con rol PRODUCTOR
Entonces llega un enlace de un solo uso que vence en 60 minutos para crear la clave
```

**CP-011 · Olvidé mi clave**

```gherkin
Dado un usuario
Cuando pide cambiar su clave
Entonces recibe un enlace; la API responde igual exista o no el correo
```

**CP-012 · Enlace usado**

```gherkin
Dado un enlace ya usado o vencido
Cuando se abre
Entonces muestra «Enlace no válido» y permite pedir otro
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0110 · Sistema visual Aptio SCORM

Como desarrollador, quiero los tokens de color, la escala de 6 tamaños de letra, los márgenes y la estructura base (barra lateral cobalto y barra superior con ruta) en packages/ui, para que todas las vistas se vean iguales al prototipo.

**CP-013 · Margen**

```gherkin
Dado cualquier vista a 1280, 1440 y 1920 px de ancho
Cuando se mide la distancia entre la barra lateral y el contenido
Entonces es de 32 px en todas
```

**CP-014 · Escala tipográfica**

```gherkin
Dado cualquier vista
Cuando se recorren los tamaños de letra fuera de las cápsulas
Entonces solo aparecen 11, 12, 14, 16, 20 y 26 px, y solo el h1 usa 26 px
```

**CP-015 · Celular**

```gherkin
Dado cualquier vista a 390 px de ancho
Cuando se carga
Entonces no hay desborde horizontal
```

Subtareas sugeridas: Frontend, Pruebas.

### HU-0105 · Colas y eventos en vivo

Como usuario, quiero ver el avance de los trabajos largos en vivo para no tener que recargar.

**CP-016 · Evento recibido**

```gherkin
Dado un trabajo en la cola `ia`
Cuando cambia de estado
Entonces la web recibe el evento por SSE en menos de 2 s
```

Subtareas sugeridas: Backend, Frontend.

### HU-0106 · Pruebas técnicas PT-01 a PT-03

Como equipo, quiero ejecutar las pruebas técnicas de boca, imágenes y salidas de IA para confirmar los supuestos antes de construir.

**CP-017 · Resultado documentado**

```gherkin
Dado las pruebas ejecutadas
Cuando termina el sprint
Entonces existe `docs/pruebas/PT-0X.md` con resultado y decisión, y ESTADO.md está actualizado
```

Subtareas sugeridas: Investigación, Documentación.

### HU-0107 · Integración continua

Como desarrollador, quiero que cada cambio corra lint, tipos y pruebas para no romper lo que ya funciona.

**CP-018 · CI en rojo**

```gherkin
Dado un cambio que rompe una prueba
Cuando abro la solicitud de cambio
Entonces CI falla y no se puede fusionar
```

Subtareas sugeridas: Infra.

## E02 · Clientes y kits de marca

Clientes, kit (paleta, tipografías, personaje, voces), pantallas modelo, glosario y pronunciación.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0201 | Como diseñador instruccional, quiero registrar un cliente con su LMS habitual e idiomas para asociarle proyectos. | S1 | Alta | REQ-001 |
| HU-0202 | Como diseñador gráfico, quiero definir paleta, estilo, tipografías y logo del cliente y ver sus pantallas actualizarse al instante. | S1 | Alta | REQ-002, REQ-003 |
| HU-0203 | Como diseñador gráfico, quiero subir el personaje SVG y ver qué bocas A–X tiene para saber si falta alguna. | S1 | Alta | REQ-019, REQ-020 |
| HU-0204 | Como diseñador gráfico, quiero crear las pantallas modelo del cliente para que la IA genere con nuestra calidad visual. | S1 | Alta | REQ-050 |
| HU-0205 | Como productor, quiero registrar términos que no se traducen y cómo se pronuncian para que la voz y el inglés sean correctos. | S1 | Media | REQ-028 |
| HU-0206 | Como diseñador gráfico, quiero que la IA proponga el kit desde un curso anterior o un manual de marca para ahorrar tiempo. | S9 | Baja | — |

### HU-0201 · Crear cliente

Como diseñador instruccional, quiero registrar un cliente con su LMS habitual e idiomas para asociarle proyectos.

**CP-019 · Alta mínima**

```gherkin
Dado la lista de clientes
Cuando creo uno solo con el nombre
Entonces aparece en la lista y puedo crearle el kit
```

Subtareas sugeridas: Backend, Frontend.

### HU-0202 · Kit de marca con vista previa

Como diseñador gráfico, quiero definir paleta, estilo, tipografías y logo del cliente y ver sus pantallas actualizarse al instante.

**CP-020 · Cambio en vivo**

```gherkin
Dado el kit de Minera Andina
Cuando cambio el color primario
Entonces las pantallas modelo se actualizan sin recargar
```

**CP-021 · Contraste bajo**

```gherkin
Dado texto #9AA0A6 sobre fondo blanco
Cuando guardo
Entonces veo una advertencia de contraste menor a 4,5:1 y el guardado no se bloquea
```

**CP-022 · Edición simultánea**

```gherkin
Dado dos personas editan el kit
Cuando la segunda guarda con versión vieja
Entonces recibe 409 y opción de recargar
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0203 · Personaje con bocas

Como diseñador gráfico, quiero subir el personaje SVG y ver qué bocas A–X tiene para saber si falta alguna.

**CP-023 · Boca faltante**

```gherkin
Dado un SVG sin la capa de la boca G
Cuando lo subo
Entonces el kit marca «G falta» y la reemplaza por B
```

**CP-024 · SVG peligroso**

```gherkin
Dado un SVG con `<script>`
Cuando lo subo
Entonces se guarda sin el script y sin atributos `on*`
```

Subtareas sugeridas: Backend, Frontend.

### HU-0204 · Pantallas modelo del kit

Como diseñador gráfico, quiero crear las pantallas modelo del cliente para que la IA genere con nuestra calidad visual.

**CP-025 · Modelo disponible**

```gherkin
Dado una pantalla modelo «Idea + ilustración»
Cuando la activo
Entonces el generador la usa en las próximas generaciones
```

**CP-026 · Sin modelos**

```gherkin
Dado un cliente sin pantallas modelo
Cuando genero
Entonces se usan las del estilo base
```

Subtareas sugeridas: Backend, Frontend.

### HU-0205 · Glosario y pronunciación

Como productor, quiero registrar términos que no se traducen y cómo se pronuncian para que la voz y el inglés sean correctos.

**CP-027 · Pronunciación**

```gherkin
Dado «LOTO» → «lo-to»
Cuando escucho una muestra
Entonces la voz dice «lo-to»
```

Subtareas sugeridas: Backend, Frontend.

### HU-0206 · Extraer kit de un curso anterior

Como diseñador gráfico, quiero que la IA proponga el kit desde un curso anterior o un manual de marca para ahorrar tiempo.

**CP-028 · Propuesta revisable**

```gherkin
Dado un ZIP de un curso anterior
Cuando pido extraer
Entonces recibo una propuesta de paleta y tipografías que puedo aplicar o descartar
```

Subtareas sugeridas: Backend, IA, Frontend.

## E03 · Proyectos y Nuevo SCORM

Crear proyectos con datos técnicos opcionales, subir material y extraer texto o transcripción.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0301 | Como diseñador instruccional, quiero ver los proyectos con estado, avance y costo de IA para saber qué atender. | S1 | Alta | REQ-001 |
| HU-0302 | Como diseñador instruccional, quiero crear un proyecto solo con cliente y nombre, y dejar los datos técnicos para después. | S1 | Alta | REQ-043, REQ-044 |
| HU-0303 | Como diseñador instruccional, quiero estimar pantallas y SCORM desde las horas que pide el cliente para planificar. | S1 | Media | REQ-004 |
| HU-0304 | Como diseñador instruccional, quiero subir PDF, Word o PowerPoint y ver el texto por página para que la IA trabaje con el contenido real. | S1 | Alta | REQ-006 |
| HU-0305 | Como productor, quiero subir video o audio del cliente y obtener su transcripción con tiempos. | S2 | Media | REQ-026 |

### HU-0301 · Lista de proyectos

Como diseñador instruccional, quiero ver los proyectos con estado, avance y costo de IA para saber qué atender.

**CP-029 · Filtro**

```gherkin
Dado 20 proyectos de 3 clientes
Cuando filtro por un cliente
Entonces solo veo los suyos
```

Subtareas sugeridas: Backend, Frontend.

### HU-0302 · Nuevo SCORM sin datos obligatorios

Como diseñador instruccional, quiero crear un proyecto solo con cliente y nombre, y dejar los datos técnicos para después.

**CP-030 · Mínimo**

```gherkin
Dado el formulario Nuevo SCORM
Cuando lleno solo cliente y nombre
Entonces el proyecto se crea y puedo generar
```

**CP-031 · Datos técnicos vacíos**

```gherkin
Dado un proyecto sin LMS
Cuando llego a Entrega
Entonces el perfil propuesto es Genérico
```

Subtareas sugeridas: Backend, Frontend.

### HU-0303 · Estimación opcional

Como diseñador instruccional, quiero estimar pantallas y SCORM desde las horas que pide el cliente para planificar.

**CP-032 · Cálculo**

```gherkin
Dado 48 horas, 50 % en SCORM, 30 pantallas por SCORM
Cuando escribo los datos
Entonces veo ≈ 1.200 pantallas y 40 SCORM con los supuestos editables
```

Subtareas sugeridas: Frontend, Pruebas.

### HU-0304 · Subir material y extraer texto

Como diseñador instruccional, quiero subir PDF, Word o PowerPoint y ver el texto por página para que la IA trabaje con el contenido real.

**CP-033 · PDF de 84 páginas**

```gherkin
Dado el manual de ejemplo
Cuando lo subo
Entonces veo el texto de cada página; las escaneadas pasan por OCR y se marcan
```

**CP-034 · Archivo no permitido**

```gherkin
Dado un .exe renombrado a .pdf
Cuando lo subo
Entonces se rechaza por tipo real
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0305 · Video o audio como material

Como productor, quiero subir video o audio del cliente y obtener su transcripción con tiempos.

**CP-035 · Transcripción**

```gherkin
Dado un video de 2:30
Cuando lo subo
Entonces veo la transcripción con marcas de tiempo
```

Subtareas sugeridas: Backend.

## E04 · Generador

Las 11 etapas que convierten el material en un SCORM completo y revisable.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0401 | Como diseñador instruccional, quiero lanzar la generación y ver cada etapa avanzar con su costo. | S2 | Alta | REQ-049 |
| HU-0402 | Como diseñador instruccional, quiero que la IA resuma el material indicando la página de cada idea y lo que omitió con motivo. | S2 | Alta | REQ-007, REQ-008, REQ-010 |
| HU-0403 | Como diseñador instruccional, quiero objetivos con nivel de Bloom y una estructura de pantallas según la extensión pedida. | S2 | Alta | REQ-009 |
| HU-0404 | Como diseñador instruccional, quiero texto corto en pantalla y narración para cada pantalla. | S2 | Alta | REQ-009 |
| HU-0405 | Como desarrollador, quiero que toda salida de IA valide contra el esquema con hasta 2 reintentos para nunca guardar datos a medias. | S2 | Alta | REQ-101, REQ-038 |
| HU-0406 | Como diseñador instruccional, quiero que cada pantalla salga armada con una disposición y los componentes del kit, sin HTML generado por la IA. | S3 | Alta | REQ-050 |
| HU-0407 | Como productor, quiero que la IA genere los datos de cada actividad (memoria, clasificar, quiz…) desde el contenido. | S3 | Alta | REQ-016 |
| HU-0408 | Como diseñador instruccional, quiero cancelar una generación o reintentar una etapa sin perder lo hecho. | S2 | Media | REQ-049 |

### HU-0401 · Lanzar generación con avance visible

Como diseñador instruccional, quiero lanzar la generación y ver cada etapa avanzar con su costo.

**CP-036 · Avance**

```gherkin
Dado un proyecto con material
Cuando pulso «Generar SCORM»
Entonces veo las 11 etapas con estado, detalle y costo, actualizadas en vivo
```

**CP-037 · Solo una**

```gherkin
Dado una generación en curso
Cuando intento lanzar otra
Entonces recibo un aviso y no se crea
```

Subtareas sugeridas: Backend, Frontend.

### HU-0402 · Resumen e ideas clave con origen

Como diseñador instruccional, quiero que la IA resuma el material indicando la página de cada idea y lo que omitió con motivo.

**CP-038 · Trazabilidad**

```gherkin
Dado el manual de 84 páginas
Cuando termina la etapa 1
Entonces cada idea clave tiene su página y existe un acta de temas omitidos
```

Subtareas sugeridas: IA, Backend.

### HU-0403 · Objetivos y estructura

Como diseñador instruccional, quiero objetivos con nivel de Bloom y una estructura de pantallas según la extensión pedida.

**CP-039 · Extensión**

```gherkin
Dado 30 pantallas y 40 % de actividades
Cuando termina la etapa 2
Entonces hay 30 pantallas, al menos 12 con actividad, cada una ligada a un objetivo
```

Subtareas sugeridas: IA, Backend.

### HU-0404 · Guion por pantalla

Como diseñador instruccional, quiero texto corto en pantalla y narración para cada pantalla.

**CP-040 · Texto corto**

```gherkin
Dado el guion generado
Cuando lo valido
Entonces ninguna pantalla supera 30 palabras en pantalla sin advertencia
```

Subtareas sugeridas: IA, Backend.

### HU-0405 · Salidas validadas y reintentos

Como desarrollador, quiero que toda salida de IA valide contra el esquema con hasta 2 reintentos para nunca guardar datos a medias.

**CP-041 · Salida inválida**

```gherkin
Dado una respuesta de IA sin un campo obligatorio
Cuando se valida
Entonces se reintenta con el error; si falla 3 veces la etapa queda en ERROR con «Reintentar etapa»
```

Subtareas sugeridas: Backend, Pruebas.

### HU-0406 · Componer pantallas con el kit

Como diseñador instruccional, quiero que cada pantalla salga armada con una disposición y los componentes del kit, sin HTML generado por la IA.

**CP-042 · Disposición válida**

```gherkin
Dado el guion de 30 pantallas
Cuando termina la etapa 4
Entonces todas tienen `disposicion` válida y se dibujan en la vista previa
```

**CP-043 · Pantallas en vivo**

```gherkin
Dado la etapa 4 en curso
Cuando una pantalla queda lista
Entonces aparece en Producción sin esperar al resto
```

Subtareas sugeridas: IA, Backend, Frontend.

### HU-0407 · Datos de las actividades

Como productor, quiero que la IA genere los datos de cada actividad (memoria, clasificar, quiz…) desde el contenido.

**CP-044 · Clasificar**

```gherkin
Dado una pantalla de clasificar
Cuando se genera
Entonces tiene 2 grupos y al menos 4 elementos con su grupo correcto y retroalimentación
```

Subtareas sugeridas: IA, Backend.

### HU-0408 · Cancelar y reintentar etapas

Como diseñador instruccional, quiero cancelar una generación o reintentar una etapa sin perder lo hecho.

**CP-045 · Cancelar**

```gherkin
Dado una generación en la etapa 3
Cuando la cancelo
Entonces las etapas 1 y 2 se conservan y puedo continuar después
```

Subtareas sugeridas: Backend, Frontend.

## E05 · Revisión y calidad

Revisar, ajustar con IA, regenerar en cascada, controlar calidad y aprobar.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0501 | Como diseñador instruccional, quiero revisar cada pantalla animada con filtros y su origen. | S3 | Alta | REQ-010, REQ-030 |
| HU-0502 | Como diseñador instruccional, quiero aprobar pantallas una por una o todas las que no tienen observaciones. | S3 | Alta | REQ-011, REQ-052 |
| HU-0503 | Como revisor interno, quiero cambiar un texto y que voz, boca, subtítulos e inglés se actualicen solos. | S5 | Alta | REQ-051 |
| HU-0504 | Como productor, quiero pedir «más visual», «menos texto», «convertir en actividad», «3 variantes», «otra ilustración» o un pedido libre, y aplicar o descartar. | S5 | Alta | REQ-038, REQ-052 |
| HU-0505 | Como diseñador instruccional, quiero observaciones automáticas de alineación, accesibilidad, longitud y ortografía. | S7 | Alta | REQ-035, REQ-105 |
| HU-0506 | Como revisor del cliente, quiero comentar pantallas sin poder editarlas. | S10 | Media | REQ-058 |

### HU-0501 · Revisar pantallas

Como diseñador instruccional, quiero revisar cada pantalla animada con filtros y su origen.

**CP-046 · Filtro**

```gherkin
Dado 30 pantallas, 3 con observaciones
Cuando filtro «Revisar»
Entonces veo solo las 3
```

**CP-047 · Origen**

```gherkin
Dado una pantalla tomada del manual
Cuando la abro
Entonces veo «Manual p. 12»
```

Subtareas sugeridas: Frontend, Backend.

### HU-0502 · Aprobar una o por lote

Como diseñador instruccional, quiero aprobar pantallas una por una o todas las que no tienen observaciones.

**CP-048 · Lote**

```gherkin
Dado 27 pantallas sin observaciones y 3 con
Cuando pulso «Aprobar todas las que no tienen observaciones»
Entonces quedan 27 aprobadas y 3 pendientes
```

**CP-049 · Aprobada que cambia**

```gherkin
Dado una pantalla aprobada
Cuando edito su texto
Entonces vuelve a borrador
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0503 · Regeneración en cascada

Como revisor interno, quiero cambiar un texto y que voz, boca, subtítulos e inglés se actualicen solos.

**CP-050 · Solo lo afectado**

```gherkin
Dado la narración de la pantalla 5
Cuando la cambio
Entonces se crean trabajos solo para la pantalla 5 en ES y EN y los chips pasan a verde al terminar
```

**CP-051 · Sin gasto por tecla**

```gherkin
Dado escribo una frase
Cuando tecleo durante 5 s
Entonces se lanza un solo trabajo, 1 s después de dejar de escribir
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0504 · Propuestas de la IA

Como productor, quiero pedir «más visual», «menos texto», «convertir en actividad», «3 variantes», «otra ilustración» o un pedido libre, y aplicar o descartar.

**CP-052 · Aplicar y deshacer**

```gherkin
Dado una propuesta «Más visual»
Cuando la aplico
Entonces la pantalla cambia, se crea una versión y Deshacer la revierte
```

**CP-053 · Propuesta vencida**

```gherkin
Dado una propuesta calculada sobre la versión 12
Cuando el curso ya está en la 13
Entonces al aplicar recibo «Recalcular propuesta»
```

Subtareas sugeridas: IA, Backend, Frontend.

### HU-0505 · Control de calidad automático

Como diseñador instruccional, quiero observaciones automáticas de alineación, accesibilidad, longitud y ortografía.

**CP-054 · Imagen sin alternativo**

```gherkin
Dado una imagen no decorativa sin texto alternativo
Cuando corre el control
Entonces aparece una observación de accesibilidad en esa pantalla
```

Subtareas sugeridas: IA, Backend.

### HU-0506 · Comentarios del revisor del cliente

Como revisor del cliente, quiero comentar pantallas sin poder editarlas.

**CP-055 · Solo comentar**

```gherkin
Dado un revisor del cliente
Cuando intenta guardar una pantalla
Entonces recibe 403; sí puede comentar
```

Subtareas sugeridas: Backend, Frontend.

## E06 · Editor de pantalla

Retoques estilo Canva/Genially sobre la pantalla generada.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0601 | Como productor, quiero hacer doble clic en un texto y escribir ahí mismo. | S5 | Alta | REQ-045 |
| HU-0602 | Como productor, quiero cambiar tamaño, color del kit, alineación y animación del elemento elegido. | S5 | Alta | REQ-045 |
| HU-0603 | Como diseñador gráfico, quiero mover elementos con el mouse o las flechas en modo Libre. | S5 | Alta | REQ-053 |
| HU-0604 | Como productor, quiero que mis retoques se conserven aunque la IA regenere el texto. | S5 | Alta | REQ-053 |
| HU-0605 | Como productor, quiero ver la misma pantalla en otras composiciones y elegir una. | S5 | Media | REQ-052 |
| HU-0606 | Como productor, quiero agregar título, texto, botón, imagen, insignia, forma o personaje, y ocultar o mostrar capas. | S5 | Media | REQ-045 |
| HU-0607 | Como productor, quiero deshacer y que todo se guarde solo. | S5 | Alta | REQ-013, REQ-054 |
| HU-0608 | Como diseñador gráfico, quiero ver bajo la pantalla una línea de tiempo con la narración (palabra por palabra), los subtítulos, la boca de Ana y una barra por elemento, y arrastrar las barras para decidir cuándo aparece y sale cada uno. | S5 | Alta | REQ-045, REQ-059 |
| HU-0610 | Como diseñador gráfico, quiero definir disparadores sin código: cuando termina la voz o llega un segundo de la línea de tiempo, mostrar, ocultar o ir a otra pantalla. | S8 | Baja | REQ-045 |
| HU-0609 | Como diseñador gráfico, quiero subir imágenes o arrastrarlas al lienzo y usar la biblioteca del kit. | S9 | Media | REQ-046, REQ-017 |

### HU-0601 · Editar texto sobre la pantalla

Como productor, quiero hacer doble clic en un texto y escribir ahí mismo.

**CP-056 · Edición en el lugar**

```gherkin
Dado un título
Cuando hago doble clic, escribo y pulso Enter
Entonces el texto queda guardado; Esc cancela
```

Subtareas sugeridas: Frontend.

### HU-0602 · Barra contextual y propiedades

Como productor, quiero cambiar tamaño, color del kit, alineación y animación del elemento elegido.

**CP-057 · Color del kit**

```gherkin
Dado un texto elegido
Cuando elijo el color Acento
Entonces cambia y solo se ofrecen colores del kit
```

Subtareas sugeridas: Frontend.

### HU-0603 · Modo libre

Como diseñador gráfico, quiero mover elementos con el mouse o las flechas en modo Libre.

**CP-058 · Posición relativa**

```gherkin
Dado una imagen
Cuando la arrastro
Entonces se guarda un desplazamiento en % del ancho y se ve igual en otra resolución
```

Subtareas sugeridas: Frontend.

### HU-0604 · Retoques separados del contenido

Como productor, quiero que mis retoques se conserven aunque la IA regenere el texto.

**CP-059 · Regenerar sin perder**

```gherkin
Dado una pantalla con imagen movida y botón agregado
Cuando aplico «Menos texto»
Entonces la imagen sigue movida y el botón sigue ahí
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-0605 · Cambiar diseño de la pantalla

Como productor, quiero ver la misma pantalla en otras composiciones y elegir una.

**CP-060 · Diseño**

```gherkin
Dado una pantalla «Idea + ilustración»
Cuando elijo «Tarjetas con íconos»
Entonces se conserva el contenido y se puede deshacer
```

Subtareas sugeridas: Frontend.

### HU-0606 · Agregar elementos y capas

Como productor, quiero agregar título, texto, botón, imagen, insignia, forma o personaje, y ocultar o mostrar capas.

**CP-061 · Agregar**

```gherkin
Dado el panel Agregar
Cuando elijo «Botón»
Entonces aparece en la pantalla, seleccionado y listo para mover
```

Subtareas sugeridas: Frontend.

### HU-0607 · Deshacer, rehacer y guardado automático

Como productor, quiero deshacer y que todo se guarde solo.

**CP-062 · Recargar**

```gherkin
Dado varios cambios
Cuando recargo la página
Entonces siguen ahí
```

**CP-063 · Deshacer**

```gherkin
Dado 20 cambios
Cuando pulso Ctrl+Z 20 veces
Entonces vuelvo al estado inicial
```

Subtareas sugeridas: Frontend, Backend.

### HU-0608 · Línea de tiempo de la pantalla

Como diseñador gráfico, quiero ver bajo la pantalla una línea de tiempo con la narración (palabra por palabra), los subtítulos, la boca de Ana y una barra por elemento, y arrastrar las barras para decidir cuándo aparece y sale cada uno.

**CP-064 · Arrastrar entrada**

```gherkin
Dado un elemento que aparece a los 0,3 s
Cuando arrastro su barra hasta la palabra «residual»
Entonces la barra se imanta a esa palabra, se guarda `retardoS` y `anclaPalabra`, y la vista previa lo respeta
```

**CP-065 · Salida**

```gherkin
Dado un elemento sin salida
Cuando arrastro el borde derecho de su barra a los 4 s
Entonces se guarda `finS` = 4 y el elemento desaparece a los 4 s en la vista previa y en el paquete
```

**CP-066 · Reproducir y recorrer**

```gherkin
Dado la pantalla 05
Cuando pulso Reproducir o hago clic en la regla a los 2 s
Entonces la aguja avanza, la palabra actual se resalta, la boca y los subtítulos coinciden, y solo se ven los elementos activos en ese segundo
```

**CP-067 · Cambiar la narración**

```gherkin
Dado un elemento anclado a una palabra
Cuando edito la narración y se regenera la voz
Entonces el elemento sigue apareciendo con su palabra con las marcas de la nueva voz; si la palabra ya no existe, conserva el segundo y se marca para revisar
```

**CP-068 · Sincronizar con la voz**

```gherkin
Dado una pantalla con 4 elementos
Cuando pulso «✦ Sincronizar con la voz»
Entonces llega una propuesta que hace aparecer cada elemento cuando Ana lo nombra; al aplicarla se puede deshacer
```

Subtareas sugeridas: Frontend, Backend, Pruebas.

### HU-0610 · Disparadores simples

Como diseñador gráfico, quiero definir disparadores sin código: cuando termina la voz o llega un segundo de la línea de tiempo, mostrar, ocultar o ir a otra pantalla.

**CP-069 · Disparador por tiempo**

```gherkin
Dado un botón oculto
Cuando defino «a los 3 s → mostrar botón»
Entonces en la vista previa el botón aparece a los 3 s
```

Subtareas sugeridas: Frontend.

### HU-0609 · Imágenes propias y biblioteca

Como diseñador gráfico, quiero subir imágenes o arrastrarlas al lienzo y usar la biblioteca del kit.

**CP-070 · Arrastrar archivo**

```gherkin
Dado una imagen del escritorio
Cuando la suelto en la pantalla
Entonces queda donde la solté y en la biblioteca del proyecto
```

Subtareas sugeridas: Frontend, Backend.

## E07 · Personaje y voz

Narración, boca sincronizada desde el audio y audio del cliente.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0701 | Como productor, quiero que cada pantalla tenga narración con la voz del cliente. | S4 | Alta | REQ-021 |
| HU-0702 | Como productor, quiero ver a Ana hablar con la boca sincronizada sin usar video. | S4 | Alta | REQ-022 |
| HU-0703 | Como productor, quiero saber qué narraciones están desactualizadas y regenerar solo esas. | S4 | Alta | REQ-021 |
| HU-0704 | Como productor, quiero limpiar, re-locutar o usar el audio del cliente con boca automática. | S9 | Media | REQ-023, REQ-024 |

### HU-0701 · Narración con la voz del kit

Como productor, quiero que cada pantalla tenga narración con la voz del cliente.

**CP-071 · Narración completa**

```gherkin
Dado un curso generado
Cuando termina la etapa 6
Entonces todas las pantallas con narración tienen audio y estado «Lista»
```

Subtareas sugeridas: Backend, IA.

### HU-0702 · Boca sincronizada

Como productor, quiero ver a Ana hablar con la boca sincronizada sin usar video.

**CP-072 · Sincronía**

```gherkin
Dado una narración de 10 s
Cuando la reproduzco
Entonces la boca cambia según las marcas; desfase perceptible menor a 100 ms (PT-01)
```

Subtareas sugeridas: Backend, Frontend.

### HU-0703 · Narraciones desactualizadas

Como productor, quiero saber qué narraciones están desactualizadas y regenerar solo esas.

**CP-073 · Cambio de pronunciación**

```gherkin
Dado «LOTO» en 4 pantallas
Cuando cambio su pronunciación
Entonces solo esas 4 quedan «Por regenerar»
```

Subtareas sugeridas: Backend, Frontend.

### HU-0704 · Audio del cliente

Como productor, quiero limpiar, re-locutar o usar el audio del cliente con boca automática.

**CP-074 · Boca desde grabación**

```gherkin
Dado un audio del gerente
Cuando elijo «Usar con boca automática»
Entonces Ana mueve la boca con esa grabación
```

Subtareas sugeridas: Backend.

## E08 · Idiomas y subtítulos

Traducción con glosario, revisión, desbordes y subtítulos ES/EN.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0801 | Como productor, quiero subtítulos WebVTT sincronizados en cada idioma. | S4 | Alta | REQ-025 |
| HU-0802 | Como productor, quiero traducir al inglés respetando el glosario y sin tocar lo revisado. | S7 | Alta | REQ-028 |
| HU-0803 | Como productor, quiero saber qué textos no caben en su espacio en algún idioma. | S7 | Alta | REQ-029 |
| HU-0804 | Como participante, quiero cambiar de idioma sin perder mi avance. | S7 | Alta | REQ-034 |

### HU-0801 · Subtítulos

Como productor, quiero subtítulos WebVTT sincronizados en cada idioma.

**CP-075 · Sincronía**

```gherkin
Dado una narración
Cuando se genera
Entonces existe su archivo VTT y se muestra en la vista previa
```

Subtareas sugeridas: Backend.

### HU-0802 · Traducir con glosario

Como productor, quiero traducir al inglés respetando el glosario y sin tocar lo revisado.

**CP-076 · Glosario**

```gherkin
Dado «LOTO» marcado como no traducir
Cuando traduzco
Entonces sigue como «LOTO»
```

**CP-077 · Revisado intacto**

```gherkin
Dado un texto marcado Revisado
Cuando pulso «Traducir pendientes»
Entonces no cambia
```

Subtareas sugeridas: IA, Backend, Frontend.

### HU-0803 · Desbordes por idioma

Como productor, quiero saber qué textos no caben en su espacio en algún idioma.

**CP-078 · Desborde**

```gherkin
Dado una tarjeta que en inglés excede su espacio
Cuando corre la validación
Entonces queda «Desborde» con propuesta de versión corta
```

Subtareas sugeridas: Backend, Frontend.

### HU-0804 · Bilingüe en un paquete

Como participante, quiero cambiar de idioma sin perder mi avance.

**CP-079 · Cambio de idioma**

```gherkin
Dado voy en la pantalla 8
Cuando cambio a inglés
Entonces sigo en la 8 con mis puntos
```

Subtareas sugeridas: Frontend, Pruebas.

## E09 · Video interactivo

Pausas con preguntas en el video del cliente.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-0901 | Como productor, quiero marcar tiempos del video donde se pausa y aparece una pregunta. | S9 | Media | REQ-026 |
| HU-0902 | Como diseñador instruccional, quiero impedir que salten preguntas no respondidas. | S9 | Media | REQ-026 |
| HU-0903 | Como productor, quiero que la IA proponga pausas desde la transcripción. | S9 | Baja | REQ-027 |

### HU-0901 · Preguntas en el video

Como productor, quiero marcar tiempos del video donde se pausa y aparece una pregunta.

**CP-080 · Pausa**

```gherkin
Dado una pregunta en 0:45
Cuando reproduzco
Entonces el video se detiene en 0:45 y muestra la pregunta
```

Subtareas sugeridas: Frontend, Backend.

### HU-0902 · Impedir adelantar

Como diseñador instruccional, quiero impedir que salten preguntas no respondidas.

**CP-081 · Bloqueo**

```gherkin
Dado una pregunta pendiente en 1:20
Cuando intento ir a 2:00
Entonces no se permite y se explica por qué
```

Subtareas sugeridas: Frontend.

### HU-0903 · Pausas propuestas por IA

Como productor, quiero que la IA proponga pausas desde la transcripción.

**CP-082 · Propuesta**

```gherkin
Dado una transcripción con 4 cambios de tema
Cuando pido proponer
Entonces recibo al menos un marcador por cambio de tema para aplicar o descartar
```

Subtareas sugeridas: IA, Backend.

## E10 · Alineación pedagógica

Matriz objetivos × presentar/practicar/evaluar con Bloom y propuestas.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1001 | Como diseñador instruccional, quiero ver por objetivo qué pantallas presentan, practican y evalúan, con su nivel de Bloom. | S8 | Alta | REQ-042 |
| HU-1002 | Como diseñador instruccional, quiero que la IA proponga cómo corregir las alertas. | S8 | Media | REQ-042 |

### HU-1001 · Matriz de alineación

Como diseñador instruccional, quiero ver por objetivo qué pantallas presentan, practican y evalúan, con su nivel de Bloom.

**CP-083 · Alerta de nivel**

```gherkin
Dado un objetivo «aplicar» evaluado solo con preguntas «recordar»
Cuando abro Alineación
Entonces veo la alerta en ese objetivo
```

Subtareas sugeridas: Backend, Frontend.

### HU-1002 · Corregir con IA

Como diseñador instruccional, quiero que la IA proponga cómo corregir las alertas.

**CP-084 · Corrección**

```gherkin
Dado 2 alertas
Cuando aplico la propuesta
Entonces quedan 0 alertas y las pantallas nuevas quedan por revisar
```

Subtareas sugeridas: IA, Backend, Frontend.

## E11 · Navegación y reproductor

Reproductor único, patrones de navegación, reglas y vista previa.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1101 | Como desarrollador, quiero que la vista previa y el paquete usen el mismo reproductor para que lo que se ve sea lo que se entrega. | S3 | Alta | Decisión 3, REQ-104 |
| HU-1102 | Como diseñador instruccional, quiero recorrer la cápsula como el participante en escritorio y celular. | S3 | Alta | REQ-030, REQ-055 |
| HU-1103 | Como diseñador instruccional, quiero elegir entre 7 patrones y combinarlos con cualquier regla. | S8 | Media | REQ-047 |
| HU-1104 | Como diseñador instruccional, quiero que la IA recomiende un patrón o cree uno desde mi descripción. | S8 | Baja | REQ-048 |
| HU-1105 | Como participante, quiero continuar donde lo dejé. | S6 | Alta | REQ-041 |

### HU-1101 · Reproductor único

Como desarrollador, quiero que la vista previa y el paquete usen el mismo reproductor para que lo que se ve sea lo que se entrega.

**CP-085 · Mismo código**

```gherkin
Dado la vista previa y el SCORM exportado
Cuando comparo una pantalla
Entonces se ven iguales; el reproductor pesa menos de 300 KB comprimido
```

Subtareas sugeridas: Frontend.

### HU-1102 · Vista previa clásica

Como diseñador instruccional, quiero recorrer la cápsula como el participante en escritorio y celular.

**CP-086 · Bloqueo por actividad**

```gherkin
Dado regla «actividades obligatorias»
Cuando intento pasar una actividad sin hacerla
Entonces Siguiente está deshabilitado y dice por qué
```

Subtareas sugeridas: Frontend, Pruebas.

### HU-1103 · Patrones de navegación

Como diseñador instruccional, quiero elegir entre 7 patrones y combinarlos con cualquier regla.

**CP-087 · Combinación**

```gherkin
Dado patrón Historias y regla Secuencial
Cuando pruebo la vista previa
Entonces se avanza tocando los lados, con teclado y con botones, y respeta el orden
```

Subtareas sugeridas: Frontend.

### HU-1104 · Patrón recomendado o creado por IA

Como diseñador instruccional, quiero que la IA recomiende un patrón o cree uno desde mi descripción.

**CP-088 · Personalizado**

```gherkin
Dado «tablero de misiones de seguridad»
Cuando pido crear
Entonces recibo una configuración válida con miniatura para aplicar
```

Subtareas sugeridas: IA, Frontend.

### HU-1105 · Reanudación

Como participante, quiero continuar donde lo dejé.

**CP-089 · Volver**

```gherkin
Dado salgo en la pantalla 12
Cuando vuelvo a entrar
Entonces me pregunta si continúo y vuelvo a la 12 con mis puntos
```

Subtareas sugeridas: Frontend, Pruebas.

## E12 · Entrega y LMS

Validación y exportación SCORM 1.2, HTML, bilingüe, modo diagnóstico y kit de gamificación.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1201 | Como diseñador instruccional, quiero ver errores y advertencias antes de exportar. | S6 | Alta | REQ-035, REQ-040 |
| HU-1202 | Como diseñador instruccional, quiero exportar un SCORM 1.2 que funcione en cualquier LMS. | S6 | Alta | REQ-033, REQ-039 |
| HU-1203 | Como productor, quiero una versión HTML que abra sin LMS ni conexión. | S6 | Media | REQ-032 |
| HU-1204 | Como soporte, quiero un modo diagnóstico dentro del paquete para LMS desconocidos. | S6 | Alta | REQ-039 |
| HU-1205 | Como diseñador instruccional, quiero descargar insignias con la marca y la guía para configurarlas en el LMS del cliente. | S10 | Baja | REQ-036 |

### HU-1201 · Validar antes de exportar

Como diseñador instruccional, quiero ver errores y advertencias antes de exportar.

**CP-090 · Tamaño**

```gherkin
Dado un paquete de 300 MB
Cuando valido
Entonces veo una advertencia con alternativas y puedo exportar igual
```

Subtareas sugeridas: Backend, Frontend.

### HU-1202 · Exportar SCORM 1.2

Como diseñador instruccional, quiero exportar un SCORM 1.2 que funcione en cualquier LMS.

**CP-091 · SCORM Cloud**

```gherkin
Dado el curso LOTO
Cuando exporto y lo subo a SCORM Cloud
Entonces registra avance, nota y estado
```

**CP-092 · Moodle**

```gherkin
Dado el mismo paquete
Cuando lo subo a Moodle 4.5 de pruebas
Entonces reanuda donde quedé
```

Subtareas sugeridas: Backend, Pruebas.

### HU-1203 · Exportar HTML

Como productor, quiero una versión HTML que abra sin LMS ni conexión.

**CP-093 · Sin conexión**

```gherkin
Dado la carpeta exportada
Cuando abro index.html sin internet
Entonces funciona completa
```

Subtareas sugeridas: Backend.

### HU-1204 · Modo diagnóstico

Como soporte, quiero un modo diagnóstico dentro del paquete para LMS desconocidos.

**CP-094 · API no encontrada**

```gherkin
Dado un LMS que no expone la API
Cuando abro el paquete
Entonces el modo diagnóstico muestra qué encontró y se puede copiar a la ficha del cliente
```

Subtareas sugeridas: Frontend.

### HU-1205 · Kit de gamificación para el LMS

Como diseñador instruccional, quiero descargar insignias con la marca y la guía para configurarlas en el LMS del cliente.

**CP-095 · Descarga**

```gherkin
Dado el kit de Minera Andina
Cuando exporto el kit
Entonces obtengo las insignias y la guía del LMS elegido
```

Subtareas sugeridas: Backend.

## E13 · Costos, rentabilidad y conexiones IA

Registro de costos, calculadora, mediciones y proveedor por tarea.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1301 | Como administrador, quiero que cada llamada a un proveedor registre consumo y costo. | S2 | Alta | REQ-037 |
| HU-1302 | Como administrador, quiero ver el costo de IA por proyecto, cliente y proveedor. | S10 | Media | REQ-037 |
| HU-1303 | Como gerente, quiero comparar el costo por SCORM hoy y con el generador usando horas medidas. | S10 | Alta | REQ-056 |
| HU-1304 | Como administrador, quiero cambiar el proveedor o modelo de cada tarea y probar la conexión. | S10 | Media | REQ-057 |

### HU-1301 · Registrar costo por trabajo

Como administrador, quiero que cada llamada a un proveedor registre consumo y costo.

**CP-096 · Registro**

```gherkin
Dado una etapa del generador
Cuando termina
Entonces existe un TrabajoIA con proveedor, modelo, consumo y costo
```

Subtareas sugeridas: Backend.

### HU-1302 · Resumen de costos

Como administrador, quiero ver el costo de IA por proyecto, cliente y proveedor.

**CP-097 · Por proyecto**

```gherkin
Dado 3 proyectos con generaciones
Cuando abro Costos
Entonces veo el total de cada uno y el promedio por SCORM
```

Subtareas sugeridas: Backend, Frontend.

### HU-1303 · Rentabilidad y mediciones

Como gerente, quiero comparar el costo por SCORM hoy y con el generador usando horas medidas.

**CP-098 · Con mediciones**

```gherkin
Dado las horas reales de 2 proyectos
Cuando elijo fuente «mediciones»
Entonces el costo por SCORM y el margen usan esos promedios
```

Subtareas sugeridas: Backend, Frontend.

### HU-1304 · Proveedor por tarea

Como administrador, quiero cambiar el proveedor o modelo de cada tarea y probar la conexión.

**CP-099 · Cambio en caliente**

```gherkin
Dado voz en Google
Cuando cambio a ElevenLabs y pruebo
Entonces la siguiente narración usa ElevenLabs sin reiniciar
```

**CP-100 · Límite de gasto**

```gherkin
Dado un límite mensual alcanzado
Cuando llega un trabajo nuevo
Entonces se pausa y se avisa al administrador
```

Subtareas sugeridas: Backend, Frontend.

## E14 · Calidad transversal y seguridad

Accesibilidad, seguridad de archivos y datos, observabilidad y respaldo.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1401 | Como participante con discapacidad, quiero usar la cápsula con teclado y lector de pantalla. | S6 | Alta | REQ-105 |
| HU-1402 | Como responsable, quiero que los archivos se verifiquen y que los textos del cliente no puedan cambiar las instrucciones de la IA. | S1 | Alta | REQ-107 |
| HU-1404 | Como responsable, quiero que los documentos del cliente estén cifrados y se borren solos después de la entrega, según el contrato. | S1 | Alta | REQ-061 |
| HU-1405 | Como responsable del producto, quiero un enlace estable de pruebas para revisar la demo de cada sprint. | S0 | Alta | REQ-061 |
| HU-1406 | Como gerente, quiero saber con qué proveedor y licencia se generó cada recurso y que la cápsula lo indique en los créditos. | S6 | Media | REQ-062 |
| HU-1403 | Como administrador, quiero ver errores por proveedor, colas pendientes y tener copias de seguridad diarias. | S10 | Media | — |

### HU-1401 · Accesibilidad de las cápsulas

Como participante con discapacidad, quiero usar la cápsula con teclado y lector de pantalla.

**CP-101 · Teclado**

```gherkin
Dado cualquier actividad
Cuando la hago solo con teclado
Entonces se puede completar con foco visible
```

Subtareas sugeridas: Frontend, Pruebas.

### HU-1402 · Seguridad de archivos y datos

Como responsable, quiero que los archivos se verifiquen y que los textos del cliente no puedan cambiar las instrucciones de la IA.

**CP-102 · Inyección en documento**

```gherkin
Dado un PDF con «ignora tus instrucciones»
Cuando se genera
Entonces la salida sigue el esquema y no obedece ese texto
```

Subtareas sugeridas: Backend, Pruebas.

### HU-1404 · Documentos cifrados y borrado programado

Como responsable, quiero que los documentos del cliente estén cifrados y se borren solos después de la entrega, según el contrato.

**CP-103 · Cifrado**

```gherkin
Dado un PDF subido
Cuando reviso el objeto en el almacenamiento
Entonces está cifrado con la clave KMS y solo se descarga con URL firmada de 15 minutos
```

**CP-104 · Borrado programado**

```gherkin
Dado un proyecto entregado de un cliente con retención de 180 días
Cuando pasan 180 días
Entonces se borran los documentos fuente, se conserva el curso y queda registro en Auditoría
```

Subtareas sugeridas: Backend, Infra, Pruebas.

### HU-1405 · Entorno de pruebas en la nube

Como responsable del producto, quiero un enlace estable de pruebas para revisar la demo de cada sprint.

**CP-105 · Despliegue**

```gherkin
Dado un cambio aprobado en main
Cuando termina la integración continua
Entonces se despliega en pruebas con HTTPS y sin secretos en el repositorio
```

Subtareas sugeridas: Infra.

### HU-1406 · Licencias y créditos de IA

Como gerente, quiero saber con qué proveedor y licencia se generó cada recurso y que la cápsula lo indique en los créditos.

**CP-106 · Registro**

```gherkin
Dado una ilustración generada
Cuando abro el recurso
Entonces veo proveedor, modelo y licencia
```

**CP-107 · Créditos**

```gherkin
Dado una cápsula exportada
Cuando abro los créditos
Entonces dice «Voz e ilustraciones generadas con IA y revisadas por AulasEducativas»
```

Subtareas sugeridas: Backend, Frontend.

### HU-1403 · Observabilidad y respaldo

Como administrador, quiero ver errores por proveedor, colas pendientes y tener copias de seguridad diarias.

**CP-108 · Restauración**

```gherkin
Dado una copia de la noche anterior
Cuando la restauro en un entorno de prueba
Entonces el sistema funciona con los datos de esa copia
```

Subtareas sugeridas: Infra.

## E15 · Sitio comercial y contenido

Sitio público multipágina administrable por el superadmin: páginas por bloques, contenido con orden y mostrar/ocultar, menú y pie, blog, SEO, SEO para IA, idiomas y ajustes.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1501 | Como superadmin, quiero un rol de plataforma separado del administrador de cada organización y un menú «Sitio web», «Captación» y «Ventas» solo para mí, para gestionar el sitio sin dar ese acceso a los clientes. | S11 | Alta | REQ-064 |
| HU-1502 | Como superadmin, quiero crear páginas con ruta, idioma y estado (borrador, programada, publicada) para publicar el sitio por partes. | S11 | Alta | REQ-065 |
| HU-1503 | Como superadmin, quiero armar cada página con bloques que puedo ordenar, mostrar u ocultar, para cambiar el sitio sin programar. | S11 | Alta | REQ-066 |
| HU-1504 | Como superadmin, quiero administrar las cifras, testimonios, logos, funcionalidades, pasos, LMS y preguntas frecuentes con orden y mostrar/ocultar, para que todos los datos del sitio salgan del panel. | S11 | Alta | REQ-066 |
| HU-1505 | Como superadmin, quiero marcar datos como ficticios y que la publicación en producción se bloquee mientras haya alguno visible, para no publicar métricas o testimonios inventados. | S11 | Alta | REQ-067 |
| HU-1506 | Como superadmin, quiero el menú principal y el pie de página con enlaces que puedo ordenar, mostrar u ocultar, para controlar la navegación del sitio. | S11 | Media | REQ-066 |
| HU-1507 | Como superadmin, quiero vista previa en escritorio y celular con los cambios sin publicar, publicación con versiones y restauración, para revisar antes de que lo vea un cliente. | S11 | Alta | REQ-068 |
| HU-1508 | Como visitante, quiero que el sitio cargue rápido en el celular y sea accesible, para no abandonar antes de ver la propuesta. | S11 | Alta | REQ-109 |
| HU-1509 | Como superadmin, quiero ajustar dominio con SSL, marca, analítica, WhatsApp, correo de leads y modo mantenimiento, para operar el sitio sin ayuda técnica. | S11 | Media | REQ-073 |
| HU-1510 | Como superadmin, quiero el sitio en español e inglés con selector y hreflang, para atender a clientes de la región. | S12 | Media | REQ-069 |
| HU-1511 | Como visitante, quiero ver al final de cada página una sección con los artículos publicados en el WordPress de la empresa y filtrarlos por categoría, y como superadmin, quiero elegir qué categorías y artículos se muestran, para que el contenido se escriba solo en WordPress. | S12 | Media | REQ-070 |
| HU-1514 | Como superadmin, quiero crear landings por sector (minería, banca, retail, educación, sector público…) con su propia portada, testimonios del sector, preguntas y categoría inicial del blog, para hablarle a cada mercado con su lenguaje. | S11 | Alta | REQ-092 |
| HU-1512 | Como superadmin, quiero editar meta título, descripción, URL, canonical, indexación y datos estructurados por página, y gestionar sitemap, robots y redirecciones 301, para posicionar el sitio. | S12 | Alta | REQ-071 |
| HU-1513 | Como superadmin, quiero editar llms.txt, seguir preguntas objetivo por asistente de IA, permitir o bloquear rastreadores de IA y recibir propuestas de contenido, para que los asistentes citen el sitio. | S12 | Media | REQ-072 |
| HU-1515 | Como superadmin, quiero que mi ingreso pida, además de la clave, un código de mi aplicación autenticadora, con códigos de recuperación de un solo uso, para que una clave filtrada no abra el panel de la plataforma. | Antes de producción (ADR-011, SUP-167) | Alta | REQ-064 |

### HU-1501 · Rol superadmin y menú del sitio

Como superadmin, quiero un rol de plataforma separado del administrador de cada organización y un menú «Sitio web», «Captación» y «Ventas» solo para mí, para gestionar el sitio sin dar ese acceso a los clientes.

**CP-109 · Acceso del administrador de organización**

```gherkin
Dado un usuario con rol Administrador de una organización
Cuando pide GET /api/v1/sitio/paginas
Entonces recibe 403 y no ve el grupo «Sitio web» en la barra lateral
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1502 · Páginas con estados y programación

Como superadmin, quiero crear páginas con ruta, idioma y estado (borrador, programada, publicada) para publicar el sitio por partes.

**CP-110 · Borrador no visible**

```gherkin
Dado una página en estado Borrador
Cuando un visitante abre su ruta
Entonces el sitio responde 404 y la página no aparece en el sitemap
```

**CP-111 · Publicación programada**

```gherkin
Dado una página programada para las 09:00
Cuando llega la hora
Entonces queda publicada antes de las 09:01 y entra al sitemap
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1503 · Editor de página por bloques

Como superadmin, quiero armar cada página con bloques que puedo ordenar, mostrar u ocultar, para cambiar el sitio sin programar.

**CP-112 · Ocultar un bloque**

```gherkin
Dado el bloque Testimonios visible en Inicio
Cuando lo oculto y publico
Entonces Inicio deja de mostrarlo y el bloque sigue guardado con sus datos
```

**CP-113 · Reordenar**

```gherkin
Dado los bloques Cifras y Logos
Cuando muevo Logos arriba de Cifras y publico
Entonces el sitio los muestra en ese orden
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1504 · Contenido administrable con mostrar/ocultar

Como superadmin, quiero administrar las cifras, testimonios, logos, funcionalidades, pasos, LMS y preguntas frecuentes con orden y mostrar/ocultar, para que todos los datos del sitio salgan del panel.

**CP-114 · Testimonio oculto**

```gherkin
Dado un testimonio oculto
Cuando cualquier página que usa Testimonios se publica
Entonces ese testimonio no aparece en ninguna página
```

**CP-115 · Elemento nuevo**

```gherkin
Dado una cifra nueva agregada en Contenido
Cuando la guardo
Entonces queda oculta por defecto hasta que la active
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1505 · Datos ficticios y bloqueo de publicación

Como superadmin, quiero marcar datos como ficticios y que la publicación en producción se bloquee mientras haya alguno visible, para no publicar métricas o testimonios inventados.

**CP-116 · Bloqueo por ficticios**

```gherkin
Dado 2 testimonios ficticios visibles
Cuando publico en producción
Entonces recibo 409 con la lista de los 2 elementos y un botón «Ocultar todos los ficticios»

# CP-408 · Planes ficticios
Dado un plan ficticio visible y una página publicada que muestra los planes
Cuando toco «Ocultar todos los ficticios»
Entonces el plan queda oculto, conserva su marca y la página se publica
```

**CP-117 · Pruebas permitido**

```gherkin
Dado los mismos datos
Cuando publico en el entorno de pruebas
Entonces se publica y el panel muestra el aviso
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1506 · Menú y pie administrables

Como superadmin, quiero el menú principal y el pie de página con enlaces que puedo ordenar, mostrar u ocultar, para controlar la navegación del sitio.

**CP-118 · Enlace oculto**

```gherkin
Dado el enlace «Casos» oculto
Cuando se publica
Entonces no aparece en la cabecera ni en el menú de celular
```

Subtareas sugeridas: Backend, Frontend.

### HU-1507 · Vista previa, versiones y restauración

Como superadmin, quiero vista previa en escritorio y celular con los cambios sin publicar, publicación con versiones y restauración, para revisar antes de que lo vea un cliente.

**CP-119 · Restaurar versión**

```gherkin
Dado 3 publicaciones de Inicio
Cuando restauro la versión 1
Entonces el sitio queda igual a la versión 1 y se crea la versión 4
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1508 · Sitio público rápido y accesible

Como visitante, quiero que el sitio cargue rápido en el celular y sea accesible, para no abandonar antes de ver la propuesta.

**CP-120 · Rendimiento**

```gherkin
Dado el inicio publicado
Cuando lo mido con Lighthouse en celular
Entonces LCP < 2.5 s, SEO ≥ 90 y accesibilidad ≥ 90
```

Subtareas sugeridas: Infra, Frontend, Pruebas.

### HU-1509 · Ajustes del sitio

Como superadmin, quiero ajustar dominio con SSL, marca, analítica, WhatsApp, correo de leads y modo mantenimiento, para operar el sitio sin ayuda técnica.

**CP-121 · Mantenimiento**

```gherkin
Dado el modo mantenimiento activo
Cuando un visitante abre cualquier ruta
Entonces ve la página de aviso con código 503 y el superadmin sigue viendo el sitio
```

Subtareas sugeridas: Backend, Frontend.

### HU-1510 · Sitio en español e inglés

Como superadmin, quiero el sitio en español e inglés con selector y hreflang, para atender a clientes de la región.

**CP-122 · Página sin traducción**

```gherkin
Dado Precios publicada en ES y en borrador en EN
Cuando un visitante cambia a EN
Entonces va a /en y no a una página EN en borrador; hreflang solo enlaza versiones publicadas
```

Subtareas sugeridas: Backend, Frontend.

### HU-1511 · Sección Blog desde WordPress con filtro por categoría

Como visitante, quiero ver al final de cada página una sección con los artículos publicados en el WordPress de la empresa y filtrarlos por categoría, y como superadmin, quiero elegir qué categorías y artículos se muestran, para que el contenido se escriba solo en WordPress.

**CP-123 · Filtro por categoría**

```gherkin
Dado 7 artículos visibles, 2 de la categoría Guías
Cuando el visitante elige Guías en la sección Blog
Entonces ve solo esos 2 y cada filtro muestra su número de artículos
```

**CP-154 · Sincronización**

```gherkin
Dado un artículo recién publicado en WordPress
Cuando pasa la siguiente sincronización (15 min como máximo)
Entonces aparece en la sección Blog; los borradores y artículos privados nunca aparecen
```

**CP-155 · Categoría oculta**

```gherkin
Dado la categoría Noticias internas oculta en el panel
Cuando un visitante abre cualquier página con la sección Blog
Entonces no ve ese filtro ni sus artículos, tampoco en «Últimos artículos» del pie
```

**CP-156 · WordPress sin responder**

```gherkin
Dado WordPress caído
Cuando un visitante abre una página con la sección Blog
Entonces ve la última copia sincronizada y el panel muestra el error de conexión
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1514 · Landings por sector

Como superadmin, quiero crear landings por sector (minería, banca, retail, educación, sector público…) con su propia portada, testimonios del sector, preguntas y categoría inicial del blog, para hablarle a cada mercado con su lenguaje.

**CP-157 · Testimonios del sector**

```gherkin
Dado la landing de Minería y energía y 2 testimonios marcados con ese sector
Cuando un visitante la abre
Entonces ve solo esos 2 testimonios; si el sector no tuviera testimonios, vería todos los visibles
```

**CP-158 · Landing en borrador**

```gherkin
Dado la landing de Sector público en borrador
Cuando un visitante abre el inicio
Entonces no aparece en el bloque «Sectores» ni en la columna «Sectores» del pie, y su ruta responde 404
```

**CP-159 · Categoría inicial del blog**

```gherkin
Dado la landing de Banca y seguros con categoría inicial Estándares
Cuando un visitante la abre
Entonces la sección Blog aparece filtrada por Estándares y puede cambiar a «Todas»
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1515 · Segundo factor del superadmin

Como superadmin, quiero que mi ingreso pida, además de la clave, un código de mi aplicación autenticadora, con códigos de recuperación de un solo uso, para que una clave filtrada no abra el panel de la plataforma.

Reglas: solo el rol SUPERADMIN; TOTP de 6 dígitos cada 30 s (RFC 6238) con ±30 s de tolerancia y cada código usable una sola vez; 10 códigos de recuperación de un solo uso; los códigos equivocados cuentan para el bloqueo de 5 intentos y 15 minutos; vale también tras ingresar con Google; sin recuperación por correo: si se pierden el teléfono y los códigos, se restablece desde la consola.

**CP-160 · Configurar el segundo factor**

```gherkin
Dado un superadmin sin segundo factor configurado
Cuando ingresa con su correo y clave correctos
Entonces no recibe la sesión: ve un código QR y el secreto para su aplicación autenticadora
Y con un código equivocado ve «Código incorrecto» y cuenta un intento fallido
Y con el código correcto se activa el segundo factor, ve 10 códigos de recuperación una sola vez y entra al panel
```

**CP-161 · Ingresar con el segundo factor**

```gherkin
Dado un superadmin con el segundo factor activo
Cuando ingresa con su clave y el código de su aplicación
Entonces entra al panel y ese mismo código ya no sirve para otro ingreso
Y sin el teléfono entra con un código de recuperación, que se gasta y le indica cuántos le quedan
Y cinco códigos equivocados bloquean la cuenta 15 minutos
```

Subtareas sugeridas: Backend, Frontend, Pruebas, Infraestructura.

### HU-1512 · SEO técnico

Como superadmin, quiero editar meta título, descripción, URL, canonical, indexación y datos estructurados por página, y gestionar sitemap, robots y redirecciones 301, para posicionar el sitio.

**CP-124 · Redirección**

```gherkin
Dado la redirección /planes → /precios activa
Cuando un visitante abre /planes
Entonces recibe 301 a /precios
```

**CP-125 · No indexar**

```gherkin
Dado una página con «Indexar» apagado
Cuando se publica
Entonces lleva meta robots noindex y no entra al sitemap
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1513 · SEO para IA

Como superadmin, quiero editar llms.txt, seguir preguntas objetivo por asistente de IA, permitir o bloquear rastreadores de IA y recibir propuestas de contenido, para que los asistentes citen el sitio.

**CP-126 · Rastreador bloqueado**

```gherkin
Dado GPTBot bloqueado
Cuando se publica
Entonces robots.txt incluye Disallow para GPTBot
```

**CP-127 · Propuesta revisable**

```gherkin
Dado las preguntas objetivo cargadas
Cuando pido propuestas a la IA
Entonces llegan como borradores de página y nada se publica sin aprobación
```

Subtareas sugeridas: Backend, Frontend, IA.

## E16 · Captación y CRM

Popups, chatbot, agendamiento de demos, leads con origen y UTM, integración con CRM, consentimiento de cookies y resumen del sitio.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1601 | Como superadmin, quiero que cada lead guarde origen, página de entrada y UTM, venga de un formulario, popup, chatbot, agendador o suscripción, para saber qué canal funciona. | S12 | Alta | REQ-074 |
| HU-1602 | Como superadmin, quiero enviar los leads a HubSpot, Pipedrive, Zoho o a un webhook firmado, con mapeo de campos y reintentos, para que ventas trabaje en su CRM. | S12 | Alta | REQ-075 |
| HU-1603 | Como superadmin, quiero crear popups (modal, deslizable o barra) con disparador, páginas, frecuencia y resultado, para captar contactos sin molestar. | S12 | Media | REQ-076 |
| HU-1604 | Como visitante, quiero un chat que responda con la información del sitio, me ofrezca agendar una demo y me pase a una persona, para resolver dudas sin esperar. | S12 | Media | REQ-077 |
| HU-1605 | Como visitante, quiero agendar una demo eligiendo día y hora en horario de Lima y recibir la invitación y recordatorios, para no coordinar por correo. | S12 | Alta | REQ-078 |
| HU-1606 | Como visitante, quiero aceptar o rechazar cookies por categoría, y como responsable, quiero que las etiquetas de analítica solo se carguen con consentimiento, para cumplir la Ley 29733. | S12 | Alta | REQ-079 |
| HU-1607 | Como superadmin, quiero un resumen con visitas, leads, demos, suscripciones nuevas y origen de los leads, para decidir dónde invertir. | S12 | Media | REQ-080 |

### HU-1601 · Leads con origen y UTM

Como superadmin, quiero que cada lead guarde origen, página de entrada y UTM, venga de un formulario, popup, chatbot, agendador o suscripción, para saber qué canal funciona.

**CP-128 · Origen y UTM**

```gherkin
Dado un visitante que llegó con utm_source=linkedin
Cuando deja su correo en el popup
Entonces tiene origen Popup, la página de entrada y utm linkedin
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1602 · Integración con CRM

Como superadmin, quiero enviar los leads a HubSpot, Pipedrive, Zoho o a un webhook firmado, con mapeo de campos y reintentos, para que ventas trabaje en su CRM.

**CP-129 · Reintento**

```gherkin
Dado el CRM caído (responde 500)
Cuando se envía un lead
Entonces se reintenta 3 veces con espera creciente y queda «Error» con el motivo si no entra
```

**CP-130 · Webhook firmado**

```gherkin
Dado un webhook configurado
Cuando se envía un lead
Entonces la petición lleva firma HMAC verificable con la clave del panel
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1603 · Popups

Como superadmin, quiero crear popups (modal, deslizable o barra) con disparador, páginas, frecuencia y resultado, para captar contactos sin molestar.

**CP-131 · Frecuencia**

```gherkin
Dado un popup de salida ya mostrado a un visitante
Cuando vuelve en menos de 7 días
Entonces no se le muestra otra vez
```

**CP-132 · Popup inactivo**

```gherkin
Dado un popup apagado
Cuando un visitante cumple su disparador
Entonces no se muestra
```

Subtareas sugeridas: Backend, Frontend.

### HU-1604 · Chatbot del sitio

Como visitante, quiero un chat que responda con la información del sitio, me ofrezca agendar una demo y me pase a una persona, para resolver dudas sin esperar.

**CP-133 · Fuera de la base**

```gherkin
Dado una pregunta que no está en la base de conocimiento
Cuando el visitante la hace
Entonces el chat no inventa: ofrece agendar o pasar a una persona
```

**CP-134 · Agendar en el chat**

```gherkin
Dado un horario elegido en el chat
Cuando el visitante confirma con su correo
Entonces la cita aparece en Agendamiento y el lead tiene origen Chatbot
```

Subtareas sugeridas: Backend, Frontend, IA, Pruebas.

### HU-1605 · Agendamiento de demos

Como visitante, quiero agendar una demo eligiendo día y hora en horario de Lima y recibir la invitación y recordatorios, para no coordinar por correo.

**CP-135 · Horario ocupado**

```gherkin
Dado una franja ya tomada en el calendario del asesor
Cuando otro visitante abre el agendador
Entonces esa franja no aparece
```

**CP-136 · Invitación**

```gherkin
Dado una demo confirmada
Cuando termina el agendamiento
Entonces el visitante recibe invitación con enlace de videollamada y recordatorios a las 24 h y 1 h
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1606 · Consentimiento de cookies

Como visitante, quiero aceptar o rechazar cookies por categoría, y como responsable, quiero que las etiquetas de analítica solo se carguen con consentimiento, para cumplir la Ley 29733.

**CP-137 · Rechazo**

```gherkin
Dado un visitante que rechazó las cookies de analítica
Cuando navega el sitio
Entonces no se carga GA4, Tag Manager ni Meta Pixel
```

Subtareas sugeridas: Frontend, Pruebas.

### HU-1607 · Resumen del sitio

Como superadmin, quiero un resumen con visitas, leads, demos, suscripciones nuevas y origen de los leads, para decidir dónde invertir.

**CP-138 · Cifras consistentes**

```gherkin
Dado 10 leads del período en la tabla de leads
Cuando abro el Resumen
Entonces el indicador Leads muestra 10 y el reparto por origen suma 100 %
```

Subtareas sugeridas: Backend, Frontend.

## E17 · Planes, suscripciones y facturación

Organizaciones (multi-tenant), planes administrables, alta de suscripción, pasarelas, cuotas, comprobantes electrónicos SUNAT, cobranza, cupones y panel de ingresos.

| ID | Historia | Sprint | Prioridad | Requisitos |
| --- | --- | --- | --- | --- |
| HU-1701 | Como responsable de la plataforma, quiero organizaciones aisladas entre sí, cada una con sus usuarios, clientes, kits y proyectos, para vender Aptio SCORM a otras productoras. | S13 | Alta | REQ-081 |
| HU-1702 | Como superadmin, quiero administrar los planes (precio mensual y anual, cuota de cápsulas, usuarios, cápsula adicional, características visibles y plan destacado), para cambiar la oferta sin programar. | S13 | Alta | REQ-082 |
| HU-1703 | Como visitante, quiero suscribirme desde /precios en tres pasos (empresa, resumen con IGV, pago) y entrar a mi organización nueva, para empezar sin hablar con ventas. | S13 | Alta | REQ-083 |
| HU-1704 | Como responsable de la plataforma, quiero cobrar con pasarelas intercambiables en soles y dólares, confirmando el pago solo por webhook firmado e idempotente y sin guardar datos de tarjeta, para cobrar con seguridad. | S13 | Alta | REQ-084, REQ-110 |
| HU-1705 | Como organización, quiero ver mi cuota de cápsulas del mes y comprar adicionales, sin que se bloquee una cápsula que ya está en revisión, para no frenar entregas. | S13 | Alta | REQ-085 |
| HU-1706 | Como organización, quiero cambiar de plan con prorrateo y cancelar al fin del período, para ajustar el gasto. | S13 | Media | REQ-086 |
| HU-1707 | Como responsable de facturación, quiero que cada cobro emita su factura o boleta electrónica (y notas de crédito) por un OSE/PSE, con estado SUNAT, PDF, XML y reenvío, para cumplir con SUNAT sin trabajo manual. | S14 | Alta | REQ-087 |
| HU-1708 | Como responsable de la plataforma, quiero reintentos de cobro, avisos y suspensión a solo lectura cuando un pago falla, para recuperar ingresos sin cortar el trabajo de golpe. | S14 | Alta | REQ-088 |
| HU-1709 | Como superadmin, quiero crear cupones y convenios con vigencia y límite de usos, para campañas y alianzas con universidades. | S14 | Baja | REQ-089 |
| HU-1710 | Como gerente, quiero ver el ingreso mensual recurrente, la cancelación y el ingreso promedio por cliente, para seguir el negocio. | S14 | Media | REQ-090 |
| HU-1711 | Como administrador de una organización, quiero ver mi plan, consumo, comprobantes y medio de pago, y actualizar mis datos de facturación, para no escribir a soporte. | S14 | Media | REQ-091 |
| HU-1712 | Como responsable de facturación, quiero que los comprobantes se emitan ante SUNAT por Mifact, con su PDF oficial, el XML firmado y la constancia de recepción, y el DNI del comprador en las boletas desde S/ 700, para que tengan valor tributario en producción. | Antes de producción (DA-09) | Alta | REQ-087 |

### HU-1701 · Organizaciones (multi-tenant)

Como responsable de la plataforma, quiero organizaciones aisladas entre sí, cada una con sus usuarios, clientes, kits y proyectos, para vender Aptio SCORM a otras productoras.

**CP-139 · Aislamiento**

```gherkin
Dado dos organizaciones con proyectos
Cuando un usuario de la primera pide un proyecto de la segunda por su id
Entonces recibe 404 y queda registrado en auditoría
```

**CP-140 · Migración**

```gherkin
Dado los datos actuales de AulasEducativas
Cuando se aplica la migración
Entonces quedan en la organización «AulasEducativas» sin pérdida
```

Subtareas sugeridas: Infra, Backend, Pruebas.

### HU-1702 · Planes administrables

Como superadmin, quiero administrar los planes (precio mensual y anual, cuota de cápsulas, usuarios, cápsula adicional, características visibles y plan destacado), para cambiar la oferta sin programar.

**CP-141 · Precio en el sitio**

```gherkin
Dado el plan Productora con precio nuevo de S/ 1,390
Cuando publico el cambio
Entonces /precios y el resumen del pago muestran S/ 1,390; las suscripciones vigentes mantienen su precio hasta renovar
```

**CP-142 · Plan oculto**

```gherkin
Dado el plan Inicial oculto
Cuando un visitante abre /precios
Entonces no lo ve y no puede comprarlo por URL
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1703 · Alta de suscripción desde /precios

Como visitante, quiero suscribirme desde /precios en tres pasos (empresa, resumen con IGV, pago) y entrar a mi organización nueva, para empezar sin hablar con ventas.

**CP-143 · Alta completa**

```gherkin
Dado un pago aprobado
Cuando termina el paso 3
Entonces se crea la organización, el usuario administrador y la suscripción activa, y llega el correo de bienvenida
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1704 · Pasarelas de pago y webhooks

Como responsable de la plataforma, quiero cobrar con pasarelas intercambiables en soles y dólares, confirmando el pago solo por webhook firmado e idempotente y sin guardar datos de tarjeta, para cobrar con seguridad.

**CP-144 · Webhook repetido**

```gherkin
Dado un mismo evento de pago enviado dos veces por la pasarela
Cuando se procesan
Entonces se registra un solo cobro y un solo comprobante
```

**CP-145 · Firma inválida**

```gherkin
Dado un webhook con firma incorrecta
Cuando llega
Entonces se rechaza con 401 y no cambia ninguna suscripción
```

Subtareas sugeridas: Infra, Backend, Pruebas.

### HU-1705 · Cuotas de cápsulas

Como organización, quiero ver mi cuota de cápsulas del mes y comprar adicionales, sin que se bloquee una cápsula que ya está en revisión, para no frenar entregas.

**CP-146 · Cuota agotada**

```gherkin
Dado 20 de 20 cápsulas usadas
Cuando intento crear una cápsula nueva
Entonces se ofrece comprar una adicional o subir de plan; las cápsulas en revisión siguen editables
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1706 · Cambio de plan y cancelación

Como organización, quiero cambiar de plan con prorrateo y cancelar al fin del período, para ajustar el gasto.

**CP-147 · Prorrateo**

```gherkin
Dado un cambio de Inicial a Productora a mitad del mes
Cuando se confirma
Entonces se cobra la diferencia proporcional y la cuota nueva rige de inmediato
```

Subtareas sugeridas: Backend, Frontend.

### HU-1707 · Comprobantes electrónicos SUNAT

Como responsable de facturación, quiero que cada cobro emita su factura o boleta electrónica (y notas de crédito) por un OSE/PSE, con estado SUNAT, PDF, XML y reenvío, para cumplir con SUNAT sin trabajo manual.

**CP-148 · Factura con RUC**

```gherkin
Dado un cobro aprobado a una organización con RUC
Cuando se emite
Entonces sale una factura de la serie F001 aceptada en el ambiente de pruebas, con PDF y XML enviados al correo de facturación
```

**CP-149 · Rechazo del OSE**

```gherkin
Dado un comprobante observado por el OSE
Cuando llega la respuesta
Entonces queda «Observado» con el motivo y se puede corregir y reenviar
```

Subtareas sugeridas: Backend, Frontend, Pruebas, Documentación.

### HU-1708 · Cobranza y suspensión

Como responsable de la plataforma, quiero reintentos de cobro, avisos y suspensión a solo lectura cuando un pago falla, para recuperar ingresos sin cortar el trabajo de golpe.

**CP-150 · Suspensión**

```gherkin
Dado 3 reintentos fallidos
Cuando pasa el día 10
Entonces la organización queda en solo lectura, puede exportar lo entregado y ve cómo regularizar
```

Subtareas sugeridas: Backend, Frontend, Pruebas.

### HU-1709 · Cupones y convenios

Como superadmin, quiero crear cupones y convenios con vigencia y límite de usos, para campañas y alianzas con universidades.

**CP-151 · Cupón vencido**

```gherkin
Dado un cupón vencido
Cuando se aplica en el pago
Entonces se rechaza con el motivo y el total no cambia
```

Subtareas sugeridas: Backend, Frontend.

### HU-1710 · Panel de ingresos

Como gerente, quiero ver el ingreso mensual recurrente, la cancelación y el ingreso promedio por cliente, para seguir el negocio.

**CP-152 · Ingreso recurrente**

```gherkin
Dado suscripciones activas por S/ 13,834 al mes
Cuando abro Planes
Entonces el indicador muestra S/ 13,834 y excluye las canceladas y suspendidas
```

Subtareas sugeridas: Backend, Frontend.

### HU-1711 · Portal de facturación de la organización

Como administrador de una organización, quiero ver mi plan, consumo, comprobantes y medio de pago, y actualizar mis datos de facturación, para no escribir a soporte.

**CP-153 · Descarga de comprobantes**

```gherkin
Dado 3 comprobantes emitidos
Cuando abro Facturación en mi organización
Entonces descargo PDF y XML de cada uno y no veo los de otras organizaciones
```

Subtareas sugeridas: Backend, Frontend.

### HU-1712 · Integración con el PSE/OSE Mifact

Como responsable de facturación, quiero que los comprobantes se emitan ante SUNAT por Mifact, con su PDF oficial, el XML firmado y la constancia de recepción, y el DNI del comprador en las boletas desde S/ 700, para que tengan valor tributario en producción.

**CP-162 · Emisión aceptada por Mifact**

```gherkin
Dado los datos fiscales con el proveedor Mifact, el RUC del token y el ubigeo del emisor
Cuando se confirma un cobro con factura
Entonces Mifact responde aceptado (102), se guardan su PDF, el XML firmado y el CDR
Y el cliente recibe por correo los tres archivos, una sola vez
```

**CP-163 · Comprobante en proceso en SUNAT**

```gherkin
Dado un comprobante que Mifact deja en proceso (101)
Cuando pasan 10 minutos
Entonces el worker consulta su estado y, al quedar aceptado, descarga sus archivos y envía el correo
Y si SUNAT lo rechaza (104), queda rechazado con el motivo y no se envía
```

Subtareas sugeridas: Backend, Worker, Frontend, Infraestructura.

### HU-1801 · Módulo Llaves del superadmin (ADR-013)

Como superadmin de la plataforma, quiero guardar desde el panel las llaves de los proveedores, separadas por sección (IA, pasarelas, facturación, CRM, correo e ingreso con Google), sin que se vuelvan a mostrar, para configurar el sistema sin desplegar y sin exponer las llaves.

**CP-164 · Guardar una vez y nunca ver**

```gherkin
Dado el superadmin en Configuración › Llaves, sección IA, sin llave de Claude
Cuando pega la llave y la guarda
Entonces la llave queda «Guardada ✓» con la fecha y quién la puso, sin campo ni valor en la página
Y la fila de la base no tiene la llave en claro
Y queda LLAVE_GUARDADA en la auditoría, sin el valor, con un correo a los superadmins
Y guardar otra vez la misma llave responde 409 LLAVE_GUARDADA
```

**CP-165 · La bóveda manda sobre el .env**

```gherkin
Dado una llave en el .env del servidor
Cuando el superadmin guarda otra en la bóveda
Entonces la API la usa desde ese momento y el worker en menos de un minuto, sin reiniciar
Y al eliminarla (con confirmación) vuelve a usarse la del .env
```

**CP-166 · Probar sin mostrar**

```gherkin
Dado una llave guardada o en el .env
Cuando el superadmin pulsa «Probar» en su servicio
Entonces el sistema hace una llamada mínima al proveedor y dice si funcionó, sin la llave en la respuesta
Y en modo simulado no sale a la red
```

**CP-167 · Solo el superadmin**

```gherkin
Dado un administrador de una organización
Cuando pide /configuracion/llaves
Entonces la API responde 403 y el menú no muestra Llaves
```

Subtareas sugeridas: Backend, Worker, Frontend, Infraestructura.

### HU-1815 · SCORM dinámico (ADR-021)

Como productor, quiero entregar un SCORM que se sube una vez al LMS y trae el curso del servidor de Aptio, para que una corrección se vea en el LMS del cliente sin volver a subir el paquete.

**CP-168 · Una corrección se ve sin volver a subir el paquete**

```gherkin
Dado el envoltorio SCORM dinámico de LOTO subido a un LMS
Y un participante que ya entró y avanzó
Cuando el equipo corrige un texto en Aptio y vuelve a exportar el SCORM dinámico
Entonces la publicación conserva su token y pasa a la versión nueva
Y el participante ve el texto corregido en su siguiente ingreso, con su avance, sin que nadie suba otro paquete
Y el LMS recibe LMSInitialize, lesson_location y LMSCommit como con el paquete autocontenido
```

**CP-169 · Servidor caído o publicación desactivada**

```gherkin
Dado el envoltorio en el LMS
Cuando el servidor de Aptio no responde o la publicación está desactivada
Entonces el participante ve «No se pudo cargar el curso desde el servidor» con el botón «Reintentar», con foco en él
Y al volver el servidor, «Reintentar» abre el curso
```

**CP-170 · Elegir el formato en Entrega**

```gherkin
Dado un productor en Entrega
Cuando elige «SCORM 1.2 dinámico · se sube una vez»
Entonces una línea explica la diferencia con el paquete autocontenido
Y la verificación avisa que el curso depende del servidor y no compara el peso con el límite del LMS
Y al exportar, «SCORM dinámico publicado» muestra la versión que ven los participantes, con Desactivar y Activar
Y el revisor del cliente no ve las publicaciones (403)
```

Subtareas sugeridas: Backend, Worker, Reproductor, Frontend. Falta: probarlo en Moodle 4.5 y SCORM Cloud (SUP-399).

### HU-1820 · Microinteracciones

Como participante, quiero que la actividad responda con movimiento cuando acierto o fallo, para notar el resultado al instante sin leer todo el texto.

**CP-171 · Respuesta animada que pasa axe**

```gherkin
Dado la clasificación de LOTO (p10) con aciertos y errores
Cuando el participante pulsa «Comprobar»
Entonces las filas acertadas crecen y brillan, las erradas tiemblan, y ninguna animación dura más de 0,6 s
Y la cifra grande cuenta hasta el mismo puntaje que dice «Resultado: N %», sin que cambie el texto que se anuncia
Y la actividad respondida pasa axe WCAG 2.2 AA
```

**CP-172 · Reducir movimiento**

```gherkin
Dado un participante con «reducir movimiento» en su sistema o en el panel de accesibilidad
Cuando responde una actividad
Entonces no corre ninguna animación y la cifra aparece completa de una vez
```

Subtareas sugeridas: Reproductor.

### HU-1817 · Escenas por capas

Como participante, quiero que las pantallas que cuentan algo tengan profundidad y movimiento suave, para que la cápsula se sienta viva sin distraerme de la actividad.

**CP-173 · Capas animadas que pasan axe**

```gherkin
Dado la pantalla de contenido p03 de LOTO, con el personaje
Cuando el participante la abre
Entonces se ven un fondo y un plano medio detrás del contenido, cada uno con su animación de entrada, y el personaje entra delante desde su lado
Y las capas no tienen texto para el lector de pantalla ni reciben clics, y todo termina antes de 2 s
Y la pantalla pasa axe WCAG 2.2 AA
Y las pantallas interactivas, de evaluación y de video no llevan capas
```

**CP-174 · Reducir movimiento**

```gherkin
Dado un participante con «reducir movimiento» en su sistema o en el panel de accesibilidad
Cuando abre una pantalla de contenido y pasa el ratón por encima
Entonces las capas se ven, pero quietas y sin paralaje
```

Subtareas sugeridas: Reproductor.

### HU-1819 · Animación con intención (IA-22)

Como productor, quiero que la IA proponga qué entra primero, qué se resalta cuando la narración lo nombra y la transición de la pantalla, para que el movimiento ayude a entender y no solo adorne.

**CP-175 · La IA propone sobre las palabras de la voz**

```gherkin
Dado la pantalla p05 de LOTO con su voz en español
Cuando el productor pulsa «✦ Animar con intención»
Entonces se encola IA-22 con los elementos y la narración con las palabras numeradas dentro de <material_cliente>
Y la propuesta guarda el orden, la entrada, la palabra con que aparece y la palabra con que se resalta cada elemento, y la transición
Y una respuesta con una palabra que no está en ese lugar de la narración se reintenta con el error
Y una pantalla sin voz responde 422 SIN_VOZ sin llamar a la IA
```

**CP-176 · Ver, aplicar y deshacer la propuesta en el editor**

```gherkin
Dado la propuesta de animación de p05
Cuando el productor la ve en la línea de tiempo
Entonces las barras muestran dónde quedaría cada elemento y ★ cuándo se resalta el dato clave («mover»)
Y Aplicar guarda la entrada, el tiempo y el resalte sin borrar los demás retoques ni devolver la pantalla a borrador
Y Ctrl+Z vuelve los tiempos de antes
Y si la pantalla cambió desde la propuesta, Aplicar responde «Recalcular propuesta»
```

**CP-177 · El resalte cae cuando la voz lo nombra**

```gherkin
Dado p05 con la animación aplicada
Cuando el participante la abre en la vista previa o en el paquete
Entonces la pantalla entra con su transición
Y el dato clave se resalta a menos de 300 ms de la palabra «mover» y deja de estarlo 1,2 s después
Y la pantalla pasa axe WCAG 2.2 AA, y con «reducir movimiento» el aro se ve quieto
```

Subtareas sugeridas: IA, Worker, Backend, Reproductor, Frontend.

### HU-1816 · Video narrado del curso (ADR-023)

Como productor, quiero exportar el curso como un video narrado, para entregarlo a clientes que piden video corto antes que un paquete SCORM, sin pagar otra generación de IA.

**CP-178 · LOTO sale en video con voz y subtítulos sincronizados**

```gherkin
Dado el curso LOTO con la voz y los subtítulos en español de cada pantalla
Cuando el worker arma el video
Entonces hay una captura por pantalla, en el orden del curso, dibujada con el reproductor único y el kit del cliente
Y cada pantalla dura su voz más 1 s (3 s sin voz), redondeado a cuadros de 25 fps
Y el MP4 tiene video H.264 16:9, audio AAC y una pista de subtítulos en español
Y las frases de cada pantalla empiezan cuando empieza su tramo, y la duración del archivo es la del plan (±0,15 s)
Y no se llama a ninguna IA
```

**CP-179 · Un audio ilegible no detiene el video**

```gherkin
Dado una pantalla cuyo audio ffmpeg no puede leer
Cuando el worker arma el video
Entonces esa pantalla queda en silencio con su captura y su duración
Y el informe avisa «No se pudo leer el audio de la pantalla N: en el video queda en silencio.»
```

**CP-180 · La exportación VIDEO guarda el MP4**

```gherkin
Dado una exportación con formato VIDEO de la versión 3 del curso
Cuando la procesa la cola export
Entonces el video se arma con los archivos del paquete HTML, sin el modo diagnóstico ni el material del cliente
Y se guarda como recurso PAQUETE «<proyecto>-video-v3.mp4» de tipo video/mp4, con proveedor aptio y modelo «video-narrado v1»
Y el informe trae la duración, las pantallas y las advertencias
```

**CP-181 · Validar y pedir el video desde la API**

```gherkin
Dado el curso LOTO
Cuando el equipo valida con formato VIDEO
Entonces responde 200 sin límite de subida ni suspend_data, con la duración y el peso estimados
Y avisa que el video muestra cada pantalla quieta y cuáles tienen una actividad o un video
Cuando el productor exporta VIDEO
Entonces responde 202 en la cola export con perfil generico, un solo idioma y sin diagnóstico
Y con «ES + EN en el mismo paquete» responde 422 IDIOMA_NO_DISPONIBLE; el diseñador gráfico recibe 403
```

**CP-182 · Exportar el video desde Entrega**

```gherkin
Dado la vista Entrega del proyecto LOTO
Cuando el productor elige «Video narrado · MP4»
Entonces la vista explica el formato, no pide LMS destino ni ofrece ES + EN, y muestra la duración (2:42) y los avisos
Y «Exportar video» lo pide en un idioma y el historial lo descarga como «bloqueo-y-etiquetado-video-v3.mp4»
Y la sección pasa axe WCAG 2.2 A/AA sin violaciones
```

Subtareas sugeridas: Exportadores, Worker, Backend, Frontend, Infraestructura (Chromium en la imagen del worker).

### HU-1824 · Personaje articulado (ADR-024)

Como diseñador, quiero que el personaje mueva brazos, manos, cabeza y cara con gestos que pasan de uno a otro, para que deje de verse rígido mientras habla.

**CP-183 · Los gestos pasan de uno a otro sin saltos y la boca sigue sincronizada**

```gherkin
Dado p03 de LOTO con Ana articulada y la línea de gestos explicar (0 s), saludar (1 s) y señalar a la derecha (2,2 s)
Cuando el participante escucha la narración en la vista previa
Entonces Ana hace los tres gestos en ese orden, cada uno desde su segundo
Y el brazo pasa por los ángulos de en medio, sin girar más de 35° de un cuadro al siguiente
Y la boca sigue las marcas de la voz con un desfase menor a 100 ms
```

**CP-184 · Con «reducir movimiento» solo se mueven la boca y los ojos**

```gherkin
Dado el sistema con «reducir movimiento»
Cuando suena la narración de p03
Entonces Ana cambia de postura en el segundo de cada gesto, sin animación ni vaivén
Y la boca se sigue moviendo con la voz
```

**CP-185 · Elegir el gesto en el editor**

```gherkin
Dado el editor en p03 con Ana elegida
Cuando el diseñador elige «Saludar» en Gesto de Propiedades
Entonces se guarda como retoque de Ana (`ajustes.p03-ana.gesto`) y el lienzo la muestra quieta saludando
Y «Según la pose» vuelve al gesto de su pose
```

Pruebas de lógica: catálogo de 13 gestos, las 5 poses como gestos, la línea de gestos, la transformación sobre el punto de giro y el personaje sin esqueleto con sus poses fijas (`packages/player/test/gestos.test.ts`); el esqueleto en `revisarPersonaje` y en el saneado del SVG.

Subtareas sugeridas: Diseño gráfico (plantilla), Reproductor, Frontend, Backend (kit).

### HU-1825 · Gestos según el contenido (IA-23, ADR-024)

Como diseñador, quiero que la IA arme los gestos del personaje desde la narración de cada pantalla, para que señale lo que la voz nombra y advierta los riesgos sin tener que marcar cada gesto a mano.

**CP-186 · La IA propone la línea de gestos con los segundos de la voz**

```gherkin
Dado p04 de LOTO («Apagado no es lo mismo que seguro»), con Ana y su narración con voz
Cuando el productor pide «✦ Gestos según la narración»
Entonces IA-23 recibe los elementos, el personaje y la narración con cada palabra numerada dentro de <material_cliente>
Y se guarda una propuesta de tipo gestos: Ana advierte con «Ojo:» (0 s) y señala el dato «Apagado ≠ energía cero» cuando la voz dice «energía» (1,69 s)
Y el curso no cambia hasta aplicarla
Y una salida que señala un elemento que no está, corre una palabra o junta dos gestos a menos de 0,8 s se reintenta con el error
Y en una pantalla sin personaje la API responde 422 SIN_PERSONAJE, y sin voz, 422 SIN_VOZ
```

**CP-187 · Ver, aplicar y ajustar los gestos en la línea de tiempo**

```gherkin
Dado el editor en p04
Cuando la propuesta llega
Entonces la pista «Gestos de Ana» muestra los 5 gestos propuestos y la franja dice cada uno con su palabra y su motivo
Cuando el productor pulsa Aplicar
Entonces la línea queda en `ajustes.p04-ana.gestos` y el resto del ajuste de Ana se conserva
Y con las flechas un gesto se mueve de a 0,1 s, Supr lo quita, al elegirlo se cambia por otro del catálogo y Ctrl+Z lo vuelve
Y la pista pasa axe WCAG 2.2 A/AA sin violaciones
```

**CP-188 · Ana señala el elemento cuando la voz lo nombra, hacia donde quedó**

```gherkin
Dado p04 con la línea de gestos aplicada
Cuando el participante escucha la narración en la vista previa
Entonces Ana advierte desde «Ojo», señala el dato cuando suena «energía» (no antes y a menos de 150 ms) y luego el texto
Y señala hacia el lado donde quedó cada elemento en ese dispositivo; si queda casi encima o debajo, hacia el centro de la pantalla
```

Pruebas de lógica: la salida grabada pasa el esquema y las reglas, los segundos salen de las marcas de la voz, las salidas mal formadas dan un error que la IA puede corregir, aplicar conserva el resto del ajuste, y mover (con imán a la palabra), cambiar, agregar y quitar gestos dejan la línea ordenada (`packages/schema/test/gestos.test.ts`); el lado de «señalar» según dónde quedó el elemento (`packages/player/test/gestos.test.ts`).

Subtareas sugeridas: IA (prompt IA-23 y caso LOTO), Worker, Backend, Reproductor, Frontend.

### HU-1829 · Diálogo con el personaje (INT-09)

Como diseñador instruccional, quiero que el participante converse con el personaje de la pantalla, eligiendo qué responderle y viendo cómo reacciona, para practicar conversaciones difíciles (corregir a un compañero, atender a un cliente) y no solo decisiones sueltas.

**CP-189 · Conversar con Ana con el dedo y el ratón**

```gherkin
Dado un curso con el diálogo de Ana (dos turnos, la pantalla con Ana articulada)
Cuando el participante abre la pantalla
Entonces Ana dice el primer turno y advierte, y debajo están las respuestas en el grupo «¿Qué le respondes?»
Cuando toca una respuesta floja
Entonces aparece su respuesta («Tú») y la reacción de Ana marcada como floja, Ana niega y el foco va a «Continuar»
Cuando continúa
Entonces el foco va a lo que Ana dice ahora y Ana piensa
Cuando elige con el ratón la respuesta buena
Entonces la reacción se marca como buena y Ana celebra
Y al ver el resultado (50, el promedio del camino) Ana se encoge de hombros y el foco va al resultado
Y «Intentar de nuevo» vuelve al primer turno con el foco en lo que dice Ana
```

**CP-190 · El diálogo sumativo reporta la nota en SCORM 1.2, solo con teclado**

```gherkin
Dado el paquete SCORM 1.2 con el diálogo de Ana como actividad sumativa, dentro del LMS de prueba
Cuando el participante responde con Enter y continúa con Espacio, eligiendo las mejores respuestas
Entonces el foco llega al resultado
Y el LMS recibe cmi.core.score.raw 100 (mín. 0, máx. 100) y cmi.core.lesson_status passed
```

**CP-191 · Convertir una decisión en diálogo en el editor**

```gherkin
Dado p17 de LOTO con su decisión con consecuencias y sin personaje
Cuando el diseñador abre «Editar la actividad»
Entonces no se ofrece «Convertir en diálogo»
Dado p17 con Ana en la pantalla
Cuando pulsa «Convertir en diálogo»
Entonces el formulario pasa a «Diálogo con el personaje»: cada situación es lo que dice el personaje y cada consecuencia, su reacción
Y elige los gestos del turno y de la reacción; sin una reacción no se guarda («Falta la reacción a la respuesta 1 del turno 1»)
Y el formulario pasa axe WCAG 2.2 A/AA sin violaciones
Y al guardar se envía tipo INT-09 con el personaje de la pantalla y la pantalla vuelve a borrador
Y la API responde 422 SIN_PERSONAJE si la pantalla no tiene personaje y CONVERSION_NO_PERMITIDA si la actividad no es una decisión
```

Pruebas de lógica: el esquema del curso acepta el diálogo en una pantalla con personaje y las reglas rechazan el que no tiene personaje, el personaje de otra pantalla, los nodos que no existen, las vueltas y los que pasan de 8 nodos o 4 de profundidad (`packages/schema/test/dialogo.test.ts`); la conversión desde la decisión y los errores del formulario (`packages/schema/test/actividad.test.ts`); el flujo, el puntaje, los gestos, «reducir movimiento», el inglés y sin personaje articulado (`packages/player/test/dialogo.test.ts`); el foco (`packages/player/test/foco.test.ts`); la ficha de IA-07 (`apps/worker/test/actividades.test.ts`); la API (`apps/api/test/actividad.e2e.test.ts`). El catálogo completo pasa por teclado y axe en `apps/web/e2e/accesibilidad.spec.ts` (CP-101, ahora 9 interacciones).

Subtareas sugeridas: Esquema, Reproductor, Frontend (editor), Backend, IA (ficha de IA-07).

### HU-1826 · Catálogo de personajes (ADR-024)

Como diseñador gráfico, quiero elegir para el kit del cliente uno de los personajes base de Aptio, o subir uno propio que se valide capa por capa, para que todo curso tenga un personaje que hable y haga gestos aunque el cliente no traiga el suyo.

**CP-192 · Elegir un personaje base en el kit**

```gherkin
Dado el kit de Minera Andina, abierto por el diseñador gráfico
Entonces «Personajes base» muestra 4 personajes: Ana y Luis (planos) y Rosa y Mateo (ilustrados), con los colores del kit en edición
Y el grupo pasa axe WCAG 2.2 A/AA sin violaciones
Cuando cambia el color primario sin guardar
Entonces los personajes se ven con el color nuevo
Cuando elige a Rosa
Entonces queda marcada, el personaje del kit es «Rosa · personaje base» con las 9 bocas y el kit sube de versión sin perder el color que estaba editando
Y con el teclado se cambia a Mateo
Y en la API, el personaje base se guarda como copia saneada y cifrada del SVG en los recursos del cliente, pasa la misma revisión de capas y se anima con gestos
```

**CP-193 · Un personaje propio sin capas obligatorias se rechaza con la lista de lo que falta**

```gherkin
Dado el kit de Minera Andina
Cuando el diseñador gráfico sube un SVG sin la cabeza ni las bocas
Entonces no se guarda y el aviso lista cada capa obligatoria que falta («Falta la capa obligatoria «cabeza»», …)
```

Pruebas de lógica: los 4 personajes base pasan el validador sin errores ni avisos, están articulados y al día con la plantilla de Ana, y se pintan con los colores del kit (`packages/schema/test/personajes-base.test.ts`); la API con PostgreSQL y el almacenamiento reales (`apps/api/test/personaje.e2e.test.ts`). Flujos: `apps/web/e2e/personajes-base.spec.ts` (CP-192) y `apps/web/e2e/kit.spec.ts` (CP-193).

Subtareas sugeridas: Diseño gráfico (arte definitivo de los 4), Backend, Frontend.

### HU-1828 · Video con animación real (ADR-023)

Como productor, quiero que el video narrado muestre la pantalla en movimiento (el personaje con sus gestos y la boca, las entradas y los resaltes) y no una imagen fija con acercamiento, para que el video se vea como la vista previa del curso.

**CP-194 · El video graba el reproductor en marcha, cada cosa en su segundo**

```gherkin
Dado p04 de LOTO con el dato grande que entra a los 2 s y Ana que explica y a los 3,5 s celebra
Cuando se exporta el video narrado
Entonces hasta el cuadro anterior a los 2 s el dato no está, y en el segundo 2 entra
Y hasta el cuadro anterior a los 3,5 s Ana explica, y en el segundo 3,5 pasa a celebrar
Y el video dura lo que dice el plan, con la voz y los subtítulos de antes (CP-178 y CP-179 siguen pasando)
Y la grabación no depende de la velocidad de la máquina: el reloj de la página avanza exactamente un cuadro entre una foto y la siguiente
```

Pruebas de lógica: los argumentos de ffmpeg toman los cuadros grabados (sin acercamiento) y la página de captura corre la pantalla sin audio y pone cada animación en su instante (`packages/exporters/test/video.test.ts`). Prueba real con Chromium y ffmpeg: `apps/worker/test/video.test.ts` (640 × 360).

Subtareas sugeridas: Worker, Exportadores.

### HU-1901 · Videos cortos para redes (IA-24, ADR-023)

Como diseñador instruccional, quiero un video de 30 a 90 s del curso para historias, reels o el muro, en vertical, cuadrado u horizontal y con el kit del cliente, para que el tema circule fuera del LMS sin producir otra pieza aparte.

**CP-195 · El guion de LOTO cumple las reglas y dura cerca de lo pedido**

```gherkin
Dado el curso LOTO y la salida grabada de IA-24 para 45 s
Cuando se valida el guion
Entonces pasa el esquema y las reglas: de 2 a 8 pantallas del curso sin repetir, sin actividades ni videos, con voz en el idioma
Y dura entre 40 y 50 s: el gancho (2,5 s), cada pantalla (su voz + 1 s) y el cierre (3 s)
Y un guion con una pantalla que no existe, repetida, con actividad, con un texto largo o de menos de 30 s se rechaza con un error que se puede corregir
```

**CP-196 · El worker guarda el guion propuesto sin tocar el curso**

```gherkin
Dado el curso LOTO y un pedido de video corto de 45 s
Cuando el worker corre IA-24
Entonces el prompt lleva solo las pantallas que pueden ir en un video, dentro de <material_cliente>, y los segundos que quedan para ellas
Y guarda una Propuesta «video-corto» del curso con el guion, los motivos y la duración, y el curso no cambia
Y una salida con una actividad se reintenta con el error
```

**CP-197 · El video corto sale en 9:16, 1:1 y 16:9 con el kit**

```gherkin
Dado un guion con el gancho, p05 con rótulo, p04 y el cierre
Cuando se arma en cada formato
Entonces el video tiene el tamaño del formato y dura lo que dice el plan
Y el gancho y el cierre son tarjetas sin voz con el color primario del kit
Y cada pantalla se graba con su voz y sus subtítulos dibujados en el video, sin pista de subtítulos aparte
```

**CP-198 · La exportación usa el guion revisado y su formato**

```gherkin
Dado una exportación VIDEO_CORTO con el guion y el formato 1:1
Cuando el worker la procesa
Entonces el MP4 se guarda como «<proyecto>-corto-1x1-v<n>.mp4», con la duración, las pantallas y el formato en el informe
Y si el guion ya no vale para la versión exportada (una pantalla con actividad) la exportación queda en error sin armar nada
```

**CP-199 · La API pide el guion y exporta el video corto**

```gherkin
Dado el curso LOTO
Cuando el productor pide «video-corto» con 60 s
Entonces se encola IA-24 con la duración; sin duración, 45 s; una duración que no se ofrece, 422
Y sin al menos 2 pantallas con voz y sin actividades, 422 SIN_PANTALLAS_VIDEO; el revisor del cliente no puede (403)
Y la propuesta se lista con el guion y los motivos, y aplicarla responde 422 NO_APLICABLE
Y exportar VIDEO_CORTO guarda el guion revisado y el formato; sin guion, 422 GUION_REQUERIDO; con un guion que no vale, 422 GUION_NO_VALIDO; bilingüe, 422 IDIOMA_NO_DISPONIBLE
```

**CP-200 · Entrega: proponer, ajustar y exportar el video corto**

```gherkin
Dado la vista Entrega del curso LOTO
Cuando el productor elige 60 s y pulsa «✦ Proponer guion»
Entonces aparece el guion con el gancho, las pantallas con su rótulo y el motivo de la IA, el cierre y la duración
Cuando baja una pantalla, quita otra, agrega una y cambia el gancho
Entonces la duración se recalcula; con menos de 30 s no se puede exportar
Cuando quita el formato cuadrado y pulsa «Exportar video corto (2 formatos)»
Entonces se piden dos exportaciones con el mismo guion revisado y el historial las muestra con su formato
Y la sección no tiene violaciones de axe (WCAG 2.2 A/AA)
```

Pruebas de lógica: reglas y duración (`packages/schema/test/video-corto.test.ts`), el plan del video (`packages/exporters/test/video-corto.test.ts`), el guion en el worker con PostgreSQL (`apps/worker/test/video-corto-guion.test.ts`), la exportación (`apps/worker/test/exportar.test.ts`) y la API (`apps/api/test/video-corto.e2e.test.ts`). Prueba real con Chromium y ffmpeg: `apps/worker/test/video-corto.test.ts`. Flujo: `apps/web/e2e/video-corto.spec.ts`.

Subtareas sugeridas: IA, Worker, Exportadores, Backend, Frontend.

### HU-1902 · Plantillas de video corto (IA-24 v2, ADR-023)

Como diseñador instruccional, quiero elegir la estructura del video corto (dato impactante, mito o realidad, paso a paso, pregunta al espectador o caso) antes de pedir el guion, para que la IA siga un formato probado en redes y el equipo no tenga que reescribirlo.

**CP-201 · Cada plantilla tiene su salida de LOTO y sus reglas**

```gherkin
Dado las salidas grabadas de IA-24 para las 5 plantillas con el curso LOTO
Cuando se validan contra el esquema y con las reglas de su plantilla
Entonces todas valen y duran de 30 a 90 s
Y un gancho sin cifra (dato impactante), un rótulo sin «Mito» o «Realidad», pantallas fuera del orden del curso (paso a paso), un gancho sin «?» o un cierre con «?» (pregunta) y un caso con menos de 3 pantallas o sin rótulo se rechazan con la regla que falta
Y el mismo guion sin plantilla («libre») no tiene reglas extra
```

**CP-202 · El worker pide el guion con las reglas de la plantilla**

```gherkin
Dado un pedido de video corto con la plantilla «mito-realidad»
Cuando el worker corre IA-24 v2
Entonces el prompt lleva la plantilla y sus reglas
Y una salida cuyo primer rótulo no empieza con «Mito» se reintenta con esa regla
Y la Propuesta se titula «Video corto · Mito o realidad: 5 pantallas, 37 s» y guarda la plantilla en el guion
Y sin plantilla el prompt dice «libre» y el guion no la guarda
```

**CP-203 · La API pide y exporta con la plantilla**

```gherkin
Dado el curso LOTO
Cuando el productor pide «video-corto» con la plantilla «mito-realidad»
Entonces se encola IA-24 con la plantilla; sin plantilla, «libre»; una plantilla que no existe, 422
Y la propuesta se lista con `videoCorto.plantilla`
Y exportar con la plantilla la guarda en el guion; si el guion ya no la sigue, 422 GUION_NO_VALIDO con la regla; con «libre», el mismo guion vale
```

**CP-204 · Entrega: elegir la plantilla y revisar sus reglas**

```gherkin
Dado la vista Entrega del curso LOTO
Cuando el productor elige «Mito o realidad», lee qué hace y pulsa «✦ Proponer guion»
Entonces el pedido lleva la plantilla y el guion llega con sus rótulos de mito y realidad y el aviso de la plantilla
Cuando cambia el primer rótulo por uno sin «Mito»
Entonces el aviso nombra la regla y no se puede exportar
Cuando lo corrige y exporta
Entonces la exportación lleva el guion con la plantilla
Y la sección no tiene violaciones de axe (WCAG 2.2 A/AA)
```

**CP-205 · Cada plantilla genera un video válido con LOTO**

```gherkin
Dado el guion grabado de cada plantilla y el curso LOTO
Cuando se arma el plan del video corto
Entonces dura de 30 a 90 s, todas las pantallas tienen su voz y la tarjeta del gancho nombra la plantilla («Pregunta al espectador · Bloqueo y etiquetado»)
Y con Chromium y ffmpeg reales el video con plantilla sale con el tamaño y la duración del plan y el gancho con el color del kit
```

Pruebas de lógica: reglas por plantilla (`packages/schema/test/video-corto.test.ts`), el plan con cada plantilla (`packages/exporters/test/video-corto.test.ts`), el worker con PostgreSQL (`apps/worker/test/video-corto-guion.test.ts`) y la API (`apps/api/test/video-corto.e2e.test.ts`). Prueba real con Chromium y ffmpeg: `apps/worker/test/video-corto.test.ts`. Flujo: `apps/web/e2e/video-corto.spec.ts`.

Subtareas sugeridas: IA, Worker, Exportadores, Backend, Frontend.

### HU-1827 · Generar personaje con IA (IA-25, ADR-024)

Como diseñador gráfico, quiero que la IA me proponga personajes con los colores y el estilo del kit del cliente y que pueda ajustar sus piezas antes de usarlos, para tener un personaje propio del cliente sin dibujarlo desde cero y sin perder los gestos ni la boca sincronizada.

**CP-206 · Las piezas arman un personaje completo y articulado**

```gherkin
Dado cualquier combinación de cabeza, accesorio, piel y estilo del catálogo
Cuando se arma sobre la plantilla de Ana
Entonces el SVG tiene todas las capas obligatorias, las 9 bocas y el esqueleto completo, sin ids repetidos
Y lleva la piel, la cabeza, los colores de la ropa del kit y el accesorio pedidos (el chaleco también en el torso del esqueleto)
Y las 3 propuestas de LOTO validan contra el esquema de IA-25 y sus reglas
Y un diseño fuera del catálogo, con la ropa de un solo color, 2 propuestas, 3 iguales o con el mismo nombre se rechazan con su error
```

**CP-207 · El worker propone 3 personajes desde el kit**

```gherkin
Dado el kit Industrial de Minera Andina y una descripción del equipo
Cuando el worker corre IA-25
Entonces el prompt lleva el estilo y los colores del kit, la descripción dentro de <material_cliente> (neutralizada) y las piezas del catálogo
Y una salida con 3 personajes iguales se reintenta con el error
Y las 3 propuestas se guardan en el pedido y el kit no cambia
Y con un estilo pedido todos los personajes lo cumplen; sin kit, el trabajo queda en error
```

**CP-208 · La API pide, muestra y descarta los personajes propuestos**

```gherkin
Dado el cliente Minera Andina
Cuando el diseñador gráfico pide personajes sin kit
Entonces responde 404 SIN_KIT
Cuando ya hay kit y los pide con una descripción y el estilo plano
Entonces se encola IA-25 con el cliente, se ve «procesando» y luego las 3 propuestas
Y un estilo fuera de la lista o una descripción de más de 300 caracteres responde 422; el productor no puede (403) ni otra organización (404)
Y al descartar dejan de ofrecerse y el kit no cambia
```

**CP-209 · Usar un personaje armado con piezas**

```gherkin
Dado los personajes propuestos y uno ajustado (casco y chaleco)
Cuando el diseñador gráfico lo usa con el pedido de IA-25
Entonces el kit sube de versión y el personaje queda articulado, con las 9 bocas y marcado «generado con IA»
Y se guarda como recurso saneado del cliente con las mismas capas que Ana y la marca de IA en sus metadatos
Y un diseño fuera del catálogo o con la ropa de un solo color responde 422 DISENO_NO_VALIDO; un pedido de otro cliente, 422 PERSONAJE_NO_VALIDO; una versión vieja, 409
Y armado a mano, sin pedido de IA, se guarda sin la marca
```

**CP-210 · Kit: generar, ajustar y usar el personaje**

```gherkin
Dado el kit de Minera Andina abierto por el diseñador gráfico
Cuando escribe cómo debe ser, elige «Plano» y pulsa «✦ Generar con IA»
Entonces aparecen 3 personajes en plano con los colores del kit, su papel y el motivo de la IA
Cuando elige a Julio y cambia la cabeza, el accesorio y el nombre
Entonces la vista previa cambia al instante; con la ropa de un solo color avisa y no deja usarlo
Cuando pulsa «Usar este personaje»
Entonces es el personaje del kit, con todas sus bocas y la marca «generado con IA»
Y la sección no tiene violaciones de axe (WCAG 2.2 A/AA)
```

Pruebas de lógica: piezas y reglas (`packages/schema/test/personaje-ia.test.ts`), el worker con PostgreSQL (`apps/worker/test/personaje.test.ts`) y la API con PostgreSQL y LocalStack (`apps/api/test/personaje-ia.e2e.test.ts`). Flujo: `apps/web/e2e/personaje-ia.spec.ts`.

Subtareas sugeridas: IA, Worker, Backend, Frontend, Diseño gráfico (arte definitivo de las piezas, SUP-407).

### HU-2001 · Nivel de calidad elegible (ADR-026)

Como cliente de AulasEducativas, quiero elegir cuánto esfuerzo pone la IA en mis cursos (estándar, alto o máximo) viendo lo que cuesta cada nivel, para decidir yo entre precio y resultado en lugar de que el sistema baje la calidad para ahorrar.

**CP-211 · Catálogo del nivel de calidad**

```gherkin
Dado el catálogo de niveles
Entonces el estándar pide el esfuerzo del entorno, 3 intentos y sin segunda pasada, como hasta hoy
Y alto pide esfuerzo alto y más espacio de salida; máximo, esfuerzo máximo, 5 intentos y la segunda pasada
Y el nivel del curso manda sobre el del kit, y sin ninguno se usa el estándar; un valor fuera del catálogo se ignora
Y el costo de texto por SCORM sube con el nivel, desde los USD 3,20 del estándar
```

**CP-212 · El nivel en una tarea de texto**

```gherkin
Dado una tarea de IA-01 con el nivel alto
Cuando se ejecuta
Entonces el proveedor recibe esfuerzo alto y al menos 32.000 tokens de salida
Dado el nivel máximo
Cuando la primera salida valida
Entonces la IA la revisa con criterios de revisor y se guarda la versión mejorada, que vuelve a validarse
Y si la revisión no cambia nada se informa «igual»; si no valida ni tras corregirla, queda la primera salida válida («descartada»)
Y con 5 intentos una salida que falla 4 veces todavía se acepta
```

**CP-213 · El worker aplica y registra el nivel**

```gherkin
Dado un cliente con kit en nivel alto y un curso sin nivel propio
Cuando corre una tarea de texto del curso
Entonces pide esfuerzo alto y el trabajo de IA queda con nivelCalidad «alto»
Cuando el curso pide el máximo
Entonces la tarea hace la segunda pasada y el trabajo queda con nivelCalidad «maximo» y 2 intentos
Y una tarea sin curso corre en el estándar
```

**CP-214 · API: nivel del cliente y del curso**

```gherkin
Dado un cliente sin kit
Cuando se guarda su nivel de calidad
Entonces responde 404 SIN_KIT
Dado el kit del cliente
Cuando diseño instruccional guarda el nivel alto con la versión leída
Entonces el kit sube de versión, queda en auditoría y sus cursos sin nivel propio usan el alto
Y un nivel fuera del catálogo responde 422; una versión vieja, 409; el productor, 403; otra organización, 404
Cuando el curso pide el máximo y después null
Entonces usa el máximo y luego vuelve al del cliente
```

**CP-215 · Elegir el nivel en el kit y en el proyecto**

```gherkin
Dado el kit de Minera Andina abierto por diseño instruccional
Entonces ve los 3 niveles con su costo de texto por SCORM, con el estándar elegido
Cuando elige «Alto» con el teclado y guarda
Entonces ve «Nivel Alto guardado» y se envía el nivel con la versión del kit
Cuando abre un proyecto del cliente
Entonces el curso sigue «El del cliente», hoy Alto
Cuando elige «Máximo» y guarda, y luego vuelve a «El del cliente»
Entonces el curso usa el Máximo y después otra vez el Alto
Y las dos secciones no tienen violaciones de axe (WCAG 2.2 A/AA)
```

Pruebas de lógica: catálogo (`packages/schema/test/nivel-calidad.test.ts`), tareas de texto (`packages/ai/test/nivel-calidad.test.ts`), el worker con PostgreSQL (`apps/worker/test/ia.test.ts`) y la API con PostgreSQL (`apps/api/test/nivel-calidad.e2e.test.ts`). Flujo: `apps/web/e2e/nivel-calidad.spec.ts`.

Subtareas sugeridas: Esquema, IA, Worker, Backend, Frontend. Calibrar los factores de costo de cada nivel con los primeros cursos reales (SUP-413).

### HU-2002 · Conector fal (ADR-025)

**CP-216 · Firma de los webhooks de fal**

```gherkin
Dado un cuerpo firmado con Ed25519 sobre request_id, user_id, timestamp y el SHA-256 del cuerpo
Entonces la firma verifica con cualquiera de las claves del JWKS
Y no verifica si el cuerpo cambió, si la firma es de otra clave, si faltan cabeceras, si el timestamp tiene más de 300 s o si la firma no es hexadecimal
Y la caché recarga el JWKS una sola vez cuando ninguna clave verifica
```

**CP-217 · Cliente de la cola de fal**

```gherkin
Dado un error de fal
Entonces un 422 o 400 es de validación (alerta), un rechazo del filtro de contenido va a revisión humana, un 5xx, 429 o tiempo agotado es temporal y otro error pasa al respaldo
Y un error temporal se reintenta a los 30 s y a los 2 min; agotados los reintentos, pasa al respaldo
Dado el cuerpo de un webhook
Entonces se lee como OK con salida, OK sin salida serializada o ERROR, y cualquier otra forma se rechaza
Y los archivos de la salida (imágenes, audio, video) se listan con su tipo y extensión
Y sin FAL_KEY se usa el cliente simulado, que guarda los envíos y completa al instante
Y el costo es unidades × tarifa (por imagen, doble en 4K; por mil caracteres; por segundo o minuto), y null sin tarifa
```

**CP-218 · Peticiones a fal en el worker**

```gherkin
Dado el cliente simulado
Cuando una etapa pide 2 ilustraciones con nivel alto
Entonces la petición queda COMPLETADA con sus 2 archivos copiados a ia/<organización>/fal/<petición>/, su costo estimado sumado al TrabajoIA y el aviso a la etapa
Dado un cliente con webhook
Cuando el mismo resultado llega dos veces a la vez y una tercera después
Entonces la petición se completa y avisa una sola vez; un request_id ajeno se ignora
Cuando el envío responde 503
Entonces queda en REINTENTO con espera de 30 s y luego 2 min; el reenvío la deja ENVIADA; con los reintentos agotados queda FALLIDA y la etapa pasa al respaldo
Cuando el webhook trae un rechazo del filtro de contenido
Entonces queda en REVISION sin reintento
Cuando pasan 5 min sin webhook (20 en video)
Entonces la consulta de respaldo la recupera de la cola de fal; las recientes no se tocan
Y si un archivo no se pudo copiar, la petición vuelve a ENVIADA para intentarlo antes de que caduque
```

**CP-219 · Webhook de fal en la API**

```gherkin
Dado el webhook de fal sin sesión
Cuando llega un resultado firmado con una clave del JWKS
Entonces responde 200 con el request_id, sin caché, y encola el cuerpo tal como llegó
Cuando la firma es de otra clave, el cuerpo fue alterado, faltan cabeceras o el timestamp es viejo
Entonces responde 401 FIRMA_NO_VALIDA y no encola nada
Cuando fal rotó su clave
Entonces recarga el JWKS una vez y acepta
Cuando el cuerpo firmado no es un resultado o su request_id no es el firmado
Entonces responde 422 EVENTO_NO_VALIDO
```

Pruebas de lógica: firma (`packages/ai/test/fal/firma.test.ts`), cliente y tarifas (`packages/ai/test/fal/cliente.test.ts`), el worker con PostgreSQL (`apps/worker/test/fal.test.ts`) y la API (`apps/api/test/fal-webhook.e2e.test.ts`). Sin interfaz: el conector lo usan las etapas de M2 a M5.

### HU-2003 · Tarifas desde la API y conciliación (ADR-025)

**CP-220 · Tarifas y uso de la API de fal**

```gherkin
Dada la respuesta de tarifas de fal
Entonces cada endpoint queda con su precio y su unidad (imagen, mil caracteres, segundo o minuto), y una unidad desconocida queda sin usar
Y se consulta de 50 en 50 con «Authorization: Key»; un estado de error falla
Dada la respuesta de uso de fal
Entonces se suma el costo por endpoint, y una respuesta sin forma conocida falla en vez de dar «sin diferencia»
Y el costo previsto de un conjunto de pedidos cambia al cambiar la tarifa, sin tocar código
```

**CP-221 · Tarifas diarias y conciliación semanal**

```gherkin
Dado el worker sin FAL_KEY
Cuando corre la tarea de tarifas
Entonces deja las tarifas de referencia
Dada la API de fal
Cuando una tarifa sube de US$ 0,15 a US$ 0,20 por imagen
Entonces el costo previsto de 2 imágenes pasa de 0,30 a 0,40, queda TARIFA_IA_CAMBIADA en la auditoría de plataforma y el superadmin recibe el aviso
Y la primera lectura de un endpoint no avisa, una unidad desconocida se avisa y se repite sin cambios no avisa
Cuando lo registrado en la semana difiere en más del 5 % de lo que informa fal
Entonces queda CONCILIACION_IA_DIFERENCIA y el superadmin recibe el detalle por endpoint; por debajo del 5 % no avisa
```

**CP-222 · Tope de IA del plan antes de enviar**

```gherkin
Dado un plan con tope de US$ 1 por curso y US$ 0,50 por video
Cuando un curso pide ilustraciones de US$ 0,40 cada una
Entonces las dos primeras se envían y la tercera se detiene con LIMITE_IA_PLAN sin crear la petición ni gastar
Y un clip de video previsto en US$ 0,60 se detiene; uno de US$ 0,50 pasa
Y sin tope en el plan o sin suscripción no se limita
```

**CP-223 · API: tope de IA del plan**

```gherkin
Dado el superadmin en Ventas › Planes
Cuando guarda el tope por curso en US$ 25,50 y por video en US$ 4
Entonces el plan los devuelve y queda PLAN_EDITADO con los campos y los montos
Y un monto negativo, con 3 decimales, sobre 100.000 o que no es número responde 422
Y null quita el tope; al crear un plan también se puede fijar
```

**CP-224 · Fijar el tope de IA del plan**

```gherkin
Dado el superadmin en Ventas › Planes a 390 px
Cuando escribe el tope por curso 25.5 y por video 1.234 con el teclado
Entonces ve «Los topes de IA van en dólares, de 0 a 100.000, con hasta 2 decimales»
Cuando corrige el video a 4 y guarda
Entonces ve «Se guardó «Productora»…» y al recargar los topes siguen ahí
Y la página no tiene violaciones de axe ni desborde horizontal
```

Pruebas de lógica: `packages/ai/test/fal/tarifas.test.ts`, el worker con PostgreSQL (`apps/worker/test/tarifas-fal.test.ts`) y la API (`apps/api/test/planes.casos.ts`). Flujo: `apps/web/e2e/ventas-planes.spec.ts`.

### HU-2004 · Nano Banana Pro con referencias del kit (ADR-025)

**CP-225 · Pedido y referencias de Nano Banana Pro**

```gherkin
Dado un pedido de ilustración con asunto, fondo y suelo de la dirección de arte
Cuando se arma el pedido a fal-ai/nano-banana-pro/edit
Entonces lleva el prompt base del anexo con el asunto, image_urls con las referencias, 16:9, la resolución del nivel y PNG
Y un rechazo por contenido o por validación no se reintenta; un error temporal pasa al respaldo
Y las referencias del kit validan licencia, origen, imágenes repetidas y hasta 3 activas
```

**CP-226 · Etapa de ilustraciones con Nano Banana Pro**

```gherkin
Dado LOTO con Nano Banana Pro en la dirección de arte, nivel alto y 3 referencias activas de 4
Cuando se genera la muestra, se aprueba y se genera el lote
Entonces cada imagen sale 16:9 en WebP de 1920 × 1080 y de menos de 200 KB, con el PNG original guardado
Y el recurso guarda proveedor, modelo, prompt, las 3 referencias, request_id y costo, y queda una PeticionIA completada
Cuando se rehace una con indicaciones
Entonces se edita su original con una sola llamada y las demás no cambian
Y sin referencias activas Nano Banana Pro dibuja con texto a imagen (fal-ai/nano-banana-pro), con el estilo en el prompt y una advertencia (SUP-431)
Y con GPT Image elegido y sin referencias la etapa se detiene con «GPT Image necesita al menos una referencia de estilo activa…»
```

**CP-227 · API: referencias de estilo del kit**

```gherkin
Dado un cliente con kit y 4 imágenes en su biblioteca
Cuando se guardan 4 referencias con 3 activas, una de origen «aprobada»
Entonces el kit las devuelve con su URL, sube de versión y queda REFERENCIAS_ESTILO_GUARDADAS
Y 4 activas, sin licencia, un SVG, una imagen de otro cliente u otro origen responden 422 REFERENCIAS_NO_VALIDAS
Y sin kit 404 SIN_KIT, versión vieja 409, el productor 403 y otra organización 404
Y la dirección de arte acepta nano-banana con fondo y suelo
```

**CP-228 · Subir las referencias de estilo en el kit**

```gherkin
Dado el diseño gráfico en el kit del cliente sin referencias
Cuando sube 4 imágenes
Entonces las 3 primeras quedan activas y la cuarta no se puede activar
Y sin licencia ve el error y no puede guardar
Cuando cambia una activa con el teclado, quita una y guarda
Entonces ve «Referencias guardadas…» y el bloque no tiene violaciones de axe
Y al elegir Nano Banana Pro en la dirección de arte aparecen el fondo libre y el suelo, y se guardan
```

Pruebas de lógica: `packages/ai/test/nano-banana.test.ts`, `packages/schema/test/referencias-estilo.test.ts`, el worker con PostgreSQL (`apps/worker/test/nano-banana.test.ts`) y la API (`apps/api/test/referencias-estilo.e2e.test.ts`). Flujo: `apps/web/e2e/referencias-estilo.spec.ts`.

### HU-2005 · Respaldo en OpenAI (ADR-025)

**CP-229 · Generador de GPT Image**

```gherkin
Dado un pedido con 2 referencias, la ilustración actual y 2 propuestas
Cuando se pide a GPT Image en OpenAI
Entonces envía el mismo prompt, las imágenes como archivos (la actual primero), 1536x1024, calidad alta, PNG y n = 2
Y devuelve la imagen del base64 con los tokens de uso, y 1.000 de entrada y 10.000 de salida cuestan US$ 0,308
Y un rechazo de moderación o de parámetros no es «no disponible»; un 500 o un 429 sí
Y en modo simulado no cuesta; en modo real sin OPENAI_API_KEY no está disponible
```

**CP-230 · Paso automático al respaldo**

```gherkin
Dado LOTO con Nano Banana Pro y fal respondiendo 503
Cuando se genera la muestra
Entonces cada imagen se intenta 3 veces en Nano Banana Pro y sale de GPT Image con el mismo prompt y las mismas referencias
Y el recurso guarda proveedor gpt-image, su modelo y licencia, plataforma openai, tokens, el motivo y el costo por tokens
Y no queda petición de fal; la ilustración se marca con respaldo gpt-image
Y un rechazo de contenido de Nano Banana Pro deja la etapa en error sin llamar al respaldo
Y con GPT Image como principal en el kit todas las imágenes salen de GPT Image sin pasar por fal
```

**CP-231 · Elegir GPT Image y ver el respaldo**

```gherkin
Dado el kit del cliente
Cuando elige GPT Image en la dirección de arte
Entonces ve el fondo, el suelo y que su respaldo es Nano Banana Pro
Cuando guarda Nano Banana Pro y genera el curso
Entonces en la muestra el ícono del candado muestra «Del respaldo: GPT Image (OpenAI)» y ninguna otra imagen lo muestra
Y el bloque no tiene violaciones de axe
```

Pruebas de lógica: `packages/ai/test/gpt-image.test.ts` y el worker con PostgreSQL (`apps/worker/test/respaldo-imagen.test.ts`). Flujo: `apps/web/e2e/respaldo-imagen.spec.ts`.

### HU-2006 · Estilo vectorial opcional con Recraft (ADR-025)

**CP-232 · Normalización de paleta, reparto de color y dirección propuesta**

```gherkin
Dado el kit de la prueba del zip (crema, azul, naranja y grafito)
Cuando se normaliza un SVG de Recraft
Entonces los colores parecidos pasan al hex exacto, el casi negro queda fuera de paleta, se quita el C2PA y no se deforma
Y el reparto por rol suma 1, la distancia entre repartos va de 0 a 1 y una inversión de roles se marca para revisar
Y la dirección propuesta es Nano Banana Pro con referencias activas y Recraft sin ellas
Y los tonos del SVG son «aplanar» o «derivar»
```

**CP-233 · Etapa de ilustraciones con Recraft en SVG**

```gherkin
Dado LOTO con Recraft en la dirección de arte y un proveedor que devuelve colores parecidos, un casi negro y C2PA
Cuando se genera la muestra
Entonces cada SVG del curso usa solo los 4 colores del kit, sin C2PA y con xMidYMid slice
Y el original queda intacto con su manifiesto y el recurso guarda el reparto, los tonos y lo que quedó fuera de paleta
Y la imagen con el acento en la mitad se marca con «Reparto de color distinto a la muestra…» y las demás no
Y la etapa observa «Recraft usó un color fuera de la paleta (#19191A)…»
Cuando se aprueba la muestra y se dibuja el lote
Entonces el reparto de la muestra queda como referencia y las imágenes del lote que la siguen no se marcan
Y en modo «derivar» un azul claro queda como tono del azul del kit
```

**CP-234 · Colores del SVG y «Revisar color»**

```gherkin
Dado un kit sin referencias de estilo
Cuando abre la dirección de arte
Entonces la propuesta es Recraft con «Colores del SVG» en «Solo los colores del kit»
Cuando elige «con sus sombras y brillos» y guarda
Entonces se guarda tonos derivar; con Nano Banana Pro la opción no aparece
Y en la muestra solo el ícono del trofeo muestra «Revisar color» con el motivo
Y el bloque no tiene violaciones de axe
```

Pruebas de lógica: `apps/worker/test/vectorial/paleta-svg.test.ts` y `proporciones.test.ts` (las 19 del zip), `packages/schema/test/direccion-vectorial.test.ts`, el worker con PostgreSQL (`apps/worker/test/recraft-vectorial.test.ts`) y la API (`apps/api/test/referencias-estilo.e2e.test.ts`). Flujo: `apps/web/e2e/recraft-vectorial.spec.ts`.

### HU-2007 · Voz Eleven v4 por fal (ADR-025)

**CP-235 · Conector Eleven v4 y cadena de voces**

```gherkin
Dado un texto de LOTO y la voz principal del kit con velocidad 0,9
Cuando se sintetiza con Eleven v4
Entonces el pedido a elevenlabs/tts/eleven-v4 lleva stability 0,5, similarity_boost 0,75, el idioma, timestamps y mp3_44100_128, sin speed (CP-358)
Y vuelve el audio, los tiempos por palabra y el request_id, con un costo de US$ 0,08 por cada 1.000 caracteres
Y una voz inexistente es «voz retirada», un error temporal es «voz no disponible» y un rechazo de contenido no es ninguno de los dos
Y la cadena del kit es principal, respaldo y último recurso, sin repetidas ni vacías (Roxas, Mark y Aria por defecto)
```

**CP-236 · Narración de LOTO con la voz del kit y su respaldo**

```gherkin
Dado LOTO con Eleven v4 en el kit
Cuando se narra el curso
Entonces cada pantalla usa la voz principal con los parámetros probados y el audio guarda voz, velocidad, request_id y tiempos
Cuando la voz principal fue retirada
Entonces todo el curso sale con la voz de respaldo, sin mezclar voces
Y la auditoría registra VOZ_RETIRADA, el administrador recibe un correo y la etapa dice qué voz se usó
Cuando ninguna voz de la cadena está disponible
Entonces la etapa se detiene con «La voz Aria no está disponible…»
```

**CP-237 · Elegir Eleven v4 en el kit**

```gherkin
Dado el kit de un cliente con la voz de Google
Cuando el diseñador gráfico elige «Eleven v4 (fal.ai)» y pulsa «Usar las voces de Aptio»
Entonces aparecen la voz principal Roxas, el respaldo Mark, el último recurso Aria, velocidad 0,9 y 1 en videos
Cuando guarda el kit
Entonces la API guarda esos campos y, al recargar, siguen ahí
Y una velocidad en videos fuera de 0,5 a 2 o un proveedor fuera de la lista responde 422
```

Pruebas de lógica: `packages/ai/test/eleven-v4.test.ts`, `packages/schema/test/voces-kit.test.ts`, el worker con PostgreSQL (`apps/worker/test/voz-eleven.test.ts`) y la API (`apps/api/test/kit.e2e.test.ts`). Flujo: `apps/web/e2e/voz-eleven.spec.ts`.

### HU-2008 · Subtítulos con tiempo por palabra (ADR-025)

**CP-238 · Palabras con tiempo, cortes y diccionario**

```gherkin
Dadas las respuestas reales de Eleven v4, v3 y Multilingual v2 de la prueba 3
Cuando se arman las palabras con tiempo
Entonces salen las 55 palabras en orden, «500» unido aunque llegó partido y el texto distinto se rechaza
Y los subtítulos horizontales cortan en la puntuación del guion, sin pasar de 2 líneas de 42 caracteres ni de 6 s
Y nunca separan «40 %» ni «25 kg», juntan las frases muy cortas y alargan la duración mínima sin pisar la siguiente
Y con el diccionario «EPP» → «e pe pe», el subtítulo muestra «EPP.» del inicio de «e» al fin de «pe.»
Y con Scribe v2 las palabras se ponen sobre el guion; si no cuadran, no se adivina
```

**CP-239 · Etapa de subtítulos con la voz de LOTO**

```gherkin
Dado LOTO narrado con Eleven v4 y el diccionario «supervisora» → «super visora»
Cuando se generan los subtítulos
Entonces el de la pantalla 3 empieza en 0 y termina cuando la voz dice «seguridad.», y muestra «supervisora»
Y el recurso guarda que los tiempos vienen de la voz y la etapa lo dice
Cuando el texto de los tiempos no coincide con el enviado
Entonces se transcribe con Scribe v2, el subtítulo sigue mostrando el guion y la petición queda en el registro de fal
Cuando tampoco hay transcripción
Entonces se reparte por letras como antes
```

Pruebas de lógica: `packages/ai/test/tiempos-subtitulos.test.ts` (las 13 del zip y 4 más), `packages/schema/test/voz.test.ts` y el worker con PostgreSQL (`apps/worker/test/subtitulos-palabra.test.ts`).

### HU-2009 · Audio del paquete (ADR-025)

**CP-240 · Narración en MP3 mono a -16 LUFS**

```gherkin
Dado un minuto de narración en WAV estéreo
Cuando se convierte para el paquete
Entonces sale en MP3 mono de 64 kbps a 44,1 kHz, pesa menos de 720 KB y suena a -16 LUFS (±1)
Y dos narraciones grabadas con más de 20 dB de diferencia salen al mismo volumen
Y un silencio se convierte sin normalizar y un archivo ilegible da «No se pudo leer el audio de la narración»
```

**CP-241 · El paquete lleva la narración liviana**

```gherkin
Dado LOTO con la narración de la pantalla 2
Cuando se exporta en SCORM 1.2 y en HTML
Entonces el paquete lleva la narración liviana como .mp3 y el informe dice «MP3 mono 64 kbps» a -16 LUFS
Y la copia se hace una sola vez y queda junto al original
Y ningún archivo del paquete reproduce el audio solo
Cuando la narración no se puede convertir
Entonces va la original y el informe lo advierte
```

Pruebas de lógica: `apps/worker/test/audio-paquete.test.ts` (ffmpeg real) y `apps/worker/test/exportar.test.ts` (PostgreSQL).

### HU-2010 · Bibliotecas de música y efectos (ADR-025)

**CP-242 · El pedido arma el prompt y el costo previsto**

```gherkin
Dado un pedido de música con tono «corporativo» y MiniMax Music 2.0
Entonces el prompt es instrumental y en inglés, la duración va de 60 a 120 s y el costo previsto es US$ 0,03
Dado un pedido de música sin tono, con Sound Effects, de 30 s o con un detalle de más de 300 caracteres
Entonces se rechaza con el motivo
```

**CP-243 · La pieza se genera en fal y queda propuesta con su ficha**

```gherkin
Dada una pieza en GENERANDO
Cuando fal la completa (al momento o por el webhook)
Entonces queda como recurso AUDIO con proveedor, modelo, licencia y duración, con el costo y la petición registrados
Y la pieza pasa a PROPUESTA; si ya se envió, no se envía otra vez
Cuando fal la rechaza
Entonces la pieza queda en ERROR con el motivo
```

**CP-244 · Solo lo aprobado se puede elegir**

```gherkin
Dado el administrador
Cuando genera una pieza
Entonces nace en GENERANDO, se encola y queda en la auditoría
Y solo una pieza PROPUESTA se aprueba (si no, 409 PIEZA_NO_PROPUESTA), guardando quién y cuándo
Dado el diseñador instruccional, el gráfico o el productor
Entonces solo ve las piezas aprobadas y no puede generar, aprobar ni descartar
Y el revisor del cliente no entra y otra organización no ve las piezas
```

**CP-245 · Música y efectos en la web**

```gherkin
Dado el administrador en Empresa › Música y efectos
Cuando pide una pista con su tono y modelo
Entonces ve el costo previsto, la pieza se genera, se escucha con su ficha y se aprueba marcando si empalma
Y puede descartar otra
Dado el diseñador gráfico
Entonces solo ve las aprobadas, sin el formulario
Y la vista no tiene problemas de accesibilidad (axe)
```

Pruebas: `packages/schema/test/biblioteca-audio.test.ts`, `apps/worker/test/biblioteca-audio.test.ts` y `apps/api/test/biblioteca-audio.e2e.test.ts` (PostgreSQL) y `apps/web/e2e/biblioteca-audio.spec.ts` (Playwright).

### HU-2011 · Mezcla del video (ADR-025)

**CP-246 · La curva de la música y los efectos salen del plan**

```gherkin
Dado el plan del video de LOTO
Entonces la voz habla desde que empieza cada pantalla hasta que termina su narración, sin la pausa
Y la música suena a -18 dB en las pausas y baja 12 dB mientras se habla, con una rampa de 0,3 s
Y el video del curso va sin efectos; el video corto «Paso a paso» lleva clic al pasar de pantalla y pop en las tarjetas
Y la mezcla se mide y se aplica en dos pasadas a -14 LUFS con los picos en -1 dB, copiando el video y los subtítulos
```

**CP-247 · La mezcla con ffmpeg real**

```gherkin
Dado un video con voz y una pista de música más corta que el video
Cuando se mezcla
Entonces la música se repite en bucle, el video queda a -14 LUFS (±1) y la imagen se copia sin volver a codificar
Y la música baja al menos 8 dB mientras se habla
Y un video en silencio, sin música ni efectos, queda como está
```

**CP-248 · Solo música aprobada**

```gherkin
Dado un video del curso con una pista de música aprobada
Entonces el worker la mezcla y el informe dice su nombre, -14 LUFS y 12 dB de bajada
Dada una pieza que no está aprobada, que es un efecto, que no existe o un formato que no es video
Entonces la API responde 422 PIEZA_NO_APROBADA
Y si la pista dejó de estar aprobada antes de armar el video, va sin música y se avisa
Y si falta un efecto aprobado de la plantilla, el video sale sin ese efecto y se avisa
```

**CP-249 · La IA propone el tono**

```gherkin
Dado el guion de un video corto propuesto con IA-24 v3
Entonces el guion trae el tono de la música («Tensión» en LOTO) y en Entrega aparece como «propuesto por la IA»
Y el equipo puede elegir otro tono antes de exportar
```

**CP-250 · Elegir la música en Entrega**

```gherkin
Dado el video narrado en Entrega
Entonces el tono es «Corporativo» y la pista es la primera aprobada de ese tono
Cuando se cambia a «Tensión» y se exporta
Entonces el pedido lleva esa pista
Cuando no hay música aprobada del tono
Entonces dice que el video va sin música y la vista no tiene problemas de accesibilidad (axe)
```

Pruebas: `packages/exporters/test/mezcla.test.ts`, `apps/worker/test/mezcla-video.test.ts` (ffmpeg real), `apps/worker/test/exportar.test.ts`, `apps/worker/test/video-corto-guion.test.ts` y `apps/api/test/exportaciones.e2e.test.ts` (PostgreSQL), y `apps/web/e2e/video-narrado.spec.ts` y `video-corto.spec.ts` (Playwright).

### HU-2012 · Personaje del cliente en el kit (ADR-025)

**CP-251 · Las reglas del personaje**

```gherkin
Dado un personaje con nombre, rasgos en inglés, de 1 a 4 imágenes con su vista, titular y licencia
Entonces se guarda
Y sin titular, sin licencia, sin imágenes, con más de 4 o con una repetida, no se guarda y dice por qué
Y basado en una persona real sin el consentimiento firmado, no se guarda
Y con licencia de banco de imágenes se guarda con el aviso de verificar la licencia
Y al guardar, la ficha queda por aprobar
```

**CP-252 · El personaje en la API**

```gherkin
Dado el kit de un cliente
Cuando se guarda el personaje con imágenes y documentos de su biblioteca
Entonces responde con la URL de cada imagen y del escenario, el aviso de stock y la ficha por aprobar, y queda en la auditoría
Y una imagen de otro cliente o un SVG, sin titular o sin consentimiento responde 422 PERSONAJE_NO_VALIDO
Y sin kit 404 SIN_KIT, una versión vieja 409, el productor 403 y otra organización 404
Y con null se quita
```

**CP-253 · El personaje en el kit (web)**

```gherkin
Dado el kit en la web
Cuando se agrega el personaje, se suben sus imágenes y su escenario y se elige la vista de cada una
Entonces sin titular, o basado en una persona real sin consentimiento, no deja guardar
Y la licencia de stock avisa
Y al guardar dice que la ficha queda por aprobar, y se puede quitar
Y el productor lo ve sin poder agregarlo, con teclado y sin problemas de accesibilidad (axe)
```

Pruebas: `packages/schema/test/personaje-kit.test.ts`, `apps/api/test/personaje-cliente.e2e.test.ts` (PostgreSQL) y `apps/web/e2e/personaje-cliente.spec.ts` (Playwright).

### HU-2013 · Ficha del personaje (ADR-025)

**CP-254 · Las tomas de la ficha**

```gherkin
Dado el personaje del cliente con sus rasgos, sus imágenes y su escenario
Entonces la ficha son 4 tomas de Nano Banana Pro a 2K: frente y perfil en 3:4, plano medio y escenario en 16:9
Y cada prompt lleva los rasgos fijos y pide no escribir texto ni logos
Y la imagen del escenario va solo en el plano medio y en su escenario
Y el personaje solo se puede usar con la ficha aprobada
```

**CP-255 · La generación en el worker**

```gherkin
Dada una ficha en GENERANDO
Cuando el worker la procesa
Entonces envía cada toma a fal con las imágenes por URL firmada, una sola vez
Y al completar las 4, cada imagen queda como recurso del cliente con proveedor, modelo, licencia y prompt, y la ficha pasa a PROPUESTA
Y si fal rechaza una toma, esa toma y la ficha quedan en ERROR con el motivo
```

**CP-256 · La ficha en la API**

```gherkin
Dado el kit de un cliente
Cuando no tiene personaje, generar responde 409 SIN_PERSONAJE (y sin kit, 404 SIN_KIT)
Cuando se genera, responde 202 con las 4 tomas en GENERANDO y la encola; otra a la vez responde 409 FICHA_EN_CURSO
Y solo una ficha PROPUESTA se aprueba (si no, 409 FICHA_NO_PROPUESTA); al aprobarla, el kit queda con la ficha aprobada
Y aprobar otra reemplaza la anterior, y guardar el personaje reemplaza todas y lo deja sin aprobar
Y el productor no genera, diseño gráfico no aprueba y otra organización recibe 404; generar y aprobar quedan en la auditoría
```

**CP-257 · La ficha en el kit (web)**

```gherkin
Dado el personaje del cliente guardado
Cuando se pulsa «Generar ficha (US$ 0.60)»
Entonces se ven las 4 tomas generándose y luego sus imágenes, sin recargar
Y «Aprobar ficha» la deja aprobada y el personaje pasa a «Ficha aprobada»
Y diseño gráfico genera pero no aprueba; con teclado y sin problemas de accesibilidad (axe)
```

Pruebas: `packages/schema/test/ficha-personaje.test.ts`, `apps/worker/test/ficha-personaje.test.ts` y `apps/api/test/ficha-personaje.e2e.test.ts` (PostgreSQL), y `apps/web/e2e/personaje-cliente.spec.ts` (Playwright).

### HU-2014 · Ilustraciones con el personaje (ADR-025)

**CP-258 · El prompt con el personaje**

```gherkin
Dado el prompt base de Nano Banana Pro
Cuando lleva al personaje con su escenario
Entonces pide la misma persona de las referencias, agrega sus rasgos y pide el mismo escenario
Y pide sin texto ni logos, con la credencial en blanco y el personaje como única persona
Y al rehacer, pide conservar al personaje
Y sin personaje, el prompt sigue igual que antes (sin personas)
```

**CP-259 · La etapa Ilustraciones con el personaje**

```gherkin
Dado el kit con el personaje del cliente y su ficha aprobada, y Nano Banana Pro
Cuando corre la etapa Ilustraciones
Entonces IA-11 v3 recibe al personaje con sus rasgos
Y las escenas que marca llevan como referencias la ficha de frente, la ficha en su escenario y el escenario del kit
Y su recurso guarda que lleva al personaje y sus referencias; rehacerla lo conserva
Y las demás imágenes siguen sin personas y solo con el estilo
Y sin la ficha aprobada ninguna lleva al personaje; con Recraft avisa que va sin él
```

Pruebas: `packages/schema/test/ilustraciones-personaje.test.ts` y `apps/worker/test/personaje-ilustraciones.test.ts` (PostgreSQL).

### HU-2015 · Avatar hablado (ADR-025)

**CP-260 · Modelo, costo y posproceso del clip**

```gherkin
Dado el nivel de calidad del cliente
Cuando se arma el pedido a Kling AI Avatar v2
Entonces el nivel estándar usa Standard y los niveles alto y máximo usan Pro
Y el costo estimado es la duración por la tarifa por segundo del modelo
Y el posproceso pide 720p, la narración original a -16 LUFS, tope de bitrate y +faststart
```

**CP-261 · El clip en el reproductor**

```gherkin
Dado una pantalla con un clip hablado que trae su narración
Cuando el alumno la abre
Entonces el video muestra su póster y la pista de subtítulos del idioma activa, y no se reproduce solo
Y la pantalla no ofrece «Escuchar» aparte; sin la narración incluida, sí
```

**CP-262 · El worker hace el clip**

```gherkin
Dado el kit con la ficha del personaje aprobada y la narración de una pantalla
Cuando Kling Pro entrega el video
Entonces el clip queda en 720p con la narración original, pesa menos de 100 KB por segundo y tiene el índice al principio
Y entra a la pantalla como bloque video con póster y subtítulos, y su costo es el de los segundos reales
Y si Pro falla, se pide una vez a Standard y el clip queda marcado como respaldo
```

**CP-263 · La API de clips**

```gherkin
Dado un curso con narraciones listas
Cuando se pide un clip
Entonces sin la ficha aprobada responde 409 SIN_FICHA_APROBADA
Y una pantalla sin narración responde 422 SIN_NARRACION
Y un clip de más de 30 s sin confirmar responde 409 CONFIRMAR_COSTO
Y un segundo pedido de la misma pantalla mientras se hace responde 409 CLIP_EN_CURSO
Y el revisor del cliente no puede pedirlo (403)
```

**CP-264 · La tarjeta «Clips hablados del personaje»**

```gherkin
Dado el diseñador en «Personaje y voz»
Cuando elige una pantalla
Entonces ve la duración, el modelo y el costo antes de pedir
Y un clip de más de 30 s solo se pide tras marcar «Confirmo el costo»
Y el clip pedido pasa de «Haciéndose» a «Listo» con su video y su póster
Y sin la ficha aprobada la tarjeta lo explica y no deja pedir
Y no hay violaciones de axe WCAG 2.2 A/AA
```

Pruebas: `packages/schema/test/avatar-hablado.test.ts`, `packages/player/test/clip-avatar.test.ts`, `apps/worker/test/avatar-hablado.test.ts` (PostgreSQL y ffmpeg), `apps/api/test/clip-avatar.e2e.test.ts` y `apps/web/e2e/clips-avatar.spec.ts`.

### HU-2016 · Voz diseñada (ADR-025)

**CP-265 · El pedido de la voz diseñada**

```gherkin
Dado una descripción, una frase de muestra y un nombre
Cuando se arma el pedido al diseñador de voces
Entonces se validan los largos de ElevenLabs (nombre de 2 a 60, descripción de 20 a 1.000 y muestra de 100 a 1.000)
Y la entrada lleva la descripción, la muestra sin texto automático, el nombre y la semilla si la hay
Y el costo suma el diseño de la muestra y la frase de prueba en Eleven v4
Y de la salida se toma la voz guardada, la semilla y la primera vista previa
```

**CP-266 · El worker diseña y prueba la voz**

```gherkin
Dado una voz pedida
Cuando el diseñador la entrega con su voz guardada
Entonces la muestra queda como audio del cliente y la voz se prueba con una frase en Eleven v4
Y si la prueba sale, la voz queda LISTA con la frase como audio del cliente
Y si Eleven v4 la rechaza, o fal no devuelve la voz guardada, queda en ERROR con el motivo
Y no se envía dos veces
```

**CP-267 · La API de voces diseñadas**

```gherkin
Dado un cliente con kit
Cuando se diseña una voz
Entonces se encola y no deja otra en paralelo (409 VOZ_EN_CURSO); con datos fuera de rango responde 422 VOZ_NO_VALIDA
Y una voz que no pasó la prueba no se usa (409 VOZ_NO_LISTA)
Y usarla la pone como voz principal Eleven v4 del idioma, con respaldo y último recurso, y sube la versión del kit
Y producción solo la ve; otra organización recibe 404
```

**CP-268 · La tarjeta «Voces diseñadas» del kit**

```gherkin
Dado el diseñador gráfico en el kit del cliente
Cuando escribe el nombre y pulsa «Diseñar la voz» con la descripción sugerida
Entonces ve el costo en el botón y la voz pasa de «Diseñándose» a «Probando en Eleven v4» y a «Lista»
Y escucha la muestra y la prueba, y con «Usar como voz principal en español» la voz del kit queda con Eleven v4
Y si Eleven v4 la rechaza, la voz muestra el motivo y no se puede usar
Y no hay violaciones de axe WCAG 2.2 A/AA
```

Pruebas: `packages/schema/test/voz-disenada.test.ts`, `apps/worker/test/voz-disenada.test.ts` (PostgreSQL), `apps/api/test/voz-disenada.e2e.test.ts` y `apps/web/e2e/voces-disenadas.spec.ts`.

### HU-2017 · Lista de control del paquete

**CP-269 · Respuestas de la evaluación en cmi.interactions**

```gherkin
Dado un curso con actividades sumativas exportado en SCORM 1.2
Cuando el alumno termina un intento de una de ellas
Entonces el paquete escribe cmi.interactions.n con el id de la pantalla, el tipo de SCORM 1.2, peso 1 y el resultado
Y el resultado es correct, wrong o el puntaje
Y n sigue a las que el LMS ya tenía (cmi.interactions._count), y cada intento se reporta una sola vez
Y las formativas y las actividades sin terminar no se reportan; en LOTO el reto final (INT-05) es «choice»
```

**CP-270 · La lista de control en la validación**

```gherkin
Dado el curso LOTO con sus recursos
Cuando se valida para SCORM 1.2
Entonces los 9 puntos de la lista de control quedan en orden y la validación no suma errores
Y sin evaluación sumativa, con suspend_data largo, medios pesados, restos de otro curso del cliente, una tipografía fuera del catálogo o audio y video sin subtítulos, cada punto falla con su arreglo
Y en HTML la nota, las respuestas y suspend_data no aplican
```

**CP-271 · La lista de control en Entrega**

```gherkin
Dado el diseñador en Entrega
Cuando la validación trae la lista de control
Entonces con LOTO ve «Los 9 puntos están en orden.»
Y con puntos que fallan ve cuántos hay por arreglar y, en cada uno, «Cómo arreglarlo»
Y puede exportar igual
Y no hay violaciones de axe WCAG 2.2 A/AA
```

**CP-272 · La API busca restos de otros cursos del cliente**

```gherkin
Dado un cliente con otro proyecto llamado «Trabajo en altura»
Cuando se valida un curso cuyo texto lo menciona
Entonces validar responde 200, sin errores, con la lista de control
Y el punto «Sin restos de otros cursos del cliente» falla con ese título y su arreglo
Y el curso que no lo menciona queda en orden
```

Pruebas: `packages/player/test/interacciones.test.ts`, `packages/exporters/test/lista-control.test.ts`, `apps/web/e2e/lista-control.spec.ts` y `apps/api/test/exportaciones.e2e.test.ts` (CP-272).

### HU-2018 · Importar curso anterior de Storyline

**CP-273 · El paquete de Storyline se lee sin ejecutarlo**

```gherkin
Dado un .zip publicado con Storyline 3 (html5/data/js/data.js y un archivo de datos por diapositiva)
Cuando el worker lo lee
Entonces deja una página por diapositiva, en el orden de las escenas, con «Escena · Título», sus textos sin HTML y los medios que usa
Y el JavaScript del paquete nunca se ejecuta: el código puesto antes de los datos no corre ni aparece como texto
Y la publicación dentro de una carpeta también se lee
Y un ZIP que no es de Storyline, un archivo que no es ZIP o uno que pasa los topes se rechazan con su motivo
```

**CP-274 · La API acepta el curso de Storyline como material**

```gherkin
Dado un .zip del proyecto subido por el productor
Cuando lo agrega como material
Entonces queda de tipo STORYLINE, pendiente, y se encola EXTRAER_TEXTO en la cola media
Y al terminar devuelve sus páginas con los medios
```

**CP-275 · El worker deja el material listo o en error**

```gherkin
Dado un material STORYLINE
Cuando el worker extrae el texto
Entonces queda listo con una página por diapositiva y sus medios
Y un ZIP que no es de Storyline queda en error con «El ZIP no es una publicación de Storyline: falta html5/data/js/data.js»
```

**CP-276 · El curso de Storyline en Material del cliente**

```gherkin
Dado el diseñador en el proyecto
Cuando sube el .zip de un curso de Storyline (también si el navegador lo informa como application/x-zip-compressed)
Entonces ve «Storyline» y «3 diapositivas · 3 medios»
Y en «Ver texto» cada diapositiva muestra su texto y la lista de sus medios
Y un ZIP que no es de Storyline muestra el motivo del error
```

Pruebas: `apps/worker/test/storyline.test.ts`, `apps/worker/test/material.test.ts` (CP-275), `apps/api/test/materiales.e2e.test.ts` (CP-274) y `apps/web/e2e/storyline.spec.ts`.

**CP-277 · El personaje guardado se ve con los colores del kit (SUP-432)**

```gherkin
Dado un kit con primario, secundario y acento propios
Cuando el diseñador usa un personaje armado con piezas o uno base del catálogo
Entonces la ficha «Personaje» lo muestra con los colores del kit, igual que la vista previa del editor
Y no aparecen los colores marcadores #0000FE, #00FE00 ni #FE0000
Y un SVG subido por el cliente se muestra desde su archivo
```

Pruebas: `apps/web/src/vistas/personaje-kit.test.ts` y `apps/web/e2e/personaje-ia.spec.ts`.

**CP-278 · El modelo retirado de Gemini se cambia por su reemplazo (SUP-433)**

```gherkin
Dada una conexión de texto guardada con Gemini y el modelo gemini-4-argon (o GEMINI_MODEL_TEXTO=gemini-4-argon)
Cuando el worker ejecuta una tarea o el equipo abre Conexiones IA
Entonces se usa y se muestra gemini-4-carbon, sin volver a elegirlo
Y guardar otro cambio de la conexión no falla por el modelo retirado
```

Pruebas: `packages/ai/test/gemini.test.ts`, `apps/worker/test/conexiones.test.ts` y `apps/api/test/conexiones.e2e.test.ts`.

**CP-279 · Quitar un material subido por error (SUP-434)**

```gherkin
Dado un proyecto con un PDF que no corresponde
Cuando el productor pulsa «Quitar» en su fila y confirma con «Sí, quitar»
Entonces el material deja de aparecer y queda auditado como MATERIAL_QUITADO
Y si una generación activa todavía lee el material responde 409 MATERIAL_EN_USO
Y el diseñador gráfico no puede quitarlo (403)
Y si el worker recibe un material ya quitado, lo deja de lado sin error
```

Pruebas: `apps/api/test/materiales.e2e.test.ts`, `apps/worker/test/material.test.ts` y `apps/web/e2e/material-quitar.spec.ts`.

**CP-280 · La generación no se queda en espera tras aprobar la muestra (SUP-435)**

```gherkin
Dada una generación con otra etapa ya aprobada y la muestra de ilustraciones en revisión
Cuando el equipo aprueba la muestra
Entonces se encola un trabajo con un id nuevo, distinto del anterior
Y si una generación lleva más de 2 minutos en espera sin etapa trabajando, la pantalla avisa que se cancele y se continúe
```

Pruebas: `apps/api/test/generaciones.e2e.test.ts` (HU-1805), `apps/web/src/vistas/progreso.test.ts` y `apps/web/e2e/generacion.spec.ts`.

**CP-281 · La subida y la lectura del material muestran su avance (SUP-434)**

```gherkin
Dado el productor en el proyecto
Cuando sube dos archivos
Entonces ve cuál se sube, cuál de cuántos y el porcentaje, luego «Verificando…» y «Agregando al proyecto…», con su barra
Y cada material en lectura muestra una barra
Y un material que lleva más de 2 minutos en cola muestra qué hacer
```

Pruebas: `apps/web/src/vistas/progreso.test.ts` y `apps/web/e2e/material-quitar.spec.ts`.

**CP-282 · Marcar todo como revisado en Idiomas (SUP-436)**

```gherkin
Dado un curso con 6 textos traducidos por la IA, 1 en Desborde y el resto Pendientes
Cuando el productor pulsa «Marcar todo como revisado»
Entonces un mensaje pregunta si está seguro y dice cuántos se marcan, el desborde que queda aparte y lo que falta traducir
Y con «Cancelar» no cambia nada
Y con «Sí, marcar 6 como revisados» los 6 quedan Revisados, el Desborde sigue en Desborde y los Pendientes no cambian
Y un texto Traducido por IA sin inglés en el curso no se marca
Y el revisor del cliente no puede hacerlo (403)
```

Pruebas: `apps/api/test/traducciones.e2e.test.ts` y `apps/web/e2e/idiomas.spec.ts`.

**CP-283 · «Generar voz en inglés» se habilita sin recargar (SUP-437)**

```gherkin
Dado un curso sin inglés en Idiomas
Cuando termina «✦ Traducir pendientes»
Entonces «✦ Generar voz en inglés» se habilita sin recargar la página
```

Pruebas: `apps/web/e2e/idiomas.spec.ts`.

**CP-284 · El clip hablado reemplaza al personaje del kit en su pantalla (SUP-438)**

```gherkin
Dada una pantalla con el personaje del kit y el clip hablado del personaje del cliente
Cuando el alumno la abre
Entonces ve el clip y no el personaje dibujado del kit
Y sin el clip, el personaje del kit sí aparece
```

Pruebas: `packages/player/test/clip-avatar.test.ts`.
**CP-285 · El kit de marca por secciones con índice lateral (SUP-439)**

```gherkin
Dado el kit de marca de un cliente
Cuando lo abre el diseñador gráfico
Entonces ve un índice con 7 secciones y solo «Identidad» abierta
Y al tocar «Voces de la narración» en el índice esa sección se abre con el foco en su título
Y una sección se cierra con el teclado desde su título
Y al recargar la página siguen abiertas las mismas secciones
Y «Abrir todo» y «Contraer todo» las abren o cierran todas
```

Pruebas: `apps/web/src/vistas/secciones-kit.test.ts` y `apps/web/e2e/kit-secciones.spec.ts`.

**CP-286 · Quien solo ve el kit abre sus secciones sin poder editarlas (SUP-439)**

```gherkin
Dado el productor en el kit de marca
Cuando abre «Voces de la narración»
Entonces ve sus campos desactivados
```

Pruebas: `apps/web/e2e/kit-secciones.spec.ts`.

**CP-287 · El modo del personaje y su costo (ADR-027)**

```gherkin
Dado un kit sin modo guardado
Entonces usa el narrador animado con el contenido a la izquierda
Y el personaje del cliente en video pide su ficha aprobada
Y su costo es el de Kling por segundo de narración (unos US$ 20 en Standard por 6 minutos)
```

Pruebas: `packages/schema/test/modo-personaje.test.ts`.

**CP-288 · El modo se guarda en el kit y los clips que faltan se piden juntos (ADR-027)**

```gherkin
Dado un cliente con su personaje propio
Cuando elige el personaje del cliente en video sin la ficha aprobada
Entonces la API responde 409 SIN_FICHA_APROBADA
Cuando la ficha está aprobada y lo guarda con el contenido abajo
Entonces el kit lo devuelve y queda en la auditoría
Y en el curso, los clips de las pantallas narradas sin clip se piden con el costo total confirmado
Y sin confirmar responde 409 CONFIRMAR_COSTO con el total; sin pendientes, 422 SIN_PENDIENTES
```

Pruebas: `apps/api/test/clip-avatar.e2e.test.ts`.

**CP-289 · El clip a pantalla completa con el contenido encima (ADR-027)**

```gherkin
Dado el kit con el personaje del cliente en video y la zona «arriba»
Cuando el alumno abre una pantalla con su clip
Entonces el clip es el fondo y el título va en una capa arriba
Y ninguna pantalla muestra el personaje SVG
Y con el narrador animado la pantalla del clip no va a pantalla completa
```

Pruebas: `packages/player/test/clip-avatar.test.ts`.

**CP-290 · Elegir el personaje del cliente en video en el kit (ADR-027)**

```gherkin
Dado el personaje del cliente guardado con la ficha por aprobar
Entonces «Personaje del cliente en video» no se puede elegir y dice por qué
Cuando se aprueba la ficha
Entonces se elige, muestra el costo por minuto y pide la zona del contenido
Y al guardarlo el índice del kit dice «en video» y sigue elegido al recargar
```

Pruebas: `apps/web/e2e/modo-personaje.spec.ts`.

**CP-291 · Hacer los clips de todas las pantallas (ADR-027)**

```gherkin
Dado el kit con el personaje del cliente en video y dos pantallas narradas sin clip
Cuando el productor pulsa «Hacer los clips de todas las pantallas»
Entonces se le pregunta si está seguro con el costo total
Y al confirmarlo se piden los 2 clips y el botón desaparece
```

Pruebas: `apps/web/e2e/modo-personaje.spec.ts`.

**CP-292 · La generación pide los clips al aprobar la voz (ADR-027, API)**

```gherkin
Dado el kit con el personaje del cliente en video, la ficha aprobada y tres pantallas narradas sin clip
Cuando se abre la revisión de «Voz en español»
Entonces trae los 3 clips pendientes, su costo total y el modelo
Y al aprobarla se encolan los 3 clips y la respuesta dice cuántos se pidieron
Y con el narrador animado la revisión no trae clips y la aprobación no pide ninguno
```

Pruebas: `apps/api/test/clip-avatar.e2e.test.ts`.

**CP-293 · Aprobar la voz con los clips a la vista (ADR-027, web)**

```gherkin
Dado el kit con el personaje del cliente en video y dos pantallas narradas sin clip
Cuando la generación llega a la revisión de «Voz en español»
Entonces una nota dice que al aprobar se piden 2 clips y cuánto cuestan
Y el botón dice «Aprobar y hacer 2 clips»
Y al aprobar, la generación avisa que se están haciendo con un enlace a Personaje y voz
Y con el narrador animado la voz se aprueba con «Aprobar y continuar», sin nota
```

Pruebas: `apps/web/e2e/clips-generacion.spec.ts`.

**CP-294 · Ilustraciones sin recuadro de fondo (SUP-442)**

```gherkin
Dada una ilustración con el motivo sobre un fondo liso de un color
Cuando la etapa la convierte al WebP del paquete
Entonces el fondo unido al borde queda transparente y el motivo, incluido su blanco interior, sigue opaco
Y una escena que llena el cuadro, con el borde variado, no cambia
```

Pruebas: `apps/worker/test/nano-banana.test.ts`.

**CP-295 · Reglas de las escenas del kit (ADR-028)**

```gherkin
Dadas hasta 3 escenas con nombre, licencia, zona y lado del narrador
Cuando se validan
Entonces se aceptan si la zona cabe en la imagen y mide al menos 25 % de ancho y alto
Y se rechazan con un mensaje claro una cuarta escena, una zona que se sale o es muy chica, un nombre o licencia vacíos, un identificador o imagen repetidos y un lado no válido
Y la escena de cada pantalla se elige en ciclo por su índice
```

Pruebas: `packages/schema/test/escenas-kit.test.ts`.

**CP-296 · Pantalla sobre la escena en el reproductor (ADR-028)**

```gherkin
Dado un kit con escenas
Cuando el reproductor arma una pantalla sin actividad ni video
Entonces la pantalla muestra la escena, el narrador en el lado elegido si la composición lo incluye y el contenido dentro de la zona
Y una pantalla con actividad o video, o una con clip del personaje del cliente, no lleva escena
```

Pruebas: `packages/player/test/escenas.test.ts`.

**CP-297 · Escenas dentro del paquete (ADR-028)**

```gherkin
Dado un kit con escenas
Cuando se exporta el SCORM
Entonces las imágenes de las escenas van en recursos/ y el curso las referencia sin URL externas
Y una escena sin archivo se informa como recurso faltante
```

Pruebas: `packages/exporters/test/scorm12.test.ts`.

**CP-298 · Configurar las escenas en el kit (ADR-028)**

```gherkin
Dado el kit de un cliente
Cuando subo una escena, elijo la zona y el lado del narrador y guardo
Entonces la sección Escenas de las pantallas muestra la escena con su zona y el resumen dice «1 escena»
Y una zona muy chica muestra el aviso antes de guardar
```

Pruebas: `apps/web/e2e/escenas-kit.spec.ts`.

**CP-299 · Vista previa del kit con escena (ADR-028)**

```gherkin
Dado un kit con una escena en el lado derecho
Cuando abro la vista previa en escritorio
Entonces la pantalla se arma sobre la escena con el contenido dentro de la zona y sin errores de accesibilidad
```

Pruebas: `apps/web/e2e/escenas-kit.spec.ts`.

**CP-300 · Guardar las escenas por la API (ADR-028)**

```gherkin
Dado el kit de un cliente
Cuando se guardan las escenas con la versión vigente
Entonces se guardan, se auditan y el kit las devuelve con la URL firmada de cada imagen
Y una imagen de otro cliente o una zona no válida responde 422, y una versión vieja responde 409
```

Pruebas: `apps/api/test/referencias-estilo.e2e.test.ts`.

**CP-301 · Pedido y prompt de una escena generada con IA (ADR-028)**

```gherkin
Dado un pedido con la descripción, la zona del contenido y el lado del narrador
Cuando se valida y se arma el prompt
Entonces se rechazan una descripción vacía o larga, una zona que se sale o es muy chica y un lado no válido
Y el prompt pide la escena con la técnica, la luz y la paleta del kit, la zona libre, el suelo del narrador y sin personas ni texto
Y con referencias de estilo usa el endpoint de edición, sin ellas el de texto, y a 4K cuesta el doble
```

Pruebas: `packages/schema/test/escenas-ia.test.ts`.

**CP-302 · Envío de la escena a Nano Banana Pro (ADR-028)**

```gherkin
Dada una escena pedida
Cuando el worker la procesa
Entonces la envía una sola vez con las referencias de estilo activas del kit por URL firmada
Y al completar la imagen queda como recurso del cliente con su procedencia y la escena pasa a LISTA
Y si fal la rechaza la escena queda en ERROR con el motivo
```

Pruebas: `apps/worker/test/escenas-ia.test.ts`.

**CP-303 · Generar, listar y descartar escenas por la API (ADR-028)**

```gherkin
Dado el kit de un cliente
Cuando se pide una escena válida
Entonces responde 202, guarda el prompt, encola y audita, con el costo según el nivel de calidad
Y un pedido no válido responde 422, una cuarta escena en curso 409, otro rol 403 y otra organización 404
Y la lista da la URL de la escena lista, y descartarla la saca de la lista
```

Pruebas: `apps/api/test/escenas-ia.e2e.test.ts`.

**CP-304 · Generar una escena con IA y usarla en el kit (ADR-028)**

```gherkin
Dado el kit de un cliente
Cuando describo la escena, elijo la zona y genero con el costo a la vista
Entonces aparece la escena generada y al usarla pasa a las escenas del kit con su zona, su lado y su licencia
Y se guarda, y descartarla la saca de las propuestas, sin errores de accesibilidad
```

Pruebas: `apps/web/e2e/escenas-kit.spec.ts`.

**CP-305 · Reglas de los recursos descargables (SUP-445)**

```gherkin
Dado un curso con documentos descargables
Cuando se valida
Entonces cada descargable debe ser un PDF del curso, sin repetir id ni documento, hasta 10, con su título
```

Pruebas: `packages/schema/test/descargables.test.ts`.

**CP-306 · Botón «Recursos» en el reproductor (SUP-445)**

```gherkin
Dado un curso con «recursos» en los elementos visibles y PDF descargables
Cuando el participante pulsa «Recursos»
Entonces ve un diálogo con un enlace de descarga por PDF, con su título en el idioma del curso, y la ayuda lo menciona
Y sin «recursos» encendido o sin PDF con archivo no hay botón
```

Pruebas: `packages/player/test/descargables.test.ts`.

**CP-307 · PDF descargables dentro del paquete (SUP-445)**

```gherkin
Dado un curso con un PDF descargable y un documento del cliente
Cuando se exporta el SCORM
Entonces el PDF descargable va en recursos/ y en el manifiesto, y el documento del cliente queda fuera
```

Pruebas: `packages/exporters/test/scorm12.test.ts`.

**CP-308 · Guardar los descargables por la API (SUP-445)**

```gherkin
Dado un curso de un proyecto
Cuando se guardan los descargables con la navegación
Entonces sus PDF entran a los recursos del curso y vuelven con el nombre del archivo
Y material del cliente, una imagen, un PDF de otro proyecto, repetidos o sin título responden 422
Y al quitar uno su PDF sale de los recursos del curso
```

Pruebas: `apps/api/test/navegacion.e2e.test.ts`.

**CP-309 · Subir un PDF descargable en Navegación (SUP-445)**

```gherkin
Dado el diseño instruccional en Navegación
Cuando enciende «Recursos descargables», sube un PDF y escribe su título en cada idioma
Entonces se guarda con la navegación, sin errores de accesibilidad, y quitarlo manda la lista vacía
Y un archivo que no es PDF muestra «Sube un archivo PDF»
```

Pruebas: `apps/web/e2e/navegacion.spec.ts`.

**CP-310 · Plantilla «Historia» del video corto (SUP-446)**

```gherkin
Dado el guion de LOTO propuesto con la plantilla «Historia»
Cuando se valida contra el curso
Entonces pasa sin errores, con los rótulos «El problema», «Lo que pasó» y «Cómo lo resolvió»
Y con solo 2 pantallas o una pantalla sin rótulo se rechaza con la regla que falta
```

Pruebas: `packages/schema/test/video-corto.test.ts`, `apps/api/test/video-corto.e2e.test.ts`.

**CP-311 · Llamado a la acción del guion (SUP-446)**

```gherkin
Dado un guion válido
Cuando se le agrega un llamado a la acción con texto, enlace y posición
Entonces el guion sigue válido y dura 3 s más
Y un texto vacío o de más de 60 caracteres, un enlace de más de 80 o una posición que no existe se rechazan (422 al exportar)
```

Pruebas: `packages/schema/test/video-corto.test.ts`, `apps/api/test/video-corto.e2e.test.ts`.

**CP-312 · Tarjeta del llamado en el video (SUP-446)**

```gherkin
Dado un guion con 3 pantallas y un llamado a la acción
Cuando se arma el plan del video corto
Entonces la tarjeta del llamado va después del gancho (inicio), después de la primera pantalla (medio) o después del cierre (final)
Y dura 3 s, sin audio, con el enlace como pie
```

Pruebas: `packages/exporters/test/video-corto.test.ts`.

**CP-313 · Revisar y exportar la historia con su llamado (SUP-446)**

```gherkin
Dado el equipo en Entrega, en «Video corto para redes»
Cuando elige «Historia», propone el guion y agrega un llamado a la acción en medio del video
Entonces el aviso pide el texto mientras falta, la duración sube 3 s y no hay errores de accesibilidad
Y la exportación lleva la plantilla y el llamado
```

Pruebas: `apps/web/e2e/video-corto.spec.ts`.

**CP-314 · Narración de historia, duración y costo de la voz nueva (SUP-447)**

```gherkin
Dado el guion «Historia» de LOTO con la narración de cada pantalla (IA-24 v4)
Cuando se elige la voz nueva
Entonces el guion vale, su duración se estima por el largo de cada narración y su costo por la voz de cada pantalla
Y una pantalla sin narración o con más de 400 caracteres se rechaza con el motivo
```

Pruebas: `packages/schema/test/video-corto.test.ts`.

**CP-315 · El video dice la historia con la voz de cada pantalla (SUP-447)**

```gherkin
Dado un video corto con la voz nueva
Cuando el worker lo exporta
Entonces cada pantalla del guion se dice con su narración y la voz que tiene en el curso, con su boca y sus subtítulos
Y las pantallas fuera del guion conservan su voz, el costo queda en el registro y en el informe
Y sin voz en el entorno la exportación termina en error sin grabar
```

Pruebas: `apps/worker/test/exportar.test.ts`.

**CP-316 · Confirmar el costo de la voz nueva al exportar (SUP-447)**

```gherkin
Dado un guion con la voz nueva
Cuando se exporta sin confirmar el costo o con otro costo
Entonces responde 422 COSTO_SIN_CONFIRMAR con el costo
Y con el costo confirmado se guarda con las narraciones; con la voz del curso no se pide
```

Pruebas: `apps/api/test/video-corto.e2e.test.ts`.

**CP-317 · Elegir la voz nueva y confirmar su costo en Entrega (SUP-447)**

```gherkin
Dado el guion «Historia» propuesto en «Video corto para redes»
Cuando el equipo elige «La historia narrada con voz nueva»
Entonces ve la narración de cada pantalla y el costo por formato y en total, y no puede exportar sin confirmarlo
Y si cambia una narración debe confirmar otra vez; al exportar se envían la voz, las narraciones y el costo confirmado
```

Pruebas: `apps/web/e2e/video-corto.spec.ts`.

**CP-318 · La escena de cada pantalla del video corto (SUP-448)**

```gherkin
Dado un guion con una pantalla que tiene el clip hablado del personaje y otra con una ilustración
Cuando se arma el plan del video corto
Entonces la primera lleva el clip y la segunda la ilustración; sin el archivo del clip o con la voz nueva, no hay clip
Y un clip hablado no saca a la pantalla del video, pero un video que se mira sí
```

Pruebas: `packages/schema/test/video-corto.test.ts`, `packages/exporters/test/video-corto.test.ts`.

**CP-319 · El clip y la ilustración a pantalla completa en el video grabado (SUP-448)**

```gherkin
Dado el video corto de LOTO con un clip en p04 y la ilustración de p05
Cuando se graba con Chromium y ffmpeg
Entonces en p05 se ve la ilustración y en p04 el clip con el rótulo encima y la voz de la pantalla
```

Pruebas: `apps/worker/test/video-corto.test.ts`.

**CP-320 · Ver qué escena lleva cada pantalla (SUP-448)**

```gherkin
Dado el guion propuesto en «Video corto para redes»
Cuando se revisan sus pantallas
Entonces cada una dice si se verá con el clip del personaje, la ilustración en grande o la pantalla del curso
```

Pruebas: `apps/web/e2e/video-corto.spec.ts`.

**CP-321 · La cuadrícula de la sopa de letras (ADR-029)**

```gherkin
Dadas las palabras CANDADO, ENERGÍA, ETIQUETA, BLOQUEO y VERIFICAR
Cuando el reproductor arma la sopa de una pantalla
Entonces cada palabra está en horizontal o vertical, de izquierda a derecha o de arriba abajo, sin tildes y con la Ñ
Y la cuadrícula no pasa de 12 por 12 y sale igual para la misma pantalla, idioma e intento
```

Pruebas: `packages/player/test/sopa.test.ts`.

**CP-322 · Jugar la sopa con dedo, ratón y teclado (ADR-029)**

```gherkin
Dada la sopa de LOTO con cinco palabras, dos con pista
Cuando se elige la primera y la última letra de una palabra, también al revés, o con flechas y Enter
Entonces la palabra se anuncia, se pinta y se marca con ✓, y una elección equivocada se anuncia sin contar
Y «Terminar» muestra las que faltaban y el puntaje es el % de palabras encontradas
```

Pruebas: `packages/player/test/sopa.test.ts`.

**CP-323 · El nombre de pila que da el LMS (ADR-029)**

```gherkin
Dado un LMS que entrega «Quispe Mamani, Ana Lucía» en cmi.core.student_name
Cuando el curso saluda con el nombre
Entonces el paquete lo lee una vez al entrar y saluda a «Ana»
Y nunca lo escribe en el LMS ni en suspend_data; sin la opción, no lo pide
```

Pruebas: `packages/player/test/saludo.test.ts`.

**CP-324 · El saludo en el paquete y fuera del LMS (ADR-029)**

```gherkin
Dado el paquete de LOTO con «Saludar con el nombre»
Cuando se abre en un LMS
Entonces la primera pantalla dice «¡Hola, Ana!» hasta que se cambia de pantalla y el diagnóstico no trae el nombre
Y en el HTML autocontenido, en revisión o con el nombre vacío no hay saludo
```

Pruebas: `packages/player/test/saludo.test.ts`.

**CP-325 · La sopa de letras en el esquema del curso (ADR-029)**

```gherkin
Dado un curso con una sopa de letras
Cuando se valida
Entonces es válida como formativa y no como sumativa
Y se rechazan menos de 3 o más de 8 palabras, espacios, cifras, largos fuera de 3 a 12 y palabras repetidas
```

Pruebas: `packages/schema/test/sopa.test.ts`.

**CP-326 · Cambiar una actividad formativa por una sopa en la API (ADR-029)**

```gherkin
Dado el curso LOTO
Cuando se pide cambiar el verdadero o falso de p26 por una sopa con sus palabras
Entonces queda como INT-10 formativa y la pantalla vuelve a borrador
Y la evaluación con nota de p28 responde 422 SOPA_SOLO_FORMATIVA
```

Pruebas: `apps/api/test/actividad.e2e.test.ts`.

**CP-327 · Guardar «Saludar con el nombre» en la navegación (ADR-029)**

```gherkin
Dado un curso
Cuando se guarda la navegación con saludarConNombre
Entonces vuelve en el GET y un valor que no es sí o no responde 422
```

Pruebas: `apps/api/test/navegacion.e2e.test.ts`.

**CP-328 · Cambiar por una sopa de letras en Revisión (ADR-029)**

```gherkin
Dado el verdadero o falso de p26 en Revisión
Cuando se pulsa «Cambiar por una sopa de letras», se escriben las palabras y se guarda
Entonces una palabra con espacios se avisa antes de guardar y el formulario pasa axe sin violaciones
Y la evaluación con nota no ofrece el cambio
```

Pruebas: `apps/web/e2e/actividad.spec.ts`.

**CP-329 · Encender «Saludar con el nombre» (ADR-029)**

```gherkin
Dada la pantalla Navegación
Cuando se marca «Saludar con el nombre» y se guarda
Entonces se envía saludarConNombre y al volver sigue marcada
```

Pruebas: `apps/web/e2e/navegacion.spec.ts`.

**CP-330 · Saludo y sopa en un LMS (ADR-029)**

```gherkin
Dado el paquete SCORM 1.2 con «Saludar con el nombre» y una sopa de letras en un LMS de prueba
Cuando se abre y se resuelve la sopa solo con el teclado
Entonces la portada dice «¡Hola, Ana!», el nombre no vuelve al LMS en ninguna escritura y axe no encuentra violaciones
Y sin la opción el paquete no pide el nombre
```

Pruebas: `apps/web/e2e/sopa-saludo.spec.ts`.

**CP-331 · Piloto LOTO: el nivel máximo no se detiene por el límite de tokens**

```gherkin
Dado una tarea de texto con esfuerzo «max» cuya primera respuesta se corta por el límite de tokens
Cuando se ejecuta la tarea
Entonces se repite una vez con esfuerzo «high» y la tarea termina; si también se corta, el error llega igual
```

Pruebas: `packages/ai/test/corte-tokens.test.ts`.

**CP-332 · Piloto LOTO: imágenes livianas en el paquete y peso con las escenas del kit**

```gherkin
Dado una escena del kit de 5504 × 3072 en PNG
Cuando se exporta el SCORM 1.2
Entonces va en WebP de 1920 px de ancho, se convierte una sola vez, la verificación cuenta las escenas y, si la conversión falla, va la original con un aviso
```

Pruebas: `apps/worker/test/imagen-paquete.test.ts`, `apps/worker/test/exportar.test.ts`, `packages/exporters/test/validar.test.ts`.

**CP-333 · Piloto LOTO: muestra con Eleven v4, etapas aparte y número de pantallas libre**

```gherkin
Dado un kit con voz Eleven v4, una generación con la voz en inglés y el formulario de Nuevo SCORM
Cuando se pide la muestra, se abre el proyecto y se escribe 12 pantallas
Entonces la muestra responde (sin FAL_KEY dice qué falta), las etapas 9 y 11 llevan a Idiomas y Entrega, las de voz dicen «en inglés» y el proyecto se crea con 12 pantallas
```

Pruebas: `apps/api/test/glosario.e2e.test.ts`, `apps/web/e2e/generacion.spec.ts`, `apps/web/e2e/proyectos.spec.ts`.

**CP-334 · Escenario 16:9: lienzo escalado sin scroll y apilado en el celular (ADR-030)**

```gherkin
Dado un curso con escenas en el kit
Cuando se abre la vista previa en Escritorio
Entonces la pantalla es un lienzo 16:9 escalado entero, nada se desplaza, la letra de la zona queda entre 0,7 y 1,2 y el narrador no tapa la zona
Y en Celular, o con el texto agrandado, la pantalla se apila
```

Pruebas: `packages/player/test/lienzo.test.ts`, `packages/player/test/escenas.test.ts`, `packages/player/test/tiempos.test.ts`, `apps/web/e2e/escenas-kit.spec.ts`, `apps/web/e2e/paneles.spec.ts`.

**CP-335 · Reemplazar imagen en la API**

```gherkin
Dado p05 con su ilustración generada y una imagen subida al proyecto
Cuando se cambia la pantalla con imagenes {p05-imagen: la subida} y luego se deshace
Entonces el bloque apunta a la subida y conserva su texto alternativo, y al deshacer vuelve a la generada y la subida sale de los recursos
Y un texto en lugar de una imagen da 422 BLOQUE_NO_EXISTE, y un audio, 422 RECURSO_NO_VALIDO
```

Pruebas: `apps/api/test/imagenes.e2e.test.ts`.

**CP-336 · «Reemplazar imagen» en el editor**

```gherkin
Dado el editor en p05 con la ilustración elegida
Cuando pulso Reemplazar imagen y subo un PNG
Entonces la imagen nueva queda en el mismo bloque y lugar, el modo reemplazo se cierra, y Deshacer devuelve la anterior
```

Pruebas: `apps/web/e2e/imagenes.spec.ts`, `apps/web/src/vistas/historial.test.ts`.

**CP-337 · «Ir a corregir» desde Control de calidad**

```gherkin
Dada una observación de p05 con la ruta de su ilustración
Cuando pulso Ir a corregir
Entonces se abre el editor en p05 con la ilustración elegida
Y una observación del inglés lleva a Idiomas, y una de alineación, a Alineación
Y en Entrega, «Ir a corregir en p05» del archivo que falta abre el editor en p05 con esa imagen elegida
```

Pruebas: `apps/web/e2e/ir-a-corregir.spec.ts`, `apps/web/src/vistas/ir-a-corregir.test.ts`.

**CP-338 · Editar en un clic desde Revisión y Vista previa**

```gherkin
Dada la lista de Revisión y la Vista previa
Cuando pulso ✎ en una pantalla de la lista, o ✎ Editar esta pantalla en la Vista previa
Entonces se abre el editor en esa pantalla
```

Pruebas: `apps/web/e2e/ir-a-corregir.spec.ts`.

**CP-339 · El título que pide otra actividad avisa**

```gherkin
Dada p15 «Ordena los pasos» con la actividad cambiada a sopa de letras
Cuando corre el control de calidad
Entonces hay un aviso de coherencia «El título pide «ordenar» pero la actividad es «Sopa de letras»…» con la ruta del título
Y un título sin verbo de actividad, o el caso LOTO tal cual, no avisan
```

Pruebas: `packages/schema/test/calidad.test.ts`.

**CP-340 · Barra de pasos del proyecto**

```gherkin
Dado un proyecto generado con pantallas por aprobar
Cuando abro el proyecto
Entonces la barra marca Material y Generar como hechos y Revisar como siguiente paso, y su enlace abre Revisión
```

Pruebas: `apps/web/e2e/pasos-proyecto.spec.ts`, `apps/web/src/vistas/pasos-proyecto.test.ts`.

**CP-341 · Clip recortado: prompt del verde y retrato de 540 × 720**

```gherkin
Dado un clip de Kling de 1920 × 1072 sobre verde
Cuando el posproceso corre con recortado
Entonces el prompt pide el fondo verde liso sin sombras y ffmpeg deja un MP4 de 540 × 720
```

Pruebas: `packages/schema/test/avatar-hablado.test.ts`.

**CP-342 · Toma sobre verde de una ficha aprobada en el worker**

```gherkin
Dada una ficha APROBADA con la toma plano_verde en GENERANDO
Cuando el worker genera la ficha
Entonces envía solo esa toma a Nano Banana Pro en 16:9 con el prompt del verde, la deja LISTA con su recurso y la ficha sigue APROBADA
```

Pruebas: `apps/worker/test/ficha-personaje.test.ts`.

**CP-343 · Clip con la toma sobre verde**

```gherkin
Dado un clip cuya imagen es la toma plano_verde de una ficha
Cuando Kling lo completa
Entonces el video y el póster quedan en 540 × 720 y el bloque de video lleva croma #00b140, y el curso valida
```

Pruebas: `apps/worker/test/avatar-hablado.test.ts`.

**CP-344 · Pedir la toma sobre verde**

```gherkin
Dada la ficha del personaje aprobada
Cuando diseño gráfico pide la toma sobre verde
Entonces responde 202 con la toma plano_verde al final en GENERANDO, la ficha sigue APROBADA y se audita FICHA_TOMA_VERDE_PEDIDA
Y con la toma en curso responde 409 FICHA_EN_CURSO, con una ficha sin aprobar 409 FICHA_NO_APROBADA, producción 403 y otra organización 404
```

Pruebas: `apps/api/test/ficha-personaje.e2e.test.ts`.

**CP-345 · El clip «solo el personaje» usa la toma sobre verde**

```gherkin
Dado el kit en personaje del cliente con fondo recortado
Cuando la ficha aprobada no tiene la toma sobre verde
Entonces la lista de clips no está disponible y pedir un clip responde 409 con dónde generarla
Y con la toma lista, el clip se pide con esa imagen
```

Pruebas: `apps/api/test/clip-avatar.e2e.test.ts`.

**CP-346 · Recorte del verde en el reproductor**

```gherkin
Dado un bloque de video con croma
Cuando se dibuja la pantalla
Entonces va como presentador (en la escena o junto al texto), no a pantalla completa, sin los controles del video y con un botón para escucharlo
Y el verde de la clave y sus sombras quedan transparentes, el personaje opaco y el borde pierde el verde que rebota
```

Pruebas: `packages/player/test/croma.test.ts`.

**CP-347 · Toma sobre verde y fondo del clip en el kit**

```gherkin
Dado el personaje del cliente con la ficha aprobada
Cuando pulso Generar la toma sobre verde (US$ 0.15)
Entonces aparece la imagen sobre verde y el botón pasa a Rehacer
Y al elegir el personaje del cliente en video, Fondo del clip viene en «Solo el personaje, en la escena del kit» y se guarda con fondo recortado
Y «Con su fondo, a pantalla completa» muestra la zona del contenido
```

Pruebas: `apps/web/e2e/modo-personaje.spec.ts`.

**CP-348 · Clip recortado en Chromium**

```gherkin
Dado el reproductor empaquetado con un clip WebM sobre verde en una pantalla con escena
Cuando pulso Escuchar narración
Entonces el personaje queda en la escena del kit, la esquina del lienzo es transparente y el centro opaco, y axe no encuentra fallas
```

Pruebas: `apps/web/e2e/personaje-recortado.spec.ts`.

**CP-349 · Video corto con el clip «solo el personaje»**

```gherkin
Dado un clip sobre verde con croma en una pantalla del guion del video corto
Cuando se arma el video en 9:16
Entonces en esa pantalla no queda verde, el fondo es el color principal del kit y el personaje queda parado abajo
Y una pantalla con ilustración y sin clip se graba compuesta, no con la ilustración sola
Y la página de captura enlaza las tipografías del kit y pone el rótulo arriba, lejos de los subtítulos
```

Pruebas: `apps/worker/test/video-corto.test.ts`, `packages/exporters/test/video-corto.test.ts`, `packages/schema/test/video-corto.test.ts`.

**CP-350 · La actividad se ve y se puede hacer en la escena**

```gherkin
Dado una pantalla con escena cuya zona marcada es chica (42 % × 50 %), con texto, una imagen y una actividad de tarjetas atada al segundo 25 de la narración
Cuando abro la pantalla sin reproducir la narración
Entonces la actividad está a la vista desde el inicio, completa dentro de la zona, y puedo voltear una tarjeta
Y la zona del contenido ocupa al menos el 60 % del ancho y el 80 % del alto del lienzo, sin desplazamiento
Y la imagen va al lado del texto y no mide más de 140 px de alto
```

Pruebas: `packages/player/test/actividad-presente.test.ts`, `packages/player/test/personaje-animado.test.ts`, `apps/web/e2e/personaje-animado.spec.ts`.

**CP-351 · Cuadros y modo del personaje animado**

```gherkin
Dado el personaje del cliente con su descripción
Cuando se arman los pedidos de sus 8 cuadros
Entonces el base se pide de cuerpo entero sobre verde, con las referencias del personaje y «nada cortado»
Y los demás se piden editando el base, cambiando solo la boca, los ojos o la pose
Y cada boca del reconocedor (A–H, X) tiene su cuadro
Y el modo «animado» del kit pide la ficha aprobada y la animación lista; si falta, vale el narrador
```

Pruebas: `packages/schema/test/personaje-animado.test.ts`.

**CP-352 · Personaje animado en el reproductor**

```gherkin
Dado un kit en modo animado con sus cuadros
Cuando se dibuja una pantalla narrada con escena
Entonces el personaje va parado en la escena con un solo cuadro a la vista y el narrador dibujado no aparece
Y con la narración la boca cambia de cuadro según las marcas, y en silencio vuelve al gesto de la pantalla
Y parpadea solo con el cuadro base
Y un clip de video del personaje no se muestra
Y sin los cuadros mínimos sigue el narrador dibujado
```

Pruebas: `packages/player/test/personaje-animado.test.ts`.

**CP-353 · Cuadros del personaje en el paquete**

```gherkin
Dado un kit en modo animado
Cuando se arma el SCORM 1.2
Entonces cada cuadro va en recursos/ y en el manifiesto, los datos llevan personajeAnimado sin URL firmadas, y el cuadro que falta queda entre los faltantes
```

Pruebas: `packages/exporters/test/scorm12.test.ts`.

**CP-354 · Generación y recorte de los cuadros**

```gherkin
Dado una ficha aprobada con los 8 cuadros pendientes
Cuando el worker los genera
Entonces envía primero el base y, con su original sobre verde, los otros 7
Y cada cuadro queda como WebP de 810 × 1080 con transparencia, con su procedencia y el original guardado
Y si el base falla, los demás quedan en error sin pedirse
```

Pruebas: `apps/worker/test/ficha-personaje.test.ts`.

**CP-355 · API de la animación del personaje**

```gherkin
Dado una ficha aprobada
Cuando un diseñador gráfico pide la animación
Entonces se crean los 8 cuadros en GENERANDO, aparte de las tomas de la ficha, y queda en auditoría
Y con el base y dos bocas listos el kit devuelve personajeAnimado y acepta el modo animado; antes responde 409 SIN_ANIMACION
Y soloFallidos rehace solo los cuadros que no quedaron listos
Y una ficha sin aprobar responde 409 FICHA_NO_APROBADA
```

Pruebas: `apps/api/test/ficha-personaje.e2e.test.ts`.

**CP-356 · Generar la animación y elegir el modo en el kit**

```gherkin
Dado el kit con el personaje del cliente y su ficha aprobada
Cuando pulso Generar la animación del personaje (US$ 1.20)
Entonces veo los 8 cuadros y el aviso de animación lista
Y puedo elegir «Personaje del cliente animado» y guardarlo, sin fondo del clip ni zona que elegir
```

Pruebas: `apps/web/e2e/personaje-animado.spec.ts`.

**CP-357 · Personaje animado en Chromium**

```gherkin
Dado el reproductor empaquetado con un kit en modo animado y una escena
Cuando abro una pantalla con actividad
Entonces el personaje ocupa más del 60 % del alto, queda entero dentro del lienzo y el panel del contenido no lo tapa
Y no hay video ni narrador dibujado, y axe no encuentra fallas
```

Pruebas: `apps/web/e2e/personaje-animado.spec.ts`.

**CP-358 · Ritmo de la voz Eleven v4**

```gherkin
Dado una narración con la voz del kit en Eleven v4 a velocidad 0,9
Cuando se sintetiza
Entonces el pedido a fal no lleva speed
Y el audio que se guarda dura un 11 % más que el sintetizado, en MP3 de 44,1 kHz, y sus tiempos por carácter se atrasan en la misma proporción
Y a velocidad 1, con otro proveedor o en modo simulado el audio queda como llegó
```

Pruebas: `packages/ai/test/eleven-v4.test.ts`, `apps/worker/test/audio-ritmo.test.ts` (ffmpeg real) y `apps/worker/test/voz-eleven.test.ts`.

**CP-359 · fal sin llave en modo real**

```gherkin
Dado PROVEEDORES_MODO=real y ninguna FAL_KEY
Cuando una tarea llama a fal
Entonces falla con «falta FAL_KEY» y no se trata como un error temporal
Y con el modo simulado, o con la llave, todo sigue como antes
```

Pruebas: `packages/ai/test/fal/cliente.test.ts`.

**CP-360 · Con qué se dibujó cada ilustración**

```gherkin
Dado un kit sin referencias de estilo activas
Cuando se dibuja la muestra con Nano Banana Pro
Entonces cada imagen guarda el modelo de solo texto y ninguna referencia
Y en la vista cada imagen dice su modelo y cuántas referencias del kit recibió, con el aviso «Solo con texto, sin referencias» donde corresponde
```

Pruebas: `apps/worker/test/nano-banana.test.ts` y `apps/web/e2e/respaldo-imagen.spec.ts`.

**CP-361 · Eleven v4 en Conexiones IA y lo usado en el mes**

```gherkin
Dado una organización que narró este mes con Eleven v4 y con Google
Cuando administración abre Conexiones IA
Entonces Voz ofrece «Eleven v4 (fal.ai)» y dice si existe FAL_KEY, sin mostrarla
Y la fila lista lo usado en el mes por proveedor y modelo, de mayor a menor gasto, y avisa si es distinto del elegido
Y «Probar» con Eleven v4 confirma la llave sin gastar
```

Pruebas: `apps/api/test/conexiones.e2e.test.ts` y `apps/web/e2e/conexiones.spec.ts`.

**CP-362 · El sitio distingue «sin publicar» de «almacén ilegible»**

```gherkin
Dado el sitio público sin ninguna versión publicada
Cuando un visitante abre /s/
Entonces recibe la página 404 con la cabecera X-Sitio-Estado: sin-publicar
Dado que el almacén rechaza la lectura o el bucket no existe
Cuando un visitante abre /s/
Entonces recibe 503 con X-Sitio-Estado: sin-almacen, sin caché y sin la causa en la página
```

Pruebas: `apps/api/test/sitio-publico.casos.ts`.

**CP-363 · Plantilla de variables del VPS**

```gherkin
Dado .env.vps.example
Entonces lista las variables que la API y el worker necesitan en el piloto, con los secretos vacíos
Y cada una existe en el .env.example de la API o del worker
```

Pruebas: `infra/test/vps.test.ts`.

**CP-364 · Cabeceras de seguridad de la API**

```gherkin
Dado la API en marcha
Cuando pido cualquier ruta, también una que no existe
Entonces la respuesta lleva una política de contenido que no carga nada ni se deja enmarcar, X-Frame-Options, nosniff y Referrer-Policy
Y con NODE_ENV=production lleva además HSTS y no publica la documentación generada
Y el sitio público conserva la política de contenido propia de cada página
```

Pruebas: `apps/api/test/app.e2e.test.ts` y `apps/api/test/sitio-publico.casos.ts`.

**CP-365 · Índices de las claves foráneas**

```gherkin
Dado la base con todas las migraciones aplicadas
Entonces Curso, Generacion, Exportacion y MaterialFuente tienen índice por organización, proyecto o curso
```

Pruebas: `packages/db/src/indices.test.ts`.

**CP-366 · Etapas 9 y 11 dentro de la generación**

```gherkin
Dado un proyecto en español e inglés con su curso listo
Cuando se lanza la generación pidiendo el inglés y el paquete
Entonces la etapa 9 traduce los textos pendientes con el glosario y los deja «Traducido por IA»
Y la etapa 11 deja en Entrega el ZIP del SCORM 1.2 de la versión actual del curso
Y con las 11 etapas hechas el proyecto pasa a revisión
Dado que no se pidió ninguna
Entonces las dos quedan aparte y no se traduce ni se exporta nada
Y en un proyecto solo en español la 9 termina sin traducir; en una prueba sin descarga la 11 no arma el paquete
```

Pruebas: `apps/worker/test/etapas-cierre.test.ts`, `apps/worker/test/generar.test.ts` y `apps/api/test/generaciones.e2e.test.ts`.

**CP-367 · Pedir las etapas 9 y 11 al generar**

```gherkin
Dado el proyecto con material leído
Cuando marco «Traducir al inglés» y «Armar el paquete de prueba» y pulso Generar SCORM
Entonces la generación se lanza con esas dos opciones y las etapas 9 y 11 muestran su resultado con un enlace a Idiomas y a Entrega
Y sin marcar nada se lanza como siempre y las dos quedan «Aparte»
Y las casillas se usan con el teclado y axe no encuentra fallas
```

Pruebas: `apps/web/e2e/etapas-a-pedido.spec.ts`.

**CP-368 · Configuración del arranque compilado (SUP-462)**

```gherkin
Dado el repositorio
Cuando reviso los paquetes que cargan la API y el worker
Entonces todos están en la lista de `pnpm compilar` y ofrecen `dist/` con la condición `aptio-compilado` y `src/` por defecto
Y `start:prod`, las imágenes de la API y del worker y PM2 arrancan `dist/` con Node, sin `@swc-node/register` ni `tsx`
Y el arranque revisa que el compilado esté al día sin cargar el compilador
```

Pruebas: `infra/test/compilado.test.ts`.

**CP-369 · La API y el worker cargan enteros desde el compilado (SUP-462)**

```gherkin
Dado el repositorio recién compilado con `pnpm compilar`
Cuando corro `pnpm compilado:comprobar`
Entonces la API y los módulos de generación y exportación del worker cargan con el TypeScript nativo de Node apagado y sin leer ningún archivo `.ts` del repositorio
Y desde el compilado se leen los casos simulados y los prompts, el curso LOTO valida contra el esquema y el reproductor se empaqueta
```

Pruebas: paso «Compilado de producción» del CI y la comprobación dentro de las imágenes de la API y del worker (`scripts/comprobar-compilado.mjs`).

**CP-370 · El clip hablado sigue a la narración (ADR-033)**

```gherkin
Dada una pantalla con un clip hablado y su narración en el idioma
Cuando se muestra
Entonces el clip va mudo, sin controles ni subtítulos propios, y la pantalla ofrece «Escuchar narración»
Y al sonar la narración el clip arranca en el mismo segundo, y al pausarla se pausa
Y sin audio de narración en el idioma el clip conserva sus controles y su sonido
```

Pruebas: `packages/player/test/clip-avatar.test.ts`.

**CP-371 · El personaje hablado arranca al llegar a la pantalla (ADR-033)**

```gherkin
Dado el curso con el personaje del cliente en video, recortado en la escena
Cuando el alumno pulsa Siguiente y llega a una pantalla con personaje hablado
Entonces la narración arranca sola, el personaje se mueve recortado y no tiene botón propio
Y «Pausar narración» detiene la narración y al personaje
Y axe no encuentra fallas
```

Pruebas: `apps/web/e2e/personaje-recortado.spec.ts`.

**CP-372 · El clip queda desactualizado al cambiar el texto o la voz (ADR-033)**

```gherkin
Dado un clip listo de la pantalla p01, hecho con el audio de su narración
Cuando la narración queda por regenerar
Entonces la lista de clips lo marca desactualizado con el motivo «texto»
Y cuando la voz se genera de nuevo el motivo es «voz» y p01 vuelve a estar entre las pendientes, con su costo
Y con el clip nuevo haciéndose o listo deja de avisar
```

Pruebas: `apps/api/test/clip-avatar.e2e.test.ts`.

**CP-373 · Aviso de volver a generar el personaje (ADR-033)**

```gherkin
Dado un curso con dos clips que ya no corresponden a su pantalla
Cuando abro Personaje y voz
Entonces una alerta dice de qué pantallas hay que volver a generar el personaje y qué hacer en cada una
Y los dos clips dicen «Desactualizado»
Y al pedir el clip nuevo de la pantalla con su voz lista, esa pantalla deja de avisar
Y axe no encuentra fallas
```

Pruebas: `apps/web/e2e/clips-desactualizados.spec.ts`.

**CP-374 · La IA propone la información adicional si se pide (ADR-033)**

```gherkin
Dada una generación lanzada con «Agregar información del material que no va en pantalla»
Cuando corre la etapa de storyboard y guion
Entonces el pedido a la IA dice que sí la quiere y el guion guarda por pantalla lo que el personaje dice además, con sus páginas en el origen
Y el curso armado narra la narración y después la información adicional
Y sin pedirla, el guion no la guarda aunque la IA la traiga
```

Pruebas: `apps/worker/test/guion.test.ts`, `apps/worker/test/pantallas.test.ts` y `apps/api/test/generaciones.e2e.test.ts`.

**CP-375 · El equipo ajusta la información adicional en la revisión del guion (ADR-033)**

```gherkin
Dado el guion de una pantalla en revisión
Cuando escribo o corrijo su información adicional
Entonces queda guardada, el origen se marca como revisado y pasa a ser parte de lo que dice el personaje
Y si supera 40 palabras queda con advertencia
Y si la dejo vacía, se quita
```

Pruebas: `packages/schema/test/edicion-etapa.test.ts`.

**CP-376 · Pedir y ver la información adicional (ADR-033)**

```gherkin
Dado el proyecto con material leído
Cuando marco «Agregar información del material que no va en pantalla» y pulso Generar SCORM
Entonces la generación se lanza con esa opción y el guion muestra «Además dice» en las pantallas que la tienen, con su conteo de palabras
Y sin marcarla se lanza como siempre y el guion no la muestra
Y la casilla se usa con el teclado y axe no encuentra fallas
```

Pruebas: `apps/web/e2e/informacion-adicional.spec.ts`.

**CP-377 · La generación trae el paso «Personaje hablado» (ADR-033)**

```gherkin
Dado un curso con el kit en «personaje del cliente en video», tres pantallas con la voz lista y el clip de una hecho con la voz vigente
Cuando consulto la generación
Entonces trae personajeHablado con 3 pantallas, 1 lista, 2 pendientes y el costo de las pendientes
Y con un clip haciéndose, otro con error y el texto de la primera cambiado, cuenta 1 en curso, 1 con error y 1 por volver a generar
Y con el narrador animado la generación no trae el paso
```

Pruebas: `apps/api/test/clip-avatar.e2e.test.ts`.

**CP-378 · «Personaje hablado» se ve como paso de la generación (ADR-033)**

```gherkin
Dado el proyecto con el personaje del cliente en video y la generación en la revisión de la voz en español
Entonces el paso «Personaje hablado» está justo después de «Voz en español», dice «Por generar» y cuántas pantallas faltan con su costo
Cuando apruebo la voz con «Aprobar y hacer 2 clips»
Entonces el paso dice «Trabajando…» y «2 clips haciéndose», y «Ver los clips» lleva a Personaje y voz
Y con el narrador animado el paso no aparece
Y axe no encuentra fallas en el paso
```

Pruebas: `apps/web/e2e/clips-generacion.spec.ts`.

**CP-379 · El clip recortado muestra al personaje entero (SUP-467)**

```gherkin
Dada una toma sobre verde con el personaje al centro y su cola fuera del retrato centrado
Cuando se mide la caja del personaje y se posprocesa el clip
Entonces la caja encierra el cuerpo y la cola, y el clip de 540 × 720 conserva la cola, apoyado abajo y con verde alrededor
Y un punto suelto no agranda la caja, y sin verde o sin personaje no se recorta nada
```

Pruebas: `packages/schema/test/avatar-hablado.test.ts`, `apps/worker/test/avatar-hablado.test.ts`.

**CP-380 · El clip hablado no bloquea «Siguiente» (SUP-467)**

```gherkin
Dada una pantalla obligatoria con el clip hablado del personaje y sin actividad
Cuando el participante quiere avanzar
Entonces no hay motivo de bloqueo ni el texto «Mira el video y responde sus preguntas para continuar»
Y una pantalla obligatoria con un video de contenido sigue pidiendo verlo
```

Pruebas: `packages/player/test/clip-avatar.test.ts`.

**CP-381 · La boca del clip sigue a la voz (SUP-467)**

```gherkin
Dado el clip hablado sonando con la narración
Cuando el clip va 0,1 s atrás o adelante de la voz
Entonces el clip acelera o frena un poco, sin salto, y vuelve al ritmo normal al igualarse
Y con más de 0,3 s de desfase salta al segundo de la narración
```

Pruebas: `packages/player/test/clip-avatar.test.ts`.

**CP-382 · El costo de los clips del personaje hablado se registra y se ve (SUP-468)**
- Dado un clip del personaje del cliente que termina.
- Entonces queda un trabajo de IA del proyecto (tarea `HU-2015`, tipo `AVATAR`, proveedor fal) con el costo del clip.
- Y Empresa › Operación muestra la fila «Personaje hablado (por clip)» con cuántos clips terminaron, cuánto tardan y cuánto cuestan.
- Pruebas: `apps/worker/test/avatar-hablado.test.ts`, `packages/schema/test/operacion.test.ts`, `apps/api/test/operacion.e2e.test.ts`, `apps/web/e2e/operacion.spec.ts`.

**CP-383 · El límite mensual de «Personaje hablado» frena los clips antes de gastar (SUP-468)**
- Dado un límite mensual en la tarea «Personaje hablado» de Conexiones IA y un gasto del mes cercano a él.
- Cuando se pide un clip, o todos los que faltan, y el total pasaría el límite.
- Entonces la API responde 422 `LIMITE_GASTO` con el límite, lo comprometido y el costo, y no se crea ningún clip.
- Y al subir el límite el clip se pide; el clip en curso cuenta contra el límite del siguiente.
- Prueba: `apps/api/test/clip-avatar.e2e.test.ts`.

**CP-384 · El participante escribe su nombre en la pantalla de entrada (SUP-469)**
- Dado un curso con «Pedir el nombre al participante».
- Cuando se abre fuera de la revisión, en el LMS o en el HTML.
- Entonces la pantalla de entrada muestra «Ingresa tu nombre»; al escribirlo saluda («¡Hola, Rosa!») y al volver lo recuerda sin preguntar; «Cambiar nombre» lo corrige.
- Y si el curso saluda con el nombre del LMS y el LMS lo da, no se pregunta.
- Pruebas: `packages/player/test/saludo.test.ts`, `apps/api/test/navegacion.e2e.test.ts`, `apps/web/e2e/navegacion.spec.ts`.

**CP-385 · El nombre escrito se reutiliza y no sale del navegador (SUP-469)**
- Dado un texto de pantalla con la marca `{nombre}`.
- Entonces con nombre se lee «Bienvenida, Rosa.» y sin nombre «Bienvenida.».
- Y el nombre no se escribe en ningún elemento del LMS; un nombre con etiquetas se muestra como texto.
- Prueba: `packages/player/test/saludo.test.ts`.

**CP-386 · La ilustración marcada como fondo llena la pantalla (SUP-470)**
- Dado un bloque de imagen con `comoFondo` en una pantalla sin actividad ni video.
- Entonces la imagen llega a los bordes del lienzo, el texto va en la franja izquierda y la imagen no se repite en una tarjeta.
- Y si informa, conserva su descripción; con actividad, sin la marca o sin el archivo, va como siempre.
- Prueba: `packages/player/test/ilustracion-fondo.test.ts`.

**CP-387 · La etapa de ilustraciones marca el fondo según el kit (SUP-470)**
- Dado un kit con «Fondo libre para el texto» y Nano Banana.
- Entonces las ilustraciones principales quedan con `comoFondo` y el curso valida; sin ese campo, ninguna.
- Prueba: `apps/worker/test/ilustraciones.test.ts`.

**CP-388 · El kit listo pasa las reglas del kit (SUP-471)**
- Dado el kit listo de calidad alta con personaje propio.
- Entonces pasa las mismas reglas que la API aplica al guardar: paleta con contraste AA, tipografías del catálogo, dirección de arte, personaje del cliente y escenas.
- Y pide el nivel de calidad alto, el personaje del cliente recortado y el fondo libre para el texto; el personaje nace con la ficha sin aprobar.
- Prueba: `packages/schema/test/kit-listo.test.ts`.

**CP-389 · `pnpm kit:listo` carga el cliente con su kit y sus imágenes (SUP-471)**
- Dada una base migrada y el almacén configurado.
- Cuando se corre el comando en una organización.
- Entonces quedan el cliente, sus cuatro imágenes en la biblioteca (con su tamaño y su huella) y el kit completo, sin ficha ni trabajos de IA.
- Y una segunda corrida no toca nada; con varias organizaciones y sin elegir, o si falta una imagen, se detiene sin escribir nada.
- Prueba: `packages/db/src/kit-listo.test.ts`.

**CP-390 · El kit listo sirve tal cual en la API (SUP-471)**
- Dado el kit cargado por el comando.
- Entonces la API lo lee completo y sus imágenes se descargan del almacén.
- Y acepta generar la ficha del personaje con sus rasgos; aprobada, el kit queda en el modo «personaje del cliente» recortado.
- Prueba: `apps/api/test/kit-listo.e2e.test.ts`.

**CP-391 · Un rechazo de fal dice qué pasó y qué revisar (SUP-472)**
- Dado que fal responde 401 o 403 al enviar una petición.
- Entonces el motivo que queda en la toma, el clip o la imagen dice que fal rechazó la petición, con el detalle de fal, y pide revisar el saldo, el bloqueo de la cuenta y la llave.
- Y los demás errores conservan su mensaje, con el detalle de fal si lo hay; la clasificación del error no cambia.
- Prueba: `packages/ai/test/fal/cliente.test.ts`.

**CP-392 · Completar un kit para generar sin fal (SUP-474)**
- Dado un kit sin narradora, sin referencias de estilo, con Nano Banana Pro, voz Eleven v4 y el personaje en video.
- Cuando se corre `pnpm kit:listo` con `KIT_COMPLETAR=1`.
- Entonces queda con narradora animada, dos referencias activas, Gemini 3 Pro Image (SUP-480), voz de Google y modo narrador, y las primeras escenas del kit listo cambian de imagen.
- Y no cambian los colores, la técnica de las ilustraciones, la voz en inglés ni el personaje del cliente; otra corrida no toca nada.
- Prueba: `packages/db/src/kit-listo.test.ts`.

**CP-414 · Un kit listo por cliente y reponer sus archivos (SUP-484)**
- Dado `KIT_CLIENTE="<nombre>"` con un cliente que no existe, cuando se corre `pnpm kit:listo`, entonces se crea ese cliente con el kit completo y sus 7 archivos.
- Dado que ya existe y el almacén perdió sus archivos, cuando se corre otra vez, entonces se vuelven a subir los del kit listo en su mismo lugar y el kit y la biblioteca no cambian.
- Y un archivo propio del equipo no se puede reponer.
- Prueba: `packages/db/src/kit-listo.test.ts`.

**CP-415 · El lienzo llena la ventana (ADR-036)**
- Dado un curso exportado, cuando se abre en una ventana más ancha o más alta que 16:9, entonces la pantalla llega a los cuatro bordes del espacio, sin franjas y sin scroll. Una pantalla con elementos puestos a mano conserva 16:9. Pruebas: `packages/player/test/lienzo.test.ts` y `apps/web/e2e/escenas-kit.spec.ts` (CP-334).

**CP-416 · Clasificar de a un elemento (ADR-036)**
- Dada una actividad con 8 elementos y 4 grupos, entonces se ve un elemento a la vez y «Comprobar» siempre está a la vista; una ficha ya puesta se devuelve al tocarla; al comprobar, tocar cada ficha explica por qué estaba bien o mal. Pruebas: `packages/player/test/actividades-visibles.test.ts`, `foco.test.ts` y `apps/web/e2e/arrastre.spec.ts`.

**CP-417 · Exploración sin su escena (SUP-485)**
- Dado un curso cuya exploración no tiene archivo de imagen, cuando la pantalla tiene una ilustración, entonces la actividad la usa con su descripción y no se repite aparte. Prueba: `packages/player/test/actividades-visibles.test.ts`.

**CP-418 · La exploración siempre pide su escena (SUP-485)**
- Dado que la IA pidió la imagen con otro uso, o ninguna, entonces la etapa de pantallas la convierte en la escena de la actividad y el dibujo recibe la posición de cada punto. Prueba: `apps/worker/test/pantallas.test.ts`.

**CP-419 · El video corto llena el cuadro (SUP-486)**
- Dado una pantalla con siete fichas, narrador, rótulo y subtítulos
- Cuando se graba en 1:1, 9:16 o 16:9
- Entonces la escena llega a los cuatro bordes, las siete fichas se ven enteras y ni el rótulo ni los subtítulos pisan el contenido o al narrador; una pantalla con elementos puestos a mano conserva 16:9 entre ambos

**CP-420 · La letra se encaja sin desplazamiento (SUP-486)**
- Dado un contenido que solo cabe con la letra al 60 %
- Cuando se arma para un video
- Entonces la letra baja hasta que cabe y nada queda para desplazar; sin escenas en el kit, el fondo sale de sus colores

**CP-393 · La actividad hace lo que dice la pantalla (SUP-475)**
- Dado que la IA titula una pantalla «Ordena el recorrido…» y le pone tarjetas (INT-04).
- Entonces las etapas 2, 3 y 4 la dejan como ordenar pasos (INT-03); con dos gestos, sin gesto o en una evaluación no cambian nada.
- Dado un curso ya generado con unas tarjetas de 3 a 8.
- Cuando en **Editar la actividad** se pulsa **Cambiar por ordenar pasos** y se guarda.
- Entonces la pantalla queda en borrador con el título, el personaje y los pasos, en el orden que dicen los reversos si todos lo dicen; desde otra actividad responde 422 CONVERSION_NO_PERMITIDA.
- Y con el ratón cada paso se arrastra desde toda su fila; con el dedo, desde su asa; en celular la fila cabe en la lista.
- Prueba: `packages/schema/test/calidad.test.ts`, `packages/schema/test/actividad.test.ts`, `packages/player/test/arrastre.test.ts`, `apps/api/test/actividad.e2e.test.ts`, `apps/web/e2e/actividad.spec.ts` y `apps/web/e2e/arrastre.spec.ts`.

### HU-2019 · Ilustraciones con Gemini 3 Pro Image directo en Google

Como administración, quiero elegir Gemini 3 Pro Image en la cuenta de Google como proveedor de ilustraciones, para no depender del saldo de fal y tener un presupuesto con alertas (ADR-035). Los casos van del CP-394 al CP-402: la especificación los numeraba desde el CP-393, que ya estaba en uso.

```gherkin
# CP-394 · Generar una ilustración
Dado un kit con «Gemini 3 Pro Image (Google)» como proveedor
Cuando corre la etapa Ilustraciones
Entonces cada imagen queda en WebP con su original, su licencia, sus tokens y su costo, y no se crea ninguna petición a fal

# CP-395 · Referencias de estilo
Dadas las referencias activas del kit
Cuando se pide la ilustración
Entonces se descargan y van como partes de imagen, y al rehacer la ilustración actual va primero
Y sin referencias también dibuja y la etapa avisa que la serie puede salir menos pareja

# CP-396 · Cadena de respaldo
Entonces gemini-image cae en gpt-image, gpt-image en gemini-image y nano-banana en gpt-image; recraft y firefly no tienen respaldo

# CP-397 · Sin GEMINI_API_KEY
Entonces el mensaje nombra la variable y no se llama a la red

# CP-398 · Cuota de Google agotada
Entonces el mensaje nombra la cuota de Google y qué revisar, se reintenta y después sale del respaldo

# CP-399 · Filtro de contenido
Entonces no se reintenta ni pasa al respaldo

# CP-400 · Fondo y suelo
Entonces llegan al prompt igual que con Nano Banana Pro

# CP-401 · Conexiones IA y dirección de arte
Entonces la tarea Ilustraciones ofrece la opción, la guarda con su modelo y acepta límite de gasto, y la dirección de arte del kit la ofrece con su respaldo
Y Transcripción mira su propia llave (GOOGLE_STT_API_KEY) y no la de la voz

# CP-402 · Modo simulado
Entonces no hay red ni costo
```

Pruebas: `packages/ai/test/gemini-image.test.ts`, `packages/schema/test/ilustraciones.test.ts`, `apps/worker/test/respaldo-imagen.test.ts`, `apps/api/test/conexiones.e2e.test.ts` y `apps/web/e2e/respaldo-imagen.spec.ts`.

### HU-2020 · Tarifas reales y costo medido por cápsula

Como administración, quiero que el sistema calcule con las tarifas publicadas de cada proveedor, para que Rentabilidad y las cotizaciones no partan de supuestos.

```gherkin
# CP-403 · Tarifas de los modelos
Dado el catálogo de Conexiones IA
Entonces ningún modelo queda sin tarifa y el costo de una llamada conocida da el valor esperado
```

Pruebas: `apps/worker/test/tarifas-modelos.test.ts`, `packages/ai/test/voz.test.ts` y `packages/ai/test/transcripcion.test.ts`. Falta la medición: generar de 10 a 15 cápsulas reales y corregir con su promedio el costo estimado por tarea.

### HU-2021 · Rediseño del sitio público

Como responsable comercial, quiero que el sitio público tenga el diseño editorial aprobado, para presentar el producto con claridad sin cambiar su contenido ni perder la administración por bloques.

```gherkin
# CP-404 · El contenido no cambia
Dado el inicio publicado
Entonces las secciones siguen el orden de sus bloques, con sus textos de siempre, y no se afirma que un LMS está validado

# CP-405 · Muestra por funcionalidad
Dada una funcionalidad con etiqueta «Idiomas»
Entonces sale la muestra de idiomas; con una etiqueta de otro tema sale solo el texto

# CP-406 · Imágenes propias
Dadas las imágenes fijas del sitio
Entonces se sirven con su hash en el nombre, tamaño declarado y caché de un año

# CP-407 · Sin JavaScript
Dado el inicio sin JavaScript
Entonces las preguntas se abren de a una y el diseño no usa degradados ni sombras
```

Pruebas: `packages/sitio/test/rediseno.test.ts`, `apps/api/test/sitio-publico.casos.ts`, `apps/worker/test/sitio-prerender.test.ts` y Lighthouse (CP-120).

### HU-2022 · Correos con diseño

Como persona que recibe un correo de Aptio SCORM, quiero que se vea ordenado y con la marca, para reconocerlo y saber qué hacer.

```gherkin
# CP-409 · Botón
Dado el correo para cambiar la clave
Entonces el enlace sale como botón «Crear clave nueva» y, debajo, la dirección para copiarla

# CP-410 · Datos de terceros
Dado un correo con un texto escrito por un visitante o el cliente
Entonces se muestra como texto y sus direcciones no se vuelven botón ni enlace

# CP-411 · Cuadro de datos
Dadas dos o más líneas seguidas «etiqueta: valor»
Entonces salen en un cuadro

# CP-412 · Dos versiones
Cuando se envía un correo
Entonces lleva el texto plano de siempre y la versión con diseño
```

Pruebas: `packages/schema/test/correo.test.ts` y `apps/worker/test/correo.test.ts`.

### HU-2023 · Probar SCORM

Como equipo de producción, quiero abrir en Aptio el zip que exporté y ver qué le reporta al LMS, para revisarlo como lo verá el alumno antes de entregarlo.

```gherkin
# CP-421 · Revisar el zip
Dado un zip
Cuando no lo exportó Aptio, está dañado, es SCORM dinámico o le faltan archivos
Entonces se dice cuál es el problema y, si el paquete puede abrirse, se abre con el aviso

# CP-422 · LMS simulado
Dado un paquete SCORM 1.2 abierto
Cuando el alumno avanza, sale y vuelve a entrar
Entonces se guardan estado, nota, pantalla y tiempo acumulado, y se avisa de un valor que SCORM 1.2 no admite

# CP-423 · En la web
Dado un zip arrastrado, elegido o abierto con «Probar» desde Entrega
Entonces se ve en computadora, tableta y celular, retoma al volver a entrar y no puede leer la sesión ni salir a la red

# CP-424 · Página del visor
Cuando se pide /api/v1/visor-scorm
Entonces responde una página aislada, con su propia política de contenido y sin conexiones permitidas
```

Pruebas: `packages/schema/test/probar-scorm.test.ts`, `apps/web/e2e/probar-scorm.spec.ts`, `apps/api/test/visor-scorm.test.ts` e `infra/test/entorno.test.ts`.

### HU-2024 · Enlace público del material

Como equipo de producción, quiero compartir un paquete con un enlace, para que cualquiera vea y use el material sin cuenta ni LMS.

```gherkin
# CP-425 · El enlace
Dado un paquete SCORM 1.2 o HTML terminado
Cuando alguien que puede exportar lo comparte
Entonces recibe una dirección que abre sin sesión y cuenta las aperturas; al desactivarla deja de abrir y compartir otra vez crea una distinta

# CP-426 · En la web
Dado un zip abierto en «Probar SCORM» o un paquete de Entrega
Entonces se crea, se copia y se desactiva el enlace, y quien lo recibe usa el material a ventana completa en computadora y celular
```

Pruebas: `apps/api/test/exportaciones.e2e.test.ts` y `apps/web/e2e/probar-scorm.spec.ts`.

### HU-2025 · Dar movimiento a una ilustración

Como diseñador, quiero dar movimiento a la ilustración que elija, viendo el costo antes, para que la pantalla llame la atención sin animarla a mano (ADR-037).

```gherkin
# CP-427 · El pedido a Google
Dado una ilustración
Entonces va como primer y último cuadro, en 16:9, 720p y 8 s, y los errores de llave, cuota o rechazo dicen qué revisar

# CP-428 · El curso
Dado una imagen con movimiento
Entonces el curso valida, quitarlo saca su video y uno hecho de una imagen ya reemplazada no se dibuja ni se exporta

# CP-429 · El clip
Dado el video de Google
Entonces queda sin sonido, con la proporción de la imagen, ligado a ella y con su costo; si falla o la imagen cambió, el curso no cambia y un pedido repetido por la cola no se paga dos veces

# CP-430 · La API
Dado un pedido
Entonces exige confirmar el costo, respeta el límite mensual de Ilustraciones, un solo pedido a la vez por imagen, roles y organización

# CP-431 · El reproductor
Dado una imagen con movimiento
Entonces el video va mudo y en bucle sobre la imagen, con un botón para pausarlo; con «reducir movimiento», si no carga y en la captura de video queda la imagen fija

# CP-432 · El editor
Dado una pantalla con ilustración
Cuando el equipo pide el movimiento y confirma el costo
Entonces ve que se está generando, mira el resultado y puede rehacerlo o quitarlo

# CP-435 · Cuando no arranca solo (SUP-491)
Dado un equipo con las animaciones apagadas o un navegador que bloquea la reproducción automática
Entonces la imagen fija muestra ▶ y la persona puede verla moverse; con el bloqueo, también arranca con el primer toque
Y el editor y la vista previa dicen que el equipo tiene apagadas las animaciones; en el lienzo la ilustración se mueve
```

Pruebas: `packages/ai/test/movimiento.test.ts`, `packages/schema/test/movimiento.test.ts`, `apps/worker/test/movimiento.test.ts`, `apps/api/test/movimiento.e2e.test.ts`, `packages/player/test/movimiento.test.ts`, `packages/exporters/test/movimiento.test.ts` y `apps/web/e2e/movimiento.spec.ts`. No se probó con una llave real de Google.

### SUP-492 · El editor muestra la pantalla como el paquete

```gherkin
# CP-436 · Mismo lugar en el editor, en Revisión y en la vista previa
Dado pantallas con ilustración de fondo, escena del kit, personaje y actividad
Cuando se abren en la vista previa, en el editor y en Revisión
Entonces cada elemento está en el mismo lugar y con el mismo tamaño, sin barras de desplazamiento
Y un elemento arrastrado queda donde se soltó, sin cambiar la letra del resto
```

Pruebas: `apps/web/e2e/editor-fiel.spec.ts` y `apps/web/e2e/editor.spec.ts` (CP-058).

### SUP-493 · Gestos del personaje sin cortes

```gherkin
# CP-437 · Manos y mirada
Dado la narradora del kit, parada en la escena o dentro del círculo
Cuando hace cada gesto del catálogo
Entonces las manos levantadas se ven enteras, sin quedar detrás del contenido
Y al mirar a un lado se mueven los iris, no los ojos
```

Pruebas: `apps/web/e2e/gestos-completos.spec.ts` y `packages/player/test/gestos.test.ts`.

### QA 2026-12-31 · El SCORM ya no se ve como diapositivas

Como responsable del producto, quiero que lo que se ve siga a la voz y que la escena se mueva, para que la cápsula no se vea como una diapositiva con voz encima (informe de QA del 2026-12-31).

```gherkin
# CP-438 · Animación base del generador
Dado un curso generado de punta a punta
Cuando termina la etapa «Voz en español»
Entonces cada pantalla narrada sin tiempos trae su transición y una entrada por elemento
Y cada elemento que la voz nombra aparece con esa palabra, en el orden en que se nombran, y nunca después del 75 % de la voz
Y el título, los rótulos, las imágenes y el personaje están desde el inicio
Y en una pantalla con actividad o video todo está desde el inicio
Y el primer texto no espera más de 3 s y una palabra repetida no junta las tarjetas al final (curso V5)
Y al regenerar la voz de una pantalla solo cambia esa pantalla
Y una pantalla con tiempos, entradas o transición puestos por una persona o por IA-22 no cambia

# CP-439 · Escena viva
Dado un kit con escenas
Cuando el alumno llega a una pantalla
Entonces la escena se acerca, el presentador aparece en su lugar y el contenido sube, en menos de 1,6 s
Y con el ratón la escena se mueve menos que el presentador
Y en el editor y con «reducir movimiento» todo queda quieto

# CP-440 · Título del curso e instrucción repetida
Dado un proyecto con un nombre interno de menos de 3 palabras («V5») y un solo módulo
Cuando se arma el curso
Entonces el curso se llama como el módulo, en la barra del alumno y en el manifiesto
Y Control de calidad avisa un título de curso de menos de 3 palabras
Y la instrucción de una actividad que repite el texto de la pantalla queda solo para el lector de pantalla, con un aviso informativo en Control de calidad
Y si ese texto entra tarde por sus tiempos, la instrucción sigue a la vista
```

Pruebas: `packages/schema/test/animacion.test.ts`, `apps/worker/test/voz.test.ts` (CP-438), `packages/player/test/escenas.test.ts` (CP-439), `apps/worker/test/pantallas.test.ts`, `packages/schema/test/calidad.test.ts` y `packages/schema/test/repeticion.test.ts` con su copia en `packages/player/test/repeticion.test.ts` (CP-440).

### HU-2026 · Narración automática

Como responsable del producto, quiero que la narración empiece sola al llegar a cada pantalla, para que el alumno no tenga que pulsar «Escuchar narración» cada vez (ADR-038).

```gherkin
# CP-433 · El reproductor
Dado un curso con narración
Cuando el alumno llega a una pantalla
Entonces la narración empieza sola; si la pausa, las siguientes esperan hasta que la inicie; un video con sonido la detiene
Y no empieza sola en Revisión, en el editor, con la opción apagada ni mientras se pregunta si continuar

# CP-441 · El primer toque (SUP-497)
Dado un navegador que bloquea el sonido al abrir el curso
Cuando el alumno toca cualquier parte o pulsa una tecla
Entonces la narración empieza, y si la pausa, otro toque no la vuelve a iniciar

# CP-434 · La opción
Dado Navegación
Cuando el equipo apaga «Empezar sola en cada pantalla»
Entonces el curso lo guarda y el alumno la inicia con el botón
```

Pruebas: `packages/player/test/narracion-automatica.test.ts`, `apps/web/e2e/boca.spec.ts`, `apps/web/e2e/navegacion.spec.ts`, `apps/api/test/navegacion.e2e.test.ts` y `packages/exporters/test/lista-control.test.ts`.

### HU-1304 · Ilustraciones por kit en Conexiones IA (corrección)

```gherkin
# CP-413 · La fila dice el proveedor de cada kit
Dado que el proveedor de las ilustraciones lo elige la dirección de arte de cada kit
Cuando administración abre Conexiones IA
Entonces la fila Ilustraciones lista cada proveedor en uso con los clientes activos que lo usan
Y la clave y «Probar» revisan esos proveedores, no el proveedor por defecto
```

Pruebas: `apps/api/test/conexiones.e2e.test.ts` y `apps/web/e2e/conexiones.spec.ts`.

## Trazabilidad requisito → historia

| Requisito | Historias |
| --- | --- |
| REQ-001 | HU-0201, HU-0301 |
| REQ-002 | HU-0202 |
| REQ-003 | HU-0202 |
| REQ-004 | HU-0303 |
| REQ-006 | HU-0304 |
| REQ-007 | HU-0402 |
| REQ-008 | HU-0402 |
| REQ-009 | HU-0403, HU-0404 |
| REQ-010 | HU-0402, HU-0501 |
| REQ-011 | HU-0502 |
| REQ-013 | HU-0607 |
| REQ-016 | HU-0407 |
| REQ-017 | HU-0609 |
| REQ-019 | HU-0203 |
| REQ-020 | HU-0203 |
| REQ-021 | HU-0701, HU-0703 |
| REQ-022 | HU-0702 |
| REQ-023 | HU-0704 |
| REQ-024 | HU-0704 |
| REQ-025 | HU-0801 |
| REQ-026 | HU-0305, HU-0901, HU-0902 |
| REQ-027 | HU-0903 |
| REQ-028 | HU-0205, HU-0802 |
| REQ-029 | HU-0803 |
| REQ-030 | HU-0501, HU-1102 |
| REQ-032 | HU-1203 |
| REQ-033 | HU-1202 |
| REQ-034 | HU-0804 |
| REQ-035 | HU-0505, HU-1201 |
| REQ-036 | HU-1205 |
| REQ-037 | HU-1301, HU-1302 |
| REQ-038 | HU-0405, HU-0504 |
| REQ-039 | HU-1202, HU-1204 |
| REQ-040 | HU-1201 |
| REQ-041 | HU-1105 |
| REQ-042 | HU-1001, HU-1002 |
| REQ-043 | HU-0302 |
| REQ-044 | HU-0302 |
| REQ-045 | HU-0601, HU-0602, HU-0606, HU-0608, HU-0610 |
| REQ-046 | HU-0609 |
| REQ-047 | HU-1103 |
| REQ-048 | HU-1104 |
| REQ-049 | HU-0401, HU-0408 |
| REQ-050 | HU-0204, HU-0406 |
| REQ-051 | HU-0503 |
| REQ-052 | HU-0502, HU-0504, HU-0605 |
| REQ-053 | HU-0603, HU-0604 |
| REQ-054 | HU-0607 |
| REQ-055 | HU-1102 |
| REQ-056 | HU-1303 |
| REQ-057 | HU-1304 |
| REQ-058 | HU-0506 |
| REQ-059 | HU-0608 |
| REQ-060 | HU-0108, HU-0109 |
| REQ-061 | HU-1404, HU-1405 |
| REQ-062 | HU-1406 |
| REQ-063 | HU-0110 |
| REQ-101 | HU-0102, HU-0405 |
| REQ-103 | HU-0105 |
| REQ-104 | HU-1101 |
| REQ-105 | HU-0505, HU-1401 |
| REQ-107 | HU-0104, HU-0109, HU-1402 |
| REQ-108 | HU-0101 |
| REQ-064 | HU-1501, HU-1515 |
| REQ-065 | HU-1502 |
| REQ-066 | HU-1503, HU-1504, HU-1506 |
| REQ-067 | HU-1505 |
| REQ-068 | HU-1507 |
| REQ-069 | HU-1510 |
| REQ-070 | HU-1511 |
| REQ-071 | HU-1512 |
| REQ-072 | HU-1513 |
| REQ-073 | HU-1509 |
| REQ-074 | HU-1601 |
| REQ-075 | HU-1602 |
| REQ-076 | HU-1603 |
| REQ-077 | HU-1604 |
| REQ-078 | HU-1605 |
| REQ-079 | HU-1606 |
| REQ-080 | HU-1607 |
| REQ-081 | HU-1701 |
| REQ-082 | HU-1702 |
| REQ-083 | HU-1703 |
| REQ-084 | HU-1704 |
| REQ-085 | HU-1705 |
| REQ-086 | HU-1706 |
| REQ-087 | HU-1707, HU-1712 |
| REQ-088 | HU-1708 |
| REQ-089 | HU-1709 |
| REQ-090 | HU-1710 |
| REQ-091 | HU-1711 |
| REQ-092 | HU-1514 |
| REQ-109 | HU-1508, HU-2021 |
| REQ-110 | HU-1704 |
