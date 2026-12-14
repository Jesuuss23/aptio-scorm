# Prueba 2 · Ilustración rica: comparación de modelos

12 de diciembre de 2026. Registro de la segunda prueba de proveedor de imágenes para la etapa de ilustraciones de Aptio SCORM (DA-03).

## Por qué hubo una segunda prueba

La primera prueba (`01-prueba-proveedor-vectorial-recraft.md`) eligió Recraft V4 en SVG plano de 4 colores, como pedía el ADR-018 para que el paquete pesara poco. El resultado funcionaba, pero se veía básico. El objetivo de producto es otro: ilustraciones del nivel de una diapositiva diseñada en Canva («Ciclo del maíz», pantalla 6: «Floración y polinización»), con trazo pintado, textura, degradados suaves y muchos tonos.

Ese nivel no se consigue en SVG plano. La segunda prueba compara modelos de **mapa de bits** que copian un estilo a partir de una imagen de referencia.

## Método

- **Referencia de estilo:** la ilustración de esa diapositiva, recortada sin los textos (`muestras/prueba2/referencia-estilo-maiz.png`).
- **Asuntos:** otras etapas del mismo ciclo (germinación, llenado del grano, cosecha), para comprobar que el modelo copia el *estilo* y no la imagen.
- **Prompt común**, con la regla de composición: asunto en los dos tercios derechos y el lado izquierdo libre para el texto. Sin texto dentro de la imagen.
- **Ronda 1:** tres modelos, un asunto (germinación).
- **Ronda 2:** los dos mejores, dos asuntos más (llenado del grano y cosecha), para medir consistencia de serie.

## Resultados

### Ronda 1: germinación

| Modelo (endpoint en fal.ai) | Tiempo | Costo | Estilo | Biología |
| --- | --- | --- | --- | --- |
| Recraft V4 Style Pro, mapa de bits (`recraft/v4/style/pro/text-to-image`) | 21.6 s | US$ 0.105 | 5/10 | 3/10 |
| Nano Banana Pro (`fal-ai/nano-banana-pro/edit`) | 18.4 s | US$ 0.15 | 8/10 | 8/10 |
| GPT Image 2.6 Sunburst (`openai/gpt-image-2.6/sunburst/edit`) | 29.8 s | US$ 0.12 | 9/10 | 6/10 |

- **Recraft:** tomó la paleta, pero simplificó la imagen (el suelo es un rectángulo plano). Se equivocó en la biología: la semilla parece un diente de ajo y el brote tiene dos hojas, como un frijol. **Descartado** para este estilo.
- **Nano Banana Pro:** grano de maíz correcto, brote de una sola punta (coleóptilo) y raíz con pelos. Tierra con textura.
- **GPT Image 2.6:** la textura más fina, tipo acuarela. Dibujó el grano partido en dos mitades, como un frijol, lo que es incorrecto para el maíz. Salió cuadrada porque el tamaño quedó en el valor por defecto.

### Ronda 2: llenado del grano y cosecha

| Modelo | Llenado del grano | Cosecha | Resolución | Costo por imagen |
| --- | --- | --- | --- | --- |
| Nano Banana Pro | 25.37 s | 23.22 s | 2752 × 1536 (16:9, 2K) | US$ 0.15 |
| GPT Image 2.6 | 18.88 s | 22.34 s | 1088 × 608 | US$ 0.0387 (cosecha) |

- **Las dos series son consistentes** entre etapas: mismo fondo crema, mismo trazo y misma paleta.
- **Nano Banana Pro reproduce mejor el estilo de la referencia,** con trazo pintado y grano en la tierra. GPT Image 2.6 da un estilo más limpio, tipo lámina de botánica.
- **Biología:** las dos acertaron en estas etapas (mazorca con la hoja abierta y los pelos secos, plantas secas con espiga, canasto de mazorcas).
- **En el llenado del grano, los dos modelos omitieron la franja de tierra** que tienen las otras etapas. Se corrige en el prompt base.

### Costo a resolución comparable

GPT Image cobra por tokens, según el tamaño. La germinación en 2048 × 2048 costó US$ 0.12, y la cosecha en 1088 × 608, US$ 0.0387. Una imagen de 2048 × 2048 tiene casi los mismos píxeles que una de Nano Banana en 2K (2752 × 1536). **Estimación:** a 2K en 16:9, GPT Image 2.6 costaría unos US$ 0.12 por imagen, contra US$ 0.15 de Nano Banana Pro. Son unos US$ 0.60 de diferencia por curso de 20 ilustraciones.

## Decisión

**Proveedor principal: Nano Banana Pro en fal.ai (`fal-ai/nano-banana-pro/edit`), en 16:9 y 2K.** Fue el único que acertó la biología en las tres etapas, el más fiel al estilo de la referencia y el de precio fijo y predecible.

**Proveedor alternativo configurable: GPT Image 2.6 Sunburst** (probado en fal como `openai/gpt-image-2.6/sunburst/edit`; en producción se llama directo en la cuenta de OpenAI de Aptio, ver `00-ADR-proveedores-ia-multimedia.md`). Sirve si un curso prefiere un estilo más limpio o si Nano Banana cambia de precio o de disponibilidad. En fal, Nano Banana Pro figura como versión preliminar de Google («Gemini 3 Pro Image Preview»).

## Hallazgos de configuración

- **Nano Banana Pro, `aspect_ratio`:** por defecto es `auto`, que **copia la proporción de la imagen de referencia**. Con la referencia de la prueba salió 1136 × 944. Hay que enviar siempre `16:9`.
- **Nano Banana Pro, `resolution`:** por defecto es `1K` (1376 × 768). Hay que enviar `2K`. El precio es el mismo en 1K y 2K, y se duplica en 4K.
- **GPT Image 2.6:** el tamaño también queda en un valor por defecto (cuadrado) si no se indica.

## Peso en el paquete SCORM

Medido convirtiendo las ilustraciones de Nano Banana a WebP con calidad 80:

| Ilustración | 1920 px de ancho | 1280 px de ancho |
| --- | --- | --- |
| Germinación (pocos elementos) | 30 KB | 19 KB |
| Llenado del grano | 61 KB | 34 KB |
| Cosecha (muchos elementos) | 119 KB | 66 KB |

Un curso de 20 ilustraciones a 1920 px pesa entre 0.6 y 2.4 MB. Es mucho menos de lo que se temía cuando el ADR-018 eligió SVG.

## Correcciones a lo ya escrito

| Dónde | Decía (prueba 1) | Debe decir |
| --- | --- | --- |
| ADR-018, formato | SVG generado por el proveedor | Mapa de bits: PNG del proveedor, convertido a WebP (calidad 80, 1920 px) al guardarlo en el almacén |
| ADR-018 y DA-03, proveedor | Recraft V4, endpoint de estilo vectorial | Nano Banana Pro (`fal-ai/nano-banana-pro/edit`); alternativo GPT Image 2.6 Sunburst |
| ADR-018 y SUP-380, costo | US$ 0.05 por imagen, US$ 1.00 por curso | US$ 0.15 por imagen, unos US$ 3.00 por curso de 20 |
| HU-1808 (kit) | `style_id` y reparto de referencia | 1 a 3 **imágenes de referencia de estilo** por cliente, en PNG o WebP. Los colores con rol siguen sirviendo para la plantilla de pantalla, no para el generador |
| HU-1805 | Normalizar los colores del SVG | Ya no aplica al estilo ilustrado. El código queda para un estilo vectorial opcional |

## Gasto de la prueba

Ronda 1: US$ 0.375. Ronda 2: unos US$ 0.68 (cuatro imágenes de Nano Banana a US$ 0.15, contando las dos repetidas en 2K, y dos de GPT Image a unos US$ 0.04). Total: unos US$ 1.05.
