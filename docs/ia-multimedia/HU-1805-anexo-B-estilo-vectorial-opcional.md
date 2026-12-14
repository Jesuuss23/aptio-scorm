# HU-1805 · Anexo: normalización de paleta y control de consistencia

> **Nota (12/12/2026, más tarde):** este anexo describe el flujo para un estilo **vectorial** (Recraft V4 en SVG). La decisión vigente es el estilo ilustrado en mapa de bits con Nano Banana Pro: ver `HU-1805-anexo-ilustraciones.md`. Este anexo y el código de `codigo/` quedan como opción para clientes que prefieran un estilo plano y liviano.

Anexo a la historia del ejecutor de la etapa ILUSTRACIONES. Agrega dos pasos que salieron de la prueba del proveedor del 12/12/2026 (ver `01-prueba-proveedor-vectorial-recraft.md`, «Segunda tanda»). El código está en `codigo/apps/worker/src/etapas/ilustraciones/`, con pruebas.

## Por qué

1. Recraft devuelve colores **parecidos** a los del kit, no los del kit: `#164A8A` por `#14467F`, `#E9782A` por `#E2762D`, `#F5F3EE` por `#F6F1E7`. Además mete un casi negro `#19191A` en lugar del grafito y siete tonos de sombra y brillo. Para el manual de marca de un cliente, un azul parecido no es su azul.
2. La paleta fija **cuáles** colores salen, pero no **dónde** ni **cuánto**. Dos imágenes con el mismo prompt de estilo invirtieron el reparto (naranja en paredes en una, azul en estructura en la otra), y una serie así no parece del mismo curso.

Las dos cosas se resuelven en el ejecutor, sin depender del proveedor.

## Archivos

| Archivo | Qué hace | Dependencias |
| --- | --- | --- |
| `color.ts` | Conversión a OKLab, distancias, tono, croma | Ninguna |
| `paleta-svg.ts` | `normalizarPaletaSvg`: lleva cada `fill`/`stroke`/`stop-color` (atributo o CSS) al kit; quita el manifiesto C2PA; corrige `preserveAspectRatio` | Ninguna |
| `proporciones.ts` | `medirProporciones`, `distanciaProporciones`, `evaluarConsistencia` | Ninguna |
| `rasterizar.ts` | `rasterizarSvg` a RGBA para medir | `@resvg/resvg-js` |
| `*.test.ts` | 19 pruebas, `node:test` | Ninguna |

Las pruebas corren con `tsx --test apps/worker/src/etapas/ilustraciones/*.test.ts`. Si el repositorio usa vitest, basta con cambiar el import de `describe`/`it` y usar `expect` en lugar de `assert`.

**Verificar al integrar:**

- La convención de imports relativos del worker. Aquí van sin extensión.
- Que `@resvg/resvg-js` esté en `apps/worker/package.json` y en qué versión. El documento de pendientes menciona resvg, pero no dice si es el paquete de Node o el binario. `rasterizar.ts` usa la API 2.x.

## Cambio en el kit (HU-1808)

La normalización necesita saber el **rol** de cada color del kit:

```ts
type RolColor = 'fondo' | 'estructura' | 'acento' | 'detalle';
interface ColorKit { rol: RolColor; hex: string }
```

Hay que agregarlo a `KitMarca`, o mapearlo en el ejecutor si el kit ya guarda los colores con nombre. Propuesta de dirección de arte para SST: azul de estructura y entorno, naranja **solo** para el elemento de riesgo, crema de fondo y grafito de detalle. Así el riesgo es siempre lo único en color de acento, y el límite por rol puede comprobar que se vea.

El kit también guarda, por cliente o por curso, el `style_id` aprobado y el reparto de referencia (`Proporciones`) de la muestra aprobada.

## Flujo del ejecutor

```
generar (proveedor)            → SVG original
  ├─ guardar original intacto  → almacén, …/ilustraciones/<pantalla>/original.svg   (evidencia C2PA, ADR-010)
  ├─ normalizarPaletaSvg(svg, kit.colores, { tonos: kit.modoTonos ?? 'aplanar' })
  │    → svg normalizado       → almacén, recurso del curso (es lo que va al paquete SCORM)
  │    → fueraDePaleta[]       → observación de la etapa si no está vacío
  ├─ rasterizarSvg(normalizado, 256) → medirProporciones(px, kit.colores, mapaRoles)
  │    → proporciones          → metadatos del recurso
  └─ evaluarConsistencia(kit.repartoReferencia, [ … ], { limites: kit.limitesRol })
       → estado 'revisar' + motivos → marca en la revisión humana de la etapa (ADR-017)
```

**Muestra del curso.** Es la primera imagen, la que crea el `style_id`. Pasa por la misma normalización. Su reparto se guarda como referencia **al aprobarla**, no al generarla: si el revisor la rehace, la referencia es la nueva.

**Referencias de estilo.** El endpoint de estilo no acepta SVG. Para usar una ilustración aprobada como referencia, se rasteriza la versión normalizada a tamaño completo y se codifica a PNG (`resvg.render().asPng()`), no a 256 px.

**El control no bloquea.** `evaluarConsistencia` marca para revisión, no rechaza. El umbral aún no está calibrado, y un asunto distinto cambia legítimamente la composición. Lo decide el revisor humano que ya existe por ADR-017.

## Contrato con el proveedor (medido el 12/12/2026)

Para el cliente en `packages/ai/src/`:

| Llamada | Endpoint | Parámetros | Devuelve | Costo y tiempo |
| --- | --- | --- | --- | --- |
| Muestra | `fal-ai/recraft/v4/text-to-vector` | `prompt`, `image_size: landscape_16_9`, `colors` (los 4 del kit), `background_color` | SVG | US$ 0.08, unos 9 s |
| Crear estilo | `recraft/v4/style/text-to-vector` | Lo anterior más `image_urls` (PNG de la muestra aprobada); **sin** `style_id` | SVG y `style_id` | US$ 0.055, unos 25 s |
| Cada ilustración | `recraft/v4/style/text-to-vector` | Lo anterior con `style_id`; **sin** `image_urls` | SVG | US$ 0.05, unos 11.5 s |

- `style_id` e `image_urls` son mutuamente excluyentes, y uno de los dos es obligatorio. El cliente tiene que validarlo antes de llamar.
- Hay que enviar `colors` y `background_color` en **todas** las llamadas. Con ellos, los cuatro colores del kit salen al hex exacto; sin ellos, salen aproximados. La normalización corrige el resto (contornos casi negros, degradados mínimos).
- Las tarifas van en `TARIFAS`: 0.08, 0.055 y 0.05.
- Con `landscape_16_9`, el `viewBox` sale en 2048 × 1170 (7:4). La normalización corrige `preserveAspectRatio`.

## Prompt base

Verificado en la prueba. Solo cambia `<riesgo>`, que viene del guion:

```
flat vector illustration, industrial workshop seen in cross-section, flat roof, side lighting from the left, no people, no text, cream background. Walls, floor, machines and all structure in navy blue. Dark graphite only for small details and outlines. Orange used ONLY for the hazard: <riesgo>, standing in the center of the floor. The hazard is the main subject: large, centered, in the lower half of the image, in front of all machines.
```

Los nombres de color del prompt («navy blue», «orange», «graphite», «cream») corresponden al kit de ejemplo. En producción se arman a partir de los roles del kit del cliente, igual que la lista `colors`. El escenario («industrial workshop») depende del rubro del curso.

## Decisiones abiertas

| Decisión | Opciones | Recomendación |
| --- | --- | --- |
| Modo de tonos | `aplanar`: solo los 4 colores del kit. `derivar`: kit más sombras con su matiz | `aplanar` por defecto, configurable por kit. Ver `muestras/vectorial/03-cable-detalle.png` |
| Umbral de consistencia | 0.15 | Mantener 0.15. En la serie de prueba, la mayor distancia legítima fue 0.13. Revisar con el primer curso real |
| Límites por rol | Ninguno por defecto | Para SST, `acento: { min: 0.03, max: 0.25 }`. En la serie de prueba marcó la única imagen con el riesgo poco visible (escalera, 2.7 %), que el umbral de distancia no detectaba |

Sobre el modo `aplanar`: una primera versión mandaba cada sombra a su color de familia, y los contornos naranja oscuro desaparecían sobre el naranja (la máquina quedaba como una mancha). La versión entregada elige, entre el color de familia, el crema y el grafito, el de luminosidad más parecida. Así los contornos pasan a grafito y los brillos a crema.

## Criterios de aceptación

1. Toda ilustración del curso usa solo colores del kit (modo `aplanar`), o colores del kit más tonos con su matiz (modo `derivar`). Ningún relleno queda en un color que el proveedor inventó.
2. El SVG original del proveedor queda guardado sin modificar, con su manifiesto C2PA, asociado al recurso.
3. El recurso del curso no lleva manifiesto C2PA, porque el que traía ya no valida.
4. Un SVG con `preserveAspectRatio="none"` no se deforma en el hueco 16:9 de la pantalla.
5. Cada recurso guarda su reparto por rol. Las imágenes que se desvían de la muestra aprobada aparecen marcadas, con el motivo, en la revisión de la etapa.
6. Los colores fuera de paleta quedan registrados como observación de la etapa.
7. Normalizar y medir no agrega más de 100 ms por imagen. Medido aquí: 0.26 ms la normalización; el rasterizado a 256 px está en el orden de milisegundos.

## Resultado sobre la ilustración de la prueba

En `muestras/vectorial/`:

- `03-cable-original-recraft.svg`: tal como lo devolvió Recraft, con manifiesto (54 KB).
- `03-cable-normalizado-aplanar.svg` y `03-cable-normalizado-derivar.svg`: 49 KB cada uno.
- `03-cable-comparacion.png` y `03-cable-detalle.png`: los tres lado a lado.
- `03-cable-informe.json`: cada cambio de color, con su clase y su rol, y el reparto a 256 y a 2048 px.

Reparto tras aplanar, a 256 px: fondo 46.9 %, estructura 26.6 %, acento 23.2 %, detalle 3.3 %. A 2048 px difiere en 1.65 puntos (los contornos finos pesan más a baja resolución), lo que no sesga la comparación porque todas las imágenes se miden igual.

## Resultado sobre la serie de prueba

En `muestras/vectorial/serie/`: la referencia normalizada (SVG y el PNG usado para crear el estilo), las tres ilustraciones generadas con el estilo y `serie-comparacion.png`, con las cuatro juntas. La tabla con distancias y estados está en el registro de la prueba, en «Tercera tanda».
