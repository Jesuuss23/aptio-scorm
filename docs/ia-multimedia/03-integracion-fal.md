# Integración con fal.ai (y con OpenAI como respaldo)

Cómo conecta el worker de Aptio con los proveedores de IA. La decisión está en `00-ADR-proveedores-ia-multimedia.md`. Los datos de fal se tomaron de su documentación el 13/12/2026; si algo no coincide con la documentación vigente, manda la documentación.

## 1. Claves y entornos

| Variable | Dónde se crea | Uso |
| --- | --- | --- |
| `FAL_KEY` | Panel de fal → Keys | Todas las llamadas a fal (cabecera `Authorization: Key $FAL_KEY`) |
| `OPENAI_API_KEY` | platform.openai.com → API keys | Solo el respaldo de imágenes |

- **Las claves viven solo en el servidor** (worker y API), nunca en el navegador ni en el paquete SCORM.
- **Usar una clave distinta para cada entorno** (desarrollo, staging, producción). Así se revoca una sin afectar a las demás, y el gasto se ve separado.
- **En OpenAI, poner un límite de gasto mensual** en la cuenta. En fal, revisar los límites del panel de facturación.

## 2. Cliente

Se usa el SDK oficial `@fal-ai/client` en el worker (Node). Para OpenAI, el SDK oficial `openai`. Los dos solo se usan dentro de los conectores de `apps/worker/src/conexiones/`; ningún ejecutor de etapa los importa directamente.

Las interfaces de los conectores están en `codigo/apps/worker/src/conexiones/proveedores.ts`: `ProveedorImagen`, `ProveedorVoz` y `ProveedorAudio`.

## 3. Forma de llamar: cola, webhook y consulta de respaldo

**Siempre por la cola de fal, nunca con llamadas directas.** En fal, las llamadas por cola tienen reintentos automáticos y consulta de estado. Las directas (`run()` o `stream()`) se conectan sin intermediarios al servidor del modelo: son más rápidas, pero no se reintentan y no se puede consultar su estado. Una ilustración tarda unos 20 s, así que la ventaja de las directas no importa.

### Flujo

```
1. El worker envía:  fal.queue.submit(endpoint, { input, webhookUrl })
                     → recibe request_id
2. Guarda en BD:     peticion_ia { request_id, plataforma, endpoint, curso, pantalla, etapa,
                                   estado: 'enviada', enviada_en }
3. fal llama al webhook de Aptio cuando termina
   → verifica la firma (ver 4) → busca peticion_ia por request_id
   → si ya está 'completada', responde 200 y no hace nada (idempotente)
   → descarga los archivos a nuestro almacén (ver 5) → registra el costo (ver 6)
   → marca 'completada' o 'fallida' → encola el paso siguiente del curso o video
4. Respaldo: una tarea periódica revisa las peticiones 'enviada' con más de 5 minutos (20 en video)
   y consulta su estado en la cola (status / result) por si el webhook no llegó.
```

**Por qué hace falta la consulta de respaldo:** fal reintenta el webhook, pero deja de hacerlo cuando el resultado guardado expira. Eso ocurre más o menos una hora después de terminar, o unos 6 minutos si el resultado pesa 10 KB o más.

### Datos de la cola y del webhook

- **URL de la cola:** `https://queue.fal.run`. El host de respaldo es `https://queue.falrun.com`.
- **Reintentos de fal hacia el modelo:** si el servidor del modelo falla con 503, 504 o un error de conexión, la petición vuelve a la cola y se reintenta hasta 10 veces. Para desactivarlo, se envía la cabecera `X-Fal-No-Retry: 1`; no se recomienda.
- **Cuerpo del webhook:**
  - Éxito: `{ request_id, gateway_request_id, status: "OK", payload: {…salida del modelo…} }`.
  - Error: `status: "ERROR"`, con `error` (texto) y el detalle en `payload`.
  - Caso especial: `status: "OK"` con `payload: null` y un campo `payload_error`. Significa que no se pudo serializar la salida en el webhook. El resultado se recupera igual desde la cola.
- **Respuesta de Aptio:** un **2xx, rápido**. Lo pesado, como descargar o convertir, se encola y se hace aparte. El primer envío espera solo 15 s; los reintentos, 120 s.
- **Reintentos del webhook:** fal reintenta ante timeouts, errores de red, 4xx y 5xx, con espera creciente y hasta 31 intentos. **Un 3xx cuenta como falla permanente,** así que el endpoint no debe redirigir: cuidado con redirecciones de http a https o de una barra final.
- **Destino:** debe ser público y con HTTPS. fal descarta los envíos a IPs privadas o locales, así que el webhook no se puede probar en `localhost` sin un túnel. En el VPS de Contabo, exponerlo detrás de Nginx con TLS.
- **Firewall:** si se quiere limitar por IP, la lista vigente de IPs de origen de fal está en `https://api.fal.ai/v1/meta`, campo `webhook_ip_ranges`.
- **Duplicados:** fal puede entregar el mismo `request_id` más de una vez. Por eso el manejador debe ser idempotente.

### Trabajos largos (video y avatar)

**Kling AI Avatar v2 Pro tardó 5 min 16 s** por un clip de 7.7 s. Por eso:
- **Para video, el webhook es obligatorio.** El worker no espera bloqueado.
- **La consulta de respaldo** espera **20 minutos** para las peticiones de video (5 en imagen y voz) antes de consultar el estado.
- **En la pantalla del curso,** el estado de la etapa muestra «generando video (puede tardar varios minutos)».
- **Concurrencia inicial de avatar: 2.** Sube solo si la cuenta lo permite.

## 4. Verificación de la firma del webhook

Ya está implementada y probada en `codigo/apps/worker/src/conexiones/fal-webhook.ts` (10 pruebas en `fal-webhook.test.ts`).

- **Cabeceras:** `X-Fal-Webhook-Request-Id`, `X-Fal-Webhook-User-Id`, `X-Fal-Webhook-Timestamp` y `X-Fal-Webhook-Signature`.
- **Mensaje firmado:** `request_id`, `user_id`, `timestamp` y el SHA-256 en hex del **cuerpo crudo**, unidos con saltos de línea. La firma es Ed25519.
- **Claves:** el JWKS de `https://rest.fal.ai/.well-known/jwks.json`, en caché por 24 h como máximo. Si la firma no verifica, se recarga el JWKS una vez, por si fal rotó las claves.
- **Se rechaza** si el timestamp difiere de la hora actual en más de 300 s. Por eso el reloj del servidor debe estar sincronizado (NTP).

Uso en Express. **El cuerpo debe llegar crudo:** si un middleware lo parsea antes como JSON, la firma no verifica nunca.

```ts
import express from 'express';
import { CacheJwksFal, leerCabeceras } from './conexiones/fal-webhook';

const jwks = new CacheJwksFal();
app.post('/api/ia/fal/webhook', express.raw({ type: '*/*', limit: '5mb' }), async (req, res) => {
  const r = await jwks.verificar(leerCabeceras(req.headers), req.body as Buffer);
  if (!r.valida) return res.status(401).end();          // fal reintentará; quedará en el log
  await colaInterna.agregar('fal-resultado', { requestId: r.requestId, cuerpo: (req.body as Buffer).toString('utf8') });
  res.status(200).end();                                  // responder enseguida
});
```

## 5. Archivos: copiar de inmediato a nuestro almacén

- **Todo lo que devuelve fal llega como URL de su CDN** (`https://v3b.fal.media/files/…`). Esas URLs **caducan:** por defecto duran al menos 7 días, y un archivo caducado no se recupera. Al recibir el resultado, Aptio descarga el archivo y lo guarda en su almacén, con la ruta definida en cada HU.
- **Para no dejar material de los clientes en fal más tiempo del necesario,** cada petición envía:

```ts
headers: {
  'X-Fal-Object-Lifecycle-Preference': JSON.stringify({ expiration_duration_seconds: 86400 }), // 24 h
  'X-Fal-Store-IO': '0',   // fal no guarda los JSON de entrada y salida (los prompts); los archivos sí, según lo anterior
}
```

- **24 h basta,** porque la descarga ocurre en segundos o minutos. Si la descarga falla, la consulta de respaldo lo detecta mucho antes de que el archivo caduque.
- **Archivos de entrada** (referencias de estilo, audio para transcribir): conviene enviar URLs firmadas de nuestro almacén, con vigencia de 1 hora, en lugar de subirlos al CDN de fal. Los archivos del CDN de fal que se usan como entrada no se borran automáticamente.
- **Las referencias de estilo del kit (HU-1808)** se guardan en nuestro almacén, y se genera una URL firmada nueva en cada llamada.

## 6. Control de costo

1. **Tarifas desde la API, no fijas en el código.** Una tarea diaria actualiza la tabla `TARIFAS` con:
   ```
   GET https://api.fal.ai/v1/models/pricing?endpoint_id=<endpoint>
   Authorization: Key $FAL_KEY
   ```
   La respuesta trae la unidad de cobro y el precio unitario de cada endpoint. Si la tarifa cambia, la tarea registra una alerta.
2. **Costo por petición.** Al terminar cada petición, `costoUsd = unidades × precio_unitario`. Las unidades son: imágenes, caracteres, segundos de audio o tokens, según el modelo. Se guarda en `peticion_ia`, con `costoEsEstimado = true`.
3. **Conciliación.** Una tarea semanal compara la suma registrada con el uso que informa fal (`/v1/models/usage` en las API de plataforma) y con el panel de facturación. Si difieren en más del 5%, alerta.
4. **Límite por curso y por video.** El ejecutor calcula el costo previsto antes de empezar (pantallas × tarifa, caracteres × tarifa) y se detiene si supera el límite del plan del cliente.

**Respaldo de OpenAI.** El costo se calcula con los tokens de uso que trae la respuesta de la API de imágenes y las tarifas de OpenAI: US$ 8 por millón de tokens de imagen de entrada y US$ 30 por millón de salida, a diciembre de 2026. Verificar en la primera prueba que la respuesta del modelo 2.6 traiga el uso.

## 7. Concurrencia y reintentos de Aptio

- **Concurrencia.** Cada conector tiene su máximo de peticiones simultáneas en `conexiones.ts` (`concurrencia`). Para empezar: **2 en imágenes y 4 en voz**, a ajustar según los límites que muestre la cuenta. Un curso de 20 ilustraciones de unos 22 s cada una, de 2 en 2, tarda unos 4 minutos.
- **Reintentos propios,** cuando fal devuelve `ERROR`:

| Tipo de error | Qué hace Aptio |
| --- | --- |
| Validación (422, parámetros) | No reintenta: es un error de programación. Alerta |
| Contenido rechazado por el modelo (filtro de seguridad) | No reintenta igual. Marca la pantalla para revisión humana, con el mensaje |
| Temporal (5xx, timeout, límite de velocidad) | Reintenta hasta 2 veces, con espera de 30 s y luego 2 min |
| Sigue fallando | Pasa al **respaldo** si el conector lo tiene (imágenes → OpenAI) y deja constancia en la trazabilidad |

## 8. Respaldo de imágenes: OpenAI directo

- **Modelo:** `gpt-image-2.6-sunburst`, por la API de imágenes de OpenAI (endpoint de edición, porque se envían referencias). **No admite el endpoint de lotes,** solo generación y edición.
- **Parámetros:**
  - `prompt`: el mismo prompt base;
  - `image`: las mismas referencias del kit;
  - tamaño horizontal: **hay que indicarlo siempre**, porque por defecto sale cuadrada; verificar los tamaños admitidos en la documentación del modelo;
  - `quality: "high"`.
- **Salida:** OpenAI devuelve la imagen en base64, no como URL. El conector la escribe directamente en nuestro almacén.
- **El resultado se trata igual que una imagen de fal:** conversión a WebP, trazabilidad (con `plataforma: 'openai'`) y revisión humana.

## 9. Pruebas de los conectores

- **Pruebas unitarias,** sin red: firma del webhook (hecha), cálculo de costo, mapeo de errores a la política de reintentos e idempotencia del manejador (el mismo `request_id` dos veces).
- **Prueba de integración contra fal,** manual o nocturna: una imagen en 1K y una frase corta de voz. Cuesta unos US$ 0.15. Usa la clave de staging.
- **Verificar en la primera integración real:**
  - qué campo trae las dimensiones de la imagen de Nano Banana Pro;
  - ~~el formato exacto de las marcas de tiempo de la voz~~: **verificado en la prueba 3**; llegan por carácter, en bloques (ver `05-prueba-voces-modelos.md` y `etapas/narracion/tiempos-voz.ts`);
  - el uso en tokens en la respuesta de OpenAI.
