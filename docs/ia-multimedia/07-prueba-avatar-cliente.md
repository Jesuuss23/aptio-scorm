# Prueba 4 · Avatar y gráfica de un cliente

13 de diciembre de 2026. Se hizo en el Playground de fal.ai. La especificación que salió de esta prueba está en `06-avatar-del-cliente.md`.

## Pregunta

Si una empresa trae su propia gráfica y su avatar, ¿puede Aptio producir material con ellos? ¿Y puede hacer hablar al avatar?

## Material de partida

Un curso SCORM real de **SUNAT**, «Vocación de Servicio», hecho en Articulate Storyline 3 en 2020 (análisis completo en `08-referencia-scorm-storyline.md`). De uno de sus videos se extrajeron dos imágenes:
- **`ref-presentadora-recorte.png`:** la presentadora (cabello oscuro ondulado, saco beige, blusa blanca, pantalón negro, cinta roja con fotocheck), recortada de un fotograma de 1024 × 576;
- **`ref-escena-oficina.png`:** la oficina típica del curso (ventana grande, lámparas colgantes, archivadores de colores, plantas y paredes celestes).

**Este material pertenece a SUNAT, o al proveedor de sus ilustraciones. Se usó solo como prueba interna.**

## Resultados

| # | Qué | Modelo | Resultado | Nota | Costo |
| --- | --- | --- | --- | --- | --- |
| 1 | Escena: atiende a un ciudadano en ventanilla | Nano Banana Pro, 2 referencias, 16:9, 2K | Personaje reconocible. **El escenario cambió:** sin ventana ni lámparas, muebles de otra madera | 8/10 | US$ 0.15 |
| 2 | Cuerpo entero junto a una pizarra, **pidiendo el escenario explícitamente** | Ídem | Volvieron la ventana, las lámparas, las paredes celestes y los archivadores. Personaje fiel de pies a cabeza. Solo cambió el soporte de la pizarra | 9/10 | US$ 0.15 |
| 3 | Narración de 7.5 s | Eleven v4, voz Aria | Correcta. Se usó Aria porque la biblioteca de ElevenLabs pidió pago para seguir buscando voces | — | ~US$ 0.01 |
| 4 | La escena 2 hablando | **Kling AI Avatar v2 Standard** | 1280 × 720, fondo quieto, buenos gestos. **La boca se nota poco** porque la cara es pequeña. Un fotograma (2.5 s) con labios rojos fuera de estilo | Utilizable | ~US$ 0.43 |
| 5 | Plano medio para hablar | Nano Banana Pro | Cara grande, personaje fiel. **El fotocheck trae un texto y un logo inventados («GFOPDS»)** pese a «no text, no logos» | 8/10 | US$ 0.15 |
| 6 | El plano medio hablando | **Kling AI Avatar v2 Pro** | **1920 × 1072**, boca, cejas y mirada animadas dentro del estilo, sin fotogramas raros, fondo quieto, espacio para el texto respetado. **Tardó 5 min 16 s** | **Sincronía de la boca: 4/5** (calificación de oído del usuario) | **US$ 0.889** |

**Gasto total: unos US$ 1.77.**

## Mediciones técnicas

**Audio de Kling** (lo mismo en Standard y en Pro):
- dura 7.57 s y empieza en 0 s;
- **desfase de 0 ms** respecto de la narración original, medido por correlación de la envolvente;
- **3 dB más bajo** que el original: -27.6 dB de media, contra -24.6 dB.

**Duración del video:** 7.73 s, es decir, 0.16 s más que el audio.

**Clip final**, con la narración original normalizada:

| Versión | Resultado |
| --- | --- |
| 720p para SCORM | 533 KB, codificado en 1.8 s |
| 1080p para redes | 1.5 MB, codificado en 2.7 s |

**«El video no tiene audio»:** el usuario lo reportó, pero el archivo sí tenía audio. El reproductor arrancó en silencio, como hacen los navegadores con los videos que se reproducen solos, y además el volumen era bajo. Por eso los clips en el SCORM no se reproducen solos con sonido y se normaliza el volumen.

## Conclusiones

1. **Es posible trabajar con el avatar y la gráfica del cliente.** Nano Banana Pro mantiene el personaje con 2 referencias, y Kling AI Avatar v2 Pro lo hace hablar sin romper el estilo.
2. **Pedir el escenario explícitamente** en el prompt es lo que mantiene la serie.
3. **Plano medio + Kling Pro** para las partes habladas. El plano general con Standard queda como opción económica.
4. **La IA inventa textos y logos en los detalles** (el fotocheck). Se agrega «The ID badge is blank», los logos van como capa, y la revisión humana es obligatoria.
5. **Los clips de Kling Pro tardan más de 5 minutos.** Van siempre por la cola con webhook.
6. **Se usa la narración original,** no el audio de Kling: está sincronizada y tiene mejor volumen.

## Pendiente

- La voz femenina peruana (ver `06-…`, apartado 10).

## Muestras

En `muestras/prueba4-avatar/` están:
- las dos referencias;
- las 3 imágenes generadas, en WebP de alta calidad para que el ZIP pese menos;
- la narración;
- los dos videos de Kling, tal como salieron;
- los dos clips finales, en 720p y 1080p.
