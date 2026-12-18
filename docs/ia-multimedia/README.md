# Aptio SCORM · IA multimedia: proveedores, integración, ilustraciones, audio y avatar del cliente

13 de diciembre de 2026.

## Decisiones

- **fal.ai es la plataforma para todo lo que se genera con IA:** ilustraciones, voz, música y efectos. El contrato, la cuenta y la factura son con fal.
- **Ilustraciones:** Nano Banana Pro en fal, en 16:9 y 2K, con referencias de estilo del kit del cliente. Cuesta US$ 0.15 por ilustración, unos US$ 3 por curso de 20.
- **Respaldo de ilustraciones:** GPT Image 2.6 Sunburst, directo en la cuenta de OpenAI de Aptio.
- **Voz:** ElevenLabs Eleven v4 en fal, a US$ 0.08 por cada 1,000 caracteres. Las voces son peruanas: Roxas (principal) y Mark (respaldo).
- **Avatar y gráfica del cliente:** el personaje se mantiene en ilustraciones nuevas con Nano Banana Pro, y habla con Kling AI Avatar v2 Pro (US$ 0.115 por segundo, unos 5 minutos de espera por clip). Se usa solo en bienvenidas, cierres y mensajes clave.
- **Video de un minuto:** cuesta alrededor de US$ 1. La animación y la mezcla las hace el motor de render propio.

## Qué leer y en qué orden

| Archivo | Para qué |
| --- | --- |
| `00-ADR-proveedores-ia-multimedia.md` | **La decisión de plataformas:** qué va por fal, qué por OpenAI, qué se descartó (Google directo, GPUs propias), revisión de términos y cuándo revisar la decisión |
| `03-integracion-fal.md` | **Cómo conectarse:** claves, cola con webhook y consulta de respaldo, verificación de firma, copia de archivos antes de que caduquen, control de costo, concurrencia, reintentos y respaldo por OpenAI |
| `HU-1805-anexo-ilustraciones.md` | Etapa ILUSTRACIONES: contrato con Nano Banana Pro y con el respaldo, prompt base, cambio en el kit, flujo, control de calidad y criterios de aceptación |
| `04-videos-audio-voz.md` | Audio de los videos y de los cursos: narración con Eleven v4, voces del kit con respaldo, diccionario de pronunciación, subtítulos, bibliotecas de música y efectos, mezcla con ffmpeg (probada) y costo por video |
| `06-avatar-del-cliente.md` | **Avatar y gráfica del cliente:** personaje en el kit (con derechos y consentimiento), ficha del personaje, flujo, prompts, contrato con Kling Avatar, posproceso con ffmpeg (probado), cómo va el video en el SCORM, costos y criterios de aceptación |
| `08-referencia-scorm-storyline.md` | Análisis de un SCORM real (SUNAT, Storyline 3) y **lista de control para los SCORM que entrega Aptio**: nota, reanudación, peso, accesibilidad y cómo leer un paquete de Storyline |
| `05-prueba-voces-modelos.md` | Prueba 3: cinco modelos y voces comparados, la decisión y los hallazgos técnicos sobre los tiempos por palabra |
| `07-prueba-avatar-cliente.md` | Prueba 4: la presentadora de SUNAT en escenas nuevas y hablando (Standard contra Pro), mediciones de sincronía, volumen y peso |
| `02-prueba-ilustracion-rica-modelos.md` | Prueba que eligió Nano Banana Pro, con las correcciones al ADR-018 |
| `01-prueba-proveedor-vectorial-recraft.md` | Primera prueba, en SVG plano. Superada en el proveedor; sus hallazgos de consistencia siguen valiendo |
| `HU-1805-anexo-B-estilo-vectorial-opcional.md` | Flujo vectorial (Recraft en SVG) como opción para clientes que quieran un estilo plano |
| `codigo/apps/worker/src/conexiones/` | `proveedores.ts` (interfaces de los conectores, incluido `ProveedorAvatar`) y `fal-webhook.ts` (verificación de firma de los webhooks, con 10 pruebas) |
| `codigo/apps/worker/src/etapas/narracion/` | `tiempos-voz.ts` (palabras con tiempo a partir de la respuesta de ElevenLabs) y `subtitulos.ts` (cortes y WebVTT), con 13 pruebas sobre respuestas reales de la prueba 3 |
| `codigo/apps/worker/src/etapas/ilustraciones/` | Normalización de paleta SVG y control de proporciones (flujo vectorial), con 19 pruebas |
| `muestras/prueba4-avatar/` | Referencias del cliente (uso interno), escenas generadas, videos de Kling tal como salieron y clips finales en 720p y 1080p |
| `muestras/prueba3/` | Audios y respuestas JSON de la prueba de voces |
| `muestras/prueba2/`, `muestras/vectorial/` | Imágenes de las pruebas |

## Pruebas del código

```bash
tsx --test codigo/apps/worker/src/conexiones/*.test.ts codigo/apps/worker/src/etapas/narracion/*.test.ts codigo/apps/worker/src/etapas/ilustraciones/*.test.ts
```

Son 42 pruebas sin dependencias externas. `rasterizar.ts` necesita `@resvg/resvg-js`, pero las pruebas no lo importan.

## Pendientes antes de producción

1. **Velocidad de la voz en cursos:** probar Roxas a ritmo 0,9 (Aptio lo aplica al audio con ffmpeg, SUP-458; el endpoint no recibe `speed`), frente a Mark a velocidad normal, y elegir de oído.
2. **Revisión de términos de fal y de OpenAI,** según la lista del ADR.
3. **Primera integración real:** verificar los campos que `03-integracion-fal.md` marca como «verificar».
4. **Asignar número al ADR** y enlazarlo desde ADR-018.
5. **Voz femenina peruana para personajes femeninos:** diseñar la voz desde una descripción en fal (ver `06-…`, apartado 10).
