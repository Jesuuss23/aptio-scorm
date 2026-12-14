# HU-1805 · Anexo: etapa ILUSTRACIONES con Nano Banana Pro

Anexo a la historia del ejecutor de la etapa ILUSTRACIONES. Reemplaza las partes de proveedor y formato del anexo anterior; ese anexo queda como `HU-1805-anexo-B-estilo-vectorial-opcional.md`. La decisión y sus pruebas están en `02-prueba-ilustracion-rica-modelos.md`.

## Resumen

- **La IA genera solo la ilustración, en mapa de bits y sin texto.** Títulos, textos, flechas, círculos de zoom y línea de tiempo los dibuja la plantilla de pantalla como capas HTML/SVG encima. Así el texto se puede editar y traducir (VERSION_EN) y lo leen los lectores de pantalla.
- **El estilo se fija con imágenes de referencia del kit del cliente,** enviadas en cada llamada. No hay `style_id`.
- **Proveedor principal:** Nano Banana Pro en fal.ai. **Respaldo:** GPT Image 2.6 Sunburst **directo en la cuenta de OpenAI de Aptio**, para que una caída de fal no deje sin imágenes. Los dos se configuran en `conexiones.ts`. La decisión de plataformas está en `00-ADR-proveedores-ia-multimedia.md`, y la forma de llamar (cola, webhook, copia de archivos, costo) en `03-integracion-fal.md`.

## Contrato con el proveedor (medido el 12/12/2026)

### Principal: `fal-ai/nano-banana-pro/edit`

| Parámetro | Valor | Nota |
| --- | --- | --- |
| `prompt` | Prompt base con el asunto (ver abajo) | — |
| `image_urls` | 1 a 3 imágenes de referencia del kit (admite hasta 14) | Obligatorio |
| `aspect_ratio` | `"16:9"` | **Obligatorio enviarlo.** Por defecto es `auto`, que copia la proporción de la referencia |
| `resolution` | `"2K"` | **Obligatorio enviarlo.** Por defecto es `1K` (1376 × 768). En 2K sale 2752 × 1536 |
| `output_format` | `"png"` | Se convierte a WebP al guardar |

- **Costo:** US$ 0.15 por imagen en 1K y 2K (se duplica en 4K). Va en `TARIFAS`.
- **Tiempo:** 17–25 s por imagen, sin espera en cola.

### Respaldo: `gpt-image-2.6-sunburst` en la API de OpenAI (cuenta propia)

Es el mismo modelo que se probó en fal (`openai/gpt-image-2.6/sunburst/edit`), pero llamado directo en OpenAI.

- **Endpoint:** edición de la API de imágenes, porque se envían referencias. No admite lotes.
- **Parámetros:** `prompt` (el mismo prompt base), `image` (las mismas referencias del kit), tamaño horizontal y `quality: "high"`. El tamaño **hay que indicarlo siempre,** porque por defecto sale cuadrada; verificar los tamaños admitidos.
- **Salida:** imagen en base64. Se escribe directo en el almacén de Aptio.
- **Costo:** por tokens, a US$ 8 por millón de entrada de imagen y US$ 30 por millón de salida (diciembre de 2026). En la prueba en fal costó US$ 0.12 en 2048 × 2048 y US$ 0.039 en 1088 × 608. Se registra con los tokens de uso que trae la respuesta.
- **Tiempo:** 19–30 s.
- **Cuándo se usa:** cuando Nano Banana Pro falla después de los reintentos (ver `03-integracion-fal.md`, apartado 7), o si un kit lo elige como principal.

## Prompt base

Lo arma el ejecutor. `<asunto>` sale del guion (STORYBOARD_GUION), y `<fondo>` y `<suelo>` salen del kit:

```
Create a new educational illustration in exactly the same visual style as the reference image(s) (same hand-painted digital texture, same palette, same level of detail), but do not copy their composition. New subject: <asunto>. Place the subject on the right two thirds of the image and leave clean empty <fondo> space on the left for text. Keep the same <suelo> strip at the bottom as the reference. No text, no letters, no numbers, no labels, no people.
```

- **«Keep the same <suelo> strip»** salió de la prueba: sin esa frase, el llenado del grano se generó sin tierra y rompió la serie. En cursos que no sean del agro, `<suelo>` puede ser «floor», «table surface» o quedar vacío.
- **«No people»** es la regla actual de dirección de arte. Si un curso necesita personas, se decide por kit.
- **La posición del asunto** (derecha y espacio libre a la izquierda) depende de la plantilla de pantalla. Conviene que la plantilla declare en qué lado deja el espacio para el texto y que el ejecutor lo pase al prompt.
- **El asunto debe nombrar el objeto con precisión botánica o técnica.** Los errores de la prueba fueron de contenido, no de estilo: el grano de maíz dibujado como frijol, por ejemplo. Conviene que la IA del guion redacte `<asunto>` con ese cuidado.

## Cambio en el kit (HU-1808)

```ts
interface ReferenciaEstilo {
  id: string;
  url: string;        // almacén, PNG o WebP
  origen: 'cliente' | 'aprobada';  // subida por el cliente o ilustración aprobada de un curso
  licencia: string;   // ADR-010: quién tiene los derechos
}
// KitMarca.referenciasEstilo: ReferenciaEstilo[]  (1 a 3 activas)
```

- **Primer curso del cliente:** la referencia la sube el cliente o el diseñador (como la diapositiva de Canva de la prueba). Si la ilustración viene de una biblioteca de terceros, revisar su licencia antes de usarla como referencia.
- **Cursos siguientes:** se puede sumar como referencia una ilustración ya aprobada, para fijar más la serie.
- **Los colores con rol del kit** se siguen usando en la plantilla de pantalla (títulos, flechas, línea de tiempo). Ya no van al generador.

## Flujo del ejecutor

```
para cada pantalla con ilustración:
  prompt  = promptBase(asunto del guion, kit)
  refs    = kit.referenciasEstilo activas (1–3)
  png     = proveedor.generar(prompt, refs, 16:9, 2K)        → reintentos y respaldo según 03-integracion-fal.md (7)
  guardar original PNG            → almacén …/ilustraciones/<pantalla>/original.png  (evidencia, ADR-010)
  webp    = convertir(png, ancho 1920, calidad 80)
  guardar WebP                    → recurso del curso (es lo que va al paquete SCORM)
  registrar en el recurso: proveedor, modelo, request_id, prompt, referencias usadas, costo
  marcar para revisión humana de la etapa (ADR-017)
```

- **Rehacer con indicaciones (ADR-017):** se usa el mismo endpoint de edición, enviando la ilustración actual como primera imagen y la indicación del revisor como prompt (por ejemplo «make the ear of corn larger»). No hace falta otro proveedor.
- **Círculo de zoom:** es un recorte ampliado de la misma ilustración, hecho en la plantilla con CSS. No requiere una segunda generación.
- **Concurrencia:** se controla en `conexiones.ts`. Empezar con 2 peticiones simultáneas y ajustar según los límites de la cuenta de fal. 20 ilustraciones a 2 por vez y unos 22 s cada una: unos 4 minutos.

## Control de calidad

- **La revisión humana de la etapa (ADR-017) es el control principal.** En la prueba, los errores fueron de contenido (biología), y eso no lo detecta una métrica automática.
- **Control automático de consistencia, pendiente de adaptar.** `proporciones.ts` mide qué parte de la imagen ocupa cada color de una lista. Para mapa de bits pintado, la idea es comparar la distribución de color de cada ilustración con la de las referencias, y marcar las que se alejen. No está probado con estas imágenes: hay que calibrarlo con el primer curso real antes de activarlo.
- **Texto dentro de la imagen:** el prompt lo prohíbe, pero el modelo puede colar letras sueltas. La revisión humana debe mirarlo.

## Peso medido

Las ilustraciones de la prueba pesan **30–120 KB en WebP a 1920 px**. Un curso de 20 ilustraciones pesa 0.6–2.4 MB.

## Criterios de aceptación

1. Cada ilustración sale en 16:9, con al menos 1920 px de ancho después de convertir.
2. Ninguna ilustración trae texto, letras ni números.
3. Las ilustraciones de un curso usan las mismas referencias del kit, y la revisión humana las aprueba como una misma serie.
4. El PNG original queda guardado con proveedor, modelo, request_id, prompt y referencias usadas.
5. El recurso del curso es WebP y pesa menos de 200 KB a 1920 px.
6. Cambiar al proveedor de respaldo es solo configuración (`conexiones.ts`), sin tocar el ejecutor. Si Nano Banana Pro falla después de los reintentos, la ilustración se genera con el respaldo y la trazabilidad lo registra.
7. «Rehacer con indicaciones» regenera solo la ilustración de esa pantalla y conserva las demás.
8. El costo de cada ilustración se registra en el control de gasto (`TARIFAS`), incluso con el respaldo de tarifa variable (tokens de OpenAI).

## Decisiones abiertas

| Decisión | Recomendación |
| --- | --- |
| Cuántas referencias enviar | Empezar con 1; subir a 2–3 si la serie se desvía |
| Sumar ilustraciones aprobadas como referencia | Sí, a partir del segundo curso del cliente |
| Ancho del WebP en el paquete | 1920 px; 1280 px si el cliente necesita paquetes muy livianos |
| Modelo propio (LoRA de estilo) | No por ahora; ver el apartado siguiente |

## Opción futura: modelo de estilo propio

No hace falta para lanzar. Si más adelante un cliente quiere un estilo de marca muy fijo, el paso intermedio es **entrenar un LoRA de estilo sobre un modelo abierto en fal**, sin GPUs propias: unos US$ 6–9 por entrenamiento y unos US$ 0.02 por megapíxel al generar (unos US$ 0.09 por imagen en 2K). Antes hay que verificar la licencia del modelo base para uso comercial. Montar GPUs propias solo compensa con un volumen muy alto de imágenes y con un equipo que las opere.
