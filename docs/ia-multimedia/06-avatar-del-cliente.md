# Avatar y gráfica del cliente

Especificación para que Aptio produzca el material SCORM y los videos con **el personaje (avatar) y la gráfica que trae cada empresa**. Por ejemplo: «queremos cursos de SST, pero con nuestra presentadora y nuestra oficina».

La viabilidad se probó el 13/12/2026 con la presentadora de un curso SCORM real de SUNAT (`07-prueba-avatar-cliente.md`). Los proveedores se rigen por `00-ADR-proveedores-ia-multimedia.md`, y la integración por `03-integracion-fal.md`.

## 1. Qué se puede hacer

| Uso | Modelo (fal) | Resultado en la prueba | Costo |
| --- | --- | --- | --- |
| **El personaje en escenas nuevas,** sin hablar: ilustraciones de pantalla | Nano Banana Pro (`fal-ai/nano-banana-pro/edit`) | Mantiene cara, peinado, ropa, fotocheck y estilo. Notas: 8/10 en la primera escena y 9/10 al pedir el escenario explícitamente | US$ 0.15 por imagen |
| **El personaje hablando,** en bienvenida, cierre o mensajes clave | Kling AI Avatar v2 Pro (`fal-ai/kling-video/ai-avatar/v2/pro`) | Boca, cejas, mirada y gestos dentro del estilo; fondo quieto; 1920 × 1072. **Sincronía de la boca: 4/5** de oído | **US$ 0.115 por segundo** (~US$ 6.90 por minuto) |
| Versión económica del personaje hablando | Kling AI Avatar v2 Standard (`fal-ai/kling-video/ai-avatar/v2/standard`) | Utilizable en plano general, pero la boca se nota poco y hubo un fotograma fuera de estilo; 1280 × 720 | US$ 0.0562 por segundo |

**Regla de producción:**
- **Plano general** (personaje en la escena) para las ilustraciones.
- **Plano medio** (de la cintura para arriba, cara grande) **con Kling Pro**, solo cuando el personaje habla.
- **Duración recomendada** de cada clip hablado: **10 a 30 s**. No se anima todo el curso: un minuto de avatar cuesta lo mismo que unas 46 ilustraciones.

## 2. Cambio en el kit (HU-1808): el personaje

```ts
interface PersonajeKit {
  id: string;
  nombre: string;                    // «Presentadora SUNAT»
  descripcionPrompt: string;         // rasgos fijos en inglés, ver apartado 4
  referencias: ReferenciaPersonaje[];// 1–4 imágenes; la primera es la principal
  escenario?: ReferenciaEstilo;      // escena típica del cliente (oficina, planta, campo)
  voz: { id: string; nombre: string; origen: 'biblioteca' | 'catalogo' | 'disenada' };
  logosComoCapa: boolean;            // siempre true: los logos NO los genera la IA (ver 5)
  derechos: {
    titular: string;                 // quién es dueño del personaje
    licencia: 'propio' | 'licenciado' | 'stock';
    evidenciaUrl?: string;           // contrato, licencia del banco de imágenes, etc.
    basadoEnPersonaReal: boolean;
    consentimientoUrl?: string;      // obligatorio si basadoEnPersonaReal
  };
  fichaAprobada: boolean;            // no se produce nada hasta que el cliente apruebe la ficha
}

interface ReferenciaPersonaje {
  url: string;                       // almacén de Aptio
  vista: 'frente' | 'perfil' | 'espalda' | 'expresion' | 'cuerpo_entero' | 'escena_original';
}
```

**Validaciones al guardar el personaje:**
- Sin `derechos.titular` ni `derechos.licencia`, no se puede guardar.
- Si `basadoEnPersonaReal` es verdadero y falta `consentimientoUrl`, no se puede guardar.
- Si `licencia` es `stock`, se muestra un aviso: «verifique que la licencia del banco de imágenes permite usarlo como personaje de marca y en material derivado».

## 3. Flujo

```
A. Alta del personaje (una vez por cliente)
   1. El cliente sube su avatar (ideal: frente, perfil, espalda, 2–3 expresiones) y una escena típica.
      Si solo tiene una imagen o un curso anterior, se extrae de ahí: un fotograma de su video,
      recortado al personaje (como en la prueba 4).
   2. Aptio genera la FICHA DEL PERSONAJE con Nano Banana Pro: 4 imágenes
      (frente cuerpo entero, plano medio hablando, de perfil, en su escenario).
   3. El cliente aprueba la ficha → fichaAprobada = true.
      Desde ahí las referencias del personaje son las imágenes de la ficha aprobada,
      además de la original.

B. Ilustraciones de un curso con personaje (etapa ILUSTRACIONES, HU-1805)
   - El mismo ejecutor, con estas referencias: personaje (1–2) + escenario o estilo del kit (1)
     → total 2–3 imágenes.
   - Prompt: el base de HU-1805, más el bloque del personaje (apartado 4).
   - Revisión humana. Además de lo habitual, revisar: rasgos, ropa, accesorios y textos inventados.

C. Clips hablados (etapa nueva: AVATAR_HABLADO, solo en las pantallas marcadas por el guion)
   1. Narración del texto con la voz del personaje (Eleven v4, ver 04-videos-audio-voz.md),
      con tiempos por palabra.
   2. Imagen en plano medio con Nano Banana Pro (prompt de plano medio, apartado 4).
      Se puede reutilizar la misma imagen para varios clips del curso.
   3. Kling AI Avatar v2 Pro: image_url + audio_url (+ prompt) → MP4.
      Tarda unos 5 minutos: va por la cola con webhook (03-integracion-fal.md).
   4. Posproceso con ffmpeg (apartado 6): se reemplaza el audio por la narración original,
      se normaliza, se escala y se comprime.
   5. Subtítulos WebVTT con los tiempos de la narración (etapas/narracion/subtitulos.ts).
   6. Revisión humana: boca acompañando la voz, sin fotogramas fuera de estilo,
      sin textos inventados.
   7. «Rehacer con indicaciones» (ADR-017): se regenera con otro prompt o con otra imagen
      en plano medio. Cada intento cuesta lo mismo: se pide confirmación si el clip pasa de 30 s.
```

## 4. Prompts

Todos los prompts van en inglés, porque los modelos responden mejor, y llevan siempre el **bloque del personaje**: rasgos fijos que se describen una vez en el kit (`descripcionPrompt`) y se repiten en cada llamada. Ejemplo de la prueba:

```
The main character must be the same woman from the references: same face, dark wavy shoulder-length hair,
beige blazer, white blouse, black trousers, black shoes, red lanyard with an ID badge.
```

**Escena (plano general).** Lo que hizo subir la nota de 8 a 9 fue **pedir el escenario de forma explícita**:

```
Create a new illustration in exactly the same flat vector style as the reference images.
Keep the same <escenario> setting as the setting reference: <elementos del escenario>.
<bloque del personaje>
New scene: <acción, del guion>.
Place the scene on the right two thirds of the image and leave clean empty <color de fondo> space on the left for text.
No text, no letters, no logos. The ID badge is blank.
```

**Plano medio para hablar.** Va con la boca cerrada, porque Kling la anima desde ese estado:

```
Create a new illustration in exactly the same flat vector style as the reference images.
<bloque del personaje>
New shot: medium close-up from the waist up, she faces the viewer directly, smiling warmly with her mouth closed,
as if about to speak, one hand slightly raised in a friendly gesture. Her face is large and clearly visible.
She stands on the right third of the image. Background: the same <escenario> from the references, simple and slightly softer.
Leave clean empty <color de fondo> space on the left for text. No text, no letters, no logos. The ID badge is blank.
```

**Kling Avatar:**

```
The <woman|man> talks naturally and warmly to the viewer, clear lip movements matching the speech,
small friendly hand gestures. Keep the same flat vector cartoon style, the background stays still.
```

**Lecciones de la prueba:**
- **Sin la frase del escenario,** el modelo inventa otro: en la escena 1 desaparecieron la ventana y las lámparas.
- **El fotocheck salió con un texto inventado** («GFOPDS») y un logo falso, aunque el prompt decía «no text, no logos». Se agrega *«The ID badge is blank»*. Y la revisión humana debe mirar siempre fotochecks, carteles y pantallas.
- **Los detalles pequeños se resuelven fuera de la IA.** El modelo cambió el soporte de la pizarra (metálico → de madera). Si un detalle importa, va en el bloque del personaje o del escenario.

## 5. Logos y marca del cliente

**La IA no genera logos.** El logo real del cliente (en SVG o PNG, desde el kit) se pone como capa en la plantilla de pantalla o en el motor de render: en una esquina, en el escritorio o en la pizarra. Así se evitan logos deformados o inventados, y el logo sale siempre nítido y correcto.

## 6. Contrato con Kling AI Avatar v2 (fal)

| Campo | Valor |
| --- | --- |
| Endpoint | `fal-ai/kling-video/ai-avatar/v2/pro` (respaldo: `…/v2/standard`) |
| `image_url` | Imagen en plano medio (PNG o WebP; acepta jpg, jpeg, png, webp, gif, avif, heic y heif) |
| `audio_url` | Narración (mp3, ogg, wav, m4a o aac). **La duración del clip la marca el audio** |
| `prompt` | El de Kling del apartado 4 |
| Costo | Se cobra por segundo de salida: Pro US$ 0.115/s y Standard US$ 0.0562/s. En la prueba, Pro costó **US$ 0.889 por 7.7 s** |
| Tiempo | **Pro: 5 min 16 s** por un clip de 7.7 s. Standard: 1–2 min. Nunca se llama de forma síncrona |
| Salida (Pro) | MP4 H.264, **1920 × 1072**, 30 fps, con audio AAC estéreo. El video dura 7.73 s para un audio de 7.57 s |

**Lo medido sobre el audio que devuelve Kling:**
- El audio empieza en 0 s y **está en sincronía exacta** con la narración original: desfase medido de 0 ms.
- Su volumen es unos **3 dB más bajo** que el de la narración original.

Por eso, en el posproceso **se descarta el audio de Kling y se usa la narración original**, normalizada.

### Posproceso (probado con ffmpeg 6.1)

```bash
# Para el SCORM: 720p, liviano
ffmpeg -i kling.mp4 -i narracion.mp3 -map 0:v -map 1:a \
  -vf "scale=1280:720:flags=lanczos,setsar=1" -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p \
  -af "loudnorm=I=-16:TP=-1:LRA=11,apad" -shortest -ar 48000 -c:a aac -b:a 128k -movflags +faststart clip-scorm.mp4

# Para videos de redes: 1080p
ffmpeg -i kling.mp4 -i narracion.mp3 -map 0:v -map 1:a \
  -vf "scale=1920:1080:flags=lanczos,setsar=1" -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p \
  -af "loudnorm=I=-14:TP=-1:LRA=11,apad" -shortest -ar 48000 -c:a aac -b:a 160k -movflags +faststart clip-redes.mp4
```

**Resultados medidos (clip de 7.7 s):**

| Salida | Peso | Tiempo de codificación en el entorno de prueba |
| --- | --- | --- |
| SCORM 720p | **533 KB** (~2 MB por 30 s) | 1.8 s |
| Redes 1080p | 1.5 MB | 2.7 s |

Detalles de los comandos:
- **`scale=1920:1080`** corrige la altura de 1072. Es una deformación de 0.7%, invisible.
- **`apad` + `-shortest`** mantiene la duración del video y rellena con silencio el final.
- **`+faststart`** permite que el video empiece a reproducirse antes de descargarse entero en el LMS.

### En el paquete SCORM

```html
<video src="media/bienvenida.mp4" poster="media/bienvenida.webp" controls playsinline preload="metadata">
  <track kind="captions" srclang="es" label="Español" src="media/bienvenida.vtt" default>
</video>
```

- **El póster** es la imagen en plano medio, en WebP. Así se ve algo antes de que cargue el video.
- **No usar reproducción automática con sonido:** los navegadores la bloquean. Fue justo lo que pasó en la prueba, donde el video «no tenía audio» porque el reproductor empezó en silencio. El alumno presiona reproducir, o se muestra un botón grande de «▶ Escuchar».

## 7. Interfaz del proveedor

Está en `codigo/apps/worker/src/conexiones/proveedores.ts`: `ProveedorAvatar`, `PeticionAvatar` y `ResultadoAvatar`. `conexiones.ts` registra Kling Pro como principal y Standard como respaldo.

## 8. Costos de referencia (diciembre de 2026)

| Elemento | Costo |
| --- | --- |
| Ficha del personaje (4 imágenes, una vez por cliente) | US$ 0.60 |
| Ilustración con el personaje | US$ 0.15 |
| Imagen en plano medio (reutilizable) | US$ 0.15 |
| Narración de 20 s | ~US$ 0.03 |
| Clip hablado de 20 s con Kling Pro | **~US$ 2.30** |
| **Curso de 20 pantallas con bienvenida y cierre de 20 s** | **~US$ 8**: 20 × 0.15 + 2 × 2.30 + plano medio y voz |

Comparado con el mismo curso sin avatar hablado (~US$ 3), el avatar hablado es lo que más pesa en el costo. Conviene ofrecerlo como opción del plan, con límite de segundos.

## 9. Criterios de aceptación

1. No se puede crear un personaje sin titular y tipo de licencia. Si es una persona real, tampoco sin consentimiento.
2. No se generan ilustraciones con el personaje hasta que la ficha esté aprobada.
3. En las ilustraciones aprobadas, el personaje es reconocible: misma cara, peinado, ropa y accesorios del bloque del personaje.
4. Ninguna imagen ni clip aprobado tiene textos o logos generados por la IA. El logo del cliente va como capa.
5. Los clips hablados se generan por la cola con webhook, y el ejecutor tolera esperas de 10 minutos o más.
6. El clip final usa la narración original normalizada, no el audio de Kling, y lleva su WebVTT.
7. El clip para SCORM es MP4 H.264 720p con `+faststart`, y pesa menos de 100 KB por segundo.
8. El costo de cada clip, por segundo, se registra en el control de gasto (`TARIFAS`).
9. Si Kling Pro falla después de los reintentos, se usa Standard y queda registrado.

## 10. Pendientes

- **Voz femenina peruana.** La biblioteca de ElevenLabs pide pago para seguir buscando. La alternativa es diseñar la voz desde una descripción con el diseñador de voces de ElevenLabs en fal (`fal-ai/elevenlabs/text-to-voice/design/eleven-v3`) y verificar que el ID que devuelve funciona en Eleven v4.
- **Probar un personaje de cuerpo entero hablando** (plano general + Pro), por si algún cliente lo pide.
