# Plan IA multimedia (zip v5) por fases

Fecha: 2026-12-14. Origen: la especificación «Aptio SCORM · IA multimedia» del 2026-12-13 (zip v5), copiada sin cambios en `docs/ia-multimedia/` (documentos y código de referencia con sus 42 pruebas; las muestras de audio, imagen y video quedan en el zip de la carpeta del proyecto). El responsable del producto la adoptó el 2026-12-14 como actualización a seguir y pidió además opciones de mayor esfuerzo en la generación, a decisión del cliente.

Decisiones: **ADR-025** (proveedores multimedia a través de fal.ai) y **ADR-026** (nivel de calidad elegido por el cliente), en `docs/adr/README.md`.

## Cómo se lee este plan

- Las fases van en orden: cada una deja algo que se puede probar y la siguiente se apoya en ella.
- Toda historia que llama a un proveedor respeta el **nivel de calidad** (ADR-026): lee del catálogo `NIVELES_CALIDAD` qué cambia en su etapa, guarda el nivel en `TrabajoIA` y en el recurso, y muestra el costo de cada nivel en el gasto previsto (HU-1812).
- Todo funciona en **modo simulado** sin claves, como el resto del generador, con las respuestas reales de las pruebas del zip como muestras. Las claves reales (`FAL_KEY`, `OPENAI_API_KEY`) se prueban aparte, con la lista «verificar» de `docs/ia-multimedia/03-integracion-fal.md`.
- Nada de lo generado se publica sin revisión humana (ADR-017, ADR-019).

## Resumen de fases

| Fase | Qué deja | Historias |
| --- | --- | --- |
| M1 · Base: nivel de calidad y conexión con fal | El cliente elige el nivel y ve su costo; el worker habla con fal por cola y webhook, copia los archivos y registra el costo real | HU-2001, HU-2002, HU-2003 |
| M2 · Ilustraciones ricas | Ilustraciones en mapa de bits con el estilo de las referencias del kit, respaldo automático y estilo vectorial opcional | HU-2004, HU-2005, HU-2006 |
| M3 · Voz y subtítulos | Voz peruana con respaldo, subtítulos con el tiempo real de cada palabra y audio liviano para el paquete | HU-2007, HU-2008, HU-2009 |
| M4 · Música, efectos y mezcla | Bibliotecas aprobadas y mezcla con ducking y volumen de redes en los videos | HU-2010, HU-2011 |
| M5 · Avatar del cliente | El personaje del cliente con derechos, su ficha aprobada, en ilustraciones y hablando en clips | HU-2012 a HU-2016 |
| M6 · Calidad del paquete SCORM | Lista de control automática antes de entregar e importación de cursos anteriores de Storyline | HU-2017, HU-2018 |

## M1 · Base: nivel de calidad y conexión con fal

| Historia | Qué hace | Se acepta cuando |
| --- | --- | --- |
| HU-2001 · Nivel de calidad elegible (ADR-026) | Catálogo `NIVELES_CALIDAD` (estándar, alto, máximo) en `@aptio/schema`; el nivel se guarda en el kit del cliente y se puede cambiar por curso. Las tareas de texto lo aplican: esfuerzo del modelo, intentos de validación y, en máximo, una segunda pasada en la que la IA revisa y mejora su salida. Cada nivel muestra su costo antes de elegir. **Hecha (2026-12-14, CP-211 a CP-215)** | Un curso del cliente con nivel «alto» corre sus tareas de texto con esfuerzo alto y lo registra en cada `TrabajoIA`; el nivel por defecto deja todo como hoy; el gasto previsto muestra los tres costos antes de confirmar |
| HU-2002 · Conector fal (ADR-025) | Cliente de fal en el worker detrás de las interfaces `ProveedorImagen`, `ProveedorVoz`, `ProveedorAudio` y `ProveedorAvatar`; envío por cola con `webhookUrl`, tabla `PeticionIA`, webhook en la API con firma Ed25519 (código del zip, 10 pruebas), idempotencia, consulta de respaldo a los 5 y 20 minutos, copia inmediata al almacén, cabeceras de caducidad de 24 h y política de reintentos por tipo de error **Hecha (2026-12-14, CP-216 a CP-219)** | Un webhook con firma inválida responde 401; el mismo `request_id` dos veces no duplica nada; una petición sin webhook se recupera con la consulta de respaldo; el archivo queda en nuestro almacén |
| HU-2003 · Tarifas desde la API y conciliación | Tarea diaria que lee las tarifas de fal y actualiza `TARIFAS` (alerta si cambian); costo por petición con unidades × precio y marca de estimado; conciliación semanal contra el uso de fal con alerta sobre el 5 %; límite por curso y por video según el plan **Hecha (2026-12-14, CP-220 a CP-224)** | Una tarifa nueva cambia el costo previsto sin tocar código; una diferencia mayor al 5 % avisa al administrador |

## M2 · Ilustraciones ricas

| Historia | Qué hace | Se acepta cuando |
| --- | --- | --- |
| HU-2004 · Nano Banana Pro con referencias del kit | Etapa ILUSTRACIONES con `fal-ai/nano-banana-pro/edit`: prompt base del anexo, `<asunto>` del guion, 16:9 y 2K obligatorios, sin texto. El kit guarda 1 a 3 `ReferenciaEstilo` (del cliente o ilustraciones ya aprobadas, con su licencia). PNG original como evidencia y WebP de 1920 px para el paquete. Rehacer con indicaciones por el endpoint de edición. Por nivel: referencias, propuestas por pantalla y resolución. **Hecha (2026-12-14, CP-225 a CP-228)** | Las ilustraciones de LOTO salen 16:9, sin texto, en WebP de menos de 200 KB, con proveedor, modelo, prompt, referencias y costo guardados; rehacer una no toca las demás |
| HU-2005 · Respaldo en OpenAI | Conector de GPT Image 2.6 directo en OpenAI (tamaño horizontal siempre indicado, `quality: high`, salida en base64 al almacén, costo por tokens). Paso automático cuando Nano Banana Pro falla tras los reintentos. **Hecha (2026-12-14, CP-229 a CP-231)** | Con fal caído, la ilustración sale del respaldo y la trazabilidad lo registra; cambiar el principal es configuración |
| HU-2006 · Estilo vectorial opcional (Recraft) | El kit puede elegir el estilo plano en SVG: Recraft actual más normalización de paleta a los colores con rol del kit y control de proporciones (código del zip, 19 pruebas). **Hecha (2026-12-14, CP-232 a CP-234)** | Un SVG de Recraft queda con los colores exactos del kit y la serie se marca si se aleja del reparto de color de las referencias |

## M3 · Voz y subtítulos

| Historia | Qué hace | Se acepta cuando |
| --- | --- | --- |
| HU-2007 · Voz Eleven v4 por fal | Conector `elevenlabs/tts/eleven-v4` con los parámetros probados; el kit guarda voces principal, respaldo y último recurso (Roxas, Mark, Aria por defecto) y la velocidad de cursos y de videos. Si la voz falla, se pasa a la siguiente y se regenera todo el curso con ella para no mezclar voces **Hecha (2026-12-14, CP-235 a CP-237)** | LOTO se narra con la voz del kit; con la principal retirada, todo el curso sale con la de respaldo y el administrador recibe el aviso |
| HU-2008 · Subtítulos con tiempo por palabra | Tiempos por palabra desde los bloques por carácter de Eleven v4 (`tiempos-voz.ts`) y cortes por reglas horizontal y vertical (`subtitulos.ts`), código del zip con 13 pruebas. El diccionario de pronunciación guarda rangos para devolver la palabra original al subtítulo. Plan B: Scribe v2 en fal | Los subtítulos de LOTO siguen la voz palabra a palabra, nunca separan «25 kg» y muestran «EPP» aunque la voz lea «e pe pe» **Hecha (2026-12-14, CP-238 y CP-239)** |
| HU-2009 · Audio del paquete | Narración del paquete en MP3 mono de 64 a 96 kbps a -16 LUFS; nada suena solo, el alumno inicia el audio | Un minuto de narración pesa menos de 720 KB y suena al mismo volumen en todas las pantallas **Hecha (2026-12-14, CP-240 y CP-241)** |

## M4 · Música, efectos y mezcla

| Historia | Qué hace | Se acepta cuando |
| --- | --- | --- |
| HU-2010 · Bibliotecas de música y efectos | Tarea del administrador que genera pistas (MiniMax Music, Stable Audio) y efectos (ElevenLabs Sound Effects V2) en fal; cada pieza se escucha y se aprueba con su ficha (`PistaMusica`) antes de entrar | Solo las pistas aprobadas aparecen para elegir; cada una guarda modelo, prompt, petición y quién la aprobó **Hecha (2026-12-15, CP-242 a CP-245)** |
| HU-2011 · Mezcla del video | En el video del curso y el video corto: voz por escenas con pausa, música en bucle con ducking, efectos según la plantilla y normalización en dos pasadas a -14 LUFS y -1 dBTP; la IA del guion propone el tono de la música y el revisor la cambia | El video de LOTO mide -14 LUFS ± 1 y la música baja al menos 8 dB mientras se habla **Hecha (2026-12-15, CP-246 a CP-250)** |

## M5 · Avatar del cliente

| Historia | Qué hace | Se acepta cuando |
| --- | --- | --- |
| HU-2012 · Personaje del cliente en el kit | `PersonajeKit` con referencias por vista, escenario, voz, bloque de rasgos y derechos (titular, licencia, persona real con consentimiento). Validaciones al guardar y aviso para stock | No se guarda sin titular y licencia; una persona real exige el consentimiento **Hecha (2026-12-15, CP-251 a CP-253)** |
| HU-2013 · Ficha del personaje | Nano Banana Pro genera la ficha (4 imágenes: frente, plano medio, perfil y en su escenario); el cliente la aprueba y desde ahí son las referencias | Sin ficha aprobada no se genera ninguna ilustración con el personaje **Hecha (2026-12-15, CP-254 a CP-257)** |
| HU-2014 · Ilustraciones con el personaje | La etapa ILUSTRACIONES suma el bloque del personaje y su escenario como referencias; el logo del cliente va como capa, nunca generado | El personaje es reconocible en las ilustraciones aprobadas y ninguna trae texto ni logos inventados **Hecha (2026-12-15, CP-258 y CP-259)** |
| HU-2015 · Avatar hablado | Etapa AVATAR_HABLADO en las pantallas que marca el guion: narración, plano medio, Kling Avatar v2 (Pro o Standard según el nivel) por cola con webhook, posproceso con ffmpeg (audio original normalizado, 720p con `+faststart`), WebVTT y `<video>` con póster en el paquete; confirmación si el clip pasa de 30 s | El clip de bienvenida de LOTO pesa menos de 100 KB por segundo, usa la narración original y lleva subtítulos; si Pro falla, sale con Standard y queda registrado **Hecha (2026-12-15, CP-260 a CP-264)** |
| HU-2016 · Voz diseñada | Voz creada desde una descripción (diseñador de voces de ElevenLabs en fal) y guardada en el kit; resuelve la voz femenina peruana pendiente | La voz diseñada funciona en Eleven v4 y se puede elegir como principal del kit **Hecha (2026-12-15, CP-265 a CP-268)** |

## M6 · Calidad del paquete SCORM

| Historia | Qué hace | Se acepta cuando |
| --- | --- | --- |
| HU-2017 · Lista de control del paquete | Control automático antes de entregar con la lista de `docs/ia-multimedia/08-referencia-scorm-storyline.md`: nota e interacciones reportadas, `suspend_data` bajo 4.096 caracteres, nada con sonido automático, medios dentro de la meta de peso, sin restos de otros cursos del cliente, tipografías del kit, subtítulos en todo audio y video. El nombre del alumno **no** se lee del LMS: la regla de privacidad vigente prohíbe leer `cmi.core.student_name` (HU de diagnóstico), así que el paquete tampoco lo pide | El validador de entrega marca cada punto que falla con su arreglo y un curso de LOTO pasa la lista completa **Hecha (2026-12-15, CP-269 a CP-272)** |
| HU-2018 · Importar curso anterior de Storyline | El cliente sube su SCORM viejo; Aptio lee `html5/data/js/*.js` sin ejecutarlo, extrae textos, estructura y medios, y arma un material para el generador | Un paquete de Storyline 3 entra como material con sus textos y sus pantallas, sin ejecutar su JavaScript **Hecha (2026-12-15, CP-273 a CP-276)** |

## Identificadores reservados

- Historias: HU-2001 a HU-2018.
- Decisiones: ADR-025 y ADR-026.
- Tareas de IA: la revisión de pronunciación (nivel alto) y la propuesta de tono de música se registran como IA-26 e IA-27 cuando se implementen.
- Los casos de prueba se numeran desde CP-211, en el orden en que se entreguen las historias.

## Pendientes del zip que siguen abiertos

1. Velocidad de la voz en cursos: probar Roxas a 0.9 frente a Mark a 1.0 y elegir de oído.
2. Revisión de términos de fal, de OpenAI y de las voces de biblioteca (lista del ADR del zip), con criterio legal.
3. Primera integración real con `FAL_KEY`: verificar los campos marcados «verificar» en `03-integracion-fal.md`.
4. Calibrar los números de cada nivel de calidad con los primeros cursos reales.
