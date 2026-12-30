# Catálogo de interacciones

Cada interacción es un componente de `packages/interactions` que recibe datos validados por el esquema (`interaccion.tipo` + `interaccion.datos`), se muestra en el reproductor, calcula su puntaje y guarda un estado mínimo.

## Reglas comunes

- **Entrada:** tacto, ratón y teclado. Toda acción de arrastrar tiene alternativa por teclado (seleccionar con Enter/Espacio, mover con flechas o elegir destino de una lista).
- **Accesibilidad:** roles ARIA, foco visible, anuncios de resultado con `aria-live`, contraste del kit, sin depender solo del color.
- **Retroalimentación:** por respuesta o al final, según configuración; texto + animación + sonido opcional (silenciable).
- **Puntaje:** 0–100 normalizado por interacción. `modo: formativa` no suma a la nota; `modo: sumativa` sí.
- **Estado mínimo:** pensado para el límite de 4096 caracteres de `suspend_data` en SCORM 1.2: solo índices y resultados, nunca textos.
- **Idiomas:** todos los textos son objetos `{es, en}`; los identificadores de opciones son los mismos en ambos idiomas.
- **Animación:** entrada, acierto, error y cierre vienen incluidas; respetan `prefers-reduced-motion`. HU-1820: el acierto crece y brilla, el error tiembla, las tarjetas giran, los contadores laten y el resultado cuenta hasta su cifra (decorativa, `aria-hidden`), todo en menos de 0,6 s y sin destellos. Con «reducir movimiento» del sistema o del panel de accesibilidad no se anima nada y la cifra aparece de una vez.

## Resumen

| ID | Interacción | Propósito | Prototipo |
| --- | --- | --- | --- |
| INT-01 | Memoria (encontrar parejas) | Asociar término–imagen o causa–efecto | Sí |
| INT-02 | Clasificar arrastrando | Distinguir categorías | Sí |
| INT-03 | Ordenar pasos | Procedimientos | MVP |
| INT-04 | Tarjetas que se voltean | Conceptos y definiciones | MVP |
| INT-05 | Quiz con tiempo, vidas y puntaje | Reto final | Sí |
| INT-06 | Exploración con puntos interactivos | Recorrer una imagen o escenario | MVP |
| INT-07 | Deslizar verdadero/falso | Repaso rápido de mitos y realidades | MVP |
| INT-08 | Decisión con consecuencias | Situaciones de conducta y trabajo | MVP |
| INT-09 | Diálogo con el personaje | Practicar una conversación difícil (corregir, persuadir, atender) | HU-1829 |
| INT-10 | Sopa de letras (solo formativa) | Reconocer el vocabulario clave del tema | ADR-029 |

## INT-01 Memoria

- **Datos:** `pares[]` (3–8) con `a` y `b`; cada lado es texto `{es,en}` o imagen (`recursoId` + `alt`). `intentosMaximos` opcional.
- **Reglas:** se voltean dos cartas; si forman pareja quedan visibles. Puntaje = 100 × pares / (pares + errores × 0.5), mínimo 0.
- **Celular:** cuadrícula de 3 o 4 columnas según el número de cartas.
- **Estado:** índices de pares encontrados y número de errores.
- **La IA genera:** pares a partir del contenido de la pantalla, con texto breve (máx. 6 palabras por carta).

## INT-02 Clasificar arrastrando

- **Datos:** `grupos[]` (2–4) con `id` y `etiqueta`; `elementos[]` (4–12) con `id`, contenido (texto o imagen) y `grupoCorrecto`; `retroalimentacion` por elemento opcional.
- **Reglas:** los elementos salen de a uno (ADR-036); cada uno se arrastra a un grupo o se toca el grupo; una ficha ya puesta vuelve al tocarla; al confirmar se marcan aciertos y errores. Puntaje = % de elementos bien clasificados.
- **Teclado:** los grupos son botones para el elemento que se ve; las fichas puestas también.
- **Estado:** `grupo` asignado por cada elemento.
- **La IA genera:** grupos y elementos equilibrados (diferencia máxima de 1 entre grupos), con al menos un elemento que exija discriminar.

## INT-03 Ordenar pasos

- **Datos:** `pasos[]` (3–8) en el orden correcto, cada uno texto o imagen.
- **Reglas:** se muestran desordenados; puntaje = % de pasos en su posición correcta. Retroalimentación muestra el orden correcto.
- **Estado:** permutación propuesta.
- **La IA genera:** pasos de un procedimiento del contenido, de máximo 12 palabras cada uno.

## INT-04 Tarjetas que se voltean

- **Datos:** `tarjetas[]` (2–8) con `frente` y `reverso`.
- **Reglas:** completada al voltear todas; sin puntaje (siempre formativa).
- **Estado:** índices volteados.
- **La IA genera:** concepto en el frente y definición o ejemplo en el reverso (máx. 30 palabras).

## INT-05 Quiz con tiempo, vidas y puntaje

- **Datos:** `preguntas[]` (3–15), cada una con `id`, `enunciado`, `opciones[]` (`id`, texto o imagen, `correcta`), `retroalimentacion`; `segundosPorPregunta` (opcional), `vidas` (opcional), `preguntasPorIntento` (opcional, selección aleatoria del banco), `barajarOpciones`.
- **Reglas:** se pierde una vida por error; al terminar el tiempo cuenta como error. Puntaje = % de aciertos. Opción múltiple y selección múltiple.
- **Estado:** ids de preguntas mostradas, respuestas elegidas, vidas restantes.
- **Reporte (fase D):** cada pregunta es una interacción SCORM con el mismo `id` en ambos idiomas.
- **La IA genera:** preguntas alineadas a objetivos con su nivel de Bloom, distractores plausibles y retroalimentación explicativa; el banco tiene al menos el doble de preguntas que las mostradas por intento.

## INT-06 Exploración con puntos interactivos

- **Datos:** `imagenId`, `puntos[]` con posición relativa (`x`, `y` en %), título, contenido y `obligatorio`.
- **Reglas:** completada al abrir todos los obligatorios; sin puntaje.
- **Celular:** los puntos tienen área táctil mínima de 44 × 44 px.
- **La IA genera:** títulos y contenidos; la posición la ajusta el diseñador.

## INT-07 Deslizar verdadero/falso

- **Datos:** `afirmaciones[]` (4–12) con texto, `verdadera` y retroalimentación.
- **Reglas:** deslizar a la derecha = verdadero, a la izquierda = falso; botones equivalentes. Puntaje = % de aciertos.
- **Estado:** respuestas por índice.
- **La IA genera:** mitos y realidades del contenido, equilibrados entre verdaderos y falsos.

## INT-08 Decisión con consecuencias

- **Datos:** `situacion`, `opciones[]` (2–3) con texto, `consecuencia` (texto + pieza gráfica opcional), `puntaje` (0–100) y `siguiente` (otra decisión o fin). Profundidad máxima 3.
- **Reglas:** el participante elige y ve la consecuencia; puntaje = promedio del camino recorrido.
- **Estado:** camino recorrido (ids).
- **La IA genera:** situación realista del contexto del cliente, opciones plausibles y consecuencias que expliquen por qué.

## INT-09 Diálogo con el personaje

HU-1829. Conversación ramificada: el personaje de la pantalla dice algo, el participante elige qué responderle y el personaje reacciona con texto y gesto.

- **Datos:** `personajeId` (opcional; el personaje de la pantalla con el que se conversa), `nombre` (opcional, hasta 40 caracteres; si falta, «Personaje»), `inicioId` y `nodos[]`. Cada nodo tiene `dice` `{es,en}`, `gesto` opcional del catálogo de gestos y `respuestas[]` (2–3) con `texto`, `reaccion`, `puntaje` (0–100), `gesto` opcional y `siguienteId` opcional (sin él, termina).
- **Reglas del esquema:** solo en pantallas con personaje; como mucho 8 nodos y 4 de profundidad; `inicioId` y cada `siguienteId` existen; no se vuelve a un nodo ya dicho (`erroresDialogo` en `@aptio/schema`).
- **Reglas:** la conversación se muestra como burbujas (`role="log"`): lo que dice el personaje, lo que responde el participante y la reacción, marcada como buena (puntaje 70 o más) o floja con texto, no solo con color. Puntaje = promedio del camino recorrido.
- **Gestos:** el personaje (si es articulado) hace el gesto del nodo (por omisión, explicar); al reaccionar, el de la respuesta o, si no trae, asiente (70 o más) o niega; al final celebra (70 o más) o se encoge de hombros. Con «reducir movimiento» cambia de postura sin animar. Sin personaje articulado, el diálogo funciona igual.
- **Teclado y foco:** las respuestas son botones; tras responder, el foco va a «Continuar» o «Ver resultado»; al continuar, a lo que dice el personaje; al final, al resultado (HU-1401).
- **Estado:** camino recorrido (puntajes).
- **Edición:** formulario en el editor y en Revisión (lo que dice, respuestas, reacciones, gestos y puntaje). Una decisión (INT-08) en una pantalla con personaje se convierte en diálogo con «Convertir en diálogo»: la situación pasa a ser lo que dice el personaje y la consecuencia, su reacción.
- **La IA genera (IA-07):** la ficha pide turnos cortos, respuestas plausibles y reacciones que expliquen por qué. Que la estructura (IA-04, IA-05) proponga INT-09 por sí sola queda para después (SUP-406).

## INT-10 Sopa de letras

ADR-029. Práctica formativa: el esquema no la acepta como sumativa.

- **Datos:** `palabras[]` (3–8) con `texto` `{es,en}` y `pista` opcional `{es,en}`. Cada palabra es una sola, de 3 a 12 letras, sin espacios, guiones ni cifras, y no se repite en el mismo idioma (`erroresSopa` en `@aptio/schema/sopa`, que usan el validador, la API y el formulario).
- **Cuadrícula:** el reproductor la arma con las palabras del idioma en mayúsculas, sin tildes y con la Ñ; van en horizontal (→) o vertical (↓), nunca al revés ni en diagonal; el resto se llena con letras al azar. Mide hasta 12 por 12 (celdas de al menos 24 px, WCAG 2.5.8) y sale igual para la misma pantalla, idioma e intento.
- **Reglas:** se elige la primera letra y luego la última de una palabra (en cualquiera de los dos sentidos); elegir la misma letra o Escape anula. Cada palabra hallada se anuncia, se pinta en la cuadrícula y se marca con ✓ en la lista. Si la palabra tiene pista, la lista muestra la pista y la palabra aparece al encontrarla. «Terminar y ver las que faltan» cierra con las que faltaban marcadas con ✗ y su lugar en la cuadrícula. Puntaje = % de palabras encontradas; al encontrarlas todas termina sola.
- **Teclado y foco:** la cuadrícula es un `grid` con una sola letra en el orden de tabulación; las flechas la recorren, Inicio y Fin van al borde de la fila y Enter o Espacio eligen. Cada celda dice su letra, fila y columna.
- **Estado:** palabras encontradas (índices).
- **Edición:** formulario en el editor y en Revisión. Una actividad formativa (quiz, verdadero o falso, decisión o diálogo) se cambia por una sopa con «Cambiar por una sopa de letras».
- **La IA genera:** nada por ahora; el equipo la escribe a mano (ADR-029).
