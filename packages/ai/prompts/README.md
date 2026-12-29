# Prompts de IA · versión 1

Plantillas de las tareas IA-01 a IA-25 (`docs/06-ia.md`). Cada una tiene su esquema de salida en `../esquemas/` y su salida esperada para el caso LOTO en `../casos/loto/salidas/`.

Todas empiezan con el bloque común `_comun.md` (reglas, idioma, datos no confiables).

| Tarea | Nombre | Etapa | Modelo (variable) | Temperatura |
| --- | --- | --- | --- | --- |
| [IA-01](IA-01.v1.md) | Mapa de temas de un documento | 1 · RESUMEN_MATERIAL | `ANTHROPIC_MODEL_TEXTO` | 0.2 |
| [IA-02](IA-02.v2.md) (v2 con las indicaciones del diseñador, ADR-017; [v1](IA-02.v1.md)) | Propuesta conservar/complementario/omitir | 1 · RESUMEN_MATERIAL | `ANTHROPIC_MODEL_TEXTO` | 0.2 |
| [IA-03](IA-03.v1.md) | Resumen fiel por tema | 1 · RESUMEN_MATERIAL | `ANTHROPIC_MODEL_RAPIDO` | 0.1 |
| [IA-04](IA-04.v5.md) (v5 con el código de cada actividad, SUP-475; [v4](IA-04.v4.md) con las indicaciones del diseñador, ADR-017; [v3](IA-04.v3.md), [v2](IA-04.v2.md), [v1](IA-04.v1.md)) | Estructura del curso | 2 · OBJETIVOS_ESTRUCTURA | `ANTHROPIC_MODEL_TEXTO` | 0.3 |
| [IA-05](IA-05.v5.md) (v5 con el gesto de cada actividad, SUP-475; [v4](IA-05.v4.md) con la información adicional que dice el personaje, ADR-033; [v3](IA-05.v3.md) con las indicaciones del diseñador, ADR-017; [v2](IA-05.v2.md), [v1](IA-05.v1.md)) | Storyboard de una cápsula | 3 · STORYBOARD_GUION | `ANTHROPIC_MODEL_TEXTO` | 0.5 |
| [IA-06](IA-06.v1.md) | Sugerir interacción | 4 · PANTALLAS (bajo pedido) | `ANTHROPIC_MODEL_RAPIDO` | 0.3 |
| [IA-07](IA-07.v3.md) (v3 con las indicaciones del diseñador, ADR-017 fase 3; [v2](IA-07.v2.md), [v1](IA-07.v1.md)) | Datos de una interacción | 4 · PANTALLAS | `ANTHROPIC_MODEL_RAPIDO` | 0.4 |
| [IA-08](IA-08.v1.md) | Banco de preguntas | 4 · PANTALLAS (reto final) | `ANTHROPIC_MODEL_TEXTO` | 0.4 |
| [IA-09](IA-09.v2.md) | Pausas y preguntas de video | Video interactivo (bajo pedido, HU-0903; v1: 4 · PANTALLAS) | `ANTHROPIC_MODEL_RAPIDO` | 0.3 |
| [IA-10](IA-10.v1.md) | Traducción ES↔EN | 9 · VERSION_EN | `ANTHROPIC_MODEL_RAPIDO` | 0.2 |
| [IA-11](IA-11.v1.md) | Prompt de imagen | 5 · ILUSTRACIONES | `ANTHROPIC_MODEL_RAPIDO` | 0.5 |
| [IA-12](IA-12.v3.md) (v3 con las indicaciones del diseñador, ADR-017 fase 3; [v2](IA-12.v2.md), [v1](IA-12.v1.md)) | Revisión de calidad | 10 · CONTROL_CALIDAD y Revisión (HU-0505) | `ANTHROPIC_MODEL_RAPIDO` | 0.1 |
| [IA-13](IA-13.v1.md) | Acta de omitidos | 1 · RESUMEN_MATERIAL (al aprobar el alcance) | `ANTHROPIC_MODEL_RAPIDO` | 0.2 |
| [IA-14](IA-14.v1.md) | Patrón de navegación | Navegación (bajo pedido) | `ANTHROPIC_MODEL_RAPIDO` | 0.4 |
| [IA-15](IA-15.v3.md) (v3 con las indicaciones del diseñador, ADR-017 fase 3; [v2](IA-15.v2.md), [v1](IA-15.v1.md)) | Componer pantalla con componentes del kit | 4 · PANTALLAS | `ANTHROPIC_MODEL_PANTALLAS` | 0.4 |
| [IA-16](IA-16.v2.md) | Propuesta de retoque (v2 sobre bloques, HU-0504) | Revisión / Editor (bajo pedido) | `ANTHROPIC_MODEL_PANTALLAS` | 0.6 |
| [IA-17](IA-17.v3.md) | Corrección de alineación (v3 con los ids libres, una pantalla modelo y su esquema, SUP-372; [v2](IA-17.v2.md) con alertas y rutas permitidas, HU-1002) | Alineación pedagógica (bajo pedido) | `ANTHROPIC_MODEL_TEXTO` | 0.3 |
| [IA-18](IA-18.v1.md) | Extracción de kit | Clientes y kits (bajo pedido) | `ANTHROPIC_MODEL_TEXTO` | 0.2 |
| [IA-19](IA-19.v1.md) | Propuestas de contenido para SEO de IA (HU-1513; sin bloque común: es de la plataforma) | Sitio web › SEO para IA (bajo pedido) | `ANTHROPIC_MODEL_TEXTO` | 0.3 |
| [IA-21](IA-21.v1.md) | Verificación de las indicaciones del diseñador (ADR-017, fase 2) | Revisión de las etapas 1 a 4 y 10 (al rehacer) | `ANTHROPIC_MODEL_TEXTO` | 0.1 |
| [IA-22](IA-22.v1.md) | Animación con intención (HU-1819) | Editor (bajo pedido) | `ANTHROPIC_MODEL_PANTALLAS` | 0.4 |
| [IA-23](IA-23.v1.md) | Gestos según el contenido (HU-1825) | Editor (bajo pedido) | `ANTHROPIC_MODEL_PANTALLAS` | 0.4 |
| [IA-24](IA-24.v2.md) | Guion de video corto (v2 con plantillas, HU-1902; [v1](IA-24.v1.md), HU-1901) | Entrega (bajo pedido) | `ANTHROPIC_MODEL_TEXTO` | 0.5 |
| [IA-25](IA-25.v1.md) | Personajes desde el kit (HU-1827) | Clientes y kits (bajo pedido) | `ANTHROPIC_MODEL_TEXTO` | 0.7 |

## Cómo se usan

- `ejecutarTarea` (`packages/ai/src/texto.ts`) arma el prompt, pide la respuesta como JSON en texto y la valida con Ajv contra el esquema de la tarea. No se fuerza una herramienta: los modelos actuales no aceptan `tool_choice` forzado y los esquemas usan `$ref` al esquema del curso. La columna Temperatura queda como referencia: la API actual no acepta `temperature`; la profundidad se ajusta con el esfuerzo (`ANTHROPIC_ESFUERZO`).
- Si no valida: reintentar hasta 2 veces agregando al mensaje los errores de Ajv (ruta y mensaje). Si sigue fallando, la etapa queda en ERROR (RN-04-2).
- Registrar en `TrabajoIA`: tarea, versión de este archivo, modelo, tokens de entrada y salida, costo, duración y resultado.
- Variables con `{{ }}`: las llena `packages/ai`. Los textos del cliente siempre dentro de `<material_cliente>`.
- Cambiar este prompt = nueva versión (`.v2.md`) y pasar los casos de referencia (`packages/ai/casos/`) antes de usarla en producción.
