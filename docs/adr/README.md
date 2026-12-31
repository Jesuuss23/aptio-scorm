# Registro de decisiones de arquitectura

| ADR | Decisión | Estado |
| --- | --- | --- |
| ADR-001 | Node.js + TypeScript en monorepo; API con NestJS | Aceptada |
| ADR-002 | PostgreSQL con el curso en JSONB validado; ORM Prisma | Propuesta (DA-01) |
| ADR-003 | Reproductor único compartido por vista previa y exportación | Aceptada |
| ADR-004 | Claude como IA de texto con salidas estructuradas y propuesta revisable | Aceptada |
| ADR-005 | Boca sincronizada en el navegador (visemas/Rhubarb), sin video | Aceptada, sujeta a PT-01 |
| ADR-006 | Idiomas como capas del mismo curso; exportación separada o en un paquete | Aceptada |
| ADR-007 | SCORM 1.2 con un solo SCO como formato por defecto | Aceptada |
| ADR-008 | Primero el generador, después el editor | Aceptada |
| ADR-009 | Nube, ingreso con correo y clave (Google opcional) y documentos cifrados | Aceptada (proveedor de nube por confirmar) |
| ADR-010 | Proveedores de IA solo con licencia comercial y planes de pago | Aceptada |
| ADR-011 | Sitio comercial administrable desde un panel superadmin | Aceptada (2026-11-13) |
| ADR-012 | Multi-organización, planes y facturación electrónica (reemplaza la decisión 13 de `CLAUDE.md`) | Aceptada (2026-11-17) |
| ADR-034 | Producto 2 · Video corto explicativo como tipo de proyecto (entrega v4, documento 03): `Proyecto.tipo` (`SCORM` o `VIDEO`) decide qué se pide, qué etapas corren y qué se entrega. Un proyecto de video pide cliente, tema, duración (45 a 90 s), formatos (16:9 y 9:16; 1:1 disponible) y si lleva narración; corre cinco etapas (leer el material, guion de 6 a 8 pantallas, pantallas, ilustraciones y narración opcional) y entrega solo MP4; no lleva preguntas, LMS, control de calidad pedagógico, inglés ni avatar hablado. Reutiliza el motor actual (generación, ilustraciones, voz, captura con Chromium y ffmpeg). La palabra que suena se resalta en el subtítulo con tiempos reales por palabra (marcas de tiempo dentro del WebVTT), no estimados. Revisión liviana: una sola vista con las tarjetas. Supuestos por confirmar antes de programar (los cinco del documento 03 §9): nace sin SCORM detrás, narración opcional, formatos, duración e idioma único. Depende de instalar Chromium en el worker y de corregir la dirección de arte del kit | Propuesta (2026-12-21): pendiente de confirmación de Maximo; no implementada |
| ADR-036 | El lienzo llena la ventana: conserva 720 de alto (o 1280 de ancho) y crece en el otro sentido, sin franjas; la pantalla con elementos puestos a mano sigue en 16:9 exacto. Reemplaza en eso a la ADR-030 | Aprobado, pedido del 2026-12-30 |
| ADR-035 | Ilustraciones con Gemini 3 Pro Image directo en Google (`gemini-image`): el mismo modelo que Nano Banana Pro, sin pasar por fal; se suma a los demás proveedores y se elige kit por kit (precisa ADR-025) | Aceptada (2026-12-29), HU-2019 entregada; sin probar con una llave real |
| ADR-030 | Escenario 16:9 por defecto: cada pantalla se arma en un lienzo fijo de 1280 × 720 que se escala entero a la ventana, sin scroll, con el narrador de cuerpo entero y la escena del kit también en las actividades; en vertical angosto se apila como hasta ahora (modifica la decisión 10 de `CLAUDE.md` y precisa ADR-028) | Aceptada (2026-12-17), en implementación |
| ADR-033 | Personaje hablado integrado al curso: el clip de Kling del personaje del cliente es el personaje de la pantalla, sigue a la narración (arranca, se pausa y se mueve con ella, sin botón propio), se genera después de «Voz en español», se avisa cuando queda desactualizado y puede decir información adicional a la de la pantalla (modifica ADR-032 y la decisión 7 de `CLAUDE.md`) | Aceptada (2026-12-18), entregada (4 de 4) |
| ADR-032 | Personaje del cliente animado dentro del curso, sin video: la IA dibuja una sola vez 8 cuadros del personaje (base, bocas, parpadeo y gestos) sobre verde, el worker les quita el fondo y el reproductor los alterna con las marcas de boca de la narración, como al narrador dibujado; es el modo recomendado con personaje propio y el clip de Kling queda como opción (modifica ADR-031, ADR-027 y la decisión 7 de `CLAUDE.md`) | Aceptada (2026-12-17), en implementación |
| ADR-031 | Personaje del cliente sin el fondo del video: el clip de Kling se hace desde una toma de la ficha sobre verde croma, se recorta a retrato y el reproductor quita el verde en el navegador; el personaje animado reemplaza al narrador dentro de la escena del kit, y el clip con su fondo queda como opción del kit (modifica ADR-027 y la decisión 7 de `CLAUDE.md`) | Aceptada (2026-12-17), en implementación |
| ADR-029 | Sopa de letras (INT-10) como práctica formativa en el catálogo cerrado y saludo con el nombre que da el LMS, sin guardarlo ni enviarlo (precisa la decisión 6 de `CLAUDE.md` y SUP-57) | Aceptada (2026-12-16), implementada (SUP-449) |
| ADR-028 | Escenas del kit para las pantallas: hasta 3 imágenes de escenario con la zona del contenido y el lado del narrador, alternadas por pantalla, en los dos modos del personaje (reemplaza la fase 3 de ADR-027) | Aceptada (2026-12-16), entregas 1 y 2 implementadas (escenas en el kit, reproductor y paquete; generación de las escenas con IA) |
| ADR-027 | Modo del personaje elegido en el kit (narrador animado en SVG o personaje del cliente en video a pantalla completa, con el contenido encima) y video para redes como historia animada con llamados a la acción (modifica la decisión 7 de `CLAUDE.md` y precisa ADR-024 y ADR-025) | Aceptada (2026-12-16), fases 1 y 2 implementadas (modo en el kit, clips de todas las pantallas, pedidos solos al aprobar la voz, y pantalla completa en el reproductor); la fase 3 la reemplaza ADR-028; fase 4 implementada (plantilla «Historia», llamado a la acción, historia narrada con voz nueva y escenas con el clip o la ilustración, SUP-446 a SUP-448) |
| ADR-026 | Nivel de calidad de la generación (estándar, alto o máximo) elegido por el cliente, con el costo a la vista | Aceptada (2026-12-14), implementada en el texto (HU-2001) |
| ADR-025 | Proveedores de IA multimedia a través de fal.ai: Nano Banana Pro (respaldo GPT Image en OpenAI), Eleven v4, música y efectos, avatar del cliente con Kling (modifica las decisiones 7 y 8 de `CLAUDE.md` y DA-03) | Aceptada (2026-12-14), fase M1 implementada (HU-2002 y HU-2003), M2 implementada (HU-2004 a HU-2006), M3 implementada (HU-2007 a HU-2009), M4 implementada (HU-2010 y HU-2011), M5 cerrada en código (HU-2012 a HU-2016), M6 cerrada en código (HU-2017 y HU-2018) |
| ADR-024 | Personaje articulado en SVG con Web Animations: esqueleto con gestos, catálogo de personajes y gestos propuestos por la IA (precisa la decisión 7 de `CLAUDE.md` y DA-02) | Aceptada (2026-12-11), sin implementar |
| ADR-023 | Video del curso (captura por pantalla y ffmpeg) antes del video para redes | Aceptada (2026-12-11), sin implementar |
| ADR-022 | Entorno del piloto interno en un VPS en lugar de AWS, con Backblaze B2 y sin LocalStack | Aceptada (2026-12-11); credenciales y compose aplicados |
| ADR-021 | SCORM dinámico como salida opcional | Aceptada (2026-12-11), implementada (HU-1815, falta probar en un LMS real) |
| ADR-020 | La evaluación la edita el cliente desde el editor | Aceptada (2026-12-11), implementada para quiz, verdadero o falso y decisión |
| ADR-019 | Aprobación y cobro por elemento en las etapas que producen una pieza por pantalla | Aceptada (2026-12-11), implementada en Ilustraciones |
| ADR-018 | Dirección de arte por curso, derivada del kit, con muestra antes del lote | Aceptada (2026-12-11), implementada |
| ADR-017 | Revisión humana obligatoria al terminar cada etapa de la generación: aprobar, o rehacer con indicaciones estructuradas (desarrolla el principio «la IA propone y el diseñador decide» de `CLAUDE.md`) | Aceptada, fases 1, 2 y 3 (2026-12-07) |
| ADR-016 | Cifrado del almacén configurable (`ALMACEN_CIFRADO=kms\|sse\|ninguno`) para usar almacenes compatibles con S3 sin KMS, como Backblaze B2 (precisa ADR-009 y la decisión 14 de `CLAUDE.md`) | Aceptada (2026-12-03) |
| ADR-015 | Gemini (API de Google) como tercera alternativa de IA de texto, elegible por tarea (modifica la decisión 2 de `CLAUDE.md`, sigue el patrón de ADR-014) | Aceptada (2026-12-02) |
| ADR-014 | ChatGPT (API de OpenAI) como alternativa de IA de texto, elegible por tarea (modifica la decisión 2 de `CLAUDE.md` y ADR-004) | Aceptada (2026-12-02) |
| ADR-013 | Módulo Llaves del superadmin (IA, pasarelas, facturación, CRM, correo), IA en tres roles (planificar, ejecutar, revisar) y presupuesto de IA por plan (modifica RN-13-3 y la decisión 12 de `CLAUDE.md`) | Decisión 1 (Llaves) aprobada y entregada (HU-1801); 2 a 4 en propuesta (2026-12-01) |

---

## ADR-001 · Node.js, TypeScript, monorepo y NestJS

- **Contexto:** el equipo trabajará con Node.js y Claude Code. El reproductor, las interacciones y el editor ya son TypeScript en el navegador.
- **Decisión:** TypeScript en todo; monorepo pnpm; API con NestJS (módulos, inyección de dependencias, validación, OpenAPI); workers con BullMQ.
- **Alternativas:** Fastify o Express sin framework (más libertad, menos estructura); Laravel (descartado: dos lenguajes).
- **Consecuencias:** tipos compartidos entre API, web, worker y reproductor desde `packages/schema`; una sola cadena de herramientas.

## ADR-002 · Almacenamiento del curso

- **Contexto:** el curso es un documento jerárquico que cambia de forma con el catálogo de interacciones.
- **Decisión:** el documento del curso en JSONB validado contra el esquema; entidades con relaciones (clientes, recursos, trabajos, exportaciones) en tablas. ORM recomendado: Prisma.
- **Consecuencias:** validación obligatoria en la API antes de guardar; migraciones del esquema del curso con `versionEsquema` y funciones de migración.

## ADR-003 · Reproductor único

- **Decisión:** `packages/player` renderiza el JSON en la vista previa y dentro de los paquetes exportados; los exportadores solo agregan el adaptador de seguimiento y el manifiesto.
- **Consecuencias:** lo que se ve en la vista previa es lo que se exporta; el reproductor debe ser liviano y sin dependencias del editor.

## ADR-004 · Claude con propuestas revisables

- **Decisión:** las tareas IA-01 a IA-13 usan Claude con salida estructurada validada con Ajv; el resultado se guarda como propuesta y solo se aplica por acción del usuario.
- **Consecuencias:** ninguna ruta de la API aplica salidas de IA directamente; registro de costo y versión de prompt por trabajo.

## ADR-005 · Lip sync en el navegador

- **Decisión:** personaje SVG con bocas A–X; marcas de tiempo desde visemas de Azure o Rhubarb; el reproductor alterna bocas según el audio.
- **Alternativas:** video renderizado (descartado: peso y no regenerable); avatares de video por IA (opción puntual, no por defecto).
- **Riesgo:** calidad en español → PT-01.

## ADR-006 · Idiomas como capas

- **Decisión:** textos `{es, en}`, narración, bocas y subtítulos por idioma en el mismo curso; exportación separada o en un paquete con selector y seguimiento único.
- **Consecuencias:** el validador exige completitud por idioma para exportar en modo bilingüe.

## ADR-007 · SCORM 1.2 con un solo SCO

- **Decisión:** formato por defecto para Moodle, Blackboard, Chamilo y Canvas; navegación interna en el reproductor.
- **Consecuencias:** una sola nota por paquete; `suspend_data` compacto; SCORM 2004 cuando un cliente necesite separar completado y aprobado.

## ADR-008 · Primero el generador, después el editor

- **Contexto:** hoy un SCORM de unas 30 pantallas toma unos 15 días y se vende a S/ 4.500; la competencia entrega en ese tiempo más de 5 SCORM a S/ 1.500. El tiempo se pierde sobre todo al pasar el trabajo entre herramientas: chat de IA, imágenes con IA, Illustrator y Photoshop, voz de Google, Premiere para la boca, y Articulate o Genially para armar. Competir con Articulate o Genially en el editor no es viable.
- **Decisión:** el producto es un **generador** que convierte el material del cliente en un SCORM completo y revisable. Arma estructura, guion, pantallas animadas, ilustraciones, voz, boca sincronizada, subtítulos, versión en inglés, control de calidad y paquete. El equipo **revisa y ajusta** pantalla por pantalla. Cuando un texto cambia, la voz, la boca, los subtítulos y el inglés se regeneran solos. El editor visual queda para retoques finos y se construye después.
- **Pantallas generadas por IA con componentes del kit:** la IA puede componer pantallas nuevas, no solo llenar plantillas. Lo hace siempre con los componentes, tipografías y colores del kit del cliente, y con las pantallas modelo que diseña el equipo gráfico. El resultado se valida contra el esquema. Esto flexibiliza la decisión 6 de `CLAUDE.md`: el catálogo de componentes es cerrado, pero la composición de cada pantalla es libre. El usuario sigue sin insertar código.
- **Proveedores:** se conectan por API y se pagan por uso, con un proveedor elegible por tarea:
  - texto y pantallas: Claude;
  - imágenes: el proveedor que gane PT-02;
  - voz: Google Text-to-Speech por defecto, porque es la que usa el equipo hoy (Azure y ElevenLabs quedan como alternativas);
  - boca: automática desde cualquier audio, con un reconocedor fonético tipo Rhubarb.
- **Consecuencias:**
  - el backlog prioriza el flujo Generar → Producción → Revisión → Entrega;
  - se agrega un tablero de rentabilidad;
  - la decisión de construir depende del piloto de `docs/11-medicion-y-piloto.md`.
- **Editor dentro del flujo:** desde Revisión, "✎ Editar pantalla" abre el editor sobre lo generado.
  - Riel con Diseños (la misma pantalla en otras composiciones), Agregar, Imágenes, Capas e IA.
  - Barra contextual con tamaño, colores del kit, alineación, animación, ✦ mejorar texto, ocultar y eliminar.
  - Doble clic para escribir sobre la pantalla.
  - Modo Automático (la plantilla acomoda) o Libre (arrastrar y flechas).
  - Panel de propiedades: texto, tamaño, color, animación y retardo, imagen (cambiar o subir), pose de Ana, respuesta correcta y retroalimentación; narración con regeneración en cascada.
  - Deshacer y rehacer, y tira de pantallas.
  - Los ajustes se guardan como estilos por elemento (`sty`) y elementos agregados (`ex`) sobre la pantalla generada, así la IA puede regenerar el contenido sin perder los retoques.
- **Prototipo de referencia:** `docs/diseno/prototipo-unificado.html`. Reúne en un solo menú:
  - el flujo Generar → Producción → Revisión → Editor → Entrega;
  - los módulos Proyectos, Alineación pedagógica, Navegación (patrones y reglas), Vista previa del participante, Personaje y voz, Video interactivo, Idiomas, Clientes y kits, Rentabilidad y Conexiones IA;
  - la estimación opcional dentro de Nuevo SCORM.

  Todos trabajan sobre las mismas pantallas generadas.

## ADR-009 · Nube, acceso y cifrado

- **Contexto:** la herramienta la usarán el equipo y revisores de clientes desde distintos lugares, y procesa documentos internos de los clientes (procedimientos, manuales, a veces con nombres de personas).
- **Decisión (aprobada por el responsable del producto):**
  - **Nube.** Recomendado: AWS, región São Paulo (`sa-east-1`), la más cercana a Perú. El proveedor final se confirma en el S0 (`docs/21-arranque-s0.md`). Dos entornos: **pruebas** (para las demos de cada sprint) y **producción**. Mismos contenedores que en local: API, web, worker; PostgreSQL administrado, Redis administrado y S3. Secretos en el gestor de secretos de la nube, nunca en el repositorio.
  - **Ingreso con correo y clave.** Clave con hash argon2id, mínimo 10 caracteres, bloqueo de 15 minutos tras 5 intentos fallidos, enlace de cambio de clave de un solo uso que vence en 60 minutos, sesión en cookie httpOnly y Secure.
  - **Ingreso con Google, opcional.** OpenID Connect con PKCE. Solo entran correos ya invitados por un administrador: Google no crea cuentas. La cuenta se vincula por correo verificado, y un usuario puede tener los dos métodos.
  - **Documentos cifrados.**
    - En tránsito: HTTPS (TLS 1.2 o superior) en todo.
    - En reposo: bucket con cifrado KMS por defecto, base de datos y copias de seguridad cifradas.
    - Acceso a archivos solo con URLs firmadas de 15 minutos.
    - Los documentos fuente del cliente se borran automáticamente después de la entrega, según `Cliente.retencionDocumentosDias` (180 días por defecto, ajustable por contrato). Se conserva el curso.
- **Consecuencias:**
  - Modelo: `Usuario.hashClave` pasa a opcional; se agregan `googleSub`, `emailVerificado` y el bloqueo por intentos; nuevo modelo `TokenAcceso`; `Cliente.retencionDocumentosDias`.
  - API: `/auth/google`, `/auth/google/callback`, `/auth/clave/olvido` y `/auth/clave/restablecer`.
  - Local: Mailpit para ver correos y MinIO con cifrado.
  - Historias HU-0108, HU-0109 y HU-1404.

## ADR-010 · Proveedores con licencia comercial

- **Contexto:** lo que se genera se entrega a clientes que pagan. No todos los planes de IA permiten uso comercial, algunos entrenan con los datos enviados y pocos ofrecen indemnización por propiedad intelectual. Detalle en `docs/19-proveedores-y-licencias.md`.
- **Decisión:**
  - Solo planes de pago o empresariales con uso comercial explícito. Nunca planes gratuitos en producción.
  - Desactivar el entrenamiento con nuestros datos donde exista la opción.
  - No clonar voces ni rostros de personas reales sin consentimiento escrito.
  - Cada `Recurso` generado guarda proveedor, modelo y licencia.
  - Por defecto:
    - Claude (texto);
    - Google Text-to-Speech con voces GA (voz);
    - Recraft (ilustraciones SVG), o Adobe Firefly cuando el cliente exija indemnización;
    - personaje propio en SVG con Rhubarb (MIT) en lugar de video o avatares.
- **Consecuencias:**
  - Los créditos de cada cápsula indican «voz e ilustraciones generadas con IA».
  - El contrato con el cliente no promete exclusividad absoluta de las imágenes generadas.
  - Se revisan los términos de cada proveedor una vez al año o al cambiar de proveedor.

## ADR-011 · Sitio comercial administrable desde un panel superadmin

- **Contexto:** para vender Aptio SCORM se necesita un sitio comercial con varias páginas, SEO, captación de leads, chatbot, agendamiento y enlace al CRM. El sitio debe cambiar sin programar y sin publicar datos inventados.
- **Decisión:**
  - Rol nuevo **superadmin** de plataforma, separado del administrador de cada organización, con segundo factor obligatorio.
  - El panel va dentro de `apps/web`, con el mismo sistema visual (REQ-063), en tres grupos: Sitio web, Captación y Ventas.
  - Cada elemento del sitio tiene orden y mostrar/ocultar; ocultar no borra. Lo nuevo nace oculto.
  - Los datos marcados «ficticio» bloquean la publicación en producción mientras estén visibles.
  - Al publicar se crea una versión inmutable y se pre-renderiza HTML con React en el worker (DA-08).
  - El blog vive en WordPress. El sitio solo muestra sus artículos publicados, leídos por la API REST, con filtro por categoría; el panel elige qué categorías y artículos se ven.
- **Alternativas:**
  - CMS externo (WordPress, Webflow): duplica usuarios, marca y datos de planes, y separa el pago del producto.
  - Sitio fijo en código: cada cambio pasa por desarrollo.
- **Consecuencias:**
  - Módulos M16 y M17, épicas E15 y E16, sprints S11 y S12.
  - La prueba de HU-0110 se extiende al panel superadmin.
  - Las pantallas de Stitch quedan como referencia de marca (`docs/diseno/stitch/sitio/`).
- **Estado:** aceptada el 2026-11-13 para empezar el S11. El segundo factor obligatorio del superadmin queda para una historia propia antes de producción (SUP-167).

## ADR-012 · Multi-organización, planes y facturación electrónica

- **Contexto:** la decisión 13 de `CLAUDE.md` dejaba multi-tenant, planes y facturación para la fase comercial. Negocio pide incluirlos para vender a otras productoras.
- **Decisión:**
  - Organizaciones con datos aislados por `organizacionId` en todas las tablas; los datos actuales pasan a la organización AulasEducativas.
  - Planes administrables que alimentan /precios y el pago.
  - Cobro con pasarelas intercambiables (PEN y USD), confirmado solo por webhook firmado e idempotente. No se guardan datos de tarjeta.
  - Comprobantes electrónicos SUNAT (factura, boleta, nota de crédito) por un OSE/PSE (DA-09).
  - Cobranza con 3 reintentos y solo lectura al día 10.
- **Alternativas:** facturar a mano fuera del sistema (no escala y retrasa comprobantes); usar solo Stripe Billing (no emite comprobantes SUNAT y no cubre los medios locales).
- **Consecuencias:**
  - Módulo M18, épica E17, sprints S13 y S14.
  - Migración de todas las tablas con `organizacionId` (HU-1701), antes de cualquier venta.
  - La tasa y el umbral de detracción se validan con el contador antes de producción.
- **Estado:** aceptada el 2026-11-17 para empezar el S13 con la HU-1701. Los datos ya vivían por organización desde el S0; la HU-1701 asegura la organización base AulasEducativas con una migración idempotente y audita el acceso cruzado. Los precios de los planes (DA-12) siguen como supuesto para la HU-1702 y la tasa y el umbral de detracción, para la HU-1707 (SUP-277).

## ADR-013 · Módulo Llaves, IA en tres roles y presupuesto por plan

- **Contexto:** pedido del responsable del producto (2026-12-01).
  - **Llaves:** hoy las llaves de los servicios externos (proveedores de IA, pasarelas, Mifact, CRM, SMTP y Google) viven en variables de entorno o en Secrets Manager (RN-13-3). Es seguro, pero cada cambio pasa por despliegue. Se quiere administrarlas desde un módulo del panel, con secciones por tipo de servicio y con la máxima seguridad.
  - **Modelos:** *Conexiones IA* (HU-1304) es del administrador de cada organización. Elige proveedor y modelo por grupo de tareas: texto, pantallas, traducción, calidad, voz, imagen, boca y transcripción. Nada impide que la revisión de calidad (IA-12) use el mismo modelo que generó el contenido que revisa.
  - **Costos:** el costo por llamada ya se registra en `TrabajoIA`, con proveedor, modelo, consumo y USD, y se ve en Costos y Rentabilidad. Los planes (ADR-012) limitan cápsulas y usuarios, pero no el gasto de IA, que es el costo variable del producto.
- **Decisión propuesta:**
  1. **Módulo Llaves (solo superadmin).** Un módulo propio del panel administra todas las llaves de servicios externos, separadas por sección:
     - **IA:** Anthropic, Google (voz y transcripción), ElevenLabs y los proveedores que se sumen.
     - **Pasarelas:** Culqi y Stripe, con sus secretos de webhook.
     - **Facturación:** el token de Mifact.
     - **CRM:** HubSpot, Pipedrive, Zoho y el secreto HMAC del webhook, que hoy está en `CrmConexion.secreto` y pasa a la bóveda.
     - **Correo:** la clave SMTP.
     - **Ingreso con Google:** el secreto del cliente OAuth.
     - **Quedan en Secrets Manager** los secretos que la aplicación necesita para arrancar: base de datos, Redis, firma de la sesión, cifrado del segundo factor y cabecera secreta del origen. Si estuvieran en la bóveda, una falla de la bóveda dejaría el sistema sin poder iniciar, y quien entre al panel podría tocar la base.
     - **Cifrado:** cada llave se cifra con cifrado de sobre. KMS (clave propia `aptio-<entorno>-llaves`) entrega la clave de datos y la llave se guarda cifrada con AES-256-GCM en una tabla nueva (`Llave`: sección, servicio, nombre, texto cifrado, clave de datos cifrada, quién y cuándo la guardó, última prueba y su resultado). Solo los roles de tarea de la API y del worker pueden descifrar, y la llave descifrada vive solo en memoria y por poco tiempo.
     - **Guardar y nunca ver:** al guardar, la llave queda marcada «Guardada ✓», con la fecha y quién la puso, y no se puede volver a ver. Ninguna respuesta de la API la incluye, ni completa ni en parte. Esto mantiene el espíritu de RN-13-3.
     - **Solo eliminar:** no hay editar ni ver. Para cambiar una llave, se elimina (con confirmación) y se guarda la nueva. No se pide de nuevo la clave ni el código del autenticador: el superadmin ya entró con segundo factor (HU-1515). Cada guardado y cada eliminación quedan en `Auditoria` y avisan por correo a los superadmin.
     - **Probar:** cada llave tiene «Probar», que dice si funciona sin mostrarla.
     - **Orden de lectura:** primero la bóveda y, si no hay llave ahí, la variable de entorno de hoy, para no romper los entornos ya desplegados.
  2. **IA en tres roles.** Las tareas de texto se agrupan en tres roles, cada uno con su proveedor y modelo:
     - **Planificador:** IA-01 a IA-05, IA-13 e IA-14 (mapa de temas, alcance, resumen, estructura, storyboard, acta y navegación).
     - **Ejecutor:** IA-06 a IA-11, IA-15, IA-16 e IA-18 (interacciones, preguntas, video, traducción, prompts de imagen, pantallas, retoques y kit).
     - **Revisor:** IA-12 e IA-17 (calidad y alineación).
     - **Regla:** el modelo del Revisor no puede ser el del Ejecutor. La API responde 422 `REVISOR_IGUAL_EJECUTOR` y el panel no deja guardar. Voz, imagen, boca y transcripción siguen como grupos propios. IA-19 (SEO para IA del sitio) es de la plataforma y queda fuera de los roles.
     - La revisión humana sigue siendo la decisión final (ADR-004).
  3. **Quién decide qué.**
     - **El superadmin:** pone las llaves, define qué proveedores y modelos se ofrecen y mantiene la tabla de precios por modelo. Los precios dejan el código y pasan a una tabla editable, con fecha de vigencia.
     - **El administrador de cada organización:** elige, entre los modelos ofrecidos, el de cada rol en *Conexiones IA*.
  4. **Presupuesto de IA por plan.**
     - **En el plan:** `Plan` suma `presupuestoIaMesUsd`; vacío significa sin tope. El gasto del mes, en hora de Lima, sale de `TrabajoIA` de la organización.
     - **Al 80 %:** aviso en el panel y por correo al administrador.
     - **Al 100 %:** se frenan las generaciones nuevas, con 422 `PRESUPUESTO_IA_AGOTADO`. Lo que ya está en curso termina. El superadmin puede ampliar el mes de una organización, y la ampliación queda auditada.
     - **Para la organización:** ve el porcentaje usado y una estimación de cuántas cápsulas le quedan, no los dólares.
     - **Para el superadmin:** un tablero de consumo por organización, proveedor, rol y mes, con el margen frente al precio del plan.
     - El límite mensual que ya existe por grupo en `ConfigProveedor` se mantiene como tope interno.
- **Alternativas:**
  - **Llaves solo en Secrets Manager:** es lo de hoy. Es seguro, pero cada cambio pide un despliegue.
  - **Llaves en Secrets Manager escritas desde el panel:** daría a la API permiso de escritura sobre secretos de la cuenta, un permiso más amplio que una tabla cifrada con una clave KMS propia.
  - **Llaves propias por organización (BYOK):** se deja para después. Complica la facturación y el soporte.
  - **Un solo modelo para todo:** es más simple, pero el revisor tiende a aprobar lo que él mismo escribió.
- **Consecuencias:**
  - Épica nueva E18 (M13 ampliado). Historias propuestas, una por PR:
    - **HU-1801:** módulo Llaves con sus secciones.
    - **HU-1802:** IA en tres roles con la regla del revisor.
    - **HU-1803:** catálogo de modelos y precios del superadmin.
    - **HU-1804:** presupuesto de IA por plan, con sus avisos y el tablero.
  - Migraciones aditivas: `Llave`, catálogo y precios, `Plan.presupuestoIaMesUsd` y la ampliación del mes. `ConfigProveedor` pasa de grupos a roles con una migración que copia texto al Planificador, pantallas y traducción al Ejecutor, y calidad al Revisor.
  - En `infra/`, la clave KMS `aptio-<entorno>-llaves`, con permiso de descifrar solo para la API y el worker. En local se usa LocalStack.
  - Cambia RN-13-3: «las llaves se guardan en el módulo Llaves y nunca se vuelven a mostrar; solo se prueban o se eliminan». Hay que actualizar `docs/14-modulos.md` (M13), `docs/api/openapi.yaml`, `docs/16-historias-y-pruebas.md` y los manuales.
- **Preguntas abiertas (con recomendación):**
  1. ¿El Revisor también debe ser distinto del Planificador? Recomiendo que sea obligatorio solo frente al Ejecutor, con un aviso si coincide con el Planificador.
  2. Al agotar el presupuesto, ¿se frena o se cobra el excedente? Recomiendo frenar y que el superadmin amplíe a pedido. Cobrar excedentes exige cambios en la facturación SUNAT.
  3. ¿Se permiten llaves propias por organización? Recomiendo que no en esta etapa.
  4. ¿Qué presupuesto lleva cada plan? Es un dato de negocio: no se completa aquí y entra como supuesto con el campo vacío (sin tope) hasta que lo definas.
- **Estado:** propuesta el 2026-12-01. La decisión 1 (módulo Llaves) la pidió y aprobó el responsable del producto ese día y se entregó como HU-1801; las decisiones 2 a 4 y sus preguntas abiertas siguen en propuesta.
- **Cómo quedó HU-1801:**
  - Menú **Configuración › Llaves**, una pestaña por sección. Cada llave es la misma variable de entorno que el sistema ya leía (catálogo en `@aptio/schema/llaves`), y «Probar» va por servicio.
  - Tabla `Llave` con una fila por variable: el texto cifrado lleva dentro la clave de datos cifrada por KMS (`kms1.…`) y la variable va como dato adicional autenticado; la sección y el servicio salen del catálogo.
  - Tres modos: KMS con `BOVEDA_KMS_ID` (la nube, clave `aptio-<entorno>-llaves`); clave maestra con `BOVEDA_CLAVE_MAESTRA` para un servidor propio sin KMS (SUP-366); y una clave de desarrollo fuera de producción. En producción sin ninguna de las dos el panel no deja guardar y se usan las del entorno.
  - La API pone la bóveda sobre su entorno al arrancar y al guardar; el worker y las otras réplicas la vuelven a leer cada minuto. Los proveedores leen su llave en cada uso.
  - Pendiente: pasar `CrmConexion.secreto` (el secreto HMAC del webhook) a la bóveda.

## ADR-014 · ChatGPT como alternativa de IA de texto

- **Contexto:** el responsable del producto pidió el 2026-12-02 poder usar ChatGPT con su API, igual que se llama a Claude. Claude sigue siendo el proveedor por defecto (decisión 2 de `CLAUDE.md`, ADR-004).
- **Decisión:**
  - `@aptio/ai` suma `proveedorOpenAI` sobre la API de Responses de OpenAI (SDK oficial `openai`), con el mismo contrato `ProveedorTexto` que Claude: los mismos prompts versionados de `packages/ai/prompts`, la respuesta en JSON (modo `json_object`) y la validación con Ajv en `ejecutarTarea`, con sus reintentos. Un rechazo del modelo o una respuesta cortada son error; nunca se guarda a medias.
  - Cada organización elige Claude o ChatGPT, y el modelo, por tarea de texto (resumen y guion, pantallas, traducción y calidad) en **Empresa › Conexiones IA**. Sin elección, vale `IA_TEXTO_PROVEEDOR` del entorno (`anthropic` por defecto u `openai`), que también usan el chatbot y el SEO para IA del sitio.
  - La llave es `OPENAI_API_KEY`, en el entorno o en **Configuración › Llaves › IA** (HU-1801), con «Probar» (lista los modelos, sin costo). Modelos con tarifa registrada: `gpt-6.2-astra` (por defecto), `gpt-6.2-sol` y `gpt-6-luna`; las variables `OPENAI_MODEL_TEXTO`, `OPENAI_MODEL_RAPIDO`, `OPENAI_MODEL_PANTALLAS` y `OPENAI_ESFUERZO` son las equivalentes a las de Anthropic.
  - Cada trabajo queda en `TrabajoIA` con `proveedor: openai`, el modelo, el consumo (la lectura de caché aparte) y el costo, como con Claude.
- **Alternativas:** usar ChatGPT solo como respaldo cuando Claude falla (descartada por ahora: el pedido es poder elegirlo); llamar a Claude a través de una capa compatible con OpenAI (descartado: cada proveedor informa distinto el consumo, la caché y los rechazos, y se usa el SDK oficial de cada uno).
- **Consecuencias:** las salidas de ChatGPT pasan por los mismos esquemas, así que la calidad se mide con los mismos casos (`packages/ai/casos/loto/`); hace falta probar con una llave real antes de usarlo en un cliente (SUP-369). ADR-010 aplica: plan de pago de OpenAI con uso comercial.

## ADR-033 · Personaje hablado integrado al curso

- **Contexto:** en la tercera prueba (2026-12-18, proyecto «ProyectScorm») el responsable del producto comparó el personaje del cliente animado por cuadros (ADR-032) con un clip hablado hecho en «Clips hablados del personaje» y prefirió la animación del clip. Su pedido, con sus palabras: «no nos convence como va el personaje»; «la idea es que fusionemos esa función del personaje en el SCORM actual»; «el personaje se crea después del paso Voz en español, porque va a ser lo que tome para el movimiento de la boca»; «si se hace un cambio en el texto, sale una alerta que debemos generar el personaje para la pantalla N»; y «que nuestro personaje pueda decir información adicional, o sea lo que no se muestra en pantalla […] esa opción sería antes del paso Voz en español». Eligió que vaya **solo el personaje, parado en la escena del kit** (el recorte de ADR-031), no a pantalla completa.
- **Decisión:**
  1. **El clip es el personaje de la pantalla y sigue a la narración.** La narración de la pantalla manda: el clip va mudo y sin controles, arranca, se pausa y se alinea con ella, y sus subtítulos son los de la narración (botón CC). No tiene botón propio. Al llegar a una pantalla con personaje hablado, la narración arranca sola; si el navegador no lo permite, queda «Escuchar narración». Sin audio de narración en el idioma, el clip queda como antes, con su botón y su sonido.
  2. **Se genera dentro de la generación, después de «Voz en español».** Ya ocurría al aprobar esa etapa con el modo «Personaje del cliente en video» (HU-2015); desde la entrega 4 se muestra como el paso «Personaje hablado» de la generación, con su avance y su costo. No es una etapa de la cola: resume los clips en español del curso (`personajeHablado` en la generación).
  3. **Aviso de desactualizado.** Si cambia el texto o la voz de una pantalla, su clip queda marcado y se pide volver a generarlo; el control de calidad lo señala.
  4. **Información adicional.** Antes de «Voz en español», cada pantalla puede tener lo que el personaje dice además de lo que se lee.
  - El personaje animado por cuadros (ADR-032) queda como la opción sin costo por curso; el narrador dibujado sigue siendo el modo por defecto del kit.
- **Alternativas:**
  - Mejorar la animación por cuadros (más bocas y gestos): descartada por el pedido; no alcanza el movimiento del clip.
  - Dejar el clip con su propio sonido y su botón, arrancándolo solo: descartada, porque los navegadores no dejan arrancar un video con sonido sin un gesto y quedarían dos controles (el del clip y el de la narración) y dos subtítulos.
- **Consecuencias:**
  - Costo por curso: el clip se cobra por segundo de narración (unos US$ 2 por pantalla en la prueba: US$ 21.98 por 11 pantallas) y cada cambio de texto vuelve a cobrar esa pantalla. Va contra la meta de costo de ADR-008, así que el costo se muestra antes de generar y el modo es una elección del kit.
  - Se aparta del punto «nada se reproduce solo con sonido» de la lista de control (`docs/ia-multimedia/08-referencia-scorm-storyline.md`), solo en las pantallas con personaje hablado y por pedido del responsable; la lista de control lo dice con el número de pantallas.
  - El paquete lleva el clip y además el audio de la narración de esas pantallas.
  - El clip se hace con la voz de un idioma: en el otro idioma la boca no coincide con lo que se oye. Queda pendiente decidir si se hace un clip por idioma.
  - **Sin verificar con servicios reales:** que el clip de Kling y la narración queden alineados cuadro a cuadro (el worker ya reemplaza el audio del clip por la narración original, así que duran lo mismo) y el arranque automático dentro de cada LMS.
  - Modifica ADR-032 (el video deja de ser solo la alternativa) y la decisión 7 de `CLAUDE.md`.
  - Entrega 1 (SUP-463): el punto 1, en el reproductor. Entrega 2 (SUP-464): el punto 3, el aviso en Personaje y voz. Entrega 3 (SUP-465): el punto 4; el responsable eligió que la IA proponga la información adicional desde el material y el equipo la ajuste por pantalla. Entrega 4 (SUP-466): el punto 2, el paso «Personaje hablado» en la generación.

## ADR-032 · Personaje del cliente animado dentro del curso, sin video

- **Contexto:** en la segunda prueba del piloto (2026-12-17, curso «Minería 2») el responsable del producto vio al personaje del cliente como un clip de video recortado (ADR-031), con su botón de reproducir y con la cola cortada por el recorte a retrato. Su pedido, con sus palabras: «no debería tomarse de video, debería ser parte del SCORM como el personaje base de Ana tal cual»; «se crea al personaje, se genera el material SCORM, el personaje animado es parte de ese material, con gestos y todo, como si fuera con Ana, pero este es más detallado». Además, depender de un video por pantalla sube el costo (unos US$ 3 por minuto de narración) y el peso del paquete, que es lo contrario de la meta del producto (ADR-008).
- **Decisión:**
  - El personaje del cliente se anima **dentro del curso, por cuadros**. Con la ficha aprobada, la IA de imagen (Nano Banana Pro) dibuja **una sola vez 8 cuadros** del personaje de cuerpo entero sobre verde croma: el base con la boca cerrada, tres bocas (entreabierta, abierta y redonda), un parpadeo y tres gestos (saluda, señala y piensa).
  - El cuadro base sale de las referencias del personaje (la toma de frente de la ficha y la imagen principal). **Los demás se piden editando el base**, con la instrucción de cambiar solo la boca, los ojos o la pose, para que el cuerpo quede en el mismo lugar.
  - El worker quita el verde de cada cuadro y lo guarda como **WebP con transparencia** de 810 × 1080, sin recortar los bordes, para que todos calcen. No se recorta a retrato: el cuadro pide «nada cortado (orejas, cola, pelo, manos, pies)».
  - Los cuadros se guardan como tomas `anim_*` de la ficha aprobada, aparte de las 4 que se aprueban. Cuestan US$ 1.20 por personaje y **nada por curso ni por pantalla**.
  - El kit suma el modo **«Personaje del cliente animado»**. Pide la ficha aprobada y la animación lista (base y dos bocas); mientras falte, los cursos usan el narrador dibujado.
  - El reproductor apila los cuadros y muestra uno. Con la narración, la boca sigue **las mismas marcas A–H, X** que el narrador dibujado (decisión 7), así que sirve para cualquier voz y para audio grabado. En silencio queda el gesto de la pantalla (saluda en portada y cierre, señala cuando hay actividad, o la pose que eligió el equipo), parpadea y respira; con «reducir movimiento» queda quieto.
  - Va parado en la escena del kit como el narrador, en toda pantalla narrada, sin que el contenido lo tape. En el paquete van solo los 8 cuadros: no hay video del personaje.
  - En este modo, un clip de Kling que la pantalla ya tuviera no se muestra y la narración suena normal.
- **Alternativas:**
  - Seguir con el clip de Kling recortado (ADR-031): descartada como opción por defecto por el pedido del responsable, el costo por minuto y el peso. Queda disponible en el kit.
  - Vectorizar al personaje a un SVG articulado como Ana: descartada por ahora; se pierde el detalle del personaje del cliente, que es lo que se quiere conservar.
  - Generar una hoja con todos los cuadros en una sola imagen: descartada, porque los cuadros salen con tamaños distintos y hay que recortarlos a mano.
- **Consecuencias:**
  - Modifica ADR-031 y ADR-027 (el video pasa a ser la alternativa) y la decisión 7 de `CLAUDE.md`.
  - **No verificado con el proveedor real (regla 4):** que Nano Banana Pro mantenga el cuerpo en el mismo lugar entre el base y cada cuadro editado. Si un cuadro sale movido, se verá un salto al hablar; la primera generación real debe revisarlo y, si hace falta, se agrega un paso que alinee los cuadros. Tampoco está probado el umbral del recorte con un verde real del modelo.
  - Un personaje con verde croma en su ropa perdería esa parte al recortar, igual que con la toma sobre verde.
  - El cuadro «señala» apunta a un solo lado: con el personaje a la derecha del contenido no se usa (queda el base).
  - La línea de gestos por palabra del narrador articulado (HU-1824) no aplica a este personaje: sus gestos son por pantalla.
  - El video corto y el video narrado graban la pantalla del curso, así que muestran al personaje con el gesto de la pantalla; la boca en el video no está verificada.

## ADR-031 · Personaje del cliente sin el fondo del video

- **Contexto:** en el piloto del 2026-12-16 el responsable del producto generó el clip del personaje del cliente y lo vio como un video encima de la pantalla, con su fondo. Pidió, con sus palabras, que el clip reemplace al personaje: «entra solo la animación del personaje, o sea el fondo del video se descarta». ADR-027 había decidido el clip a pantalla completa con su fondo y el contenido encima. Con el escenario 16:9 (ADR-030) la escena del kit ya pone el fondo, así que el clip solo tiene que aportar al personaje.
- **Decisión:**
  - La ficha del personaje suma una toma: **plano medio sobre verde**, la misma persona de la cintura arriba, centrada, sobre un verde croma liso (#00B140), sin sombras. Una ficha ya aprobada la puede pedir sola, sin rehacer las demás.
  - En el modo «personaje del cliente», el kit elige el **fondo del clip**: **solo el personaje** (por defecto) o **con su fondo** (lo de ADR-027).
  - Con «solo el personaje», Kling anima la toma sobre verde. Kling deja el fondo quieto (verificado en la prueba de `docs/ia-multimedia/07-prueba-avatar-cliente.md`). El worker recorta el clip a un retrato 3:4 centrado y lo guarda en MP4 sobre verde. El bloque de video lleva `croma`.
  - El reproductor quita el verde en el navegador: pinta cada cuadro en un lienzo con WebGL y, sin WebGL, con canvas 2D. Así funciona igual en Chrome, Edge, Firefox y Safari, con un solo archivo. El video con transparencia (WebM VP9) no se usa, porque Safari no lo muestra.
  - El personaje recortado ocupa el lugar del narrador: de cuerpo entero a su lado de la escena, sin tapar la zona del contenido. Las pantallas sin clip no muestran a ningún personaje (como en ADR-027).
- **Alternativas:**
  - WebM con transparencia: descartada, porque Safari y iPhone no muestran VP9 con alfa.
  - Quitar el fondo del video con un modelo de recorte de video: descartada por ahora. Suma costo y no se probó.
  - Recortar la toma actual de la ficha, que trae escenario: descartada, porque el fondo no es liso.
- **Consecuencias:**
  - Modifica ADR-027 (el clip a pantalla completa pasa a ser una opción) y la decisión 7 de `CLAUDE.md`.
  - La ficha cuesta una toma más.
  - Si Kling cambiara el verde o moviera el fondo, quedaría un borde. El reproductor tolera variaciones del tono, y la primera prueba real debe revisarlo (regla 4: no verificado con un clip sobre verde).
  - El paquete pesa menos que con el clip a pantalla completa, porque el retrato es más chico.

## ADR-030 · Escenario 16:9 por defecto

- **Contexto:** en el piloto del 2026-12-16 (curso LOTO, nivel máximo) el responsable del producto comparó el paquete con el SCORM de ejemplo que trabaja el equipo en nivel alto y reportó diseños rotos: scroll dentro de la pantalla, el narrador cortado y encima del texto, una sola escena repetida y actividades sobre fondo blanco. La causa está en la decisión 10 de `CLAUDE.md` («celular primero, sin lienzo fijo»): el contenido crece con el texto y la pantalla se acomoda como una página. El ejemplo es un escenario 16:9 fijo que se escala entero. El 2026-12-17 eligió «Sí, escenario 16:9 por defecto».
- **Decisión:**
  - Cada pantalla se arma en un **lienzo fijo de 1280 × 720** que el reproductor escala entero al espacio disponible, con franjas si la ventana no es 16:9. Las posiciones y los tamaños son relativos al lienzo, así que se ve igual en cualquier pantalla horizontal.
  - **Sin scroll:** la letra de la zona empieza un 20 % más grande (el lienzo casi siempre se ve reducido en una laptop) y, si el contenido no cabe, el reproductor la reduce hasta un 70 %. Si aun así no cabe, la zona se desplaza como último recurso, y el control de calidad lo debe marcar como texto que sobra.
  - La escena del kit va también en las pantallas con actividad. La zona del contenido de una actividad ocupa el panel más ancho de la escena.
  - Las escenas se eligen por tipo de pantalla: la portada y el cierre usan la primera; las actividades, la de zona más ancha; las demás se alternan.
  - El narrador va **de cuerpo entero**, parado a su lado y sin tapar la zona del contenido: con narrador, la zona deja libre al menos el 30 % del lienzo de ese lado.
  - **En vertical angosto** (menos de 560 px de ancho, o más alto que ancho) se mantiene la disposición apilada de siempre: un lienzo 16:9 en un celular vertical sería ilegible.
  - Si el alumno agranda el texto en el panel de accesibilidad, la pantalla se apila como en el celular: el texto crece y fluye en vez de encogerse para caber (WCAG 1.4.4 y 1.4.10).
  - Es el modo por defecto de todos los kits. El modo «adaptable» queda como opción del kit para quien lo prefiera (`kit.lienzo`).
- **Alternativas:** dejarlo como opción de cada kit y no por defecto (descartada por el responsable); pulir el modo adaptable sin lienzo fijo (descartada: no llega al acabado del ejemplo); girar el lienzo en el celular vertical (descartada: obliga a rotar el teléfono y el LMS no siempre lo permite).
- **Consecuencias:** cambia la decisión 10 de `CLAUDE.md`: el celular vertical sigue apilado, pero el diseño de referencia es el lienzo 16:9. El editor libre ya usa posiciones relativas, así que no cambia de modelo. Hay que revisar el acabado en LMS reales y en celulares horizontales (regla 4: no verificado todavía). La generación de escenas debe proponer escenas variadas (pizarra, panel, fondo liso) para que las pantallas no se repitan; eso va en una entrega aparte.

## ADR-029 · Sopa de letras y saludo con el nombre del LMS

- **Contexto:** el 2026-12-16 el responsable del producto preguntó si se podía agregar una sopa de letras y pedir el nombre del alumno sin romper el esquema actual, y pidió hacer las dos («entonces hagamos las 2»). El catálogo de interacciones es cerrado (decisión 6 de `CLAUDE.md`): una interacción nueva necesita una decisión. El paquete no leía los datos del participante (SUP-57).
- **Decisión 1 · Sopa de letras (INT-10):**
  - Entra al catálogo cerrado como **práctica formativa**: el esquema obliga `modo: formativa`. Buscar letras ejercita el reconocimiento, no la comprensión, así que no pone nota ni va en una evaluación.
  - Datos: de 3 a 8 palabras, cada una de una sola palabra de 3 a 12 letras, sin espacios ni cifras y sin repetir; pista opcional. Las tildes se quitan al armar la cuadrícula y la Ñ se conserva.
  - Las palabras van en horizontal (→) o vertical (↓), nunca al revés ni en diagonal. La cuadrícula mide hasta 12 por 12 y sale siempre igual para la misma pantalla, idioma e intento.
  - Se juega con dedo, ratón o teclado: la primera letra y luego la última; flechas, Inicio, Fin y Escape; cada palabra hallada se anuncia y se marca con ✓ (no solo con color). Si la palabra tiene pista, la lista muestra la pista. Puntaje = % de palabras encontradas; «Terminar» muestra las que faltaban.
  - La IA **no** la propone: el equipo cambia una actividad formativa (quiz, verdadero o falso, decisión o diálogo) por una sopa en el editor o en Revisión, y escribe las palabras. Una evaluación con nota no se cambia.
- **Decisión 2 · Saludo con el nombre:**
  - Opción del curso en Navegación: «Saludar con el nombre» (`navegacion.saludarConNombre`, apagada por defecto).
  - Solo dentro de un LMS: el paquete lee `cmi.core.student_name` una vez al entrar y saluda con el nombre de pila («¡Hola, Ana!») en la pantalla con la que se entra, hasta que se cambia de pantalla. Con coma («Apellido, Nombre», como lo define SCORM 1.2) se toma lo que sigue a la coma; en todos los casos, la primera palabra.
  - El nombre queda solo en memoria: no se escribe en el LMS ni en `suspend_data`, no se envía a ningún servidor y el modo diagnóstico lo sigue ocultando como «[omitido]». Sin la opción, el paquete no lo pide.
  - Fuera de un LMS (vista previa, HTML autocontenido, revisión) no hay saludo: Aptio no pide ni guarda el nombre del alumno.
- **Alternativas:** sopa también sumativa, descartada porque no mide la comprensión; palabras en diagonal y al revés, descartadas por legibilidad y accesibilidad en celular; que la IA proponga la sopa, pospuesto hasta ver su uso real; pedir el nombre con un formulario dentro del curso, descartado porque guardaría un dato personal que el LMS ya tiene.
- **Consecuencias:** el catálogo pasa a 10 interacciones (el reproductor suma un archivo; ningún patrón agrega código propio). SUP-57 cambia: el paquete puede leer `student_name` si el curso lo pide; `student_id` nunca. No se verificó en Moodle, Blackboard, Chamilo ni Canvas reales en qué formato entregan `student_name` (regla 4): si un LMS lo da vacío, no hay saludo.

## ADR-028 · Escenas del kit para las pantallas

- **Contexto:** el 2026-12-16 el responsable del producto compartió un SCORM de ejemplo hecho en Storyline (23 diapositivas, 14 videos) como referencia de lo que quieren los clientes. Su rasgo principal es una escena ilustrada recurrente a pantalla completa (por ejemplo, una oficina con pizarra) con el personaje dentro de la escena y el contenido sobre una zona fija. El reproductor armaba cada pantalla sobre el fondo plano del kit, con la ilustración al lado.
- **Decisión (aceptada el 2026-12-16, opción «Escenas del kit, ambos modos»):**
  - El kit acepta **hasta 3 escenas**. Cada una es una imagen de la biblioteca del cliente con su nombre, su licencia, la **zona del contenido** (desde la izquierda, desde arriba, ancho y alto, en % de la imagen; al menos 25 % de ancho y alto) y el **lado del narrador** (izquierda o derecha). Hay zonas predefinidas: pizarra, lado derecho y lado izquierdo.
  - Las escenas se **alternan por pantalla** (pantalla 1 la escena 1, pantalla 2 la escena 2, y así en ciclo).
  - Funciona en los **dos modos del personaje** (ADR-027): con el narrador animado, el SVG se para dentro de la escena en el lado elegido, solo en las pantallas cuya composición lo incluye; con el personaje del cliente en video, la pantalla que tiene clip lo usa a pantalla completa y la escena no se aplica.
  - En escritorio la escena ocupa la pantalla en 16:9 y el contenido va dentro de la zona; en celular la escena va arriba como cabecera y el contenido debajo (celular primero, decisión 10).
  - Las pantallas con una actividad o un video no llevan escena, para no achicar la interacción.
  - El paquete incluye las imágenes de las escenas y sus licencias en los créditos.
- **Entregas:**
  - Entrega 1 (implementada): escenas en el kit (Clientes y kits › Escenas de las pantallas), API `PUT /clientes/{clienteId}/kit/escenas`, reproductor, vista previa y paquete.
  - Entrega 2 (implementada): generar escenas con IA a partir de la dirección de arte del kit (Clientes y kits › Escenas de las pantallas › Generar escenas con IA), con el costo a la vista según el nivel de calidad (ADR-026). Nano Banana Pro dibuja la escena en 16:9 con la técnica, la luz y la paleta del kit (y sus referencias de estilo activas), deja libre la zona del contenido y el suelo del lado del narrador, sin personas ni texto. La escena queda como propuesta: el equipo la revisa y la agrega al kit o la descarta (nada se usa sin revisión humana).
- **Alternativas:** un modo de escenas solo para el narrador, descartado porque el cliente con personaje propio también quiere fondos variados; fondo de escena en todas las pantallas, incluidas las actividades, descartado porque reduce el espacio de la interacción en celular.
- **Supuestos:** la zona se define sobre la imagen en 16:9 (`object-fit: cover`); si la imagen tiene otra proporción se recorta. No se verificó con Nano Banana Pro real que la imagen respete la zona libre y el lado del narrador: por eso la escena generada es una propuesta que el equipo revisa y ajusta (zona y lado) antes de usarla.

## ADR-027 · Modo del personaje en el kit y video para redes como historia animada

- **Contexto:** el 2026-12-15, al ver el clip hablado del gato (Kling AI Avatar, ADR-025) junto al narrador SVG en la misma pantalla, el responsable del producto pidió otro enfoque. Si el cliente tiene su propio personaje, el SCORM completo debe usarlo: el video del personaje, con su fondo y su animación, como escena de cada pantalla, y el contenido y las preguntas encima. Asume que el costo sube a cambio de un resultado de mayor calidad. Pidió además que el video corto para redes convierta el material final del SCORM en una historia animada vertical, al estilo de las historias animadas de TikTok, con llamados a la acción. La decisión 7 de `CLAUDE.md` y ADR-025 limitan el video del personaje a «bienvenida, cierre y mensajes clave», y ADR-024 deja al SVG como personaje de las pantallas.
- **Decisión (aceptada el 2026-12-16, con las recomendaciones: zona del contenido elegida en el kit, izquierda por defecto; hasta 3 fondos por kit; video para redes de 60 a 90 s con el llamado a la acción al final y opcional a la mitad):**
  - **Modo del personaje, elegido en el kit** (Clientes y kits › Personaje propio del cliente), con el costo a la vista como en ADR-026:
    - **Narrador animado** (por defecto, el más económico): personaje SVG con bocas y gestos (ADR-024), sin cambios.
    - **Personaje del cliente en video**: cada pantalla con narración lleva un clip de Kling AI Avatar a pantalla completa, con su fondo, y el SVG no aparece en ninguna pantalla. Los títulos, los textos y las preguntas van en una capa sobre la zona libre del video, que se define en el kit (por ejemplo, el lado izquierdo y la franja superior). El kit acepta varios fondos o escenarios, que se alternan entre pantallas.
  - Una pantalla con clip nunca muestra también el SVG (SUP-438 ya lo aplica a los clips sueltos).
  - **Preguntas sobre el video:** las del video interactivo (marcadores, HU-1830) se reutilizan como capa sobre el clip. No hay un catálogo nuevo de interacciones (decisión 6).
  - **Video para redes como historia:** el worker (HU-1901) arma un video vertical de 9:16 a partir del curso aprobado. La IA reescribe el contenido como una historia con personajes, conflicto y cierre. Las escenas salen de las ilustraciones o de los clips del personaje, con subtítulos grandes, voz del kit y un cierre con llamado a la acción (enlace, «síguenos», «visítanos»), configurable al principio, en medio o al final. El estilo de animación lo elige el cliente entre las opciones que ofrezca el proveedor.
- **Costo orientativo** (tarifa vigente de Kling en `packages/schema/src/avatar-hablado.ts`: Standard USD 0,0562/s y Pro USD 0,115/s): un SCORM de 6 minutos narrados son unos 360 s, es decir, cerca de USD 20 en Standard o USD 41 en Pro por idioma, sin contar voz ni ilustraciones. Con inglés, el doble. Se muestra antes de generar y no se baja la calidad sin decisión del cliente (ADR-026).
- **Alternativas:** mantener el clip solo en bienvenida y cierre (ADR-025), descartado porque el cliente prefiere el resultado al costo; animar la foto del personaje en el navegador sin video, descartado porque no logra la calidad del clip; generar todo el SCORM como un solo video, descartado porque pierde la interacción, el seguimiento SCORM y la edición por partes.
- **Consecuencias:**
  - Modifica la decisión 7 de `CLAUDE.md` y precisa ADR-024 y ADR-025: el video del personaje del cliente puede cubrir todas las pantallas si el kit lo elige.
  - El paquete pesa más (un clip de 720p por pantalla). El validador ya advierte por tamaño según el LMS y no bloquea (decisión 11).
  - Fases propuestas:
    - P1: modo en el kit y clips por pantalla en la generación, con costo previo.
    - P2: capa de contenido y zona libre en el reproductor.
    - P3: fondos variados y preguntas sobre el clip (los fondos variados los reemplaza ADR-028, escenas del kit).
    - P4: video para redes como historia, con llamados a la acción. Entrega 1 (2026-12-16, SUP-446): plantilla «Historia» y un llamado a la acción con texto, enlace y posición (inicio, medio o final), como tarjeta de 3 s; el video sigue durando de 30 a 90 s. Entrega 2 (2026-12-16, SUP-447): la narración de cada pantalla reescrita como historia (IA-24 v4), dicha al exportar con la voz de esa pantalla, opcional y con su costo confirmado antes. Entrega 3 (2026-12-16, SUP-448): cada pantalla se ve con el clip del personaje a pantalla completa o, sin clip (o con la voz nueva), con su ilustración en grande; si no, la pantalla del curso. El estilo de animación del proveedor no se ofrece: no está verificado.
  - No se dice que Kling cambie el fondo de un clip ni que ofrezca estilos de animación hasta verificarlo con una prueba real.

## ADR-026 · Nivel de calidad de la generación, a elección del cliente

- **Contexto:** el responsable del producto observó el 2026-12-14 que los planes anteriores siempre buscaban bajar el costo de las APIs de IA (modelo más barato, esfuerzo medio, una sola variante, resolución mínima) y que eso puede afectar el resultado final. Pidió opciones que pongan más esfuerzo y más trabajo en la generación, a decisión del cliente.
- **Decisión:** cada generación corre con un **nivel de calidad** cerrado: `estandar`, `alto` o `maximo`. El nivel se guarda en el kit del cliente (lo heredan sus cursos) y cada curso, video o etapa puede pedir otro. Un solo catálogo (`NIVELES_CALIDAD` en `@aptio/schema`) dice qué cambia en cada nivel, y todos los ejecutores lo leen de ahí:

| Aspecto | Estándar (por defecto) | Alto | Máximo |
| --- | --- | --- | --- |
| Texto (estructura, guion, pantallas, traducción) | Modelo por defecto, esfuerzo medio, 3 intentos de validación | Esfuerzo alto, 3 intentos | Esfuerzo máximo, 5 intentos y una **segunda pasada**: la misma IA revisa su salida válida con criterios de revisor (fidelidad al material, alineación, claridad, errores) y entrega la versión mejorada, que se valida otra vez; si no valida, queda la primera |
| Ilustraciones | 2K, 1 referencia de estilo, 1 propuesta | 2K, 2 a 3 referencias, 2 propuestas por pantalla para elegir | 4K, 3 referencias, 3 propuestas por pantalla |
| Voz | Eleven v4 con la voz del kit | Igual, con revisión de pronunciación por la IA antes de sintetizar | Igual, y voz diseñada para el cliente si la pide |
| Avatar hablado | Kling Standard | Kling Pro | Kling Pro con plano medio propio por clip |

- **El cliente decide con el costo a la vista:** el gasto previsto (HU-1812) muestra el costo de la etapa en el nivel elegido y en los otros dos antes de confirmar. El nivel nunca sube solo. Si el plan de la organización (ADR-012) no incluye un nivel, se muestra deshabilitado con el motivo.
- **Trazabilidad:** cada `TrabajoIA` y cada recurso generado guardan el nivel con el que se hicieron, para comparar resultado y costo por nivel en Costos y Rentabilidad.
- **Alternativas:** un único nivel alto para todos (descartado: sube el costo de los clientes que compran por precio, S/ 1.500–1.800); dejar que el equipo cambie modelo y esfuerzo a mano en Conexiones IA (descartado: es por organización y por tarea, no por cliente ni por curso, y no muestra el costo antes de generar).
- **Consecuencias:** los números de cada nivel son el punto de partida y se calibran con los primeros cursos reales. El nivel `estandar` conserva el comportamiento actual, así que los cursos existentes no cambian.
- **Implementado (2026-12-14):** HU-2001. Catálogo `@aptio/schema/nivel-calidad`; el kit guarda el nivel del cliente (`PUT /clientes/{id}/kit/nivel-calidad`) y el proyecto, uno propio o null. Las tareas de texto lo aplican (esfuerzo, intentos, espacio de salida y segunda pasada) y cada `TrabajoIA` guarda su nivel. El costo que se muestra por nivel es, por ahora, el del texto; el de imágenes, voz y avatar se suma cuando esas etapas usen el nivel (M2 a M5). Las restricciones por plan quedan para cuando el área comercial defina qué plan incluye cada nivel (SUP-413).

## ADR-025 · Proveedores de IA para imágenes, voz y audio a través de fal.ai

- **Contexto:** el 2026-12-13 llegó la especificación «IA multimedia» (zip v5, copiada en `docs/ia-multimedia/`), con pruebas reales de modelos de imagen, voz y avatar. El responsable del producto la adoptó el 2026-12-14 como actualización a seguir. Cambia tres decisiones vigentes: la voz por defecto (decisión 8 de `CLAUDE.md`), el proveedor de ilustraciones (DA-03, Recraft) y el «nunca video» del personaje (decisión 7).
- **Decisión:** la del documento `docs/ia-multimedia/00-ADR-proveedores-ia-multimedia.md`, que este ADR numera:
  - **fal.ai es la plataforma para el material generado con IA:** ilustraciones, voz, música, efectos y avatar hablado. Una cuenta y una clave (`FAL_KEY`).
  - **Ilustraciones:** Nano Banana Pro en fal, en mapa de bits 16:9, sin texto dentro de la imagen, con el estilo fijado por referencias del kit. **Respaldo:** GPT Image 2.6 directo en OpenAI, para que una caída de fal no deje sin imágenes. Recraft en SVG queda como **estilo vectorial opcional** por kit.
  - **Voz:** ElevenLabs Eleven v4 en fal, con voces peruanas (Roxas principal, Mark respaldo, Aria último recurso) guardadas en el kit, y tiempos por palabra para los subtítulos. Google TTS y ElevenLabs directo siguen como opciones en Conexiones IA.
  - **Música y efectos:** bibliotecas generadas una vez y aprobadas, mezcladas con ffmpeg en el video.
  - **Avatar del cliente:** su propio personaje, con derechos y consentimiento en el kit, en ilustraciones nuevas con Nano Banana Pro y **hablando en video con Kling AI Avatar** solo en bienvenidas, cierres y mensajes clave.
- **Qué no cambia:** el personaje articulado en SVG con bocas y gestos (ADR-024) sigue siendo el personaje de las pantallas; el clip hablado es un medio más, como un video del cliente. El «motor de render» del zip es el mismo worker con ffmpeg que ya arma el video del curso y el video corto (HU-1816, HU-1828, HU-1901); no se construye otro.
- **Integración:** por la cola de fal con webhook firmado (Ed25519), consulta de respaldo, copia inmediata al almacén de Aptio y costo por petición con tarifas leídas de la API de fal (`docs/ia-multimedia/03-integracion-fal.md`). Todo detrás de interfaces de conector; cambiar de modelo es configuración.
- **Alternativas:** las del documento (contratos directos con cada fabricante, GPUs propias, modelo propio), descartadas por ahora con los criterios de revisión que el documento fija.
- **Consecuencias:** las fases e historias están en `docs/25-plan-ia-multimedia.md` (HU-2001 a HU-2018). Antes de producción: revisar los términos de fal, OpenAI y las voces de biblioteca (ADR-010), verificar en la primera integración real los campos marcados «verificar», y probar la velocidad de la voz en cursos.
- **Implementado (2026-12-14):** HU-2002, la conexión con fal: cliente de la cola (`@aptio/ai`, `clienteFalDesdeEntorno`), tabla `PeticionIA`, cola `fal` en el worker con consulta de respaldo y reintentos por tipo de error, y `POST /webhooks/fal` con la firma Ed25519. Las etapas de imagen, voz, audio y avatar se conectan en M2 a M5.
- **Implementado (2026-12-14):** HU-2003, el control de costo: tarifas leídas a diario de la API de fal (`TarifaIA`, aviso si cambian), costo previsto y registrado con las vigentes, conciliación semanal con aviso sobre el 5 % y topes de IA por curso y por video en cada plan. Con ella la fase M1 queda en código.
- **Implementado (2026-12-14):** HU-2004, Nano Banana Pro en la etapa de ilustraciones (`generarNanoBanana`, referencias de estilo del kit, PNG original y WebP de 1920 px para el paquete). Recraft sigue por defecto hasta HU-2006.
- **Implementado (2026-12-14):** HU-2005, el respaldo de ilustraciones: GPT Image directo en OpenAI (`generarGptImage`) cuando Nano Banana Pro sigue fallando tras los reintentos, con la trazabilidad del cambio; GPT Image también se elige como principal en la dirección de arte.
- **Implementado (2026-12-14):** HU-2006, el estilo vectorial opcional: Recraft en SVG con la paleta normalizada a los colores del kit y el control de reparto de color de la serie (código del anexo B). Nano Banana Pro es la propuesta cuando el kit tiene referencias. Con ella la fase M2 queda en código.
- **Implementado (2026-12-14):** HU-2007, la voz Eleven v4 por fal (`elevenlabs/tts/eleven-v4`) con voces principal, de respaldo y de último recurso en el kit; si una voz se retira, todo el curso se vuelve a narrar con la siguiente y se avisa al administrador. Google sigue como voz inicial del kit.
- **Implementado (2026-12-14):** HU-2008, los subtítulos con el tiempo de cada palabra desde los tiempos de Eleven v4 (código del zip), con la palabra escrita del diccionario y el plan B con Scribe v2 en fal.
- **Implementado (2026-12-14):** HU-2009, el audio del paquete en MP3 mono de 64 kbps a -16 LUFS (ffmpeg en dos pasadas). Con ella la fase M3 queda en código.
- **Implementado (2026-12-15):** HU-2010, las bibliotecas de música (MiniMax Music 2.0 y Stable Audio 2.5) y efectos (ElevenLabs Sound Effects V2) en fal, aprobadas por el administrador con su ficha.
- **Implementado (2026-12-15):** HU-2011, la mezcla del video con la música aprobada (baja 12 dB mientras se habla), los efectos de la plantilla y el volumen de las redes (-14 LUFS); IA-24 v3 propone el tono. Con ella la fase M4 queda en código.
- **Implementado (2026-12-15):** HU-2012, el personaje propio del cliente en el kit, con sus imágenes por vista, escenario, voz, rasgos y derechos (titular, licencia y consentimiento si es una persona real).
- **Implementado (2026-12-15):** HU-2013, la ficha del personaje del cliente: 4 imágenes de Nano Banana Pro (frente, plano medio, perfil y escenario) que se aprueban antes de usar al personaje.
- **Implementado (2026-12-15):** HU-2014, el personaje del cliente en las ilustraciones: IA-11 v3 elige las escenas y su ficha aprobada y su escenario van como referencias, sin logos ni texto.
- **Implementado (2026-12-15):** HU-2015, el avatar hablado: clips de Kling AI Avatar v2 a pedido por pantalla, con el modelo según el nivel, respaldo de Pro a Standard, posproceso con la narración original y entrada al curso con póster y subtítulos.
- **Implementado (2026-12-15):** HU-2016, la voz diseñada desde una descripción, probada en Eleven v4 antes de ofrecerla y elegible como voz principal del kit.
- **Implementado (2026-12-15):** HU-2017, la lista de control del paquete en Entrega (9 puntos con su arreglo, sin bloquear) y las respuestas de la evaluación en `cmi.interactions`.
- **Implementado (2026-12-15):** HU-2018, la importación de un curso anterior de Storyline como material, leído sin ejecutar su JavaScript. Cierra la fase M6.

## ADR-024 · Personaje articulado en SVG con Web Animations

- **Contexto:** el equipo interno pidió el 2026-12-11 un personaje que mueva manos, cuerpo, cabeza y boca según el contenido, y poder elegirlo, subirlo o generarlo. Hoy el personaje es un SVG con bocas A a X sincronizadas (decisión 7 de `CLAUDE.md`), parpadeo y 5 poses fijas (explicando, celebrando, pensando, advirtiendo y neutral) que cambian de golpe, una por pantalla.
- **Decisión:** el personaje sigue siendo un SVG, pero pasa de poses fijas a un esqueleto: grupos con nombre y punto de giro para cabeza, cejas, ojos, torso, brazos, antebrazos y manos. Los gestos (unos 12 base: saludar, señalar a cada lado, enumerar, pensar, advertir, celebrar, asentir, negar, encogerse, mirar a la pantalla y reposo con respiración) se animan con Web Animations en el reproductor, como pide DA-02, con transición entre uno y otro y la boca sincronizada encima (HU-1824). La línea de gestos de cada pantalla la propone la IA a partir de la narración y sus marcas de palabra (IA-23, HU-1825) y el diseñador la ajusta en la línea de tiempo. Las 5 poses actuales se vuelven gestos del catálogo, así que los cursos existentes siguen funcionando.
- **Personajes:** un catálogo de 4 personajes base hechos por el equipo gráfico (dos estilos, ilustrado y plano, con dos personajes cada uno), una plantilla y un validador de capas para subir uno del cliente (HU-1826) y, después, la generación con IA a partir del kit (HU-1827), siempre revisada por el diseñador gráfico.
- **Alternativas:** una herramienta externa de animación de personajes o Lottie por gesto (descartado: suma código y peso al paquete, no reutiliza las capas del kit y rompe el reproductor único); video del personaje (descartado por la decisión 7 de `CLAUDE.md`); seguir con poses fijas (lo que hay; es lo que el equipo ve como rígido).
- **Implementado (2026-12-12):** HU-1824. La plantilla de Ana trae el esqueleto (`esqueleto`, `art_*` con `data-pivote`) junto a sus poses fijas; el reproductor anima 13 gestos con Web Animations desde `ajustes.gesto` y `ajustes.gestos` (SUP-404).
- **Personaje generado con IA (2026-12-14):** HU-1827 lo arma con piezas sobre la plantilla de Ana, no con una imagen libre: la IA (IA-25) describe 3 personajes con piezas de un catálogo cerrado y los colores del kit, y el diseñador gráfico ajusta y decide. Todos pasan el validador de capas y se animan con los mismos gestos (SUP-411).
- **Consecuencias:** cada personaje necesita sus capas articuladas con nombre, lo que exige más trabajo al equipo gráfico la primera vez. Los gestos se validan con PT-01 (equipo y un cliente) antes de pasar a cursos reales. Se respeta «reducir movimiento»: con esa preferencia el personaje solo mueve la boca y parpadea.

## ADR-023 · Video del curso antes del video para redes

- **Contexto:** varias empresas piden video corto educativo antes que un paquete SCORM, porque el SCORM lleva evaluación y cualquier cambio vuelve al proveedor. Existe una especificación de Aptio Video (motor de render propio, música, mezcla y formatos verticales) que es un producto distinto del generador.
- **Decisión:** el curso se puede exportar como video narrado reutilizando lo que ya produce el generador: pantallas compuestas, narración por pantalla, subtítulos y tiempos. El worker toma una captura por pantalla y ffmpeg arma el video con movimiento suave de cámara, transiciones y el audio ya generado. No hay sistema de escenas nuevo ni motor de render propio (HU-1816).
- **Un solo sistema visual:** el video y el SCORM del mismo curso salen del mismo reproductor y del mismo kit. Cualquier salida futura en otro formato comparte kit, ilustraciones y animaciones; lo único que cambia por formato es la maquetación.
- **Aptio Video:** queda pospuesto, no descartado. Antes de retomarlo hay que renumerar su backlog, porque su propuesta choca con lo ya entregado: HU-1801 a HU-1804 son el módulo de Llaves (ADR-013), IA-21 es la IA revisora (ADR-017) y ADR-012 es organizaciones. Renumerar a HU-1900 en adelante, IA-22 en adelante y ADR nuevo.
- **Alternativas:** construir el motor propio ahora (descartado: meses de trabajo para llegar a lo que ya se obtiene a mano); apoyarse en la API de una herramienta de diseño externa (descartado: el cliente final usa Aptio dentro de la plataforma y no puede necesitar una cuenta de otra herramienta).
- **Consecuencias:** el video del curso no iguala a una pieza con movimiento continuo y transformación de elementos; es un video narrado con buena imagen. Se acepta esa diferencia a cambio de entregarlo sin costo extra de IA. Si más adelante hace falta movimiento real, el escalón siguiente es capturar la animación de cada pantalla, no escribir otro sistema.
- **Implementado (2026-12-12):** HU-1816 exporta el formato `VIDEO`: Chromium sin ventana en el worker para las capturas y ffmpeg para los tramos, la unión y los subtítulos (SUP-403).
- **Escalón siguiente aplicado (2026-12-12):** HU-1828 captura la animación de cada pantalla, como preveían las consecuencias: el worker graba el reproductor en marcha cuadro a cuadro con un reloj controlado, en lugar de una captura fija con acercamiento. Sigue sin haber motor de render propio (SUP-408).
- **Video para redes aplicado (2026-12-12):** HU-1901 arma el video corto de 30 a 90 s con el mismo reproductor, el mismo kit y la misma grabación: la IA propone el guion (IA-24) con pantallas del curso, gancho y cierre, y se exporta en 9:16, 1:1 o 16:9. Aptio Video (música, mezcla y motor propio) sigue pospuesto (SUP-409).
- **Plantillas de video aplicadas (2026-12-12):** HU-1902 agrega 5 plantillas al guion del video corto (dato impactante, mito o realidad, paso a paso, pregunta al espectador y caso) con IA-24 v2. No cambian la grabación ni el paquete: son reglas sobre el guion que la IA sigue y que se comprueban al validar y al exportar (SUP-410).
- **Numeración aplicada (2026-12-11):** el plan de evolución aprobado usa HU-1901 y HU-1902 para el módulo de videos cortos y reserva IA-22 (animación con intención), IA-23 (gestos del personaje) e IA-24 (guion de video corto). El escalón de «capturar la animación de cada pantalla» es HU-1828.

## ADR-022 · Entorno del piloto interno en VPS

- **Contexto:** la infraestructura en AWS CDK (`infra/`) y el despliegue continuo con OIDC están escritos (HU-1405), pero el piloto interno no va a AWS: va a un VPS de Contabo ya adquirido, para probar con el equipo antes de llevarlo a una arquitectura mayor.
- **Decisión:** el piloto corre en el VPS con `docker-compose.vps.yml` y PM2 (`ecosystem.config.cjs`). `infra/` y el workflow `deploy-pruebas.yml` quedan en el repositorio sin uso; no se borran.
- **Almacenamiento:** el material del cliente va a Backblaze B2 con `ALMACEN_CIFRADO=sse` (ADR-016), nunca al disco del VPS. Sale LocalStack del despliegue: es un emulador de desarrollo y no es un almacén durable.
- **Credenciales:** `docker-compose.vps.yml` traía `POSTGRES_PASSWORD: password123` y Redis sin clave, en un repositorio público. Antes de usarlo en el piloto, las credenciales pasan a variables de entorno fuera del repositorio y se cambian.
- **Lo que AWS iba a resolver y pasa al VPS:** `trust proxy` detrás de Nginx, correo saliente por SMTP con SPF, DKIM y DMARC, `ffmpeg` y Rhubarb instalados, concurrencia del worker limitada a dos o tres trabajos, y copias de seguridad con `pg_dump` de PostgreSQL 16 contra un bucket de respaldos.
- **Alternativas:** desplegar en AWS como estaba previsto (descartado por costo y por querer probar internamente primero); usar el Object Storage del propio VPS (descartado: no acepta el cifrado administrado y mezcla los archivos del cliente con el servidor de la aplicación).
- **Consecuencias:** el entorno del piloto no es el de producción, así que lo probado allí no garantiza el comportamiento detrás de una CDN. Las historias que dependen de CDN quedan pendientes de verificación hasta la arquitectura siguiente.
- **Aplicado en el repositorio (2026-12-11, SUP-387):** el compose del VPS lee las claves de `.env.vps` (fuera de git, con `.env.vps.example` como plantilla) y no arranca sin ellas; Redis exige clave; LocalStack sale del despliegue y Mailpit solo arranca con el perfil `correo-local`. Los pasos del servidor (Nginx, SMTP, ffmpeg, Rhubarb y respaldos) están en `docs/manuales/Manual-Sistema.md`.

## ADR-021 · SCORM dinámico como salida opcional

- **Contexto:** el cliente puede corregir en Aptio, pero el paquete ya está cargado en su LMS: la corrección no llega sin exportar y volver a subir, y ahí vuelve a necesitar al proveedor. Es la segunda mitad del problema que ADR-020 resuelve a medias.
- **Decisión:** se agrega una salida SCORM dinámica: un envoltorio pequeño que se sube una vez al LMS y trae el contenido desde el servidor en cada lanzamiento (HU-1815). El paquete autocontenido sigue siendo el predeterminado. En la vista de Entrega se elige, con una línea que explica la diferencia.
- **Alternativas:** solo paquete autocontenido (lo que hay; descartado porque obliga a volver a subir por cada corrección); publicar el curso como enlace externo fuera del LMS (descartado: pierde el seguimiento SCORM, que es lo que la empresa necesita para la constancia).
- **Consecuencias:** quien elija dinámico hace depender su capacitación de la disponibilidad del servidor, y eso hay que decirlo al contratar. Obliga a tratar la disponibilidad del VPS como un compromiso con el cliente y no solo como un entorno interno.
- **Implementación (2026-12-12, HU-1815):** formato `SCORM12_DINAMICO` en Entrega. El envoltorio (manifiesto, `index.html` y `aptio-envoltorio.js`) trae el reproductor, los datos y los recursos de `/api/v1/scorm-dinamico/{token}/` y busca la API SCORM desde su propia ventana, así el seguimiento es el mismo del paquete autocontenido. Cada exportación dinámica publica la versión del curso con el mismo token (`PublicacionDinamica`); la publicación se desactiva o reactiva desde Entrega. La verificación avisa que el curso depende del servidor. Probado con el LMS de prueba; falta Moodle 4.5 y SCORM Cloud (SUP-399).

## ADR-020 · La evaluación la edita el cliente

- **Contexto:** el editor permite cambiar composición, capas, imágenes y disparadores, pero no la actividad: las preguntas, opciones y respuestas las genera la IA y desde la interfaz no se vuelven a tocar. Es justo lo que el cliente quiere corregir, y la razón por la que muchas empresas prefieren pedir un video en lugar de un SCORM.
- **Decisión:** la actividad de una pantalla se edita desde el editor (HU-1814), con validación contra el esquema del curso antes de guardar. Editarla devuelve la pantalla a borrador, como cualquier otro cambio, y queda en auditoría. Editan los roles que editan pantallas y, cuando la organización lo habilita, el revisor del cliente.
- **Alternativas:** dejar la corrección en manos del equipo productor (lo que hay; descartado porque es la dependencia que el cliente quiere romper); regenerar la actividad con IA en lugar de editarla a mano (descartado: una corrección menor no debe costar créditos ni cambiar el resto).
- **Consecuencias:** el cliente puede dejar una evaluación peor que la generada. Se asume: la alternativa es que no pueda tocarla. El control de calidad sigue avisando sobre lo que esté mal formado.
- **Implementación (2026-12-11, HU-1814):** formulario «Actividad» en el editor y en Revisión para el quiz (también la evaluación con nota), verdadero o falso y la decisión; `PUT /cursos/{id}/pantallas/{pantallaId}/actividad` valida, devuelve la pantalla a borrador y audita `ACTIVIDAD_EDITADA`. El permiso del revisor del cliente se habilita por cliente (`revisorEditaActividad`), no para toda la organización (SUP-398). Las demás actividades siguen con «Ajustar con IA».

## ADR-019 · Aprobación y cobro por elemento

- **Contexto:** ADR-017 detiene cada etapa para que una persona apruebe, pero la unidad es la etapa entera. En las etapas que producen muchas piezas (ilustraciones, narraciones) rechazar una obligaría a rehacer todas, y lo que más molesta del generador es gastar créditos en algo que después se rehace por un detalle.
- **Decisión:** en las etapas que producen una pieza por pantalla, la aprobación y el cobro son por elemento (HU-1807). Cada pieza se aprueba, se rehace con su propia indicación o se reemplaza por una de la biblioteca. Solo se llama al proveedor por las que se rehacen, y solo esas suman al límite de gasto del mes.
- **Variantes:** un pedido puede resolverse con varias variantes generadas en una sola llamada, de las que se elige una (HU-1806). Descartar las demás no vuelve a llamar al proveedor.
- **Antes de gastar:** la vista muestra el gasto previsto de la etapa contra lo que queda del límite mensual antes de encolar (HU-1812).
- **Alternativas:** aprobar la etapa completa como en ADR-017 (descartado: una imagen mala tiraría veinte); cobrar también las descartadas de un lote de variantes (descartado: ya se pagaron al generarse, cobrarlas dos veces sería un error de registro).
- **Consecuencias:** `TrabajoIA` deja de corresponder uno a uno con la etapa y pasa a registrar llamadas por pieza, lo que cambia cómo se agrupa el costo en Rentabilidad. Hay que revisar esa vista al implementarlo.
- **Implementación (2026-12-11, HU-1807, HU-1806 y HU-1812):** en Ilustraciones, después del lote, cada imagen se deja, se rehace con su indicación (con 1 a 4 variantes en una sola llamada), se cambia por una de la biblioteca del cliente o se elige otra variante. Solo las rehechas llaman al proveedor; cada llamada es un `TrabajoIA` con su número de imágenes. Costos y Rentabilidad suman `costoUsd` por proyecto y por tarea, así que no cambian; lo que cambia es que cuentan llamadas, no etapas. El gasto previsto se muestra antes de confirmar y avisa sin bloquear (SUP-395 a SUP-397). Las narraciones siguen aprobándose por etapa.

## ADR-018 · Dirección de arte por curso

- **Contexto:** la etapa Pantallas ya produce un `PedidoImagen` por pantalla con su descripción, pero no hay ejecutor que los dibuje. Si se conecta un proveedor y se resuelve cada pedido por separado, salen veinte imágenes correctas que no conversan entre sí, y el resultado se ve peor que sin imágenes. Lo que hace que un curso se vea profesional no es la calidad de una ilustración suelta sino la consistencia de la serie.
- **Decisión:** antes de generar nada, el curso tiene una dirección de arte derivada del kit: paleta exacta del kit, técnica, luz, un escenario o elemento recurrente y reglas que valen para todas (sin personas reconocibles, sin texto dentro de la imagen, fondo del kit). Las veinte se generan con ese estilo y una referencia común (HU-1805). La dirección se guarda en el kit del cliente y la heredan sus cursos siguientes (HU-1808).
- **Muestra antes del lote:** se generan unas pocas imágenes de muestra y se aprueban antes de lanzar las veinte, para que una dirección equivocada cueste centavos y no el lote entero.
- **Formato:** se prefiere un proveedor que devuelva SVG nativo, porque respeta el color exacto del kit, escala sin peso y mantiene liviano el paquete SCORM. El proveedor queda decidido el 2026-12-11 con el plan de evolución: Recraft, y Adobe Firefly solo para el cliente que exija indemnización (DA-03 resuelta; los términos se confirman al contratar, `docs/19-proveedores-y-licencias.md`).
- **Alternativas:** generar cada imagen con su propia descripción, sin estilo común (descartado: es lo que produce el resultado inconsistente); dibujar las ilustraciones a mano por el equipo gráfico (descartado: es justo el costo que el producto quiere bajar); usar solo la biblioteca de piezas del kit (lo que hay hoy, insuficiente para un curso completo).
- **Consecuencias:** cambiar la dirección de arte a mitad de un curso obliga a rehacer las imágenes ya generadas, porque dejarían de pertenecer a la misma serie. La vista debe advertirlo.
- **Implementación (2026-12-11, HU-1805 y HU-1808):** la etapa 5 dibuja una muestra de 4 imágenes y, aprobada, el resto; rehacer la muestra con indicaciones no cobra el lote. El estilo común lo agrega el código a cada prompt (IA-11 v2 solo describe sujeto y escena). La dirección se guarda en `KitMarca.direccionArte` y se edita en el kit; al aprobar una muestra con la dirección propuesta se guarda si el kit no tenía una (SUP-393, SUP-394). Recraft queda conectado en código y sin probar con una clave real (SUP-392).

## ADR-017 · Revisión humana en cada etapa de la generación

- **Contexto:** el responsable del producto pidió el 2026-12-03 que ninguna etapa pase a la siguiente sin intervención humana, con retroalimentación estructurada (qué conservar, qué quitar, qué agregar o ampliar, contenido adicional y comentarios) y una IA que revise que se cumplió lo pedido. Hasta ahora el generador corría las 11 etapas seguidas y la revisión era al final.
- **Decisión (fase 1, entregada):**
  - Estado nuevo `EN_REVISION` (EstadoTrabajo): cada etapa con ejecutor termina en `EN_REVISION` y la generación se detiene en `EN_REVISION`, sin ocupar el worker. Cuenta como generación activa (no se lanza otra) y se puede cancelar; «Continuar» vuelve a la revisión pendiente.
  - Modelo `RevisionEtapa` (una fila por ronda: `APROBADA` o `REHACER`, indicaciones, autor, fecha) con historial en `GET /generaciones/{id}/etapas/{etapa}`.
  - `POST …/etapas/{etapa}/aprobar` marca la etapa `COMPLETADO` y reencola la generación, que sigue con la siguiente etapa. `POST …/etapas/{etapa}/rehacer` guarda las indicaciones y vuelve a correr solo esa etapa con la propuesta anterior; se rechazan las indicaciones vacías, las demasiado largas y las contradicciones exactas (el mismo elemento en Conservar y en Quitar), y hay hasta 5 rondas de rehacer por etapa (`MAX_RONDAS_REHACER`).
  - En la fase 1 rehacer con indicaciones está en las etapas 1 a 3 (resumen, estructura y guion) con prompts nuevos: IA-02 v2, IA-04 v4 e IA-05 v3. Reciben `<propuesta_anterior>` e `<indicaciones_disenador>` como datos neutralizados y corrigen la propuesta en lugar de empezar de cero. Al rehacer la etapa 1 se mantiene el mapa de temas (los ids que cita el diseñador siguen valiendo) y solo se resumen los temas nuevos. En las demás etapas la persona aprueba y ajusta en su vista o en el editor.
  - La regeneración de narraciones (HU-0703) no se detiene: es un pedido explícito de la persona sobre algo ya revisado.
- **Fase 2 (entregada):** la tarea IA-21 «Verificación de las indicaciones del diseñador» corre después de rehacer una de las etapas 1 a 3. Recibe las indicaciones numeradas (el comentario cuenta como una), la propuesta anterior, la nueva y lo ya aprobado (objetivos e ideas clave) y devuelve por indicación «cumplida», «parcial» o «no cumplida» con su explicación, las contradicciones (con los objetivos, el material, entre indicaciones o con las reglas de la etapa), hasta 5 mejoras escritas como indicaciones y una recomendación (aprobar, revisar o rehacer). Con un proveedor real se exige un veredicto por número enviado; el texto de cada indicación se toma de lo que escribió la persona. El informe se guarda en `RevisionEtapa.verificacion` y se ve en el panel, donde «Pedir estas mejoras en otra ronda» las copia a «Agregar o ampliar». Informa y no bloquea: si la IA falla tras sus reintentos, la ronda guarda el error y la etapa queda para revisar igual. Su costo se suma al de la etapa. Usa la conexión de texto de la organización (como IA-01 a IA-05).
- **Fase 3, parte 1 (entregada):** rehacer con indicaciones también en las etapas 4 (Pantallas) y 10 (Control de calidad), las otras dos que usan IA de texto. Voz, boca y subtítulos se derivan del texto ya aprobado y siguen solo con aprobar; las etapas 5, 9 y 11 todavía no tienen ejecutor.
  - **Pantallas** (IA-15 v3 e IA-07 v3): solo se rehacen las pantallas afectadas. Si las indicaciones citan pantallas en Elemento (`p04`), se recomponen esas; una indicación sin pantalla, con un elemento que no es una pantalla, o el comentario general, recomponen todas menos las que estén solo en Conservar (`pantallasARehacer`). Cada pantalla recibe su composición anterior y solo las indicaciones que le tocan (`indicacionesDePantalla`); las demás se copian de la propuesta anterior.
  - **Control de calidad** (IA-12 v3): cada lote recibe sus observaciones anteriores y las indicaciones (por ejemplo, no marcar el tuteo del cliente).
  - IA-21 verifica también estas dos etapas; de Pantallas recibe solo las pantallas y advertencias, sin los modelos del kit ni las huellas.
- **Fase 3, parte 2 (entregada):** en las etapas 1 a 3, «Corregir textos y aprobar» deja corregir a mano los textos de la propuesta sin otra ronda de IA: ideas clave y acta de omitidos; texto y verbo de cada objetivo, títulos de módulos y cápsulas y propósito de cada pantalla; título, texto en pantalla, narración, visual, consigna y notas del guion. `POST …/aprobar` recibe `ediciones` (`[{ id, campo, valor }]`, hasta 300). `aplicarEdiciones` (`@aptio/schema/generacion`) solo toca esos textos sobre una copia: los ids y la forma no cambian, porque las etapas siguientes y las indicaciones los citan; para quitar, agregar o reordenar se usa «Rehacer con indicaciones». Un campo desconocido, vacío (salvo las notas) o demasiado largo rechaza todo (422 EDICIONES_NO_VALIDAS). En el guion se recalculan las palabras y las advertencias, y el origen de cada pantalla corregida queda como revisado. La propuesta corregida reemplaza a `detalle.datos` y los cambios quedan en `RevisionEtapa.ediciones` y en la auditoría.
- **Extensión (HU-1823, 2026-12-11):** «Corregir textos y aprobar» también en la etapa 4 (Pantallas), con los textos visibles de cada pantalla; el curso cambia con ella (SUP-388).
- **Fase siguiente:** ninguna prevista; las etapas 5 a 11 se siguen corrigiendo en su vista o en el editor.
- **Alternativas:** revisar solo al final (lo que había; descartado por pedido del responsable); aprobar automáticamente si nadie responde en un plazo (descartado: la revisión humana es obligatoria); pasar las indicaciones como texto libre (descartado: los campos estructurados permiten detectar contradicciones y, en la fase 2, verificar cada indicación).
- **Consecuencias:** una generación completa necesita una aprobación por etapa, así que tarda lo que tarde el equipo en revisar; el costo de IA crece con cada ronda de rehacer (por eso el límite de 5). Las pruebas del generador que no prueban la revisión usan `revisionHumana: false`.

## ADR-015 · Gemini como alternativa de IA de texto

- **Contexto:** el responsable del producto pidió el 2026-12-02 poder usar Gemini con su API, igual que ChatGPT (ADR-014). Claude sigue siendo el proveedor por defecto.
- **Decisión:**
  - `@aptio/ai` suma `proveedorGemini` sobre `generateContent` del SDK oficial `@google/genai`, con el mismo contrato `ProveedorTexto`: los mismos prompts versionados (con el esquema de salida en el sistema, SUP-370), la respuesta en JSON (`responseMimeType: application/json`) y la validación con Ajv en `ejecutarTarea`, con sus reintentos. Un pedido bloqueado, un corte por el límite de tokens o por seguridad son error; nunca se guarda a medias.
  - No se envía `responseJsonSchema`: la guía de salidas estructuradas de Gemini dice que ignora las palabras del esquema que no admite y que puede rechazar esquemas grandes o muy anidados (IA-07 pasa de 7 000 caracteres); Ajv valida igual.
  - Se usa `generateContent`, que Google marca como API anterior («legacy») frente a la nueva API de Interactions, porque es la que documenta en detalle la salida JSON, el razonamiento y el consumo en el SDK; pasar a Interactions queda pendiente si Google retira `generateContent`.
  - Cada organización elige Claude, ChatGPT o Gemini, y el modelo, por tarea de texto en **Empresa › Conexiones IA**. `IA_TEXTO_PROVEEDOR=gemini` lo vuelve el proveedor por defecto (también del chatbot y del SEO para IA).
  - La llave es `GEMINI_API_KEY` (Google AI Studio), en el entorno o en **Configuración › Llaves › IA**, con «Probar» (lista los modelos, sin costo). Modelos con tarifa registrada: `gemini-4-carbon` (por defecto desde el 15-12-2026; `gemini-4-argon` quedó retirado por Google y se cambia solo por él, SUP-433), `gemini-3.8-flash` y `gemini-3.5-flash-lite`; las variables `GEMINI_MODEL_TEXTO`, `GEMINI_MODEL_RAPIDO`, `GEMINI_MODEL_PANTALLAS` y `GEMINI_ESFUERZO` (low, medium o high) son las equivalentes a las de Anthropic.
  - El razonamiento se cobra como salida y la lectura de caché implícita se registra aparte.
- **Alternativas:** Gemini por Vertex AI (descartado por ahora: pide un proyecto de Google Cloud y credenciales de servicio; la API de Gemini con llave es igual a como se conectan Claude y ChatGPT); enviar el esquema como `responseJsonSchema` (descartado por los límites anteriores).
- **Consecuencias:** las salidas de Gemini pasan por los mismos esquemas y casos (`packages/ai/casos/loto/`); hace falta probar con una llave real antes de usarlo en un cliente. ADR-010 aplica: solo el nivel de pago, donde la página de precios de Google dice que el contenido no se usa para mejorar sus productos (en el nivel gratuito sí se usa).

## ADR-016 · Cifrado del almacén configurable

- **Contexto:** el sistema guardaba todo objeto con `ServerSideEncryption: aws:kms` y la clave de `KMS_KEY_ID` (ADR-009), lo que obliga a usar S3 de AWS con KMS. El equipo que despliega en un VPS (Contabo) quiere usar Backblaze B2, y la auditoría técnica del 2026-12-03 indica que su API compatible con S3 no acepta `aws:kms`. Además, en el VPS se estaba usando LocalStack, que es solo para desarrollo.
- **Decisión:**
  - La variable `ALMACEN_CIFRADO` elige el cifrado de cada objeto: `kms` (por defecto, sin cambios frente a ADR-009), `sse` (cifrado AES256 del proveedor, cabecera `x-amz-server-side-encryption: AES256`, sin nada de KMS) o `ninguno` (sin cabeceras de cifrado).
  - `ninguno` no se permite con `NODE_ENV=production`: la API y el worker no arrancan. Un valor desconocido también detiene el arranque.
  - El mismo modo se aplica a la subida directa, a la URL firmada (se firman solo las cabeceras del modo), a la revisión de la subida (`SIN_CIFRADO` compara con `aws:kms` o `AES256`), a los respaldos y a `pnpm almacen:preparar`.
  - La bóveda de llaves (HU-1801) no cambia: en un VPS sin KMS ya usa `BOVEDA_CLAVE_MAESTRA`.
- **Alternativas:** cifrar en la aplicación antes de subir (descartado por ahora: rompe la subida directa del navegador con URL firmada y la verificación del tipo por contenido); SSE-C con una clave propia (descartado: el navegador tendría que conocer la clave para subir).
- **Consecuencias:** con `sse` los documentos del cliente siguen cifrados en reposo, pero con la clave del proveedor y sin el registro de uso de KMS. No está verificado contra una cuenta real de B2 que acepte `AES256` en la URL firmada; hay que comprobarlo con una subida de prueba antes de usarlo con un cliente. En la nube de AWS (HU-1405) se mantiene `kms`.

## ADR-035 · Ilustraciones con Gemini 3 Pro Image directo en Google

- **Contexto:** el responsable del producto pidió el 2026-12-28 dejar el sistema funcionando sobre la cuenta de Google, sin depender del saldo de fal. De las tareas que gastan, solo las ilustraciones no podían hacerlo. Nano Banana Pro es el nombre comercial de `gemini-3-pro-image`, de Google; fal lo revende.
- **Decisión:**
  - Se agrega el proveedor `gemini-image`, «Gemini 3 Pro Image (Google)», con `generateContent` del SDK `@google/genai` que ya usa el texto y la misma `GEMINI_API_KEY`. No se reutiliza el nombre `nano-banana`: ya significa «por fal» en kits, licencias y costos guardados.
  - Usa el mismo prompt, las mismas referencias y los mismos campos de fondo y suelo que Nano Banana Pro.
  - Respaldo automático: `nano-banana` y `gemini-image` caen en `gpt-image`; `gpt-image` cae en `gemini-image` (antes, en `nano-banana`, que exige saldo en fal). Recraft y Firefly siguen sin respaldo.
  - Nada se quita, no se migran kits y el proveedor por defecto sigue siendo `nano-banana`: el cambio se hace kit por kit.
- **Alternativas:** cambiar por dentro lo que significa `nano-banana` (descartado: rompe la trazabilidad de lo ya generado); dejar GPT Image como principal (sigue disponible; la dirección de arte aprobada se hizo con el modelo de Google); un modelo de Google más barato (queda para después: obliga a volver a aprobar la calidad).
- **Consecuencias:** hace falta un proyecto de Google con facturación activa. Una organización que use GPT Image y solo tenga `FAL_KEY` se queda sin respaldo hasta cargar `GEMINI_API_KEY`. Está probado con respuestas simuladas; falta una ilustración con una llave real, comparada con una de Nano Banana Pro.

## ADR-036 · El lienzo llena la ventana

- **Contexto:** el 2026-12-30 el responsable del producto subió un curso a SCORM Cloud y lo vio chico, con franjas blancas a los lados, el botón «Comprobar» cortado y un aspecto poco atractivo. En una ventana de 1920 × 955, el lienzo 16:9 fijo de la ADR-030 dejaba sin usar el 30 % del ancho, y la fila de «Escuchar narración» le quitaba alto. Clasificar, con 8 elementos y 4 grupos, medía más que su zona aun con la letra al 70 %.
- **Decisión:** el lienzo conserva 720 de alto y crece a lo ancho (hasta 2,8 veces su alto), o conserva 1280 de ancho y crece a lo alto, para llenar la ventana. La pantalla con elementos agregados o corridos a mano en el editor sigue en 16:9 exacto. La ilustración de fondo va a la derecha con su proporción y se funde con el color de la pantalla; las actividades ocupan todo el alto en un panel con franja de título, y el narrador se achica. «Escuchar narración» pasa al pie. Clasificar muestra un elemento a la vez. La letra baja hasta el 80 %, no el 70 %, y si aun así no cabe, la zona se desplaza con el botón de seguir pegado abajo.
- **Alternativas:** agrandar solo el 16:9 (las franjas siguen en toda ventana más ancha); dejar que el contenido fluya sin lienzo (vuelve el scroll que la ADR-030 quitó); reducir más la letra (ilegible).
- **Consecuencias:** la misma pantalla se ve con más o menos aire según la ventana, y el fondo del kit se recorta un poco arriba y abajo en ventanas muy anchas. No cambia el JSON del curso ni el kit. Los paquetes ya exportados no cambian: hay que exportarlos de nuevo.

## ADR-037 · Movimiento de las ilustraciones con Gemini Omni

- **Contexto:** el responsable del producto pidió el 2026-12-30 generar animaciones con la API de Gemini y eligió «Ilustraciones, donde yo elija»: un botón por pantalla, con el costo antes de generar y la imagen fija de respaldo.
- **Decisión:**
  - `gemini-omni-1.2-flash`, por la API de Interactions del SDK `@google/genai` y la misma `GEMINI_API_KEY`. La ilustración va como primer y último cuadro, para que el clip de 8 s se repita sin salto.
  - El worker le quita el sonido, recorta el relleno para que conserve la proporción de la imagen y lo comprime. Se guarda en el bloque `imagen` como `movimiento: { recursoId, de }`; `de` es la imagen de la que salió, y si se reemplaza, el video deja de usarse.
  - El reproductor lo pone encima de la imagen, mudo, en bucle y con botón de pausa (WCAG 2.2.2). Con «reducir movimiento», en el editor, en el video narrado o si no carga, va la imagen.
  - Nunca se genera solo: cada clip lo pide una persona que vio el costo. Cuenta en el límite mensual de Ilustraciones y se intenta una sola vez.
- **Alternativas:** animar por código las capas de la ilustración (gratis, pero la ilustración es una sola imagen, sin capas); Kling o Veo por fal (exige saldo en fal, que se quiso evitar en la ADR-035); mover todas las ilustraciones al generar (encarece cada curso sin que alguien lo decida).
- **Consecuencias:** la decisión 7 no cambia: el personaje sigue siendo SVG, cuadros o el clip de Kling; este modelo no se usa para que hable. Cada clip cuesta unos US$ 0,56 según la página de precios del 30-12-2026 y agrega peso al paquete. Está probado con respuestas simuladas: falta un clip con una llave real para juzgar la calidad y el bucle.

## ADR-038 · La narración empieza sola

- **Contexto:** la lista de control pedía que nada sonara solo (HU-2009), con la excepción del personaje hablado (ADR-033). El responsable del producto pidió el 2026-12-31 que la narración sea automática en vez de pulsar «Escuchar narración» en cada pantalla.
- **Decisión:** la narración arranca al llegar a cada pantalla y el botón queda para pausarla (WCAG 1.4.2). Quien la pausa no la vuelve a oír sola hasta que la inicie. `navegacion.narracionAutomatica: false` la apaga por curso; si falta, está encendida, también en los cursos ya hechos. Los videos del cliente siguen sin arrancar solos y, al reproducirlos, detienen la narración.
- **Alternativas:** dejarla apagada y encenderla curso por curso (contradice el pedido); poner una pantalla de «Empezar» para que también suene la primera (agrega un paso; se puede revisar si molesta).
- **Consecuencias:** los navegadores suelen bloquear el sonido hasta el primer toque: en la primera pantalla puede quedar el botón. Quien usa lector de pantalla puede oír dos voces hasta pausar la narración una vez. Los paquetes ya exportados no cambian. No se probó en cada LMS.
