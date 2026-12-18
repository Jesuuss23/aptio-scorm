# Prueba 3 · Elección del modelo de voz y de las voces de Aptio

13 de diciembre de 2026. Se hizo en el Playground de fal.ai, con el mismo texto para todos los modelos. El plan está en `04-videos-audio-voz.md`, apartado 10.

## Decisión

- **Modelo:** **ElevenLabs Eleven v4** (`elevenlabs/tts/eleven-v4`) en fal, a **US$ 0.08 por cada 1,000 caracteres**.
- **Voces de Aptio:** las dos tienen **acento peruano**, porque el mercado inicial es Perú. Son voces de la biblioteca de ElevenLabs y se usan por su ID:

| Rol | Voz | ID | Carácter |
| --- | --- | --- | --- |
| Principal | **Roxas - Latino Narrator** | `s5zKfpvYZTWsQohmzZSj` | Masculina, peruana, estilo anuncio, ágil (166 palabras por minuto) |
| Segunda voz o respaldo | **Mark** | `ztwZnGFc2Casuvd49Dzj` | Masculina, peruana, más pausada (152 palabras por minuto) |
| Último recurso | Aria (catálogo básico de ElevenLabs) | `Aria` | Femenina, acento estadounidense. **No depende de la biblioteca** |

- **Descartada:** Lily (`ek0qR5Bu0N3aPdijsdae`), por su acento argentino.

## Texto de prueba

> El maíz, Zea mays, necesita entre 500 y 800 milímetros de agua durante su ciclo. En la etapa de llenado del grano, una falta de agua puede reducir el rendimiento hasta en un 40 %. ¿Cómo evitarlo? Antes de subir a la escalera, revise que tenga tres puntos de apoyo y use siempre su EPP.

Tiene 285 caracteres y 55 palabras. Se eligió porque incluye un nombre científico, números, un porcentaje, una pregunta y una sigla.

## Resultados

Las notas son de oído (1–5), en este orden: a naturalidad, b pronunciación de «Zea mays» y «EPP», c números y porcentaje, d entonación de la pregunta, e acento. Lo técnico se midió sobre los archivos.

| Modelo y voz | Notas a-b-c-d-e | Total | Costo del texto | Generación | Duración | Ritmo | Tiempos por palabra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eleven v3 · Aria | 4-4-5-4-4 | 21 | US$ 0.0285 | 5.3 s | 24.0 s | 137 ppm | Sí; aproximados (hasta 0.4 s de diferencia) |
| Eleven v4 · Aria | 4-4-5-5-4 | 22 | US$ 0.0228 | 7.3 s | 21.6 s | 153 ppm | **Sí; precisos (0.05–0.1 s)** |
| Multilingual v2 · Aria | 3-3-3-4-3 | 16 | US$ 0.0285 | 2.7 s | 21.0 s | 157 ppm | Sí; precisos |
| MiniMax Speech 2.5 HD · Wise_Woman | 4-4-5-5-4 | 22 | US$ 0.0285 | 6.2 s | 19.9 s | 165 ppm | **No los entrega** |
| **Eleven v4 · Roxas (peruano)** | 4-5-5-5-4 | **23** | US$ 0.0228 | 7.5 s | 19.9 s | 166 ppm | Sí; precisos |
| **Eleven v4 · Mark (peruano)** | Elegida por acento, sin nota | — | US$ 0.0228 | — | 21.7 s | 152 ppm | Sí; texto 100% coincidente |
| Eleven v4 · Lily (argentino) | Descartada por acento | — | US$ 0.0228 | — | 21.6 s | 153 ppm | Sí |

- **Mark y Lily:** llegaron dos archivos sin indicar cuál era cuál. Se identificaron por el tono de voz, con un análisis comprobado primero con las voces conocidas (Roxas 130 Hz, masculina; Aria 232 Hz, femenina). Mark da 120 Hz, masculino; su archivo es además el que corresponde al JSON recibido. Lily da 232 Hz, femenina. No hay JSON de Lily.
- **Gasto total de la prueba:** unos **US$ 0.18**.

## Por qué Eleven v4

1. **Calidad:** empata o supera a MiniMax en las notas de oído.
2. **Tiempos por palabra precisos:** coinciden con las pausas reales con 0.05–0.1 s de diferencia. Hacen falta para los subtítulos y para resaltar la palabra que suena.
3. **Es el más barato de los buenos:** US$ 0.08 contra US$ 0.10.
4. **Acepta cualquier voz de la biblioteca de ElevenLabs por su ID,** a través de fal y sin plan pagado en ElevenLabs. Esto quedó verificado con Roxas, Lily y Mark. Abre miles de voces con acentos de cada país.

MiniMax quedó segundo. Le falta lo más importante para Aptio, los tiempos por palabra: sin ellos haría falta un paso extra de transcripción.

## Hallazgos técnicos para los programadores

### 1. Formato de los tiempos

Los tiempos llegan **por carácter, en bloques**. La respuesta trae `timestamps: [{ characters[], character_start_times_seconds[], character_end_times_seconds[] }, …]`.
- **Los bloques no coinciden con palabras.** Por ejemplo, «500» llegó partido en dos bloques: «5» y «00».
- **Puede haber bloques vacíos** (Eleven v3).
- **Puede venir un espacio inicial** (Multilingual v2).
- **Al unir los caracteres se obtiene el texto enviado exacto,** sin normalizar los números. Esto se comprobó en todos los modelos de ElevenLabs.

La conversión a palabras ya está implementada y probada con estas respuestas reales: `codigo/apps/worker/src/etapas/narracion/tiempos-voz.ts`.

### 2. Números con unidad

«40 %» llega como dos piezas, «40» y «%.». La segmentación de subtítulos (`subtitulos.ts`) nunca las separa.

### 3. Volumen

Cada voz sale con un volumen distinto: de -14 a -25 LUFS. El motor de render normaliza siempre (`04-…`, apartado 6). No hay que confiar en el volumen de origen.

### 4. Voces de la biblioteca

Las voces de la biblioteca **pueden ser retiradas por su dueño.** Algunas muestran un plazo de aviso en la biblioteca: por ejemplo, «180d» en otra voz que se vio durante la prueba. Por eso el kit guarda una voz principal, una de respaldo y una de último recurso del catálogo básico (ver `04-…`, apartado 2).

Si la principal falla con un error de voz no encontrada, el ejecutor pasa a la siguiente, registra el cambio y avisa al administrador.

### 5. Restricción de seguridad

En el Playground, la cuenta no puede desactivar `enable_safety_checker`. Se deja en `true` también por API.

### 6. Precio

El Playground mostró **US$ 0.08 por cada 1,000 caracteres** para Eleven v4 (US$ 0.0228 por los 285 caracteres), y US$ 0.10 para v3, Multilingual v2 y MiniMax 2.5 HD.

## Pendiente

- **Velocidad de Roxas para cursos.** Roxas lee a 166 palabras por minuto, bien para redes. Para cursos, probar el ritmo 0,9 y elegir de oído (Aptio lo aplica al audio con ffmpeg, SUP-458; el endpoint no recibe `speed`). Mark, más pausado, puede ser la voz por defecto de cursos y Roxas la de videos para redes: se decide con el primer curso real.
- **Licencia de las voces de la biblioteca** usadas a través de fal: revisarla junto con los términos de fal (lista del ADR).
- **Diccionario de pronunciación:** en esta prueba no hizo falta («Zea mays» y «EPP» sacaron 4–5), pero se mantiene en el diseño.

## Muestras

En `muestras/prueba3/` están los MP3 y las respuestas JSON de cada modelo y voz, del 01 al 07. MiniMax y Lily no tienen JSON con tiempos.
