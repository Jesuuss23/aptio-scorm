# Análisis de un SCORM real de un cliente potencial y lista de control para los SCORM de Aptio

13 de diciembre de 2026. Se analizó el paquete «Vocación de Servicio» de **SUNAT**, que entregó el usuario. Sirve como ejemplo de lo que hoy compran las entidades peruanas y de lo que Aptio debe hacer igual o mejor.

## 1. Ficha del paquete

| Dato | Valor |
| --- | --- |
| Herramienta | **Articulate Storyline 3** (v3.41), publicado el 07/08/2020. Autor: «Susana» |
| Estándar | **SCORM 1.2**, un solo SCO |
| Tamaño | 25 MB, 183 archivos: `story_content` 15 MB (videos y audio), `html5` 5.4 MB, `mobile` 3 MB, `lms` 1.2 MB |
| Contenido | 23 pantallas, «unos 7 minutos» según los metadatos |
| Medios | **14 videos animados** de 1024 × 576 con audio (299 s en total), 10 audios de narración MP3 de 96 kbps (244 s) e imágenes PNG |
| Tipografías | Gotham (comercial, incrustada), Lato y Arial |
| Restos de Flash | `meta.xml` todavía referencia `data.swf` y `flashdata` |

## 2. Estructura pedagógica

1. Inicio → **Login** (pide escribir el nombre) → instrucciones de navegación → objetivo y temario.
2. Seis temas:
   - actitud y vocación de servicio;
   - principios (credibilidad, seguridad, honestidad, interés);
   - definición de la competencia;
   - calidad y satisfacción (los 5 factores clave);
   - manejo de discrepancias y regulación de emociones;
   - principios éticos y niveles de desarrollo.
3. **Interacciones:**
   - 4 de arrastrar y soltar (relacionar criterios, factores y emociones), con mensajes «¡MUY BIEN!» u «¡OH, NO!»;
   - 2 sopas de letras;
   - íconos o números para hacer clic y ver información (capas).
4. Cierre y FIN.

## 3. Gráfica y personaje

- **Ilustración vectorial plana:** oficina celeste, archivadores de colores, plantas y sofás rojos.
- **Presentadora protagonista** (cabello oscuro, saco beige, fotocheck con cinta roja) y personajes secundarios.
- **El logo de SUNAT** está en escritorios y pizarras, dentro de los videos.
- **Por su estilo, los personajes parecen de un banco de ilustraciones de stock.** Si se reutilizan, hay que verificar la licencia (ver `06-…`, apartado 2).

Este curso fue el material de la prueba de avatar (`07-prueba-avatar-cliente.md`).

## 4. Seguimiento en el LMS: lo que hace y lo que no

**Lo que hace:**
- **Completado:** el curso se marca como completado al **ver las 23 pantallas** (`type: view`, `viewThreshold: 23`). Si el alumno no las ve todas, queda «incomplete».
- **Reanudación:** al volver, pregunta si quiere continuar donde se quedó (`lmsresume: true`, `cmi.suspend_data`).
- **Motor SCORM:** el estándar de Articulate (`lms/scormdriver.js`), que admite interacciones, objetivos y nota (`cmi.interactions`, `cmi.objectives`, `cmi.score.*`).

**Lo que no hace:**
- **No envía nota.** No hay ningún cuestionario puntuado (`scorings: []`): las actividades de arrastrar y las sopas de letras son solo práctica. Para una entidad que debe demostrar que capacitó y evaluó, eso es una debilidad.
- **Pide el nombre a mano,** aunque el LMS ya lo conoce (`cmi.core.student_name`).
- **Arrastra restos de otro curso.** La plantilla del reproductor dice «Orientación a Resultados».
- **Videos en baja resolución** (1024 × 576) y un paquete pesado para lo que dura.

## 5. Lista de control para los SCORM que entrega Aptio

**Seguimiento y evaluación**
- [ ] **Evaluación con nota** al final (o por tema) que envía `cmi.core.score.raw`, `min` y `max`, y `cmi.core.lesson_status` en `passed` o `failed` (SCORM 1.2). Nota mínima configurable por curso; por defecto, 80%, como este curso.
- [ ] **Completado** por pantallas vistas **y** evaluación aprobada, según la configuración del curso.
- [ ] **Interacciones reportadas** (`cmi.interactions.n.*`) en las preguntas de la evaluación, para que el LMS muestre qué falló cada alumno.
- [ ] **Reanudación** con `cmi.suspend_data`. Respetar el límite de 4,096 caracteres en SCORM 1.2: guardar el estado compacto.
- [ ] **Nombre del alumno tomado del LMS** (`cmi.core.student_name`), nunca pedido de nuevo.
- [ ] **Si el curso se abre fuera de un LMS** (vista previa), funciona sin errores y lo avisa en lugar de fallar.

**Medios y peso**
- [ ] **Videos** en MP4 H.264 720p con `+faststart`, menos de 100 KB por segundo (ver `06-…`, apartado 6).
- [ ] **Ilustraciones** en WebP de 1920 px, de 30 a 120 KB cada una (ver `HU-1805-anexo-ilustraciones.md`).
- [ ] **Narración** en MP3 mono de 64 a 96 kbps, con su WebVTT (ver `04-…`, apartado 8).
- [ ] **Nada se reproduce solo con sonido.** El alumno inicia el audio o el video.
- [ ] **Meta de peso:** un curso equivalente a este (23 pantallas, unos 5 minutos de video) debería pesar **menos de 10 MB**, frente a los 25 MB de este.

**Calidad del paquete**
- [ ] **Sin restos de plantillas de otros cursos.** Agregar un control automático que busque en el paquete los títulos de otros cursos del mismo cliente.
- [ ] **Tipografías:** solo las del kit del cliente, con licencia para incrustarlas en la web. Si no la tienen, usar una alternativa libre (Lato, Inter, etc.).
- [ ] **Sin referencias a Flash** ni archivos huérfanos.
- [ ] **Accesibilidad:** subtítulos en todos los videos y audios, texto alternativo en las imágenes con contenido, y navegación con teclado.
- [ ] **Responsive:** el curso se ve bien en celular. Muchos trabajadores lo abren desde el teléfono.

**Interacciones equivalentes a las de este curso**

| En el curso de SUNAT | Equivalente en Aptio |
| --- | --- |
| Arrastrar y soltar para relacionar | Plantilla de «relacionar conceptos», con versión de tocar para celular |
| Sopa de letras | Opcional. Aporta poco aprendizaje; mejor preguntas de escenario |
| Íconos que abren información | Pestañas o tarjetas que se voltean |
| Presentadora animada en video | Avatar del cliente en plano medio, con Kling Pro (`06-…`) |

## 6. Cómo leer un paquete de Storyline

Para cuando un cliente entregue un curso anterior como referencia. Lo usamos para extraer textos y el personaje.
- **Los datos** están en `html5/data/js/data.js` (estructura, escenas, puntuación y variables) y en un archivo por pantalla, `html5/data/js/<idPantalla>.js`.
- **Formato:** cada archivo es `window.globalProvideData('tipo', '<JSON escapado como cadena JS>')`. Para leerlo: extraer la cadena, deshacer el escapado de JavaScript (`\\` → `\`, `\'` → `'`) y parsear el JSON. **No ejecutar el JavaScript del paquete:** es código de terceros.
- **Los textos visibles** están en los campos `html`, `altText` y `text` de los objetos de cada pantalla.
- **Los medios** están en `story_content/` (`video_*.mp4`, `*.mp3`), y las imágenes de pantalla en `mobile/*.png`.
- **Para sacar el personaje de un video:** extraer un fotograma con `ffmpeg -ss <segundo> -i video.mp4 -frames:v 1 cuadro.png` y recortarlo.

Esto permite una función útil: **«importar curso anterior»**. El cliente sube su SCORM viejo, Aptio extrae los textos, la estructura y el personaje, y lo rehace con la gráfica actual, evaluación con nota y medios livianos. Queda como idea para priorizar.
