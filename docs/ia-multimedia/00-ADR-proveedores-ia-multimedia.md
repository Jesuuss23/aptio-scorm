# ADR (número por asignar) · Proveedores de IA para imágenes, voz y audio

Fecha: 13/12/2026. Estado: propuesto. Afecta a: ILUSTRACIONES de cursos (HU-1805, HU-1808, ADR-018) y al módulo de videos narrados.

## Contexto

Aptio necesita generar con IA cinco tipos de material:
1. ilustraciones de cursos;
2. ilustraciones de escenas de video;
3. narración con voz, en cursos y videos;
4. marcas de tiempo por palabra, para los subtítulos;
5. música de fondo y efectos de sonido.

Las pruebas de imágenes (`01-…` y `02-…`) eligieron **Nano Banana Pro**, que es un modelo de Google. Probamos los modelos a través de **fal.ai**, que da acceso a cientos de modelos de distintas empresas con una sola API.

Se evaluaron cuatro caminos:
- fal como plataforma única;
- contratar a cada fabricante por separado (Google, OpenAI, ElevenLabs…);
- ejecutar modelos abiertos en GPUs propias;
- entrenar un modelo propio.

## Decisión

**fal.ai es la plataforma principal para todo el material generado con IA.** El contrato, la cuenta, la clave de API y la factura son con fal, y fal le paga a cada fabricante por detrás. No hay contrato directo con Google ni con ElevenLabs.

| Uso | Modelo | Por dónde | Precio de referencia |
| --- | --- | --- | --- |
| Ilustraciones (principal) | Nano Banana Pro (`fal-ai/nano-banana-pro/edit`) | fal | US$ 0.15 por imagen en 1K o 2K |
| Ilustraciones (respaldo) | GPT Image 2.6 Sunburst (`gpt-image-2.6-sunburst`) | **Cuenta propia de OpenAI** (platform.openai.com) | Por tokens: US$ 8 por millón de entrada de imagen y US$ 30 por millón de salida |
| Narración | **ElevenLabs Eleven v4** (`elevenlabs/tts/eleven-v4`), elegido en la prueba 3 (`05-prueba-voces-modelos.md`). Voces peruanas Roxas y Mark, de la biblioteca de ElevenLabs, usadas por ID | fal | US$ 0.08 por cada 1,000 caracteres (~US$ 0.07 por minuto de video) |
| Marcas de tiempo para subtítulos | Las devuelve el mismo modelo de voz (`timestamps: true`), por carácter | fal | Incluido |
| Música de fondo | MiniMax Music, Stable Audio 2.5 o ElevenLabs Music | fal | US$ 0.03–0.20 por pista; se genera una sola vez (biblioteca) |
| Efectos de sonido | ElevenLabs Sound Effects V2 | fal | US$ 0.002 por segundo; se genera una sola vez (biblioteca) |
| **Avatar del cliente hablando** (bienvenida, cierre, mensajes clave) | **Kling AI Avatar v2 Pro** (`fal-ai/kling-video/ai-avatar/v2/pro`); respaldo: v2 Standard. Probado en la prueba 4 (`07-prueba-avatar-cliente.md`) | fal | US$ 0.115/s Pro y US$ 0.0562/s Standard (~US$ 6.90 por minuto en Pro) |
| Clips de video con IA (opcional, no en el piloto) | Kling, Veo | fal | US$ 0.07–0.40 por segundo |

Los precios son de diciembre de 2026 y pueden cambiar. El sistema no debe tenerlos fijos en el código: ver `03-integracion-fal.md`, «Control de costo».

### Por qué el respaldo de imágenes va por OpenAI directo y no por fal

Si el principal y el respaldo pasaran los dos por fal, una caída de fal dejaría a Aptio sin ninguno. Con el respaldo en otra empresa, el riesgo queda repartido. La cuenta de OpenAI ya existe.

**Ojo:** la cuenta de API (platform.openai.com) no es lo mismo que una suscripción de ChatGPT. La suscripción no sirve para que el sistema genere imágenes.

## Alternativas descartadas

| Alternativa | Por qué no, por ahora |
| --- | --- |
| **Contratar a Google directo** (API de Gemini o Vertex AI) para Nano Banana Pro | Sale unos US$ 0.134 por imagen, un 10% menos, pero exige otra integración, otra cuenta y otros términos. Con el volumen del piloto, el ahorro no lo compensa. **Se revisa** cuando haya cientos de cursos al mes, o si un cliente exige las condiciones de datos de Google Cloud |
| **Contratar a ElevenLabs directo** | Lo mismo: otra integración y otra cuenta para un ahorro pequeño |
| **Modelos abiertos en GPUs propias** | Una H100 alquilada cuesta unos US$ 2,800 al mes encendida todo el tiempo. Además, hay que revisar la licencia de cada modelo (varios no permiten uso comercial), la calidad del contenido es menor y el VPS de Contabo no tiene GPU. Se revisa solo con un volumen muy alto |
| **Entrenar un modelo desde cero** | Exige millones de imágenes con licencia y un equipo de investigación. No aplica |

**Opción futura, sin GPUs propias:** si un cliente quiere un estilo de marca muy fijo, se puede entrenar un LoRA de estilo en fal. Cuesta unos US$ 6.40 por entrenamiento de 1,000 pasos y unos US$ 0.09 por imagen en 2K. Antes, verificar la licencia del modelo base.

## Consecuencias

- **Todo proveedor se usa a través de interfaces** (`ProveedorImagen`, `ProveedorVoz`, `ProveedorAudio`, `ProveedorAvatar`) registradas en `conexiones.ts`. Cambiar de modelo, o pasar un modelo de fal a contrato directo, es agregar un conector y cambiar la configuración, sin tocar los ejecutores. Ver `03-integracion-fal.md`.
- **Aptio guarda su propia copia de todo lo generado.** Los archivos de fal duran un tiempo limitado: por defecto al menos 7 días.
- **Cada llamada registra su costo real** en el control de gasto (`TARIFAS`).
- **Hay dos cuentas y dos claves que custodiar:** `FAL_KEY` y `OPENAI_API_KEY`.

## Antes de producción: revisión de términos

No soy abogado. Esta lista es para que la revise alguien con criterio legal:

1. **Términos de servicio de fal:**
   - de quién son las imágenes y audios generados;
   - qué hace fal con los prompts y los archivos que se envían. Aptio envía material de sus clientes, como las referencias de estilo;
   - qué contenido está prohibido. Las políticas de uso de Google, OpenAI y ElevenLabs probablemente aplican a través de fal.
2. **Términos de la API de OpenAI:** los mismos tres puntos, para el respaldo.
3. **Marca de agua.** Las imágenes de Nano Banana Pro llevan SynthID, una marca de agua invisible que identifica la imagen como hecha con IA. No afecta lo que se ve, pero conviene mencionarlo en los términos de Aptio.
4. **Voces.** Las voces de catálogo o diseñadas desde un texto no tienen problema. Las voces de la **biblioteca de ElevenLabs** (Roxas, Mark) son de terceros que las comparten: revisar sus condiciones de uso comercial a través de fal, y saber que su dueño puede retirarlas (por eso el kit guarda voces de respaldo). **Clonar la voz de una persona real exige su consentimiento por escrito.** Los términos de Aptio deben decir que el cliente garantiza ese consentimiento.
5. **Personajes y gráfica del cliente:** el cliente garantiza que tiene los derechos del avatar y de la gráfica que entrega. Si el personaje es de un banco de stock, la licencia debe permitir usarlo como personaje de marca. Si representa a una persona real, hace falta su consentimiento escrito (ver `06-avatar-del-cliente.md`).
6. **Contrato de Aptio con sus clientes:** cómo se trasladan los derechos de uso del material generado, y que el material se genera con proveedores externos.

## Cuándo revisar esta decisión

- El gasto mensual en fal pasa de unos US$ 1,000. Entonces, comparar con contratos directos con Google, OpenAI o ElevenLabs.
- Un cliente exige que sus datos no salgan de una nube concreta.
- fal deja de ofrecer un modelo, sube mucho el precio o tiene caídas repetidas.
- Sale un modelo claramente mejor. Se prueba como en `02-…` y se cambia por configuración.
