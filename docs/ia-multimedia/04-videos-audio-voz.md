# Videos narrados: voz, subtítulos, música, efectos y mezcla

Especificación del audio del módulo de videos narrados (videos de conocimiento para redes, en varios formatos, incluido vertical para celular). La narración de pantallas de cursos SCORM usa la misma voz (ver el apartado 8). Los proveedores están decididos en `00-ADR-proveedores-ia-multimedia.md` y la integración en `03-integracion-fal.md`.

## 1. Qué genera la IA y qué hace el motor de render

| Pieza | Quién la hace | Cuándo |
| --- | --- | --- |
| Guion por escenas | Modelo de texto de Aptio | Por video |
| Ilustración de cada escena | Nano Banana Pro en fal, igual que en cursos (`HU-1805-anexo-ilustraciones.md`) | Por video |
| Narración de cada escena, con tiempo por palabra | Modelo de voz en fal | Por video |
| Subtítulos | El motor, a partir de los tiempos por palabra | Por video |
| Música de fondo | Biblioteca de Aptio (generada una vez en fal) | Se elige por video |
| Efectos de sonido | Biblioteca de Aptio (generada una vez en fal) | Se colocan por video |
| Animación, mezcla de audio y codificación | **Motor de render propio**, con ffmpeg en el servidor | Por video |

**El piloto no incluye clips de video generados con IA**, salvo el **avatar del cliente hablando** en momentos puntuales. Ese caso se especifica en `06-avatar-del-cliente.md`, que incluye el posproceso con ffmpeg y cómo entra en el SCORM. Ver también el apartado 9.

## 2. Narración

### Contrato

Lo implementa un `ProveedorVoz` (en `codigo/apps/worker/src/conexiones/proveedores.ts`).

**Modelo decidido en la prueba 3:** **ElevenLabs Eleven v4 en fal (`elevenlabs/tts/eleven-v4`).** Ver `05-prueba-voces-modelos.md`. Los parámetros que se envían siempre son estos:

| Parámetro | Valor | Por qué |
| --- | --- | --- |
| `text` | Texto de **una escena** | Cada escena se sintetiza aparte (ver más abajo) |
| `voice` | ID de la voz principal del kit (ver «Voces del kit», más abajo) | Acepta voces del catálogo básico y cualquier ID de la biblioteca de ElevenLabs |
| `stability` | `0.5` | Valor probado |
| `similarity_boost` | `0.75` | Valor probado |
| `speed` | No se envía (SUP-458): según las pruebas reales del cierre, el endpoint no tiene velocidad de lectura. El ritmo del kit (0,9 en cursos) se aplica al audio con `atempo` de ffmpeg | Roxas lee a 166 ppm |
| `language_code` | `"es"` (o `"en"` en VERSION_EN) | Fija el idioma y la forma de leer números y fechas |
| `timestamps` | `true` | Devuelve el tiempo de cada palabra, necesario para los subtítulos |
| `apply_text_normalization` | `"auto"` | Lee bien números, fechas y símbolos |
| `output_format` | `"mp3_44100_128"` | La compresión final la hace el motor |
| `enable_safety_checker` | `true` | La cuenta no puede desactivarlo |

**Costo:** **US$ 0.08 por cada 1,000 caracteres** (medido). Un video de un minuto tiene unos 900 caracteres de narración: **unos US$ 0.07**.

**Tiempo de generación:** unos 7.5 s para 285 caracteres. Las escenas se piden en paralelo, con la concurrencia del conector.

### Por qué una petición por escena

- **El límite de caracteres.** Los modelos de ElevenLabs admiten unos 5,000 caracteres por petición. Por escena nunca se llega al límite.
- **Los tiempos por escena salen solos.** La duración de cada escena es la duración de su audio, más la pausa.
- **Rehacer es más barato.** Si el revisor corrige una frase, se regenera solo esa escena.

### Pausas

El motor agrega silencio entre escenas: **0.4 s por defecto**, configurable por plantilla. No se piden pausas al modelo.

### Pronunciación: diccionario por cliente

- **Para qué.** Siglas, nombres técnicos o nombres científicos que el modelo lee mal. Por ejemplo: «EPP» → «e pe pe», «Zea mays» → «sea mais».
- **Cómo se aplica.** El reemplazo se hace sobre el texto que va al modelo de voz, **nunca sobre el texto de los subtítulos**.
- **Qué guarda cada reemplazo:** el rango original y el reemplazado. Así, al armar los subtítulos, la palabra original (por ejemplo «EPP») toma el inicio de la primera palabra del reemplazo y el fin de la última.
- **Dónde vive.** El diccionario es parte del kit del cliente (HU-1808), y el revisor lo amplía cuando escucha un error.

### Voces del kit: principal, respaldo y último recurso

Las voces de la biblioteca de ElevenLabs funcionan por fal con su ID; quedó verificado en la prueba 3. Pero **su dueño puede retirarlas**. Por eso el kit guarda tres:

```ts
interface VocesKit {
  principal: { id: string; nombre: string; origen: 'biblioteca' | 'catalogo' | 'disenada' };
  respaldo:  { id: string; nombre: string; origen: 'biblioteca' | 'catalogo' | 'disenada' };
  ultimoRecurso: { id: string; nombre: string; origen: 'catalogo' };   // nunca de la biblioteca
  velocidadCursos: number;   // p. ej. 0.9
  velocidadVideos: number;   // p. ej. 1.0
}
```

**Voces por defecto de Aptio** (mercado inicial: Perú):

| Rol | Voz | ID |
| --- | --- | --- |
| Principal | Roxas - Latino Narrator (masculina, peruana) | `s5zKfpvYZTWsQohmzZSj` |
| Respaldo | Mark (masculina, peruana) | `ztwZnGFc2Casuvd49Dzj` |
| Último recurso | Aria (catálogo básico) | `Aria` |

- **Si una voz falla** con un error de voz inexistente o no disponible, el ejecutor usa la siguiente de la lista. Registra en la trazabilidad qué voz se usó y avisa al administrador para que reemplace la voz retirada.
- **Todas las escenas de un mismo video o curso usan la misma voz.** Si la principal falla a mitad de camino, se regenera todo con la de respaldo, para no mezclar voces.
- **Elegir otra voz para un cliente:** en la biblioteca de ElevenLabs (elevenlabs.io → Voces → Explorar), filtrar por idioma y acento, escuchar y copiar el ID desde el menú ⋮. Se prueba con el texto de la prueba 3 antes de guardarla en el kit.

### Otras opciones de voz para un cliente

| Caso | Cómo | Costo y condición |
| --- | --- | --- |
| Voz de catálogo o de la biblioteca | Por ID, como arriba | Sin costo extra |
| Voz diseñada desde una descripción («mujer, 35 años, cálida, acento neutro») | MiniMax Voice Design en fal, o ElevenLabs Text to Voice | MiniMax: US$ 3 por voz creada. Se guarda el id en el kit |
| Clon de la voz de una persona real | Se evalúa más adelante | **Requiere el consentimiento por escrito de esa persona.** Los términos de Aptio deben exigirlo |

## 3. Subtítulos

Se arman con los tiempos que devuelve Eleven v4 (`timestamps: true`).

**Formato real**, medido en la prueba 3: los tiempos llegan **por carácter, en bloques que no coinciden con las palabras.** Por ejemplo, «500» llegó partido en «5» y «00». Puede haber bloques vacíos y un espacio inicial. Al unir los caracteres se obtiene el texto enviado exacto.

Ya está implementado y probado con las respuestas reales de la prueba:
- **`codigo/apps/worker/src/etapas/narracion/tiempos-voz.ts`:** `palabrasDesdeBloques(bloques, textoEnviado)` devuelve las palabras con su inicio y su fin. Si el texto no coincide con el enviado, lanza `ErrorTiemposVoz`.
- **`codigo/apps/worker/src/etapas/narracion/subtitulos.ts`:** `segmentarSubtitulos(palabras, REGLAS_HORIZONTAL | REGLAS_VERTICAL)` y `aWebVtt(subtitulos, desfaseEscena)`.

Resultado real con la voz de prueba, en horizontal:

```
00:00:00.000 --> 00:00:02.160   El maíz, Zea mays,
00:00:02.200 --> 00:00:06.880   necesita entre 500 y 800 milímetros / de agua durante su ciclo.
00:00:07.120 --> 00:00:09.120   En la etapa de llenado del grano,
00:00:09.200 --> 00:00:13.680   una falta de agua puede reducir / el rendimiento hasta en un 40 %.
00:00:14.080 --> 00:00:15.080   ¿Cómo evitarlo?
00:00:15.440 --> 00:00:17.040   Antes de subir a la escalera,
00:00:17.160 --> 00:00:21.680   revise que tenga tres puntos / de apoyo y use siempre su EPP.
```

**Si el modelo no devolviera los tiempos, o el texto no coincidiera,** el plan B es transcribir el audio generado con ElevenLabs Scribe v2 en fal (`fal-ai/elevenlabs/speech-to-text/scribe-v2`). Cuesta US$ 0.008 por minuto y da tiempos por palabra. **No usar** la alineación forzada (`fal-ai/elevenlabs/forced-alignment`): cobra US$ 0.22 por hora de audio, redondeado hacia arriba a la hora, así que un video de un minuto pagaría la hora completa.

### Reglas para cortar los subtítulos (valores iniciales)

| Regla | Horizontal (16:9) | Vertical (9:16) |
| --- | --- | --- |
| Líneas por subtítulo | Hasta 2 | 1 (subtítulo grande, estilo redes) |
| Caracteres por línea | Hasta 42 | Hasta 28 |
| Duración de cada subtítulo | Entre 1 y 6 s | Entre 0.6 y 3 s |
| Dónde cortar | En este orden: punto, coma o punto y coma, conjunción, cualquier palabra | Igual |
| Nunca | Separar un número de su unidad («25 kg», «40 %»), ni dejar al final un artículo o una preposición | Igual |
| Frases muy cortas seguidas | Se juntan en un subtítulo, para que no parpadeen | Igual |

### Salidas

- **Subtítulos quemados en el video,** con el estilo de la plantilla.
- **Archivo WebVTT,** para accesibilidad y para el reproductor de cursos SCORM.
- **Resaltado de la palabra que suena** (opcional, estilo redes). El motor lo hace con los mismos tiempos.

## 4. Música de fondo: biblioteca, no generación por video

- **La biblioteca se genera una vez,** como tarea administrativa: 15 a 20 pistas instrumentales de 60 a 120 s, que se repiten en bucle si el video es más largo.
- **Modelos en fal:**
  - MiniMax Music 2.0: US$ 0.03 por generación;
  - Stable Audio 2.5: US$ 0.20, bueno para fondos ambientales largos;
  - ElevenLabs Music.
- **Costo de toda la biblioteca:** menos de US$ 10, contando descartes.
- **Cada pista se escucha y se aprueba antes de entrar.** Se descarta cualquier pista con voces o con un parecido evidente a una canción conocida.
- **El video elige la pista por el «tono»** que propone el guion. El revisor puede cambiarla.

### Ficha de cada pista

```ts
interface PistaMusica {
  id: string;
  url: string;            // almacén de Aptio
  tono: 'tranquilo' | 'corporativo' | 'alegre' | 'tension' | 'inspirador';
  duracionSeg: number;
  buclePerfecto: boolean; // si el final empalma con el inicio
  origen: { plataforma: 'fal'; modelo: string; idPeticion: string; prompt: string; fecha: string };
  aprobadaPor: string;
}
```

## 5. Efectos de sonido: biblioteca

- **Se generan una vez:** «whoosh» de transición, «pop» de aparición de texto, clic, campana de dato importante, alerta suave.
- **Modelo:** ElevenLabs Sound Effects V2 en fal (`fal-ai/elevenlabs/sound-effects/v2`), a **US$ 0.002 por segundo**. Toda la biblioteca cuesta centavos.
- **La plantilla de animación decide dónde va cada efecto.** Por ejemplo, un «pop» en cada aparición de texto, y un «whoosh» en cada cambio de escena.
- **Volumen bajo:** unos 10 dB por debajo de la voz. Los efectos nunca coinciden con el inicio de una frase.

## 6. Mezcla final (en el motor de render)

El orden es:
1. voz completa: escenas y pausas;
2. música en bucle, que baja sola cuando hay voz («ducking»);
3. efectos;
4. normalización de volumen al estándar de redes.

### Valores de referencia

| Parámetro | Valor |
| --- | --- |
| Volumen final integrado | **-14 LUFS** (estándar de redes) |
| Pico máximo | -1 dBTP |
| Música respecto de la voz | La música base va a -12 dB, y el ducking la baja unos 10 dB más mientras se habla |
| Salida | AAC 192 kbps, 48 kHz, estéreo, dentro del MP4 |
| Final | Fundido de salida de la música en el último segundo |

### Comando de referencia

Está probado con ffmpeg 6.1 y audio de prueba: dio -13.9 LUFS integrados, y la música bajó unos 11 dB mientras sonaba la voz. Es en **dos pasadas,** porque la normalización en una sola pasada usa el modo dinámico, que hace «bombear» el volumen.

```bash
FILTRO="[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voz][clave];\
[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-12dB[mus];\
[mus][clave]sidechaincompress=threshold=0.02:ratio=10:attack=20:release=400[musduck];\
[voz][musduck]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=${FIN_MENOS_1}:d=1"

# Pasada 1: medir (escribe un JSON en stderr)
ffmpeg -i voz.wav -stream_loop -1 -i musica.wav \
  -filter_complex "$FILTRO,loudnorm=I=-14:TP=-1:LRA=11:print_format=json" -f null -

# Pasada 2: aplicar con los valores medidos
ffmpeg -i voz.wav -stream_loop -1 -i musica.wav \
  -filter_complex "$FILTRO,loudnorm=I=-14:TP=-1:LRA=11:measured_I=…:measured_TP=…:measured_LRA=…:measured_thresh=…:offset=…:linear=true" \
  -ar 48000 -c:a aac -b:a 192k mezcla.m4a
```

- **`voz.wav`** es la narración completa, ya concatenada con las pausas.
- **Los efectos** se agregan como entradas adicionales, cada una con `adelay=<ms>` según su momento, y entran en el mismo `amix`.
- **Los valores de ducking** (`threshold`, `ratio`, `release`) son un punto de partida. Hay que ajustarlos de oído con voces y pistas reales.

## 7. Costo por video (referencia, diciembre de 2026)

Un video de un minuto con 6 escenas:

| Concepto | Costo |
| --- | --- |
| 6 ilustraciones × US$ 0.15 | US$ 0.90 |
| Narración (~900 caracteres, Eleven v4) | ~US$ 0.07 |
| Subtítulos | Incluidos en la voz (plan B: ~US$ 0.01) |
| Música y efectos | US$ 0: biblioteca ya pagada |
| Render | Servidor propio, sin costo por uso |
| **Total** | **~US$ 0.97** |

Rehacer una escena cuesta lo mismo que la escena: unos US$ 0.15 la ilustración y centavos la voz.

## 8. Narración en cursos SCORM

- **Se usan el mismo conector y la misma voz del kit.**
- **Formato para el paquete:** MP3 mono a 64–96 kbps, porque el paquete SCORM debe ser liviano. Un minuto a 64 kbps pesa unos 480 KB.
- **Cada pantalla narrada lleva su WebVTT,** generado con los mismos tiempos por palabra, por accesibilidad.
- **Volumen:** -16 LUFS. Es más bajo que en redes, porque se escucha con audífonos o en aulas; ajustable.

## 9. Clips de video generados con IA (fuera del piloto)

- **Precios en fal:**
  - Kling 2.6 Pro: US$ 0.07 por segundo, sin audio;
  - Veo 3: US$ 0.40 por segundo.
- **Un video de 60 s hecho entero con IA costaría entre US$ 4 y US$ 24,** y es difícil controlar que el contenido sea exacto.
- **Si se habilita,** sería solo para momentos puntuales de 3 a 5 s:
  - con un `ProveedorVideo` nuevo, por la misma cola de fal;
  - con límite de segundos por video según el plan del cliente;
  - con revisión humana obligatoria.

## 10. Prueba 3: elección del modelo de voz (hecha)

Se hizo el 13/12/2026. Resultado: **Eleven v4**, con las voces peruanas **Roxas** (principal) y **Mark** (respaldo). Las notas, las mediciones y los hallazgos técnicos están en `05-prueba-voces-modelos.md`, y las muestras en `muestras/prueba3/`.
