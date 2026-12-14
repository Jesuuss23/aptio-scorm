# Prueba del proveedor de imágenes · Recraft V4 en fal.ai

> **Nota (12/12/2026, más tarde):** esta prueba eligió Recraft V4 en SVG plano. Después se decidió buscar un estilo ilustrado más rico, y la **prueba 2** (`02-prueba-ilustracion-rica-modelos.md`) cambió el proveedor a **Nano Banana Pro** en mapa de bits. Este registro se conserva por los hallazgos sobre consistencia de serie, roles de color, foco del riesgo y C2PA, que siguen valiendo como criterio.

Registro de la prueba hecha el 12 de diciembre de 2026 para decidir DA-03 (proveedor de imágenes de la etapa de ilustraciones de Aptio SCORM).

Quien retome esto desde cero: el contexto completo está en el documento de pendientes y en los archivos de historias (HU-1805 a HU-1816) y ADR (ADR-018 a ADR-023) entregados antes. Este archivo solo registra lo probado y lo que corrige.

## Resultado

**DA-03 queda decidido: Recraft V4 en fal.ai, con el endpoint de estilo `recraft/v4/style/text-to-vector`.** La prueba de serie (tercera tanda) dio tres ilustraciones con asuntos distintos y un mismo `style_id`. Las tres comparten escenario y reparto de color, usan los cuatro colores del kit al hex exacto, salen en SVG y tardan unos 11.5 s cada una a US$ 0.05.

En la serie, el riesgo no siempre fue lo primero que se veía. Se corrigió con un prompt reforzado, verificado al repetir la escalera: el riesgo pasó del 2.7 % al 5.7 % de la imagen y quedó al centro (ver «Prompt reforzado»).

La normalización de colores y el control de consistencia están escritos en `codigo/`, y su integración, en `HU-1805-anexo-normalizacion-paleta.md`.

## Qué se probó

Dos endpoints de Recraft V4 servidos por fal.ai, ambos marcados para uso comercial:

| Endpoint | Qué hace | Precio medido |
| --- | --- | --- |
| `fal-ai/recraft/v4/text-to-vector` | Genera SVG desde texto, con lista de colores permitidos | US$ 0.08 por imagen |
| `recraft/v4/style/text-to-vector` | Genera SVG con un estilo: lo crea desde imágenes de referencia o lo reusa con un `style_id` | US$ 0.055 la llamada que crea el estilo; US$ 0.05 por imagen con `style_id` |

Todas las pruebas usaron los cuatro colores de un kit de ejemplo (`#14467F`, `#E2762D`, `#F6F1E7`, `#2E3A46`), fondo crema y formato Landscape 16:9.

## Primera tanda: dos imágenes desde texto

**Lo que salió bien.** Devuelve SVG de verdad (`image/svg+xml`, sin trazado de un mapa de bits), que es lo que pide el ADR-018. Tardó 9.43 y 8.87 s. Cumple las reglas de la dirección de arte: sin personas y sin texto.

**Lo que falló.**

- *El prompt solo no da consistencia de serie.* Con el mismo texto de estilo, el reparto de color se invirtió entre una imagen y otra (naranja en las paredes en una, azul en la estructura en la otra). La paleta controla **cuáles** colores salen, no en qué proporción ni en qué elemento.
- *Apareció negro fuera de paleta* en tubos y cables.
- *«Soft grain texture» no produjo grano visible.* Si la textura importa, hay que conseguirla por referencia.

## Segunda tanda: tercera imagen con el endpoint de estilo

Se llamó al endpoint de estilo sin `style_id`, con las dos primeras imágenes en PNG como referencia y **sin cargar los colores del kit**. Tardó 33.40 s y costó US$ 0.055.

**La prueba no podía dar veredicto.** El criterio era que la tercera «conservara la distribución de color de las referencias», pero las dos referencias se contradecían entre sí. El estilo aprendió esa contradicción.

**El riesgo quedó relegado.** El cable salió pequeño y fuera del taller.

**Los colores no fueron los del kit.** Al leer el SVG: `#164A8A` por `#14467F`, `#E9782A` por `#E2762D` y `#F5F3EE` por `#F6F1E7`. Además, un casi negro `#19191A` en lugar del grafito y siete tonos de sombra: 11 colores donde el kit tiene 4. La causa se confirmó en la tercera tanda: esa llamada no llevaba la lista de colores.

**Otros hallazgos del archivo:**

- *El `viewBox` es 2048 × 1170 (7:4), no 16:9,* con `preserveAspectRatio="none"`: en un hueco 16:9 se deforma un 1.6 %.
- *El SVG trae un manifiesto C2PA firmado por Recraft.* Su firma cubre los bytes del archivo, así que cualquier corrección de colores la invalida. Hay que guardar el original intacto como evidencia de origen (ADR-010) y quitar el manifiesto de la versión corregida.

## Tercera tanda: regla de roles y prueba de serie

### Muestra con roles de color

Se escribió la regla de roles en el prompt: azul para estructura y entorno, grafito solo para detalles, naranja **solo** para el riesgo. Con el endpoint vectorial y los colores cargados se generaron dos muestras (US$ 0.08 cada una):

- **Las dos cumplieron la regla:** el naranja quedó solo en el cable, que es lo primero que se ve.
- **Con los colores cargados, los cuatro salen al hex exacto del kit.** Lo único fuera de paleta son contornos casi negros, que la normalización pasa al grafito.
- **El cable salió enorme y corrugado.** Se lee más como un ducto de ventilación. Viene de pedir «large»; cuando el cable sea el tema de una pantalla, pedir «thin electrical power cable».

Se eligió como referencia la vista del taller en corte, con el riesgo al frente: sirve como escenario fijo para toda la serie. Se normalizó y se exportó a PNG.

### Serie con un mismo `style_id`

| Imagen | Cómo se pidió | Tiempo | Costo | Distancia a la muestra | Acento (riesgo) | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| Tablero eléctrico abierto | Referencia PNG, crea el estilo | 25.15 s | US$ 0.055 | 0.07 | 4.6 % | ok |
| Escalera con peldaño roto | `style_id` | 11.54 s | US$ 0.05 | 0.13 | 2.7 % | revisar |
| Derrame de aceite | `style_id` | 13.92 s | US$ 0.05 | 0.08 | 3.6 % | ok |

La distancia es la fracción de la imagen que habría que recolorear para igualar el reparto de la muestra. El acento es la parte de la imagen en naranja, que según la regla es el riesgo. El estado sale de `evaluarConsistencia` con umbral 0.15 y `limites: { acento: { min: 0.03, max: 0.25 } }`.

**Lo que confirma:**

- *Consistencia de serie.* Las tres repiten el taller en corte, la estructura azul y el piso en perspectiva. Ninguna invierte los roles, y todas quedan bajo el umbral. Esto era lo que DA-03 necesitaba probar.
- *Paleta exacta.* En las tres, los cuatro colores del kit salen al hex. Fuera de paleta solo hay entre 2 y 4 trazos o degradados mínimos, que la normalización corrige.
- *Velocidad.* La espera en cola fue 0 s. Crear el estilo tarda unos 25 s; cada imagen con `style_id`, unos 11.5 s. Un curso de 20 imágenes con 2 peticiones simultáneas: unos 2 minutos.

**Lo que queda abierto:**

- *Foco del riesgo.* Con `style_id`, «the hazard is the focal point, in the foreground» pesa menos que la composición del estilo. La escalera quedó a un costado y pequeña; el derrame, en una esquina. **El límite mínimo de acento (3 %) marcó la escalera, y el umbral de distancia solo no la habría marcado.** Hay que reforzar el prompt (por ejemplo, «the hazard is large, centered, in the lower third, in front of all machines») y regenerar lo que el control marque.
- *Variaciones del escenario.* El techo cambia entre plano y a dos aguas. No rompe la serie, pero conviene fijarlo en el prompt de estilo («flat roof»).

### Prompt reforzado (verificado)

La escalera se repitió con el mismo `style_id` y este prompt:

```
flat vector illustration, industrial workshop seen in cross-section, flat roof, side lighting from the left, no people, no text, cream background. Walls, floor, machines and all structure in navy blue. Dark graphite only for small details and outlines. Orange used ONLY for the hazard: <riesgo>, standing in the center of the floor. The hazard is the main subject: large, centered, in the lower half of the image, in front of all machines.
```

| | Prompt original | Prompt reforzado |
| --- | --- | --- |
| Acento (riesgo) | 2.7 % | 5.7 % |
| Distancia a la muestra | 0.13 | 0.06 |
| Estado | revisar | ok |
| Techo | a dos aguas | plano |
| Tiempo y costo | 11.54 s, US$ 0.05 | 12.19 s, US$ 0.05 |

El riesgo quedó grande, al centro y delante de las máquinas, y el reparto se acercó más a la muestra. **Este es el prompt base para la HU-1805**: solo cambia `<riesgo>`.

Queda un detalle que depende de cómo se describa cada riesgo, no del prompt base: la escalera salió como una escalera de tijera rota, que a primera vista también puede leerse como un caballete. La revisión humana de la etapa (ADR-017) es el lugar para detectarlo, y la descripción del riesgo conviene que la escriba la IA del guion con el objeto bien nombrado (por ejemplo, «a tall A-frame stepladder with a broken step»).

### Restricciones del endpoint de estilo

- *Sin `style_id`, `image_urls` es obligatorio.* Si falta: «List should have at least 1 item».
- *Con `style_id`, `image_urls` no puede ir.* Si va: «style_id and image_urls are mutually exclusive».
- *No acepta SVG como referencia.* Solo JPG, PNG, WebP, GIF, AVIF, HEIC y HEIF. La ilustración aprobada se rasteriza a PNG para crear el estilo.
- *El `style_id` no se ve en el Playground.* Sale en la respuesta JSON (`"style_id": "..."`) o en Requests → Output.
- *La lista de colores y el fondo hay que enviarlos en todas las llamadas.* Sin ellos, los colores se corren.

## Cómo encaja con el ADR-018

El mecanismo que el ADR describía como «estilo definido una vez por curso» existe y funciona. Flujo confirmado:

1. Se genera una muestra con el endpoint vectorial, la dirección de arte escrita (incluidos los roles de color) y los colores del kit.
2. La muestra se normaliza, se mide su reparto y la aprueba una persona.
3. Se rasteriza a PNG y se crea el estilo con el endpoint de estilo; el `style_id` y el reparto de referencia se guardan en el kit del cliente (HU-1808).
4. Las ilustraciones del curso se piden con el `style_id`, sin imágenes y con los colores del kit; cada una se normaliza y se compara con la referencia. Las que se desvían quedan marcadas para la revisión humana de la etapa (ADR-017).
5. El siguiente curso del mismo cliente arranca con el estilo ya fijado.

## Correcciones a lo ya escrito

| Dónde | Decía | Debe decir |
| --- | --- | --- |
| ADR-018, apartado de formato | Proveedor abierto (DA-03) | Recraft V4 en fal.ai, endpoint `recraft/v4/style/text-to-vector` |
| ADR-018 y SUP-380 | US$ 0.02 por imagen, US$ 0.40 por curso | US$ 0.05 por imagen con `style_id` (US$ 1.00 por curso de 20), más US$ 0.08 de la muestra y US$ 0.055 al crear el estilo, una vez por cliente |
| Costo total del curso | US$ 1.62 medidos en la corrida de 20 pantallas | Alrededor de US$ 2.62 con las ilustraciones incluidas |
| ADR-018, consecuencias | — | Las referencias de estilo van en mapa de bits aunque la salida sea SVG |
| ADR-018, consecuencias | — | Los colores se normalizan al kit después de generar; la lista de colores se envía siempre |
| ADR-010 (licencias) | — | Guardar el SVG original con su manifiesto C2PA como evidencia de origen; el recurso del curso es la versión normalizada, sin manifiesto |
| HU-1808 (kit) | Paleta del kit | Paleta con **rol** por color (fondo, estructura, acento, detalle), más `style_id` y reparto de referencia por cliente |

Además, para la operación: una cuenta nueva corre 2 peticiones simultáneas, y el límite sube automáticamente hasta 40 conforme se compran créditos. Los créditos comprados caducan a los 365 días.

## Lo que falta

Nada que bloquee DA-03. Para la HU-1805:

1. **Usar el prompt reforzado como base**, cambiando solo el riesgo. Ya está verificado.
2. **Medir más imágenes con `style_id`** para afinar el umbral. Con tres asuntos, la mayor distancia legítima fue 0.13; el umbral de 0.15 queda justo. Si en un curso real aparecen desvíos legítimos mayores, subirlo a 0.20, y apoyarse en el límite de acento para detectar el foco perdido.

La alternativa de un LoRA de estilo de marca (mapa de bits, US$ 2–6 de entrenamiento) ya no hace falta.

Gasto total de la prueba: unos US$ 0.58. Las llamadas que fallaron por validación no se cobran.
