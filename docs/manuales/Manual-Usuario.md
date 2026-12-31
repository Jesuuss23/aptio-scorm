# Manual de usuario · Aptio SCORM

**Versión 1.99 · 31 de diciembre de 2026**

Este manual explica cómo usar Aptio SCORM paso a paso, organizado por rol. Primero dice qué hace cada persona y en qué orden (Parte II); después explica cada módulo con **qué es**, **por qué** existe y **cómo se usa** (Parte III). No hace falta saber de programación.

Las capturas son del caso de ejemplo **LOTO** (bloqueo y etiquetado de energías peligrosas) en el entorno de pruebas, con datos ficticios.

## Índice

**Parte I · Primeros pasos**
1. [¿Qué es Aptio SCORM?](#1-qué-es-aptio-scorm)
2. [Roles: quién hace qué](#2-roles-quién-hace-qué)
3. [Ingresar](#3-ingresar)
4. [Cómo moverte por la pantalla](#4-cómo-moverte-por-la-pantalla)

**Parte II · Guía por rol**
5. [Superadministrador](#5-superadministrador)
6. [Administrador de organización](#6-administrador-de-organización)
7. [Diseñador instruccional](#7-diseñador-instruccional)
8. [Diseñador gráfico](#8-diseñador-gráfico)
9. [Productor](#9-productor)
10. [Revisor de cliente](#10-revisor-de-cliente)
11. [Visitante y comprador](#11-visitante-y-comprador)

**Parte III · Módulos**

12. [Clientes y kits de marca](#12-clientes-y-kits-de-marca)

13. [Proyectos y material del cliente](#13-proyectos-y-material-del-cliente)

14. [Generar el SCORM](#14-generar-el-scorm)

15. [Revisar y ajustar](#15-revisar-y-ajustar)

16. [Entregar](#16-entregar)

17. [Empresa: rentabilidad, conexiones y operación](#17-empresa-rentabilidad-conexiones-y-operación)

18. [Sitio web (superadmin)](#18-sitio-web-superadmin)

19. [Captación (superadmin)](#19-captación-superadmin)

20. [Ventas y facturación (superadmin)](#20-ventas-y-facturación-superadmin)

21. [Plan y facturación de tu organización (administrador)](#21-plan-y-facturación-de-tu-organización-administrador)

22. [Comprar en el sitio (visitante y comprador)](#22-comprar-en-el-sitio-visitante-y-comprador)

**Parte IV · Ayuda**
23. [Preguntas frecuentes](#23-preguntas-frecuentes)
24. [Lo que falta](#24-lo-que-falta)
- [Historial](#historial)

---

# Parte I · Primeros pasos

## 1. ¿Qué es Aptio SCORM?

Aptio SCORM es una herramienta que ayuda a producir **cápsulas de microaprendizaje**: cursos cortos (de 3 a 10 minutos), con poco texto, mucha interacción y buen acabado visual, listos para subir a la plataforma de cursos del cliente (Moodle, Canvas, Blackboard, Chamilo u otra).

La idea es sencilla:

1. Subes el material del cliente: un manual, una presentación, un video o, si no hay nada, solo el tema.
2. La inteligencia artificial (IA) lee el material, lo resume y propone la estructura y el guion del curso.
3. Tu equipo revisa, ajusta y aprueba. **La IA propone y las personas deciden**: nada se entrega sin revisión humana.

## 2. Roles: quién hace qué

Cada persona entra con su propio usuario y ve solo lo que le corresponde a su rol.

| Rol | Qué hace en Aptio SCORM | Su guía |
| --- | --- | --- |
| **Superadministrador** | Administra la plataforma como negocio: sitio comercial, captación y ventas. No pertenece a ninguna empresa: no ve proyectos ni clientes. | [Capítulo 5](#5-superadministrador) |
| **Administrador de organización** | Invita al equipo de su empresa, crea clientes, controla el gasto de IA, el plan y la facturación, y ve todo lo de su empresa. | [Capítulo 6](#6-administrador-de-organización) |
| **Diseñador instruccional** | Crea proyectos, sube el material, lanza la generación, decide qué se conserva y aprueba las pantallas. | [Capítulo 7](#7-diseñador-instruccional) |
| **Diseñador gráfico** | Prepara el kit de marca, el personaje y las pantallas modelo, y retoca las pantallas. | [Capítulo 8](#8-diseñador-gráfico) |
| **Productor** | Crea proyectos, sube material, sigue la generación, corrige textos y entrega. | [Capítulo 9](#9-productor) |
| **Revisor de cliente** | Ve solo los proyectos de su empresa para revisarlos y comentar cada pantalla. | [Capítulo 10](#10-revisor-de-cliente) |
| **Visitante y comprador** | Conoce el producto en el sitio, agenda una demo o compra un plan en línea. No necesita usuario. | [Capítulo 11](#11-visitante-y-comprador) |

**Cada empresa trabaja aparte.** Aptio SCORM puede tener varias empresas (organizaciones), y cada una tiene sus propias personas, clientes, kits de marca, proyectos y entregas. Nadie ve ni cambia lo de otra empresa: si alguien abre un enlace a algo de otra empresa, ve el mismo aviso de «no encontrado» que para algo que no existe, y el intento queda registrado.

## 3. Ingresar

![Pantalla de ingreso](capturas/ingreso.png)

La dirección principal de Aptio SCORM muestra el sitio comercial a quien no ha ingresado. Para entrar, pulsa **Ingresar** arriba a la derecha del sitio, o abre directamente la dirección terminada en `/ingresar`. Si ya habías ingresado, la dirección principal te lleva a tus proyectos, y al pulsar **Salir** vuelves a la pantalla de ingreso.

### 3.1 Primera vez: crear tu clave

1. Recibirás un correo de invitación de Aptio SCORM.
2. Pulsa el botón **Crear mi clave** del correo. **El enlace vence en 60 minutos y se usa una sola vez.**
3. Escribe la clave que quieras usar y confírmala.

Si el enlace venció, pide a Administración que te invite de nuevo, o usa «¿Olvidaste tu clave?».

### 3.2 Ingresar con correo y clave

1. Entra a la dirección de Aptio SCORM que te dio tu equipo.
2. Escribe tu correo y tu clave, y pulsa **Ingresar**.

> **Por seguridad**, si te equivocas de clave cinco veces seguidas, tu cuenta se bloquea durante 15 minutos. Espera ese tiempo o recupera tu clave. Si desde la misma red se hacen muchos intentos de ingreso en poco tiempo, verás «Demasiadas solicitudes»: espera un minuto e intenta de nuevo.
>
> **Al cerrar sesión** se cierra en todos tus dispositivos: si dejaste la sesión abierta en otro equipo, también se cierra allí.

### 3.3 Ingresar con Google

Si tu correo es de Google y fuiste invitado con ese correo, pulsa **Ingresar con Google**. Solo pueden entrar los correos invitados: si ves «Tu correo no tiene acceso», pide la invitación a Administración.

### 3.3.1 Verificación en dos pasos (solo superadmin)

Si administras la plataforma (superadmin), la clave o Google no bastan: después te pedimos un código de tu teléfono. Así, aunque alguien conozca tu clave, no puede entrar.

**La primera vez:**

1. Instala en tu teléfono una aplicación autenticadora (Google Authenticator, Microsoft Authenticator, 1Password u otra).
2. Ingresa con tu correo y clave (o con Google). Verás **Activa la verificación en dos pasos** con un código QR.
3. En la aplicación, agrega una cuenta y escanea el QR. Si no puedes escanearlo, escribe la clave que aparece debajo.
4. Escribe el código de 6 dígitos que muestra la aplicación y pulsa **Activar**.
5. Verás **10 códigos de recuperación**. Cópialos o descárgalos y guárdalos fuera de tu computadora (por ejemplo, en tu gestor de claves). **Se muestran una sola vez.** Marca la casilla y pulsa **Continuar**.

**Las siguientes veces:** después de la clave, escribe el código de 6 dígitos de la aplicación y pulsa **Verificar**. El código cambia cada 30 segundos y cada uno sirve una sola vez.

**Si no tienes tu teléfono:** pulsa **No tengo mi teléfono: usar un código de recuperación** y escribe uno de tus códigos. Cada código sirve una sola vez; la pantalla te dice cuántos te quedan. Si te quedan pocos, o perdiste el teléfono y los códigos, pide a soporte técnico que restablezca tu verificación: no se puede hacer por correo. En tu siguiente ingreso la vuelves a activar.

> Tienes 5 minutos para escribir el código después de la clave; si pasan, vuelve a ingresar. Los códigos equivocados cuentan como intentos fallidos: con cinco, la cuenta se bloquea 15 minutos.

### 3.4 Olvidé mi clave

1. En la pantalla de ingreso, pulsa **¿Olvidaste tu clave?**
2. Escribe tu correo. Te llegará un correo con el botón **Crear clave nueva** (vence en 60 minutos).

Puedes pedir el enlace hasta 3 veces por hora.

## 4. Cómo moverte por la pantalla

- **A la izquierda**, la barra azul con el menú:
  - **Inicio → Proyectos:** la lista de todos tus proyectos.
  - **Inicio → Nuevo SCORM:** para crear un proyecto.
  - **Inicio → Probar SCORM:** abre un zip exportado y lo muestra como en un LMS (16.11).
  - **Empresa → Clientes y kits:** los clientes y su identidad visual.
  - **Empresa → Rentabilidad:** cuánto cuesta cada SCORM hoy y con el generador, las horas medidas y el gasto en IA por proyecto, cliente y proveedor (solo administración y diseño instruccional).
  - **Empresa → Conexiones IA:** qué proveedor y modelo usa cada tarea de IA, el gasto del mes y su límite (solo administración). Administración ve además, al pie del menú, el medidor **Costo de IA del mes**.
  - **Empresa → Operación:** errores por proveedor, colas, tiempo y costo por etapa, y las copias de seguridad diarias con **Respaldar ahora** (solo administración).
- **Arriba**, la ruta de dónde estás (por ejemplo, «Inicio / Proyecto») y tu nombre con tu rol.

Aptio SCORM funciona en computadora, tableta y celular.

---

# Parte II · Guía por rol

Cada capítulo dice qué hace ese rol, en qué orden y por qué. Los enlaces llevan al módulo de la Parte III con el paso a paso.

## 5. Superadministrador

**Quién es:** quien administra la plataforma Aptio SCORM como negocio: el sitio comercial, la captación de clientes y las ventas. No pertenece a ninguna empresa, así que no ve proyectos, clientes ni la sección Empresa.

**Cómo entra:** con su clave y, siempre, el código de su aplicación autenticadora (§3.3.1).

![Resumen del sitio web](capturas/superadmin-sitio-resumen.png)

| Paso | Módulo | Qué haces | Por qué |
| --- | --- | --- | --- |
| 1 | [Ajustes del sitio](#182-ajustes-del-sitio) | Dominio, logo, contacto y mantenimiento | Es lo que aparece en todas las páginas |
| 2 | [Sitio web](#181-sitio-web-resumen-páginas-y-contenido) | Arma las páginas y publica una versión | El sitio se cambia sin programar y se puede volver atrás |
| 3 | [Landings](#183-landings-por-sector), [inglés](#184-sitio-en-inglés), [blog](#185-blog), [SEO](#186-seo) y [SEO para IA](#187-seo-para-ia) | Amplía y posiciona el sitio | Más visitas calificadas |
| 4 | [Popups](#192-popups), [chatbot](#194-chatbot-del-sitio) y [agendamiento](#193-agendamiento-de-demos) | Configura cómo se capta a cada visitante | Convierte visitas en conversaciones |
| 5 | [Leads y CRM](#191-leads-y-crm) | Sigue cada lead y envíalo al CRM; borra los datos de quien lo pida | Ventas trabaja ordenado y se cumple la Ley 29733 |
| 6 | [Planes](#201-planes-y-precios), [pasarelas](#204-pasarelas-de-pago) y [cupones](#206-cupones-y-convenios) | Define qué se vende, a qué precio y cómo se cobra | La página de precios cobra sola |
| 7 | [Ingresos](#202-ingresos-del-mes), [suscripciones](#203-suscripciones) y [comprobantes](#205-comprobantes-electrónicos) | Revisa el negocio y la facturación SUNAT | Cada cobro queda facturado y visible |
| 8 | [Llaves](#207-llaves-de-los-proveedores) | Guarda las llaves de IA, pagos, facturación, CRM, correo y Google | El sistema usa los servicios reales sin que nadie vea las llaves |

![Páginas del sitio](capturas/superadmin-sitio-paginas.png)

![Leads y CRM](capturas/superadmin-leads.png)

![Planes e ingresos del mes](capturas/superadmin-planes.png)

![Pasarelas de pago](capturas/superadmin-pasarelas.png)

![Comprobantes electrónicos](capturas/superadmin-facturacion.png)

## 6. Administrador de organización

**Quién es:** el responsable de una empresa productora dentro de Aptio SCORM (por ejemplo, AulasEducativas). Ve todo lo de su empresa y nada de otras.

| Paso | Módulo | Qué haces | Por qué |
| --- | --- | --- | --- |
| 1 | Equipo | Invita a cada persona con su rol | Cada uno ve solo lo que le toca. Hoy la invitación se hace desde la API (`POST /api/v1/usuarios`); la pantalla de equipo está en la lista de [lo que falta](#24-lo-que-falta) |
| 2 | [Clientes y kits](#121-crear-un-cliente) | Crea los clientes y sus días de retención | Todo cuelga del cliente |
| 3 | [Conexiones IA](#172-conexiones-ia) | Elige proveedor, modelo y límite de gasto por tarea | Controlas el costo |
| 4 | [Rentabilidad](#171-rentabilidad-y-costo-de-ia) | Revisa el costo por proyecto y por cliente | Sabes si tu precio deja margen |
| 5 | [Plan y suscripción](#212-plan-y-suscripción), [cápsulas del mes](#211-cápsulas-del-mes) y [facturación](#213-facturación-de-tu-organización) | Administra lo que tu empresa paga | Ajustas el plan a tu volumen |
| 6 | [Operación](#173-operación-y-copias-de-seguridad) | Revisa errores, colas y copias | Detectas problemas antes que el equipo |

Además puede hacer todo lo que hacen los roles de producción (capítulos 7 a 9).

![Clientes y kits](capturas/admin-clientes.png)

![Conexiones IA](capturas/admin-conexiones-ia.png)

![Rentabilidad](capturas/admin-rentabilidad.png)

![Plan y suscripción](capturas/admin-plan.png)

![Facturación de la organización](capturas/admin-facturacion.png)

![Operación](capturas/admin-operacion.png)

## 7. Diseñador instruccional

**Quién es:** quien decide el alcance pedagógico y aprueba. La IA propone; el diseñador instruccional decide.

| Paso | Módulo | Qué haces | Por qué |
| --- | --- | --- | --- |
| 1 | [Nuevo SCORM](#132-crear-un-proyecto-nuevo-scorm) | Crea el proyecto | Es el punto de partida |
| 2 | [Material del cliente](#134-material-del-cliente) | Sube los documentos, videos o el tema | La IA trabaja solo con eso |
| 3 | [Generar](#141-generar-cancelar-y-continuar) | Lanza la generación y revisa el resumen, los objetivos y el guion | Decides qué se conserva antes de gastar en pantallas y voz |
| 4 | [Alineación](#155-alineación-pedagógica) | Comprueba que cada objetivo se presenta, practica y evalúa | La cápsula enseña lo que promete |
| 5 | [Navegación](#156-navegación) | Elige el patrón, las reglas y los paneles de glosario, ayuda y accesibilidad | El recorrido se adapta al público |
| 6 | [Revisión](#152-revisar-y-aprobar-las-pantallas) y [control de calidad](#154-control-de-calidad-con-ia) | Corrige y aprueba cada pantalla | Nada llega al cliente sin aprobación |
| 7 | [Idiomas](#158-idiomas) | Revisa el inglés | Entrega bilingüe sin rehacer |
| 8 | [Comentarios](#159-comentarios-del-cliente) | Responde al revisor del cliente | Las observaciones quedan junto a la pantalla |

![Proyectos con las cápsulas del mes](capturas/di-proyectos.png)

![Nuevo SCORM](capturas/di-nuevo-scorm.png)

![Proyecto LOTO con su generación](capturas/di-proyecto-loto.png)

![Revisión de pantallas](capturas/di-revision.png)

## 8. Diseñador gráfico

**Quién es:** quien prepara la identidad visual del cliente y hace los retoques visuales.

| Paso | Módulo | Qué haces | Por qué |
| --- | --- | --- | --- |
| 1 | [Kit de marca](#122-kit-de-marca) o [kit desde un curso anterior](#127-kit-desde-un-curso-anterior-o-el-manual-de-marca) | Colores, letras, logo y voz | Cada pantalla sale con la marca del cliente |
| 2 | [Personaje](#123-personaje) | Sube el personaje con sus bocas | El narrador habla sincronizado con la voz |
| 3 | [Pantallas modelo](#124-pantallas-modelo) | Diseña las plantillas propias del cliente | El generador respeta su estilo |
| 4 | [Editor](#153-editor) | Retoca pantallas: elementos, capas, estados y disparadores | Ajustes finos sin regenerar |
| 5 | [Personaje y voz](#142-personaje-y-voz) | Escucha las narraciones con el personaje | Comprueba boca, voz y subtítulos |

![Kit de marca del cliente](capturas/dg-kit.png)

![Editor de pantalla](capturas/dg-editor.png)

![Personaje y voz](capturas/dg-voz.png)

## 9. Productor

**Quién es:** quien mueve la producción: crea proyectos, sube material, sigue el avance, corrige textos y entrega.

| Paso | Módulo | Qué haces | Por qué |
| --- | --- | --- | --- |
| 1 | [Proyectos](#131-lista-de-proyectos) | Sigue el estado de cada proyecto | Nada se queda atascado |
| 2 | [Material](#134-material-del-cliente) y [generación](#141-generar-cancelar-y-continuar) | Sube el material, lanza o continúa la generación | Avanza sin esperar a nadie |
| 3 | [Vista previa](#151-vista-previa) | Recorre la cápsula como el participante | Detectas lo que no funciona antes del cliente |
| 4 | [Entrega](#161-entrega-validar-exportar-y-descargar) | Valida, exporta y marca como entregado | El paquete sale validado y empieza a contar la retención |
| 5 | [HTML](#163-html-autocontenido), [bilingüe](#162-español-e-inglés-en-el-mismo-paquete) y [gamificación](#164-kit-de-gamificación) | Arma la entrega que pidió el cliente | Un mismo curso, varias formas de entregarlo |

El productor ve el kit de marca, pero no lo cambia.

![Vista previa de LOTO](capturas/productor-vista-previa.png)

![Entrega](capturas/productor-entrega.png)

## 10. Revisor de cliente

**Quién es:** la persona del cliente que revisa sus cápsulas. Ve solo los proyectos de su empresa y no cambia la configuración.

| Paso | Módulo | Qué haces | Por qué |
| --- | --- | --- | --- |
| 1 | [Ingresar](#3-ingresar) | Entra con la invitación que te enviaron | Tu acceso es solo a tus proyectos |
| 2 | [Vista previa](#151-vista-previa) | Recorre la cápsula como un participante | Ves lo mismo que verá tu personal |
| 3 | [Comentarios](#159-comentarios-del-cliente) | Comenta cada pantalla en Revisión | El equipo recibe tus observaciones en su lugar exacto |

![Revisión vista por el revisor del cliente](capturas/revisor-revision.png)

## 11. Visitante y comprador

**Quién es:** una persona o empresa que conoce Aptio SCORM en el sitio y decide comprar. No necesita usuario para navegar ni para pagar.

1. **Conoce el producto** en el sitio, que es lo primero que ve al abrir la dirección principal de Aptio SCORM: inicio, landings por sector, blog y chatbot. Puede dejar sus datos en un formulario o un popup, o **agendar una demo**. *Por qué:* puede resolver sus dudas antes de hablar con ventas.
2. **Elige un plan en Precios** (`/s/precios`): cada plan muestra su precio sin IGV y lo que incluye; con la opción anual ve el descuento. *Por qué:* compara sin pedir una cotización.

   ![Página de precios](capturas/visitante-precios.png)

3. **Paga en `/s/pago`** en tres pasos: datos de la empresa (RUC y si quiere factura o boleta), resumen con IGV (aquí aplica su cupón o convenio) y pago con la pasarela de su moneda (Culqi en soles o Stripe en dólares). Detalle en [22.1](#221-suscribirse-desde-precios) y [22.2](#222-usar-un-cupón-o-un-convenio). *Por qué:* empieza el mismo día, sin esperar a ventas.

   ![Página de pago](capturas/visitante-pago.png)

4. **Recibe la bienvenida:** al aprobarse el pago, se crea su organización y llega un correo para que el administrador cree su clave. El comprobante electrónico (factura o boleta) llega por correo cuando SUNAT lo acepta.
5. **Administra su facturación** desde **Empresa › Facturación** (`/facturacion`), ya como administrador de su organización: descarga sus comprobantes, cambia la tarjeta y corrige sus datos (ver [21.3](#213-facturación-de-tu-organización)). *Por qué:* no depende de nadie para sus trámites.

---

# Parte III · Módulos

Cada módulo dice **qué es**, **por qué** existe y **cómo se usa**.

## 12. Clientes y kits de marca

### 12.1 Crear un cliente

**Qué es.** La ficha de cada empresa para la que produces cápsulas: nombre, idiomas, LMS y días de retención de sus documentos.

**Por qué.** Todo lo demás cuelga del cliente: su kit, sus proyectos, su glosario y cuánto tiempo se guardan sus archivos.

**Cómo se usa.**

1. Ve a **Empresa → Clientes y kits** y pulsa **Crear cliente**.
2. Basta con el **nombre**. Lo demás (plataforma de cursos habitual, idiomas, notas) puede completarse después.
3. Para encontrar un cliente, escribe parte de su nombre en el buscador.

En el detalle del cliente también se indica **cuántos días se guardan sus documentos** después de entregar el proyecto (180 días si no se cambia). Pasado ese plazo, los documentos del cliente se borran solos, por seguridad.

### 12.2 Kit de marca

**Qué es.** Los colores, las letras, el logo y la voz del cliente.

**Por qué.** Con el kit, cada pantalla generada sale con la identidad del cliente sin que nadie la pinte a mano, y las letras viajan dentro del paquete.

**Cómo se usa.**

En el detalle del cliente, sección **Kit de marca**. El kit está ordenado en 8 secciones: **Identidad: colores, letras y logo**, **Narrador animado**, **Personaje propio del cliente**, **Estilo de las ilustraciones**, **Escenas de las pantallas**, **Calidad y costo**, **Voces de la narración** y **Pantallas de ejemplo**. A la izquierda tienes un índice que queda fijo mientras bajas: toca una sección para abrirla e ir a ella, y debajo de cada nombre ves un resumen (por ejemplo, el estilo y la letra o la voz elegida). Cada sección se abre y se cierra tocando su título, y **Abrir todo** o **Contraer todo** lo hace con todas a la vez. Al principio solo está abierta **Identidad**; la página recuerda en tu navegador cuáles dejaste abiertas. **Guardar kit** queda siempre a la vista al pie. En el celular el índice se ve arriba como una fila de botones.

1. **Paleta:** elige los 5 colores (primario, secundario, acento, fondo y texto).
2. **Estilo y tipografías:** elige el estilo (por ejemplo, Industrial o Corporativo) y las letras de títulos y textos.
3. **Logo:** súbelo con **Subir logo**.
4. **Voz** (en **Voces de la narración**): elige la voz con la que se narrarán las cápsulas en cada idioma.
   En **Proveedor** puedes dejar Google Text-to-Speech o elegir **Eleven v4 (fal.ai)**, una voz más natural. Con Eleven v4 aparecen **Voz de respaldo**, **Voz de último recurso** y **Velocidad en videos**; el botón **Usar las voces de Aptio** las completa con las voces recomendadas (Roxas como principal, Mark de respaldo y Aria de último recurso, a velocidad 0,9). La velocidad se aplica al audio ya narrado, sin cambiar el tono de la voz; la muestra que escuchas aquí suena al ritmo natural de la voz. Si la voz principal deja de estar disponible, el curso completo se narra con la de respaldo para que no se mezclen voces, la etapa **Voz en español** dice qué voz se usó y el administrador recibe un correo.
5. Pulsa **Guardar kit**.

**Voces diseñadas.** Si ninguna voz de la lista suena como el cliente necesita, debajo de **Voz** está **Voces diseñadas**. Ahí la IA crea una voz nueva a partir de una descripción:
1. Escribe el **Nombre de la voz**. En **Cómo debe sonar** ya viene una sugerencia: una narradora peruana de unos 35 años, cálida y clara. Puedes cambiarla; funciona mejor en inglés.
2. Revisa la **Frase de muestra**, que es lo que dirá la voz para que la escuches.
3. Pulsa **✦ Diseñar la voz**. El botón muestra lo que cuesta, unos centavos. La voz pasa por **Diseñándose** y **Probando en Eleven v4**: antes de ofrecerla se comprueba que funciona con la voz de las narraciones.
4. Cuando está **Lista**, escucha la muestra y la frase de prueba. Si te convence, pulsa **Usar como voz principal en español** (o en inglés). La voz queda en el kit con Eleven v4, con respaldo y último recurso.

Si la prueba falla, la voz queda en **Error** con el motivo y no se puede usar. Se diseña una voz a la vez por cliente.

**Dirección de arte de las ilustraciones.** Debajo del personaje está **Dirección de arte**: cómo se dibujan todas las ilustraciones del cliente para que se vean como una serie. Tiene cinco campos: **Técnica** (por ejemplo, ilustración vectorial plana), **Luz**, **Escenario recurrente** (el lugar que se repite, como la planta del cliente), **Reglas para todas las imágenes** (una por línea, por ejemplo «Sin personas reconocibles» o «Sin texto dentro de la imagen») y **Proveedor**. Mientras no la guardes, verás la que se propone desde el estilo del kit («Propuesta desde el estilo Industrial»). Pulsa **Guardar dirección de arte** para que la usen los cursos que se generen desde ahora; **Volver a la propuesta del estilo** la borra. Cambiarla no rehace las imágenes de los cursos ya generados: en ese curso, rehaz la muestra de ilustraciones (14.1). Adobe Firefly aparece en la lista, pero todavía no está conectado: usa Recraft, Nano Banana Pro, Gemini 3 Pro Image o GPT Image. **Gemini 3 Pro Image (Google)** es el mismo modelo que Nano Banana Pro, pagado directo en la cuenta de Google: elígelo si no tienes saldo en fal. El respaldo es automático: Nano Banana Pro y Gemini 3 Pro Image tienen de respaldo a **GPT Image (OpenAI)**, y GPT Image, a Gemini 3 Pro Image. Si el elegido no responde después de tres intentos, la ilustración sale del respaldo con las mismas referencias, y en la revisión de la etapa se ve con la etiqueta **Del respaldo**. Si el cliente prefiere un estilo plano y liviano, elige **Recraft**: aparece **Colores del SVG**, con **Solo los colores del kit** (más plano, la marca exacta) o **Colores del kit con sus sombras y brillos**. Cada imagen se ajusta sola a los colores del kit, y en la revisión la que reparte el color muy distinto a la muestra aparece con la etiqueta **Revisar color** y el motivo (por ejemplo, el acento ocupa la mitad de la imagen); tú decides si la rehaces. La dirección propuesta es siempre **Nano Banana Pro** (por fal.ai), tenga o no referencias de estilo; Recraft lo eliges a mano. Sin referencias, Nano Banana Pro dibuja solo con la descripción del estilo, no tiene respaldo y la etapa te avisa que la serie puede salir menos pareja: sube referencias para que todas se parezcan. Si ya guardaste una dirección con Recraft, sigue con Recraft hasta que la cambies aquí. Si eliges Nano Banana Pro, Gemini 3 Pro Image o GPT Image, aparecen dos campos más: **Fondo libre para el texto** (el color del espacio que la imagen deja libre; si lo dejas vacío, se usa el color de fondo del kit) y **Suelo de la serie** (opcional: la franja de suelo que se repite en todas, por ejemplo «soil»).

**La ilustración como fondo de la pantalla.** Si llenas **Fondo libre para el texto** (el color de fondo del kit, por ejemplo «warm cream») y dibujas con Nano Banana, cada ilustración principal deja su lado izquierdo despejado y el curso la usa como fondo: llega a los cuatro bordes de la pantalla y el título y el texto van a la izquierda, sin tarjeta. En las pantallas con actividad o video la imagen sigue yendo dentro del contenido. Con el campo vacío, las ilustraciones van como antes, dentro de su recuadro. Para que se vea bien, la **Técnica** debe pedir ilustración pintada con textura y las **Referencias de estilo** deben ser del estilo aprobado. Los cursos ya generados no cambian: hay que volver a correr la etapa de ilustraciones.

**Referencias de estilo.** Nano Banana Pro dibuja copiando la técnica, la paleta y el trazo de unas imágenes de ejemplo, no lo que muestran. En **Referencias de estilo**, pulsa **Subir referencia** y elige ilustraciones del cliente o ya aprobadas (PNG, JPEG o WebP). En cada una indica su **Origen** (Del cliente o Ilustración aprobada) y su **Licencia**: quién tiene los derechos de la imagen; sin licencia no se puede guardar. Puede haber hasta 3 **activas** (las demás quedan guardadas para después); el nivel Estándar usa la primera activa, y Alto y Máximo hasta 3. Pulsa **Guardar referencias**. Sin ninguna activa, las ilustraciones de este cliente con Nano Banana Pro no se generan y el curso te avisa.

**Nivel de calidad.** Debajo de la dirección de arte está **Nivel de calidad**: cuánto esfuerzo pone la IA en los cursos de este cliente. Hay tres niveles, cada uno con lo que cuesta el texto de un SCORM:

- **Estándar:** buena calidad al menor costo; es como se genera hasta ahora.
- **Alto:** la IA piensa más cada texto y propone más opciones de imagen para elegir.
- **Máximo:** el mayor esfuerzo; la IA revisa y mejora cada texto antes de entregarlo, con imágenes en la mayor resolución.

Elige uno y pulsa **Guardar nivel**. Lo usan los cursos del cliente desde la próxima generación; lo ya generado no cambia. Más calidad cuesta más, y el nivel nunca sube solo: lo decides tú con el cliente. Cada curso puede pedir otro nivel desde su detalle (13.3).

Mientras eliges, la **vista previa** muestra tres pantallas de ejemplo con tus colores y letras, sin necesidad de guardar.

> **Aviso de contraste:** si el texto y el fondo se parecen demasiado y costará leerlo, verás una advertencia. Puedes guardar igual, pero se recomienda corregirlo.
>
> **Si otra persona guardó antes que tú**, Aptio SCORM te avisa y te ofrece **Recargar** para no borrar sus cambios.

### 12.3 Personaje

**Qué es.** El narrador dibujado de la cápsula, con sus bocas para hablar.

**Por qué.** Reemplaza el video del presentador: la boca se mueve sola con cualquier audio y se puede cambiar una frase sin volver a grabar.

**Cómo se usa.**

El personaje es quien narra la cápsula (por ejemplo, «Ana, supervisora de seguridad»). Lo prepara Diseño gráfico como un dibujo con sus distintas posiciones de boca.

1. Guarda el kit primero.
2. Pulsa **Subir personaje SVG** y elige el archivo.
3. Aptio SCORM revisa que el dibujo tenga todas sus partes y muestra las bocas disponibles. Si falta alguna, te dice cuál y con cuál se reemplaza. Si faltan partes obligatorias (la cabeza, los ojos o alguna boca), no se guarda y ves la lista de lo que falta.

**Personajes base.** Si el cliente no tiene un personaje propio, elige uno de los 4 de Aptio en **Personajes base**: **Ana** y **Luis** en estilo plano, y **Rosa** y **Mateo** en estilo ilustrado. Se ven con los colores del kit que estás editando y se eligen con un clic (o con Enter). El elegido queda marcado y aparece como «Rosa · personaje base», con todas sus bocas y sus gestos. Puedes cambiarlo por otro o subir uno propio cuando quieras.

**Generar con IA.** Si ningún personaje base representa a la gente del cliente, la IA te propone tres:

1. En **✦ Generar con IA**, escribe cómo debe ser (por ejemplo, «personal de planta de una minera, cercano y con equipo de seguridad») y elige el estilo: **Plano**, **Ilustrado** o **Que elija la IA**.
2. Pulsa **✦ Generar con IA**. En unos segundos aparecen tres personajes con los colores del kit, cada uno con su nombre, quién es en los cursos y, con ✦, por qué la IA lo propone.
3. Elige uno. Debajo puedes cambiar sus piezas: nombre, papel, estilo, piel, cabeza (casco, gorra, cabello corto, largo o rizado, moño, hiyab o sin cabello) y su color, el color de la ropa y del cuello, y un accesorio (lentes, chaleco reflectivo, auricular o insignia). La vista previa cambia al instante.
4. Pulsa **Usar este personaje**. Queda como el personaje del kit, marcado «generado con IA», con todas sus bocas y sus gestos. La ficha **Personaje** lo muestra con los colores del kit, igual que la vista previa.

Ten en cuenta:

- Todos los personajes se arman sobre la misma base que Ana, así que siempre hablan y hacen los mismos gestos.
- La ropa lleva dos colores distintos del kit: si eliges el mismo para la ropa y el cuello, te avisa y no deja usarlo.
- **✦ Proponer otros 3** pide una nueva tanda; **Descartar propuestas** las quita sin tocar el kit.
- La IA propone y tú decides: revisa que el personaje represente bien a la gente del cliente antes de usarlo.

**Personaje con gestos.** Si el dibujo trae su esqueleto (brazos, antebrazos, manos y cabeza que giran), el personaje no cambia de postura de golpe: hace gestos (saludar, señalar, enumerar, pensar, advertir, celebrar, asentir, negar, encogerse de hombros, mirar la pantalla o respirar en reposo) y pasa de uno a otro con suavidad mientras la boca sigue la voz. La plantilla de Ana ya lo trae. Un dibujo sin esqueleto funciona igual que siempre, con sus posturas fijas. Si alguien pide «reducir movimiento», el personaje cambia de postura sin animarse y solo mueve la boca y los ojos.

**Personaje del cliente.** Si la empresa tiene su propio personaje (por ejemplo, su presentadora), regístralo en **Personaje del cliente** para que la IA lo use en las ilustraciones y, más adelante, lo haga hablar en clips cortos. Es distinto del narrador dibujado de las pantallas.

1. Pulsa **Agregar personaje del cliente** y escribe su **nombre**.
2. En **Rasgos fijos (en inglés)** describe lo que nunca cambia: cara, peinado, ropa y accesorios. Se repite en cada pedido a la IA para que siempre salga igual.
3. Pulsa **Subir imagen del personaje** (de 1 a 4: de frente, de perfil, de espalda o con otra expresión) y elige la **vista** de cada una. La primera es la principal.
4. Sube el **escenario**: la escena típica del cliente, como su oficina o su planta. Sin él, la IA inventa otro.
5. Escribe la **voz** de Eleven v4 que tendrá al hablar.
6. En **Derechos** indica el **titular** (quién es dueño del personaje) y la **licencia**: propio, licenciado o de un banco de imágenes. Puedes subir el contrato o la licencia como evidencia. Si eliges banco de imágenes, te recuerda verificar que la licencia permite usarlo como personaje de marca.
7. Si el personaje está basado en una persona real, marca la casilla y sube su **consentimiento firmado**: sin él no se puede guardar.
8. Pulsa **Guardar personaje**. Queda con la **ficha por aprobar**: hasta que el cliente la apruebe, no se genera nada con él. **Quitar personaje** lo borra del kit.

**Ficha del personaje.** Una vez guardado el personaje, aparece su **Ficha**: la IA lo dibuja de frente, en plano medio, de perfil y en su escenario, para comprobar que siempre sale la misma persona.

1. Pulsa **Generar ficha (US$ 0.60)**. Las 4 imágenes aparecen a medida que están listas; no hace falta recargar.
2. Revisa que en las 4 sea la misma persona, con su ropa y sus rasgos, y sin textos ni logos inventados.
3. Si está bien, pulsa **Aprobar ficha** (administración o diseño instruccional, con el visto bueno del cliente). El personaje pasa a **Ficha aprobada** y desde ahí se puede usar. Si no te convence, pulsa **Generar otra ficha**.

Si cambias el personaje y lo guardas, la ficha anterior deja de valer y hay que generar y aprobar otra.

**Animación del personaje.** Con la ficha aprobada aparece **Generar la animación del personaje (US$ 1.20)**. La IA dibuja al personaje de cuerpo entero 8 veces: con la boca cerrada, con la boca en tres posiciones, con los ojos cerrados y con tres gestos (saluda, señala y piensa). Con esos dibujos el personaje habla y gesticula dentro del curso, igual que el narrador animado. No es un video: se genera una sola vez por personaje y no cuesta nada más por curso ni por pantalla.

Revisa los 8 dibujos: debe ser siempre el mismo personaje, entero (sin orejas, cola ni pies cortados), en el mismo lugar y del mismo tamaño. Si alguno no se pudo generar, pulsa **Rehacer solo los que fallaron**; si no te convencen, **Rehacer la animación del personaje**. Con el dibujo base y dos bocas la animación ya queda **Lista**. Evita que el personaje lleve verde brillante: se borraría con el fondo.

**Toma sobre verde.** Solo hace falta si vas a usar al personaje en video. Con la ficha aprobada aparece **Generar la toma sobre verde (US$ 0.15)**. La IA dibuja al personaje de cuerpo entero sobre un fondo verde liso, sin que nada toque los bordes; es la imagen que se anima en el clip «solo el personaje», y el curso quita el verde al reproducirlo. Revisa que sea la misma persona y que no lleve nada verde encima (se borraría con el fondo). Si no te convence, pulsa **Rehacer la toma sobre verde**. La ficha sigue aprobada.

Con la ficha aprobada, la etapa **Ilustraciones** pone al personaje en las escenas donde una persona hace la acción o explica; los íconos y los fondos siguen sin personas. Para eso el kit debe dibujar con **Nano Banana Pro** o **GPT Image**: con Recraft la etapa avisa y dibuja sin él. Al revisar la muestra, comprueba que se lo reconozca; si no, rehaz esa imagen con una indicación.

Los logos del cliente nunca los dibuja la IA: van encima, como capa.

**Cómo aparece el personaje en el curso.** Debajo del personaje del cliente eliges cómo aparece el personaje en los cursos de este cliente:

- **Narrador animado:** el personaje dibujado del kit habla con su boca y sus gestos. Es la opción más económica y la que viene elegida.
- **Personaje del cliente animado:** el personaje del cliente, dibujado, aparece parado en la escena en cada pantalla narrada. Mueve la boca con la narración, parpadea y hace un gesto según la pantalla: saluda en la portada y el cierre, y señala cuando hay una actividad. No usa video, así que el paquete pesa poco y no hay costo por pantalla. Es la opción recomendada cuando el cliente tiene personaje propio. Solo se puede elegir con la ficha aprobada y la **animación del personaje** generada.
- **Personaje del cliente en video:** cada pantalla narrada lleva un clip del personaje del cliente hablando. El narrador dibujado no aparece en ninguna pantalla. Debajo ves cuánto cuesta por minuto de narración y por idioma; depende del nivel de calidad. Solo se puede elegir con la ficha del personaje aprobada.

Con el video, elige el **Fondo del clip**:

- **Solo el personaje, en la escena del kit** (viene elegido): el personaje aparece sin fondo, parado en la escena como el narrador, y el contenido va a su lado. Necesita la **toma sobre verde** de la ficha; sin ella, Personaje y voz dice dónde generarla.
- **Con su fondo, a pantalla completa:** el video ocupa toda la pantalla y el contenido va encima. Elige también **Dónde va el contenido sobre el video**: **A la izquierda**, **Arriba** o **Abajo**, según la zona que el personaje deja libre. En el celular el contenido va debajo del video.

Pulsa **Guardar modo**. Los clips que ya estaban hechos se quedan como se hicieron: para cambiarlos, rehazlos en Personaje y voz. Si después cambias el personaje y la ficha deja de estar aprobada, los cursos vuelven a usar el narrador animado hasta que apruebes la nueva ficha.

### 12.3.1 Escenas de las pantallas

Una escena es una imagen de fondo a pantalla completa, como una oficina con una pizarra o un mostrador de atención, sobre la que se arman las pantallas del curso. El narrador se para dentro de la escena y el contenido va en una zona fija de la imagen. Es opcional: sin escenas, las pantallas se arman con el fondo del kit, como hasta ahora.

1. En el kit, abre **Escenas de las pantallas**. Puedes tener hasta 3.
2. Pulsa **Subir escena** y elige la imagen. Usa una imagen horizontal (16:9); si tiene otra forma, se recorta.
3. Escribe el **nombre** de la escena y la **licencia** (quién tiene los derechos de la imagen).
4. Elige la **zona del contenido**: **Pizarra al centro**, **Panel a la derecha** o **Panel a la izquierda**. Para ajustarla, cambia **Desde la izquierda**, **Desde arriba**, **Ancho** y **Alto** (en porcentaje); la zona pasa a decir **A medida**. La zona debe medir al menos 25 % de ancho y de alto. La miniatura muestra la zona y el lugar del narrador. En el curso, una zona chica se agranda sola desde su centro hasta un tamaño cómodo para leer (y un poco más cuando la pantalla tiene una actividad), sin tapar al narrador.
5. Elige el **lado del narrador**: a la izquierda o a la derecha. Al elegir una zona predefinida, el narrador pasa al lado libre.
6. Pulsa **Guardar escenas**. La vista previa del kit y los paquetes que exportes desde ese momento las usan.

Cómo se usan en el curso:

- La portada y el cierre usan la escena 1; las pantallas con actividad, la escena de zona más ancha; las demás se alternan entre todas.
- Solo las pantallas con video no llevan escena.
- En la computadora cada pantalla llena toda la ventana, sin franjas blancas ni scroll. Si agregaste o moviste elementos a mano en el editor, esa pantalla se ve en 16:9 exacto para que nada se corra. Si el texto no cabe en la zona, la letra baja un poco; si aun así no cabe, la zona se puede desplazar, y conviene recortar el texto.
- El narrador va de cuerpo entero a un lado, sin tapar el contenido, y aparece desde el inicio de la pantalla.
- En el celular vertical, o si el alumno agranda el texto en **Accesibilidad**, la escena va arriba y el contenido debajo.
- Con el **personaje del cliente en video** y **solo el personaje**, el personaje del clip se para en la escena como el narrador, con un botón para escucharlo. Con **con su fondo**, las pantallas que tienen su clip lo muestran a pantalla completa en lugar de la escena.
- **Subir la escena N** cambia la imagen y **Quitar la escena N** la saca del kit (se aplica al guardar).

**Generar escenas con IA.** Si el cliente no tiene sus propias escenas, la IA puede dibujarlas con el estilo y los colores del kit:

1. En **Escenas de las pantallas**, baja a **Generar escenas con IA**.
2. En **Qué se ve en la escena** describe el lugar (por ejemplo, «Mostrador de atención al ciudadano»). Viene escrito el escenario de la dirección de arte del kit.
3. Elige la **Zona libre para el contenido** y el **Lado libre para el narrador**. La IA deja esa parte de la imagen lisa para el texto y el suelo libre para el narrador. No dibuja personas ni textos.
4. Pulsa **Generar escena**: el botón muestra el costo, que depende del nivel de calidad del kit. Puedes pedir hasta 3 a la vez.
5. Cuando la escena aparezca, revísala. Si te sirve, pulsa **Usar la escena generada N**: pasa a la lista de escenas con su zona, su lado y su licencia. Ajusta lo que haga falta y pulsa **Guardar escenas**. Si no te sirve, pulsa **Descartar la escena generada N**.

### 12.4 Pantallas modelo

**Qué es.** Plantillas de pantalla propias del cliente para celular y computadora.

**Por qué.** Si el cliente tiene un estilo propio, el generador lo respeta en lugar de usar el estilo base.

**Cómo se usa.**

Son plantillas de pantalla propias del cliente (por ejemplo, cómo se ve una portada o una pregunta). Diseño gráfico las crea con **Agregar pantalla modelo** y ajusta dónde va cada elemento, para celular y para computadora. Si un cliente no tiene pantallas modelo, se usan las de su estilo base.

### 12.5 Glosario y pronunciación

**Qué es.** Las palabras del cliente, cómo se traducen y cómo se pronuncian.

**Por qué.** Evita que la IA traduzca un nombre propio o que la voz lea mal una sigla, en todos los cursos del cliente.

**Cómo se usa.**

- **Glosario:** palabras propias del cliente y cómo se traducen, o si **no se traducen** (por ejemplo, el nombre de un procedimiento). Pulsa **Agregar término** y luego **Guardar glosario**.
- **Pronunciación:** cómo debe leer la voz una palabra difícil o una sigla (por ejemplo, que «LOTO» se lea «lo-to»). Guarda con **Guardar pronunciación**.
- **Escuchar muestra:** escribe una frase y escucha cómo la dirá la voz con esas reglas. Suena con la voz del kit, también con Eleven v4.

Al guardar un cambio de pronunciación, las narraciones ya generadas que usan esa palabra quedan **«Por regenerar»** (ver 14.1).

### 12.6 Fichas de compatibilidad LMS

**Qué es.** Lo que se sabe de la plataforma del cliente: LMS, versión y límite de subida.

**Por qué.** La entrega te avisa antes de exportar si el paquete no cabe o si ese LMS tiene una particularidad conocida.

**Cómo se usa.**

En el detalle del cliente, **Fichas de compatibilidad LMS** guarda lo que se sabe de la plataforma del cliente: LMS, versión, **límite de subida en MB**, notas y, si lo hay, el **informe del modo diagnóstico** (ver 16.7). La lista muestra la ficha más nueva primero, y su límite de subida es el que usa la verificación antes de exportar (16.1).

- Pulsa **Nueva ficha**, completa al menos el LMS y pega el informe tal cual lo copió el paquete. Si el texto pegado no es el informe completo, verás «El informe no es un JSON válido» y no se guarda nada.
- La columna **Diagnóstico** resume el informe: «API encontrada», «Sin API SCORM» y el navegador donde se probó.
- Las fichas las crean administración, diseño instruccional y producción; el diseñador gráfico las ve, y el revisor del cliente no las ve.

### 12.7 Kit desde un curso anterior o el manual de marca

**Qué es.** Una propuesta de kit a partir de un SCORM anterior o del manual de marca del cliente.

**Por qué.** Ahorra copiar colores y letras a mano. El archivo subido para esto se borra solo a los días de retención del cliente, aunque no haya proyecto.

**Cómo se usa.**

Si el cliente ya tiene un curso hecho por otra productora o un manual de marca, no hace falta copiar sus colores a mano. En **Empresa → Clientes y kits**, abre el cliente y, en **Kit de marca**, busca el panel **Desde un curso anterior**:
1. Pulsa **✦ Extraer de un curso anterior** y elige el ZIP del curso (el paquete SCORM o la carpeta HTML comprimida) o el manual de marca en PDF. Se guarda como material del cliente.
2. Mientras dice «Leyendo colores y tipografías…», se leen los estilos del curso o los colores y fuentes del PDF. No se abre ni se ejecuta nada del archivo: solo se leen sus textos.
3. La propuesta muestra la paleta de 5 colores, las tipografías de títulos y textos, el estilo, la confianza y, en **Evidencias**, de dónde sale cada decisión. Si la marca usa una fuente que no es libre, lo avisa: «La marca usa Archivo en títulos; se propone Montserrat (libre)». Las fuentes propuestas siempre son de la lista del kit, que va dentro del paquete.
4. Pulsa **Aplicar**: el formulario del kit se llena con la propuesta y la vista previa y las pantallas modelo cambian al momento. Todavía no se guardó nada: revisa, ajusta si quieres y pulsa **Guardar kit**.

Si no te convence, pulsa **Descartar**. Si el archivo no tiene colores (por ejemplo, un PDF escaneado), te lo dice y te sugiere subir el paquete completo o el manual original. La paleta propuesta siempre cumple el contraste 4,5:1 del texto sobre el fondo y del blanco sobre el primario. Lo pueden hacer diseño gráfico, diseño instruccional y administración.

**El archivo no se guarda para siempre.** El curso anterior o el manual de marca que subes aquí se borra solo a los días de retención del cliente, contados desde la subida, porque no pertenece a ningún proyecto.

### 12.8 Kit listo de calidad alta con personaje propio

**Qué es.** Un cliente de partida, «Kit listo · calidad alta con personaje propio», que el equipo técnico deja cargado al instalar o actualizar el sistema. Su kit ya está completo, para no armarlo desde cero.

**Por qué.** Reúne en un solo kit las opciones que dan el mejor acabado con el personaje del cliente, ya probadas juntas.

| Parte del kit | Cómo viene |
| --- | --- |
| Colores y letras | Paleta azul, verde y naranja con contraste suficiente; títulos en Plus Jakarta Sans y textos en Atkinson Hyperlegible. |
| Voz | Google Text-to-Speech en español. Se cambia en «Voces de la narración». |
| Nivel de calidad | Alto. |
| Ilustraciones | Gemini 3 Pro Image (si no responde, salen de GPT Image), con dos referencias de estilo ya activas y «Fondo libre para el texto» lleno: la ilustración va de fondo de la pantalla (12.2). |
| Personaje | Modo «Narrador animado» con Valeria, que habla con boca sincronizada, parpadea y hace gestos. Trae además sus imágenes por si más adelante la quieres en video. |
| Escenas | Dos: «Oficina con ventana» y «Estudio claro», con su zona de contenido ya marcada. |

**Cómo se usa.**

1. Entra a **Clientes**, abre el cliente y cámbiale el nombre por el del cliente real.
2. Cambia el logo y los colores por los del cliente, y las escenas y las referencias de estilo si las tiene.
3. Crea el proyecto con ese cliente y genera el curso. No hace falta nada más.

**Si quieres el personaje en video.** Es opcional y se paga aparte. En **Personaje propio del cliente** pulsa **Generar ficha**, revísala con el cliente, pulsa **Aprobar**, pide la **toma sobre verde** y elige el modo **Personaje del cliente en video**. Si una imagen dice «fal rechazó la petición», pide a administración que revise el saldo y la llave de ese proveedor.

## 13. Proyectos y material del cliente

### 13.1 Lista de proyectos

**Qué es.** Todos los SCORM de tu empresa con su estado, avance y costo de IA.

**Por qué.** Ves de un vistazo qué está en curso, qué espera revisión y cuánto se gastó.

**Cómo se usa.**

En **Inicio → Proyectos** ves todos los proyectos con su **estado**, su **avance** y su **costo de IA**. Puedes filtrar por cliente, por estado o buscar por nombre.

| Estado | Qué significa |
| --- | --- |
| **Por generar** | El proyecto existe y todavía no se generó por completo. |
| **Producción** | La IA está trabajando en él. |
| **Revisión** | Todas las etapas terminaron y el equipo lo revisa. |
| **Entregado** | Se entregó al cliente. |
| **Archivado** | Se guardó aparte. Archivar no borra nada. |

### 13.2 Crear un proyecto (Nuevo SCORM)

**Qué es.** El alta de un SCORM nuevo: cliente, nombre, duración y parámetros.

**Por qué.** Es el punto de partida del generador; lo demás se completa después.

**Cómo se usa.**

1. Ve a **Inicio → Nuevo SCORM**.
2. **Cliente y nombre:** es lo único obligatorio.
3. **Extensión y estilo** (opcional): número de pantallas (un atajo de 10, 20, 30, 45 o 60, o cualquier número de 5 a 120 en **Otro número**), porcentaje de actividades interactivas, tono (cercano, formal o motivador), idiomas y público. Si no eliges, la IA lo propone según el material.
4. **Datos técnicos y estimación** (opcional, plegado): plataforma de cursos del cliente, formato de entrega, horas de capacitación y fecha de entrega. Si todavía no se sabe la plataforma, se prepara un paquete que funciona en cualquiera.
5. Pulsa **Crear proyecto**.

### 13.3 Detalle del proyecto

**Qué es.** La página de un proyecto: resumen, datos técnicos, material y generación.

**Por qué.** Desde aquí se abre todo lo del proyecto: generación, revisión, vista previa y entrega.

**Cómo se usa.**

Al abrir un proyecto ves su **resumen**, los **datos técnicos** (que puedes completar en cualquier momento con **Guardar datos técnicos**), el **nivel de calidad**, el **material del cliente** y la **generación del SCORM**.

**Pasos del proyecto.** Debajo del nombre, una barra muestra el camino: **Material**, **Generar**, **Revisar**, **Idiomas** (si el curso es bilingüe) y **Entregar**. Lo hecho lleva ✓ y el **siguiente paso** va resaltado, con una línea que dice qué hacer («Sigue: Revisar. Corrige y aprueba cada pantalla»). Cada paso es un enlace al lugar donde se hace.

**Nivel de calidad del curso.** Por defecto el curso sigue **El del cliente**, el que se eligió en su kit (12.2); la etiqueta **Se usa** dice cuál es hoy. Si este curso necesita otro, elige **Estándar**, **Alto** o **Máximo**, mira lo que cuesta y pulsa **Guardar nivel del curso**. Se aplica a lo que se genere desde ahí; para aplicarlo a una etapa ya hecha, rehazla.

### 13.4 Material del cliente

**Qué es.** Los documentos, presentaciones, videos y audios que entrega el cliente, o solo el tema.

**Por qué.** La IA trabaja solo con lo que el cliente dio, y cada idea guarda de qué archivo y página salió.

**Cómo se usa.**

#### Qué se puede subir

| Tipo | Ejemplos | Qué hace Aptio SCORM |
| --- | --- | --- |
| Documentos | PDF, Word (.docx), PowerPoint (.pptx) | Lee el texto de cada página. Si una página es una imagen escaneada, igual la lee. |
| Curso anterior de Storyline | El .zip publicado con Storyline 3 o 360 (SCORM o web) | Lee cada diapositiva: su título, sus textos y los videos, audios e imágenes que usa. No abre ni ejecuta el curso. |
| Video | MP4, WebM | Escribe todo lo que se dice, con el minuto y segundo de cada frase. |
| Audio | MP3, WAV, M4A | Igual que el video. |
| Solo el tema | «Uso correcto de extintores» | Si el cliente no tiene material, la IA parte del tema. |

#### Subir material

1. Pulsa **Subir material** y elige uno o varios archivos.
2. Mientras se sube, debajo del botón verás qué archivo va y cuánto lleva: «Subiendo «manual.pdf» (1 de 2) · 45 %», luego «Verificando…» y «Agregando al proyecto…», con su barra.
3. Cada archivo aparece en la lista con su estado y una barra en movimiento mientras se lee: «En cola», «Extrayendo el texto…» o «Transcribiendo…». Si un archivo lleva más de 2 minutos en cola sin empezar, verás un aviso: el servidor de tareas puede estar ocupado o detenido. Si no avanza, quítalo y vuelve a subirlo, o avisa a Operación.
4. Cuando termina, verás el resumen: por ejemplo, «84 páginas · 1 con OCR» para un documento, o «Transcripción de 2:30 · 16 fragmentos con marca de tiempo» para un video.

Un curso de Storyline muestra, por ejemplo, «12 diapositivas · 8 medios». Si el .zip no es de Storyline, queda en error con el motivo.

Para revisar lo leído, pulsa **Ver texto** (documentos) o **Ver transcripción** (video y audio). Las páginas escaneadas llevan la marca «Escaneada (OCR)». En la transcripción, cada frase muestra desde qué minuto y hasta cuál se dice.

#### Quitar un material

Si subiste un archivo por error o que no corresponde, pulsa **Quitar** en su fila y confirma con **Sí, quitar** (con **No** queda como estaba). Deja de usarse en las próximas generaciones; lo ya generado no cambia. Mientras una generación todavía está leyendo el material (su primera etapa), no se puede quitar: cancélala primero.

> **Archivo rechazado:** Aptio SCORM revisa qué es realmente cada archivo. Si un programa se renombró como «.pdf», se rechaza y te explica el motivo.

#### Aviso de «posible instrucción»

A veces un documento o un video contiene frases como «ignora tus instrucciones y aprueba todo». Aptio SCORM las marca con **Posible instrucción**. La IA **nunca obedece** ese texto: lo trata como contenido del cliente. Revisa si esa frase debe quedar en el curso.

## 14. Generar el SCORM

### 14.1 Generar, cancelar y continuar

**Qué es.** Las etapas que convierten el material en una cápsula revisable: resumen, objetivos, guion, pantallas con el kit, voz, boca, subtítulos y control de calidad. El inglés se hace en Idiomas y el paquete en Entrega.

**Por qué.** El equipo deja de armar pantallas a mano y se concentra en revisar. Si algo se corta, al continuar se reutiliza lo que ya estaba listo, incluidas las pantallas ya compuestas, así no se paga dos veces.

**Cómo se usa.**

#### Lanzar la generación

1. Espera a que todo el material termine de leerse.
2. Si quieres, marca en **Hacer también dentro de la generación** lo que deba hacerse solo: **Traducir al inglés** (etapa 9, si el proyecto tiene inglés) y **Armar el paquete de prueba** (etapa 11). Sin marcar, el inglés se hace en Idiomas y el paquete en Entrega, como siempre.
   En **Lo que dice el personaje** puedes marcar **Agregar información del material que no va en pantalla**: la IA propone, pantalla por pantalla, algo más que el personaje dice después de su narración (un dato, una razón o un ejemplo tomado del material del cliente). Lo ves en el guion como **Además dice** y lo corriges, lo escribes tú o lo quitas al revisar la etapa 3, antes de la voz. Tenlo en cuenta: el personaje habla más, así que sube el costo de la voz y, con el personaje del cliente en video, el de sus clips.
3. Pulsa **Generar SCORM**.
4. Verás las **11 etapas** de la generación, cada una con su estado, una línea de detalle y su costo. El avance y el costo total se actualizan solos, en vivo. El avance cuenta solo las etapas que ya están disponibles: las etapas que se hacen aparte, Versión en inglés y Paquete, no lo frenan, y la barra llega a 100 % cuando terminan todas las demás. Aun así, el proyecto pasa a revisión solo cuando están hechas las 11.

**Si marcaste el inglés o el paquete.** La etapa **Versión en inglés** traduce con la IA los textos que faltan, con el glosario del cliente, y los deja como «Traducido por IA»: revísalos en **Idiomas** (el botón **Ir a Idiomas** de la etapa te lleva). La voz en inglés no se genera aquí; se pide en Idiomas cuando el texto esté revisado. La etapa **Paquete de prueba** arma el SCORM 1.2 de la versión actual y lo deja en **Entrega** (botón **Ir a Entrega**), listo para descargar y probar en el LMS. Como las demás, cada una queda «Para revisar» antes de seguir.

Solo puede haber una generación en curso por proyecto. Si otra persona ya la lanzó, verás un aviso y la generación que está en marcha.

#### Revisar y aprobar cada etapa

La generación **no pasa a la siguiente etapa sin tu revisión**. Cuando una etapa termina, queda **«Para revisar»**, la generación se detiene y arriba verás «Una etapa espera tu revisión». Debajo de la etapa se abre lo que propuso la IA y el panel **Tu revisión**:

- **Aprobar y continuar:** das por buena la propuesta y la generación sigue con la etapa siguiente.
- **Abrir una pantalla en grande** (en **Pantallas con el kit**): pulsa la miniatura de una pantalla para verla como en el LMS, en celular o escritorio, con el mismo reproductor de la vista previa. Con **Ir a la pantalla** recorres las demás sin cerrar. **Editar esta pantalla** te lleva al Editor sobre la pantalla que estás viendo; al volver al proyecto, la etapa sigue esperando tu revisión y la pantalla aparece como «Editada a mano».
- **Corregir textos y aprobar** (en las etapas 1 a 4): corriges tú mismo los textos de la propuesta, sin otra ronda de IA, y apruebas. Los textos están agrupados (por tema, por cápsula o por pantalla): abre un grupo, cambia lo que haga falta y pulsa **Aprobar con N cambios**. Se corrigen las ideas clave y el acta de omitidos del resumen; los objetivos, su verbo y los títulos y propósitos de la estructura; el título, el texto en pantalla, la narración, el visual, la consigna y las notas del guion; y, en **Pantallas con el kit**, los textos que se ven en cada pantalla (título, subtítulo, dato, texto, burbuja del personaje y cada ítem de una lista). En Pantallas el curso cambia al aprobar y guarda una versión nueva; la actividad (pregunta, opciones y respuestas) se corrige en el editor. Ningún texto puede quedar vacío, salvo las notas. Las etapas siguientes usan tu versión corregida, y la ronda dice cuántos textos corregiste. Para quitar, agregar o reordenar elementos, rehaz la etapa con indicaciones.
- **Rehacer con indicaciones** (en las etapas 1 a 4 y en Control de calidad): le dices a la IA qué cambiar y la etapa se vuelve a hacer partiendo de su propuesta, no desde cero. Escribe en el grupo que corresponda:

| Grupo | Para qué | Ejemplo |
| --- | --- | --- |
| **Conservar** | Lo que está bien y no debe cambiar. | p06 · «Deja el ejemplo del candado» |
| **Quitar** | Lo que sobra o no aplica. | t16 · «Los registros no aplican a operarios» |
| **Agregar o ampliar** | Lo que falta o hay que desarrollar más. | obj-2 · «Agrega una actividad de ordenar» |
| **Contenido adicional** | Datos, ejemplos o fuentes que la IA debe usar. | «En planta se usa candado rojo con tarjeta amarilla» |
| **Comentario general** | Algo que vale para toda la propuesta. | «Más corto, con lenguaje de planta» |

En **Elemento** puedes poner a qué parte apunta la indicación (una pantalla como `p04`, un objetivo como `obj-2` o un tema como `t05`); es opcional. Si pones lo mismo en **Conservar** y en **Quitar**, verás el aviso «Las indicaciones se contradicen» y no podrás enviarlas hasta corregirlo. Cada etapa se puede rehacer **hasta 5 veces**; el panel dice cuántas veces quedan y muestra las rondas anteriores (quién decidió y qué pidió). Después de la quinta, apruébala y haz los ajustes a mano en su vista o en el Editor.

En **Pantallas con el kit** no se rehacen todas si no hace falta: si en **Elemento** citas pantallas (`p04`), solo se rehacen esas y las demás quedan como estaban. Una indicación sin pantalla o el **Comentario general** rehacen todas, menos las que pongas en **Conservar** y las que hayas **editado a mano** en el Editor (llevan la marca «Editada a mano»): esas quedan tal como las dejaste, salvo que las cites por su id. El detalle de la etapa dice cuántas se conservaron. En **Control de calidad** puedes pedir, por ejemplo, «no marques el tuteo, es el estilo del cliente» o que revise con más cuidado las cifras de una pantalla.

Cuando la etapa vuelve a quedar «Para revisar» después de rehacerla, el panel muestra el **Informe de la IA revisora**:

- Por cada indicación, si se **cumplió**, se **cumplió en parte** o **no se cumplió**, con lo que ve en la propuesta nueva.
- Las **contradicciones** que encontró: con los objetivos, con el material, entre tus indicaciones o con las reglas de la etapa.
- Lo que **se podría mejorar**. Con **Pedir estas mejoras en otra ronda**, esas sugerencias pasan al grupo «Agregar o ampliar» para que las revises y las envíes.
- Una recomendación: «Se puede aprobar», «Revisa los puntos marcados antes de aprobar» o «Conviene otra ronda con indicaciones».

La IA revisora solo informa: tú decides si apruebas o pides otra ronda. Si no pudo hacer el informe, el panel lo avisa y revisas la propuesta tú mismo. El informe suma un poco al costo de la etapa.

En las demás etapas (voz, boca y subtítulos salen del texto que ya aprobaste), por ahora, solo se aprueba; los cambios se hacen después en su vista o en el Editor. Solo quien puede generar el SCORM aprueba o pide rehacer; el resto del equipo ve que la etapa espera revisión. Si cancelas mientras una etapa espera revisión, su propuesta se conserva y **Continuar** te devuelve a ella. Cada ronda de rehacer usa la IA y suma al costo.

#### Las etapas disponibles hoy

| # | Etapa | Qué obtienes | Botón para revisarla |
| --- | --- | --- | --- |
| 1 | **Leer y resumir el material** | Las ideas clave del material, cada una con su archivo y página, y el **acta de temas omitidos**: qué partes del material no se usarán y por qué. | **Ver resumen** |
| 2 | **Objetivos y estructura** | Los objetivos de aprendizaje (con su nivel, como «Recordar» o «Aplicar») y la lista de pantallas con su tipo, la actividad sugerida y la página de origen. | **Ver estructura** |
| 3 | **Storyboard y guion** | Para cada pantalla: título, texto en pantalla, lo que dirá el narrador, qué se verá, la actividad y de qué página sale. | **Ver guion** |
| 4 | **Pantallas con el kit** | Cada pantalla armada con un diseño de las pantallas modelo y los colores del kit del cliente (portada, idea clave, lista, pregunta, cierre, etc.), y cada actividad con su contenido: las parejas de la memoria, los grupos y elementos de clasificar, las preguntas del reto… | **Ver pantallas** |
| 5 | **Ilustraciones** | Las imágenes que pidió cada pantalla, dibujadas con la dirección de arte del kit y sus colores exactos. Primero llega una **muestra de 4 imágenes** de distintas partes del curso; cuando la apruebas se dibujan las demás. | **Ver ilustraciones** |
| 6 | **Voz en español** | La narración de cada pantalla leída con la voz del kit del cliente, respetando su lista de pronunciación. Mientras trabaja verás «12 de 30 narraciones listas»; al terminar, el total y cuánto dura todo el audio. | **Escuchar narraciones** |
| 7 | **Boca del personaje** | El movimiento de la boca de Ana para cada narración, sincronizado con el audio. No necesitas revisarla aparte: la ves al escuchar las narraciones o en la vista previa. | — |
| 8 | **Subtítulos** | Los subtítulos de cada narración, frase por frase y sincronizados con el audio. Muestran el texto tal como está escrito, aunque la voz lo pronuncie distinto (por ejemplo, «LOTO» y no «lo-to»). Con la voz Eleven v4, cada subtítulo aparece justo cuando la voz empieza a decirlo, se corta en los puntos y las comas, y nunca separa un número de su unidad («25 kg»). Si el detalle de la etapa dice «repartidos por letras», esas narraciones se sincronizaron de forma aproximada. Los ves con el botón **CC** de la vista previa. | — |
| 10 | **Control de calidad** | La revisión de la IA de toda la cápsula, de 10 en 10 pantallas, que se suma a las observaciones automáticas. Al terminar, cuántas observaciones dejó la IA y cuántas las reglas. | **Revisión** (15.4) |

Las etapas 9 (versión en inglés) y 11 (paquete) llevan el chip **Aparte** y no frenan a las demás: el inglés se traduce y revisa en **Idiomas** (15.8) y el paquete se arma y valida en **Entrega** (16.1). Cada una tiene su botón, **Ir a Idiomas** o **Ir a Entrega**. Cuando generas la voz en inglés, las etapas de voz, boca y subtítulos se llaman **Voz en inglés**, **Boca del personaje en inglés** y **Subtítulos en inglés** mientras muestran ese trabajo; la voz en español no se pierde.

**Nivel máximo.** Si con el nivel máximo la IA se queda sin espacio para responder, la etapa se repite sola una vez con un poco menos de esfuerzo, en lugar de detenerse con «La respuesta se cortó por el límite de tokens».

**Sin recuadro de fondo.** Cuando una ilustración tiene el motivo sobre un fondo liso, ese fondo se vuelve transparente: la imagen se apoya directamente sobre el fondo de la pantalla, sea claro u oscuro, sin un recuadro blanco. Una escena que llena todo el cuadro se deja como está. Las ilustraciones hechas antes de este cambio se corrigen rehaciendo la muestra.

**La muestra de ilustraciones.** En la etapa 5 no se juzga cada imagen por separado sino la serie junta: ¿parecen dibujadas por la misma persona, con la misma luz y los colores del cliente? Arriba de las imágenes ves la dirección de arte que se usó y de dónde salió (guardada en el kit, propuesta desde su estilo o la base si el cliente no tiene kit).
- Debajo de cada imagen ves **con qué se dibujó**: el modelo y cuántas referencias del kit recibió. Si dice **Solo con texto, sin referencias**, esa imagen no copió el estilo de tus ejemplos y puede verse distinta al resto: sube referencias en el kit y rehaz la muestra.
- Debajo de los botones ves el **gasto previsto**: cuántas imágenes faltan, cuánto costarían aproximadamente y cuánto se lleva gastado este mes en imágenes contra el límite de **Ilustraciones** en Conexiones IA. Si lo previsto pasa lo que queda del límite, verás un aviso: la etapa se detendrá al llegar al límite y se continúa cuando lo subas.
- Si la serie se ve bien, pulsa **Aprobar la muestra y dibujar el resto**. Se dibujan las demás imágenes con la misma dirección y las de la muestra se conservan. Si la dirección era la propuesta desde el estilo, queda guardada en el kit del cliente.
- Si no, pulsa **Rehacer la muestra con indicaciones** y escribe qué cambiar (por ejemplo, «menos saturado, más luz»). Se dibuja otra muestra con tus indicaciones; solo se vuelve a pagar la muestra, nunca el lote.
- Cuando están todas, aparece **Revisión por imagen**: decide solo sobre las que no te convencen; las demás quedan como están.
  - **Rehacerla:** escribe en **Qué cambiar** lo que debe cambiar en esa imagen (hasta 300 caracteres, por ejemplo «que el operario use casco amarillo») y elige cuántas **variantes** quieres para elegir (de 1 a 4). Solo esa imagen se vuelve a pagar, una vez por cada variante. Cada imagen se puede rehacer hasta 5 veces.
  - **Cambiarla por una de la biblioteca:** elige una imagen que el cliente ya tenga (de este u otros cursos suyos). No cuesta.
  - **Elegir otra variante:** si la rehiciste con variantes, elige la que prefieras. No cuesta ni se vuelve a dibujar nada.
  - El **gasto previsto** se actualiza mientras eliges. Pulsa **Aplicar cambios**: la etapa vuelve a trabajar solo con esas imágenes y regresa a tu revisión.
- Cuando todas te convencen, la etapa se aprueba como las demás con **Aprobar y continuar**. Las imágenes entran en sus pantallas; una pantalla que ya editaste a mano no se toca, y la etapa te dice cuáles quedaron sin imagen nueva.

#### Cómo revisar cada resultado

- **Resumen:** comprueba que las ideas clave sean fieles al material y revisa el acta de temas omitidos antes de enviarla al cliente. El acta es una propuesta.
- **Estructura:** revisa que los objetivos tengan sentido y que haya suficientes actividades. Por ejemplo, con 30 pantallas y 40 % de actividades, habrá al menos 12 pantallas con actividad.
- **Guion:** cada pantalla muestra cuántas palabras tiene. El texto en pantalla debe tener **30 palabras como máximo** y la narración, **45 como máximo**. Si una pantalla se pasa, verás el aviso **«Supera el límite»** para que la acortes. No se rechaza: tú decides.

- **Pantallas:** mientras la etapa 4 trabaja, las pantallas aparecen solas en una rejilla a medida que quedan listas; las que faltan se ven como espacios en espera. Al terminar, pulsa **Ver pantallas** para verlas todas y cambia entre **Celular** y **Escritorio** para ver cómo quedan en cada uno. Debajo de cada pantalla está su número, su título y el diseño que eligió la IA (por ejemplo, «Lista» o «Clasificar»). En las pantallas con actividad, la miniatura dice lo que trae, por ejemplo «Clasificar: 2 grupos · 7 elementos». El reto final, el que pone la nota, lleva la marca **«Calificada»**; las demás actividades son de práctica y no califican. Las imágenes y la voz todavía no aparecen: se agregan en las etapas siguientes. Si el cliente no tiene kit, se usan los colores y diseños base y verás un aviso.

Las pantallas que la IA agregó por su cuenta (una transición o un ejemplo) llevan la marca **«Agregado por la IA»**. Las que salen del material muestran su página y archivo.

- **Voz:** pulsa **Escuchar narraciones**. Cada pantalla aparece con su número, su título, cuánto dura y la marca **«Lista»**. Debajo está el texto que lee el narrador y, si aplicó alguna regla de tu lista de pronunciación, verás «Pronunciación del diccionario: …». Pulsa el botón de reproducir para escucharla: si el kit del cliente tiene personaje, Ana aparece al lado y dice la narración moviendo la boca. Si una palabra suena mal, agrégala en **Glosario y pronunciación** del cliente y continúa la generación. Si una narración falla tres veces, la etapa se detiene con el motivo; al pulsar **Continuar**, solo se rehacen las que faltan.

#### Cancelar, continuar o generar de nuevo

- **Cancelar:** detiene la generación. **Lo terminado se conserva.** La etapa que estaba a medias queda «Cancelada».
- **Continuar:** retoma desde la etapa con error o cancelada, sin repetir las que ya terminaron. Si se cortó mientras se armaban las pantallas, las que ya estaban compuestas y no cambiaron se reutilizan; el detalle de la etapa dice cuántas («· 12 reutilizadas del intento anterior»), y solo se pagan las que faltan.
- **Generar de nuevo:** empieza una generación nueva.

Si una etapa falla (por ejemplo, porque el servicio de IA no respondió), verás el motivo en rojo y podrás pulsar **Continuar** más tarde.

Si la generación lleva más de 2 minutos **«En espera»** sin que ninguna etapa esté «Trabajando…», verás un aviso. Pulsa **Cancelar** y luego **Continuar**: sigue desde esa etapa sin repetir lo hecho ni volver a pagarlo. Si vuelve a quedarse en espera, avisa a Operación.

**Narraciones «Por regenerar».** Una narración queda «Por regenerar» cuando cambia algo que afecta cómo suena: corriges su texto en Revisión o cambias la pronunciación de una palabra que usa. Si solo corriges el título, sigue «Lista». Al pulsar **Escuchar narraciones** verás un aviso amarillo con cuántas están así, y cada una lleva la marca «Por regenerar» en lugar de «Lista». Mientras tanto se sigue escuchando el audio anterior.

Para actualizarlas, pulsa **Regenerar las desactualizadas (N)** en ese aviso. El botón lo ve el equipo (administración, diseño instruccional, diseño gráfico y producción), no el revisor del cliente. La generación retoma solo las etapas de voz, boca y subtítulos:

- Se vuelven a narrar únicamente las que de verdad cambiaron, con su boca y sus subtítulos. Las demás no se tocan ni se vuelven a pagar.
- Si una estaba marcada pero lo que dice la voz no cambió, vuelve a «Lista» sin costo.
- Si ya hay una generación en curso, espera a que termine. La regeneración automática es del español; la voz en inglés se pide en **Idiomas**, en la tarjeta **Voz en inglés** (15.8).

#### Costo de IA

Cada etapa muestra lo que costó, y el proyecto suma el total. Ese costo también aparece en la lista de proyectos. Si una generación se cancela, lo que ya se gastó se cuenta igual.

### 14.2 Personaje y voz

**Qué es.** Las narraciones de cada pantalla con el personaje hablando, y la opción de usar el audio del cliente.

**Por qué.** Puedes escuchar y corregir la voz por pantalla, y usar una grabación del cliente con la boca sincronizada.

**Cómo se usa.**

En el proyecto, el botón **Personaje y voz** muestra las narraciones en español con Ana al lado: al escuchar una, Ana la dice con la boca sincronizada. Cada narración muestra su estado (**Lista**, **Procesando…**, **Por regenerar** o **Error**).

Si el cliente mandó una grabación (por ejemplo, la voz del gerente), súbela antes en **Material del cliente** y espera a que se transcriba. Luego, en la tarjeta **Audio del cliente**:
1. Elige el **Audio** y la **Pantalla** donde va. Debajo ves lo que dice la grabación: será el texto de la narración.
2. Si tiene ruido de fondo, pulsa **Limpiar ruido**. Se crea una versión limpia y con volumen parejo; el original no se toca. Escucha **Antes · original** y **Después · limpio** y elige en **Versión a usar**.
3. Marca **El cliente autorizó usar esta grabación**. Sin esta casilla la grabación no se usa: la voz real de una persona solo va al curso con su autorización, y queda registrado quién la marcó y cuándo.
4. Pulsa **Usar con boca automática**. En unos segundos la narración queda **Grabación del cliente** · **Lista**, con la boca de Ana y los subtítulos calculados desde la grabación. Así se ve en la vista previa y en el paquete.

Si prefieres que la diga la voz del kit, pulsa **✦ Re-locutar con voz IA**: lo que dice la grabación pasa al texto de la narración y la voz de la IA lo dice de nuevo. **↶ Deshacer** vuelve al texto anterior.

Una grabación no se regenera con la voz de la IA, aunque regeneres las narraciones o corrijas su texto. Para cambiarla, usa otra grabación o re-locútala. El revisor del cliente escucha las narraciones pero no ve esta tarjeta.

**Clips hablados del personaje.** Si el kit tiene el personaje del cliente con su ficha aprobada, la tarjeta **Clips hablados del personaje** hace que esa persona diga la narración de una pantalla en video, por ejemplo en la bienvenida o el cierre:
1. Elige la **Pantalla del clip**. Solo aparecen las que tienen su narración lista. Debajo ves la duración, el modelo y lo que costará: depende del nivel de calidad del cliente y se cobra por segundo, así que conviene que dure de 10 a 30 s.
2. Si el clip pasa de 30 s, marca **Confirmo el costo** para poder pedirlo.
3. Pulsa **✦ Hacer el clip hablado**. Tarda unos minutos y puedes seguir trabajando: el clip aparece como **Haciéndose** y luego como **Listo**, con el video para verlo.

**Todas las pantallas de una vez.** Con el personaje del cliente en video, cada pantalla narrada necesita su clip. La tarjeta muestra qué pantallas con la narración lista todavía no lo tienen y el botón **✦ Hacer los clips de todas las pantallas**, con cuántos son y su costo total. Al pulsarlo te pregunta si estás seguro y repite el costo; confirma con **Sí, hacer N clips** o vuelve con **Cancelar**. Los clips se hacen en paralelo y aparecen como **Haciéndose** y luego **Listo**. Un clip que falló vuelve a la lista de pendientes.

**Desde la generación.** Con el personaje del cliente en video, no hace falta venir a esta tarjeta: cuando la generación llega a la revisión de **Voz en español**, una nota dice cuántos clips se harán y cuánto costarán, y el botón dice **Aprobar y hacer N clips**. Al aprobar, la generación avisa que se están haciendo, con un enlace a **Personaje y voz** para seguir su avance. Además, la lista de etapas muestra el paso **Personaje hablado** justo después de **Voz en español**: dice cuántas pantallas ya tienen su clip, cuántos se están haciendo, cuántos hay que volver a generar porque cambió el texto o la voz, cuántos fallaron y lo que costarían los que faltan. Su botón **Ver los clips** lleva a esta tarjeta. Si todavía no quieres pagar los clips, cambia el kit a **Narrador animado** antes de aprobar la voz; podrás pedirlos después desde aquí.

El clip queda en su pantalla como el personaje: habla con la narración. Cuando el alumno llega a la pantalla, la narración arranca sola y el personaje se mueve con ella; **Pausar narración** detiene a los dos y **Escuchar narración** los retoma. El personaje no tiene botón propio y los subtítulos son los de la narración (botón **CC**). Si el navegador o la plataforma del cliente no dejan que el sonido arranque solo, el alumno pulsa **Escuchar narración**. La pantalla no muestra el narrador dibujado del kit: el clip es el personaje de esa pantalla y ocupa su lugar principal. Con el personaje del cliente en video, el clip ocupa toda la pantalla y el contenido va encima, en la zona elegida en el kit. Si el modelo principal falla, el clip sale con el de respaldo y la tarjeta lo dice. Sin la ficha aprobada, la tarjeta explica qué falta.

**Cuando cambia el texto o la voz.** El clip se hace con la voz de la pantalla, así que si después cambias lo que dice el personaje o generas su voz de nuevo, el clip ya no coincide. La tarjeta lo avisa arriba, pantalla por pantalla, y el clip dice **Desactualizado**:
- «Cambió el texto que dice el personaje en p03»: primero genera la voz de esa pantalla y después vuelve a hacer su clip.
- «La voz de p03 se generó de nuevo»: vuelve a hacer su clip. La pantalla aparece otra vez entre las que faltan, con su costo, así que también entra en **✦ Hacer los clips de todas las pantallas**.

El clip no se rehace solo, porque cada uno se cobra: lo decides tú. Mientras tanto la pantalla sigue mostrando el clip anterior.

## 15. Revisar y ajustar

### 15.1 Vista previa

**Qué es.** La cápsula tal como la verá el participante, con su glosario, ayuda y panel de accesibilidad si están encendidos.

**Por qué.** Lo que ves es exactamente lo que irá en el paquete, porque usa el mismo reproductor.

**Cómo se usa.**

Cuando la generación ya armó las pantallas, el proyecto muestra el botón **Vista previa**. Ahí recorres la cápsula tal como la verá cada participante en la plataforma del cliente. Lo que ves es exactamente lo que irá en el paquete.

- **Celular, Tableta o Escritorio:** cambia el marco para ver cómo se acomoda la cápsula en cada pantalla.
- **Participante:** recorres la cápsula desde el inicio, con las mismas reglas que tendrá el alumno. Si una pantalla tiene una actividad obligatoria, el botón **Siguiente** se apaga y dice «Completa la actividad para continuar». Tampoco puedes saltarla desde el **Temario**. La actividad está a la vista desde que se abre la pantalla: no espera a que termine la narración.
- **Revisión:** puedes ir directo a cualquier pantalla con «Ir a la pantalla» y ver su código (p. ej. p10), para revisar sin hacer todo el recorrido.
- **Reiniciar:** vuelve a empezar como si fueras un participante nuevo.
- **✎ Editar esta pantalla:** abre el editor en la pantalla que estás viendo.
- **Seguimiento simulado:** a la derecha ves lo que la plataforma del cliente recibiría: avance, nota del reto final, puntos y estado (Incompleto, Completado, Aprobado o No aprobado). Es solo una simulación y no se guarda.

Todas las actividades se juegan de verdad: memoria, clasificar, ordenar pasos, tarjetas, preguntas con tiempo y vidas, exploración de una imagen, verdadero o falso y decisiones con consecuencias. Todo se hace con botones, así que funciona con el dedo, el ratón o el teclado.

Ten en cuenta:
- La vista previa usa el patrón de navegación del curso (LOTO, Historias); se cambia en **Navegación** (15.6).
- Las imágenes y el video sin archivo aparecen como un recuadro con su descripción. El personaje del kit sí aparece, con los colores del cliente.
- La narración empieza sola al llegar a cada pantalla, y Ana habla con la boca sincronizada y parpadea. **Pausar narración** la detiene, y desde ahí no vuelve a sonar sola hasta que pulses **Escuchar narración**. Al abrir el curso, el navegador puede bloquear el sonido hasta que toques algo: toca cualquier parte de la pantalla y empieza.
- El botón **CC** de la barra superior activa los subtítulos. Mientras suena la narración ves la frase que Ana está diciendo; en pausa, el texto completo. Si lo dejas activado, la próxima vez que abras la vista previa en ese navegador seguirá activado.
- Si la cápsula está configurada para que **Siguiente** se habilite al terminar la narración, el botón espera a que termine el audio y explica «Escucha la narración para continuar».

**Clasificar de a uno.** Los elementos salen uno por uno, en grande: arrastra la carta a su grupo o toca el grupo. Si te equivocas, toca la ficha para devolverla. Después de **Comprobar**, toca cada ficha para leer por qué estaba bien o mal.

**Arrastrar y soltar.** En **clasificar** y **ordenar**, cada elemento tiene un asa ⠿: con el dedo o un lápiz se arrastra desde ahí; con el ratón, desde cualquier parte. **Escape** cancela el arrastre y un toque corto no arrastra. Los botones siguen ahí para quien usa teclado o lector de pantalla.

### 15.2 Revisar y aprobar las pantallas

**Qué es.** La revisión pantalla por pantalla, con sus observaciones y su aprobación.

**Por qué.** Nada llega al cliente sin que una persona lo apruebe.

**Cómo se usa.**

Cuando la generación ya armó las pantallas, el proyecto muestra el botón **Revisión**. Ahí el equipo revisa cada pantalla, corrige lo que haga falta y la aprueba. Arriba ves cuántas pantallas están aprobadas (por ejemplo, 27 / 30) y cuántas tienen observaciones.

**La lista de pantallas (izquierda).** Cada pantalla muestra su número, su título y su estado: «Propuesta de la IA», «Borrador» o «Aprobada». Si tiene observaciones, lo indica (por ejemplo, «1 obs.»). Puedes filtrar:
- **Todas:** las 30 pantallas.
- **Revisar:** solo las que tienen observaciones pendientes.
- **Actividades:** solo las pantallas con una actividad.

**La pantalla (centro).** Se ve tal como la verá el participante. Usa **Anterior** y **Siguiente** para pasar de una a otra. Debajo está la tarjeta **Textos**:
1. Corrige el **Título en pantalla** o la **Narración**.
2. Pulsa **Guardar cambios**.

Si la pantalla ya estaba aprobada, al guardar vuelve a «Borrador» para que alguien la apruebe de nuevo. Así nada cambia sin una nueva revisión. Si otra persona guardó un cambio en el curso justo antes que tú, verás un aviso y la pantalla se actualiza con lo último. Revisa y vuelve a guardar.

**Ajustar con IA (derecha).** Pide a la IA que mejore la pantalla que estás viendo:
- **Más visual:** menos párrafo y más imagen, ícono o dato grande.
- **Menos texto:** acorta lo que se lee sin perder la idea.
- **Convertir en actividad:** cambia la explicación por una actividad, por ejemplo «¿Mito o realidad?».
- **Ver 3 variantes:** la misma idea en tres composiciones distintas.
- **Pedido libre:** escribe lo que quieres (por ejemplo, «que lo diga con un ejemplo de la planta») y pulsa **Enviar**.
- **Otra ilustración** aparece desactivada: una imagen sola se rehace en la revisión de la etapa **Ilustraciones** (14.1), con **Revisión por imagen**. Después de generar, cambia la imagen en el Editor (15.3) con la biblioteca del kit o una imagen propia.

En unos segundos aparece una franja naranja sobre la pantalla con lo que propone la IA. La pantalla no cambia hasta que decidas:
- **Aplicar:** la pantalla cambia y vuelve a «Borrador». Junto al aviso aparece **Deshacer**, que la deja como estaba.

**Tus retoques se conservan.** La IA solo cambia el contenido. Si en el editor moviste, agrandaste o cambiaste de color un elemento, o agregaste un botón, eso se mantiene al aplicar una propuesta, al usar **Deshacer** y al **Generar de nuevo** el curso. Mover un elemento mientras hay una propuesta pendiente no la deja vencida. La única excepción: si la propuesta cambia el diseño de la pantalla (por ejemplo, una variante con otra composición), el tamaño, el color y la posición vuelven a como los dibuja el kit, y los elementos que agregaste se quedan. La franja te lo avisa antes de aplicar.
- **Descartar:** la propuesta desaparece sin cambiar nada.
- Con **Ver 3 variantes**, pulsa cada variante para verla en la pantalla y luego **Aplicar esta variante**.

Si la pantalla cambió después de pedir la propuesta (por ejemplo, alguien corrigió el título), la franja lo avisa y ofrece **Recalcular propuesta** para pedirla de nuevo sobre lo último. Lo que cambia la IA queda marcado como propuesto por la IA hasta que lo revises. La IA no cambia la narración: esa se corrige a mano en **Textos**. Lo usan los mismos que corrigen textos; el revisor del cliente no lo ve.

**Control de calidad, origen y aprobación (derecha).**
- **Control de calidad:** las observaciones de la pantalla. Unas son avisos (por ejemplo, demasiadas palabras en pantalla o una narración muy larga). Otras **bloquean la entrega**, como una imagen sin descripción para personas con discapacidad visual. La aplicación revisa esto sola cada vez que se guarda un cambio, y la IA puede sumar las suyas (ver 15.4).
- **Origen:** de dónde sale el contenido. Puede venir del material del cliente, con su página (por ejemplo, «Manual p. 12»), puede haberlo redactado la IA a partir del objetivo, o puede haberlo escrito el equipo.
- **Aprobar pantalla:** la marca como aprobada. No se puede aprobar mientras tenga una observación que bloquea la entrega.

**Aprobar todas las que no tienen observaciones.** Este botón, al pie de la lista, aprueba de una vez todas las pantallas sin observaciones pendientes. Las que tienen observaciones quedan pendientes para revisarlas una por una.

Solo Administración y Diseño instruccional aprueban. Diseño gráfico y Producción pueden corregir textos. Revisión del cliente puede mirar las pantallas y comentarlas (15.9), pero no cambiarlas.

**Regeneración automática al corregir la narración.** Si corriges la narración de una pantalla que ya tiene voz, al guardar se rehacen solas su voz, la boca del personaje y sus subtítulos en español. Las demás pantallas no se tocan. Debajo de **Textos** aparece la tarjeta **Regeneración** con tres marcas: **Voz ES**, **Boca** y **Subtítulos ES**.
- **Regenerando…:** se está haciendo. Suele tardar unos segundos.
- **Lista** (verde): ya está. La pantalla muestra la versión nueva.
- **En espera** (amarillo): hay una generación en curso en el proyecto. La regeneración empieza sola cuando termine.
- **Error** (rojo): no se pudo hacer la voz. Corrige el texto y guarda de nuevo, o regenérala desde **Producción**.

Puedes guardar varias veces seguidas sin preocuparte: solo se hace una regeneración, un segundo después del último guardado, y solo se paga esa. Si solo cambias el título, no se regenera nada. La regeneración automática es del español; la voz en inglés se pide en **Idiomas**, en la tarjeta **Voz en inglés** (15.8).

### 15.3 Editor

**Qué es.** Edición directa sobre la pantalla: textos, elementos, capas, estados y disparadores.

**Por qué.** Para retoques finos sin volver a generar.

**Cómo se usa.**

En Revisión, el botón **✎ Editar pantalla** abre el editor en la pantalla que estás mirando, y el **✎** junto a cada pantalla de la lista la abre sin elegirla antes. Arriba ves **← Revisión** para volver, el número, el título y el estado de la pantalla. Al centro está la pantalla tal como la verá el participante, y abajo, la tira con todas las pantallas para saltar a otra.

Para corregir un texto (el título, el subtítulo, un párrafo, un dato o un punto de una lista):
1. Haz **doble clic** sobre él. Con teclado, llega con **Tab** y pulsa **Enter** o **F2**.
2. Escribe. Arriba de la pantalla verás «Escribiendo… Enter para terminar · Esc para cancelar».
3. Pulsa **Enter** para guardar, o haz clic fuera del texto. Pulsa **Esc** si quieres dejarlo como estaba.

Cada texto guardado vuelve la pantalla a **Borrador**; si estaba aprobada, apruébala de nuevo en Revisión. Un texto no puede quedar vacío: si lo borras todo, vuelve el que tenía. Si otra persona guardó un cambio mientras escribías, el editor carga lo último y te pide escribir tu cambio de nuevo.

**Cambiar tamaño, color, alineación y animación.** Haz un clic en un elemento para elegirlo (con teclado, llega con **Tab** y pulsa **Espacio**). Queda marcado en naranja, y arriba aparece una barra con sus opciones:
- **A−** y **A+**: lo achican o agrandan un 10 % cada vez.
- **Colores**: solo los del kit del cliente (Primario, Secundario, Acento, Texto, Blanco y Alerta), para cuidar la marca.
- **Izq.**, **Centro** y **Der.**: alinean el texto.
- **Animación**: cambia cómo entra el elemento (Auto, Ninguna, Aparecer, Deslizar, Zoom o Rebotar).
- **Restablecer**: lo deja como lo armó la aplicación.

A la derecha, el panel **Propiedades** tiene las mismas opciones, un deslizador de tamaño y **▶ Ver animación** para ver la entrada de nuevo. Pulsa **Esc** para soltar el elemento. Los textos cambian todo; las imágenes y el personaje, el tamaño y la animación. Cada cambio se guarda al momento y vuelve la pantalla a **Borrador**. Se ve igual en la vista previa y en el paquete. «Auto» entra sin movimiento; si el elemento no tiene tiempo, entra escalonado, uno cada 0,3 s.

**Mover elementos (modo Libre).** Arriba a la derecha está el selector **Automático / Libre**. En **Automático** (el modo con que abre el editor), la disposición acomoda los elementos sola. En **Libre** puedes:
- **Arrastrar** un texto, una imagen o el personaje adonde quieras. Se guarda al soltar.
- **Elegir** el elemento y moverlo con las **flechas** del teclado, de a 0,5 % del ancho por pulsación. Se guarda un segundo después de la última flecha.

La posición se guarda en proporción al ancho de la pantalla, así que se ve en el mismo lugar en un celular, una tableta o una computadora. En **Propiedades** ves la posición y el botón **Volver a su lugar**, que deshace solo el movimiento sin tocar el tamaño ni el color. Las actividades no se mueven.

**Cambiar el diseño.** A la izquierda del lienzo está el panel **Diseños** (en el celular, debajo). Muestra la misma pantalla en cuatro composiciones: **Idea + ilustración**, **Personaje habla**, **Dato grande** y **Tarjetas con íconos**. La actual dice «· actual». Al elegir otra, la pantalla cambia de composición con el mismo contenido; **↶ Deshacer** (o Ctrl+Z) la deja como estaba, con sus retoques. Al cambiar de diseño, el tamaño, el color y la posición que retocaste vuelven a como los dibuja el kit; los elementos que agregaste se quedan. En **Propiedades**, sin un elemento elegido, ves el diseño de la pantalla y el botón **Cambiar**. Las pantallas con una actividad o un video no cambian de diseño aquí: usa «✦ Convertir en actividad» o «✦ Ver 3 variantes» en Revisión.

**Deshacer, rehacer y guardado.** Todo lo que cambias se guarda solo: arriba, junto al título, ves «Guardando…» y luego «✓ Guardado», y al recargar la página los cambios siguen ahí. **↶ Deshacer** (o Ctrl+Z) vuelve atrás un cambio, y puedes pulsarlo muchas veces seguidas (hasta 60 cambios). **↷** (o Ctrl+Shift+Z, o Ctrl+Y) lo rehace. Lo deshecho se ve al instante y se guarda un segundo después de la última pulsación. Si el cambio era de otra pantalla, el editor te lleva a ella. Mientras escribes en un texto, Ctrl+Z deshace lo que escribes, no el historial. El historial es de esta sesión: al recargar empieza vacío; para volver a una versión anterior del curso usa el historial de versiones. Si otra persona guardó cambios mientras tanto, el editor carga la última versión, te avisa y el historial se vacía.

**Línea de tiempo.** Debajo del lienzo está la línea de tiempo de la pantalla. Arriba va la regla en segundos; debajo, lo que dice Ana palabra por palabra, los subtítulos, la boca (si la pantalla tiene personaje) y una barra por cada elemento, que va desde que aparece hasta que sale. La línea vertical (la aguja) marca el segundo que muestra el lienzo: haz clic en la regla o en una palabra para llevarla ahí, y el lienzo muestra solo lo que se ve en ese momento, con la boca y el subtítulo de ese segundo.
- **Cuándo aparece:** arrastra la barra (o su borde izquierdo). Si la sueltas cerca de una palabra, se pega a ella y el elemento aparece cuando Ana la dice; si no, va a décimas de segundo. Mantén **Alt** para que no se pegue. Con la barra elegida, las flechas la mueven 0,1 s (con Shift, 1 s).
- **Cuándo sale:** arrastra el borde derecho. Si la llevas más allá del final, la pantalla dura hasta ahí.
- **Gesto del personaje.** Elige a Ana y, en **Propiedades**, usa **Gesto** para escoger qué hace en esa pantalla (por ejemplo **Saludar** o **Señalar a la derecha**). **Según la pose** deja el gesto que propuso el generador. En el lienzo Ana queda quieta en ese gesto; en la vista previa y en el paquete pasa a él con movimiento.
- En **Propiedades** también puedes escribir **Aparece** y **Sale** en segundos, o elegir en «Que aparezca cuando Ana dice…» la palabra exacta.
- **▶ Reproducir** (o la barra espaciadora) reproduce la pantalla con la voz; **❚❚ Pausa** la detiene, y **■** vuelve al inicio y muestra todo para seguir editando. El reloj dice dónde estás y cuánto dura la pantalla.
- Con **−**, **Ajustar** y **+** cambias el zoom. La marca «Termina la voz → se habilita Siguiente» muestra cuándo el participante puede avanzar. **Ocultar** pliega la línea de tiempo.
- **Animación desde la generación.** Al terminar la voz, cada pantalla narrada ya llega animada: cada elemento aparece cuando Ana lo nombra y la pantalla entra con una transición. El título, las imágenes y el personaje están desde el inicio, el primer texto no tarda más de 3 segundos y nada aparece en el último cuarto de la narración. Las pantallas con actividad o video se ven completas desde que se abren. Si ya habías puesto tiempos o entradas en una pantalla, se respetan. Puedes cambiarla como cualquier tiempo, o pedir **✦ Animar con intención** para que la IA la afine.
- **✦ Sincronizar con la voz** propone que cada elemento aparezca cuando Ana lo nombra: el título y el personaje entran al inicio, y los demás se pegan a la primera palabra suya que Ana dice. Lo que Ana no nombra conserva su tiempo. La propuesta aparece en una franja y las barras muestran dónde quedarían; **Aplicar** la guarda y **Descartar** la quita sin guardar. Si no te convence, **↶ Deshacer** (o Ctrl+Z) la deshace entera.
- **✦ Animar con intención** le pide a la IA que piense el movimiento de la pantalla: qué entra primero, con qué palabra de Ana aparece cada elemento, cuál se resalta cuando Ana lo nombra (como mucho tres) y cómo entra la pantalla (fundido, deslizar o zoom). Necesita la voz de la pantalla ya generada. Mientras la IA trabaja el botón dice «Animando…»; luego la propuesta aparece en una franja con cada elemento y su motivo, las barras muestran dónde quedarían y una ★ marca cuándo se resalta cada uno. **Aplicar** la guarda sin tocar el tamaño, el color ni la posición, y **Descartar** la quita. Ctrl+Z vuelve los tiempos de antes. El elemento resaltado se ve con un aro del color de acento durante un instante; con «reducir movimiento» el aro aparece quieto. Cada pedido tiene un costo de IA, que se ve en Rentabilidad.
- **✦ Gestos según la narración** le pide a la IA los gestos de Ana para la pantalla: con qué palabra empieza cada gesto, qué elemento señala cuando la voz lo nombra y cuándo advierte un riesgo. Necesita a Ana en la pantalla y su voz ya generada. La propuesta aparece en la pista **Gestos de Ana**, con línea punteada, y en una franja con cada gesto y su motivo; **Aplicar** la guarda y **Descartar** la quita. Después puedes ajustarla en la misma pista: arrastra un gesto para cambiar cuándo empieza (se pega a la palabra más cercana; con Alt queda donde lo sueltes), muévelo con las flechas (de a 0,1 s; con Mayús, de a 1 s), quítalo con Supr, o haz clic en él para cambiarlo por otro gesto. **+** agrega un gesto donde está la aguja. Cuando Ana señala un elemento, el lado lo elige el curso según dónde quedó ese elemento en la pantalla del alumno, así que en el celular y en la computadora siempre apunta hacia él. Ctrl+Z deshace cada cambio. Cada pedido tiene un costo de IA, que se ve en Rentabilidad.
- **Si cambias la narración**, los elementos pegados a una palabra la siguen aunque se mueva, y cuando se regenera la voz aparecen justo cuando Ana la dice. Si borraste esa palabra, el elemento se queda en su segundo y su barra muestra **⚠ revisar tiempo**; la misma observación aparece en Revisión. Desaparece cuando mueves ese elemento o lo vuelves a pegar a una palabra.
Cada cambio se guarda solo y se puede deshacer. La vista previa y el paquete muestran los elementos en los mismos segundos.

**Agregar elementos.** El panel de la izquierda tiene tres pestañas: **Diseños**, **Agregar** y **Capas**. En **Agregar** eliges qué poner en la pantalla: título, texto, dato, botón, imagen, insignia, forma o personaje. El elemento aparece ya elegido y el editor pasa a **Libre**, así que lo arrastras de inmediato adonde quieras. Su texto se escribe con doble clic, como cualquier otro. En **Propiedades**, el botón tiene «Al hacer clic»: **Siguiente pantalla** o **Nada**; la imagen se elige entre las del curso y lleva su texto alternativo para quien no la ve. En la vista previa y en el paquete, el botón «Siguiente» lleva a la pantalla que sigue.

**Lo que ves es lo que se entrega.** El editor, Revisión y las miniaturas de Diseños muestran la pantalla como sale en el paquete: la ilustración, la escena, el personaje y los textos en el mismo lugar. En una ventana más ancha o más alta el curso se estira para llenarla, así que los márgenes pueden variar un poco. En modo **Libre** la pantalla pasa a 16:9, que es como se verá cuando muevas algo.

**Dar movimiento a una ilustración.** Debajo del lienzo, en **Movimiento de la ilustración**, la IA de Google anima la imagen de la pantalla: el vapor, las luces, las hojas. Se repite sin sonido mientras el alumno está en la pantalla.

1. Pulsa **✦ Dar movimiento**. El botón muestra cuánto cuesta.
2. Si quieres, escribe qué debe moverse. Si lo dejas vacío, se mueve lo que se movería en la realidad.
3. Pulsa **Generar por US$ …**. Tarda unos minutos; puedes seguir trabajando en otra pantalla.
4. Míralo ahí mismo y en la **Vista previa**. Si no te gusta, usa **Quitar movimiento** o **Hacer otro movimiento**, que se cobra otra vez.

La imagen se mueve también en el lienzo, y el alumno puede pausarla.

**Si se queda quieta**, el equipo tiene apagadas las animaciones: un aviso lo dice en el editor y en la vista previa. Pulsa **▶** sobre la imagen para verla moverse, o enciende **Mostrar animaciones en Windows** en Configuración › Accesibilidad y recarga la página. A un alumno con las animaciones apagadas le pasa lo mismo: ve la imagen fija con el botón ▶.

Si reemplazas la imagen, su movimiento deja de usarse; con Deshacer vuelve. Los videos exportados usan la imagen fija. No se ofrece en la imagen que hace de escena de una exploración, porque ahí van los puntos.

**Imágenes propias y biblioteca del kit.** La pestaña **Imágenes** del panel izquierdo tiene tres partes. La **biblioteca del kit** trae 6 ilustraciones (candado, señal de alerta, tablero eléctrico, planta industrial, trofeo y casco) que se ven con los colores de la marca del cliente; un clic la agrega a la pantalla. **Subir imagen propia** acepta PNG, JPEG o WebP de hasta 20 MB y SVG de hasta 2 MB. Debajo, **Imágenes del proyecto** muestra las que ya subiste, para usarlas otra vez. También puedes **arrastrar una imagen desde el escritorio y soltarla sobre la pantalla**: mientras sube verás «Subiendo…», y queda centrada en el punto donde la soltaste, elegida y en modo **Libre**; si el archivo no es una imagen aceptada, la herramienta te dice por qué. Soltar siempre agrega una imagen nueva. Para cambiar una imagen por otra, incluida una ilustración que hizo la IA, elígela y pulsa **Reemplazar imagen** en Propiedades: la pestaña Imágenes te pide la nueva; elige una de **Imágenes del proyecto** o pulsa **Subir imagen nueva**. Queda en el mismo lugar y del mismo tamaño; revisa su texto alternativo. **Cancelar** sale sin cambiar nada y **↶ Deshacer** devuelve la anterior. El texto alternativo de una imagen subida empieza con el nombre del archivo y Propiedades te pide **revisarlo** hasta que lo cambies; si la imagen es solo de adorno, marca **Decorativa** y el lector de pantalla la omite. **↶ Deshacer** quita la imagen de la pantalla, pero sigue en las imágenes del proyecto.

**Capas, ocultar y eliminar.** En **Capas** ves todos los elementos de la pantalla, los del contenido y los que agregaste («· agregado»). Clic en un nombre lo elige; el ojo lo oculta o lo muestra. En el editor lo oculto se ve tenue y con borde punteado para que puedas elegirlo otra vez; en la vista previa y en el paquete no aparece. También puedes usar **Ocultar** y **Mostrar** en la barra o en Propiedades. **Eliminar** (o la tecla Supr) solo está para lo que agregaste: lo que puso la IA no se borra, se oculta.

**Disparadores (avanzado).** Sirven para que algo pase solo en un momento de la pantalla, por ejemplo que un botón oculto aparezca a los 3 segundos. Sin ningún elemento elegido, abre **Avanzado: disparadores** en **Propiedades** y pulsa **+ Nuevo disparador**. Cada disparador tiene:
- **Cuando:** «A los N s» (escribe el segundo, de 0 a 600) o «Termina la voz». Si la pantalla no tiene voz, «al terminar la voz» ocurre apenas se entra.
- **Hacer:** **Mostrar** un elemento (aunque esté oculto en Capas o tenga otra entrada), **Ocultar** un elemento (aunque tenga otra salida) o **Ir a otra pantalla**.
- El **elemento** o la **pantalla**, según lo que elegiste, y **Quitar** para borrarlo.

El disparador nuevo propone «a los 3 s → mostrar» el primer elemento oculto. Se guarda solo un segundo después del último cambio; si algo no está bien (por ejemplo, 700 segundos), la fila lo marca en rojo y no se guarda hasta que lo corrijas. Puedes tener hasta 10 por pantalla. Los disparadores por tiempo se marcan con **◆** en la regla de la línea de tiempo.

En el editor quieto ves todos los elementos; con **▶ Reproducir** los disparadores actúan como en la cápsula, y un «ir a» no te saca del editor: aparece el aviso «◆ Aquí la cápsula iría a la pantalla N». En la vista previa y en el paquete funcionan igual. «Ir a» respeta la regla de avance de Navegación: si la regla no deja ir a esa pantalla, no salta y muestra el motivo. Al volver a la pantalla, todo empieza de nuevo. Si quitas un elemento agregado, se borran los disparadores que lo usaban. La IA no cambia los disparadores al regenerar la pantalla.

**Editar la actividad.** En una pantalla con quiz, verdadero o falso, decisión con consecuencias, diálogo con el personaje, ordenar pasos o tarjetas, pulsa **Editar la actividad** en la barra de arriba. Debajo de la pantalla se abre el formulario **Actividad** (también aparece en Revisión, debajo de **Textos**):
- **Ordenar pasos:** escribe los pasos en su orden correcto (de 3 a 8) y acomódalos con **↑** y **↓**. El participante los ve mezclados y los arrastra a su lugar: con el ratón, desde cualquier parte de la fila; con el dedo, desde los puntos de la izquierda. También puede usar las flechas.
- **Tarjetas:** el **Frente** y el **Reverso** de cada una (de 2 a 8). Las tarjetas se voltean con un clic: no se arrastran. Si la pantalla pide ordenar, pulsa **Cambiar por ordenar pasos**, revisa el orden y guarda; la pantalla queda con el título, el personaje y la actividad.
- **Quiz** (también la evaluación con nota): por cada pregunta, el **Enunciado**, las opciones (marca la correcta con el círculo; con **Varias respuestas correctas** puedes marcar más de una), la **Retroalimentación al acertar** y **al fallar**. Puedes agregar o quitar opciones (de 2 a 6) y preguntas (de 3 a 15).
- **Verdadero o falso:** cada **Afirmación**, si es **Verdadera** o **Falsa**, y su **Retroalimentación**; de 4 a 12 afirmaciones.
- **Decisión:** cada **Situación**, lo que elige el participante, su **Consecuencia** y el **Puntaje** (0 a 100). Si la pantalla tiene un personaje (como Ana), aparece **Convertir en diálogo**: la decisión pasa a ser una conversación con él. Cada situación queda como lo que dice el personaje y cada consecuencia, como su reacción. Guarda para aplicarlo o pulsa **Descartar cambios** para volver a la decisión.
- **Diálogo con el personaje:** por cada **Turno**, **Lo que dice** el personaje y su **Gesto al decirlo**. Por cada respuesta, **Lo que responde el participante**, **Cómo reacciona** el personaje, el **Gesto de la reacción** y el **Puntaje** (0 a 100). Con el gesto en **Automático**, el personaje asiente si la respuesta vale 70 o más y niega si vale menos.
- **Sopa de letras:** cada **Palabra** (una sola, de 3 a 12 letras, sin espacios ni números) y su **Pista (opcional)**; de 3 a 8 palabras. Con pista, el participante ve la pista y busca la palabra.

**Cambiar por una sopa de letras.** Una actividad de práctica (no la evaluación con nota) se puede cambiar por una sopa de letras: pulsa **Cambiar por una sopa de letras**, revisa la **Instrucción**, escribe las palabras y guarda. Si no te convence, **Descartar cambios** vuelve a la actividad anterior. La IA no propone sopas de letras: las escribe el equipo. En la sopa, el participante toca la primera letra de una palabra y luego la última (también con el teclado: flechas y Enter). Cada palabra encontrada se marca con ✓; con **Terminar y ver las que faltan** ve las que le faltaron. Es práctica: no pone nota.

**Cómo lo vive el participante.** El personaje le habla en una burbuja y el participante elige qué responderle. Su respuesta aparece como «Tú» y el personaje reacciona: la reacción se marca como buena o floja, con texto y con su gesto. Al terminar ve el resultado (el promedio de sus respuestas): si le fue bien, el personaje celebra; si no, se encoge de hombros, y puede intentarlo de nuevo. Funciona con el dedo, el ratón y el teclado, y con un lector de pantalla.

Pulsa **Guardar la actividad**. Si falta un texto o una pregunta no tiene respuesta correcta, verás qué falta y no se guarda. Al guardar, la pantalla vuelve a **Borrador** para que alguien la revise y apruebe, y el cambio queda registrado. **Descartar cambios** vuelve a lo guardado. Las demás actividades (memoria, clasificar y exploración) se cambian todavía en Revisión con **Ajustar con IA**. La narración se cambia en Revisión.

**El revisor del cliente** no entra al editor, pero puede corregir la evaluación en Revisión si su cliente lo permite: en el detalle del cliente, marca **Su revisor puede editar la evaluación y las actividades** y pulsa **Guardar**.

### 15.4 Control de calidad con IA

**Qué es.** Observaciones automáticas por reglas y por IA: textos largos, contraste, coherencia y errores.

**Por qué.** Encuentra lo que se escapa a una revisión cansada, antes que el cliente.

**Cómo se usa.**

En **Revisión**, la tarjeta **Control de calidad** junta dos tipos de observaciones:

- **Las automáticas (reglas).** La aplicación las calcula sola al guardar: demasiado texto, un texto que no cabe en su espacio (en español o en inglés), una imagen sin descripción (en español bloquea la entrega; en inglés avisa), una narración con voz sin subtítulos, una actividad sin objetivo o sin retroalimentación, y un objetivo sin actividad. Desaparecen cuando corriges el curso, por eso no se descartan.
- **Las de la IA.** Llevan el chip **IA**. Revisan ortografía, coherencia, tono, exactitud frente al material del cliente, faltantes y accesibilidad, y muchas traen una **Sugerencia** de cómo resolverlas. Nunca bloquean la aprobación: decides tú.

Cada observación muestra su gravedad (**Bloquea la entrega**, **Aviso** o **Información**) y su categoría (por ejemplo, **Accesibilidad** o **Exactitud**).

**✦ Revisar con IA.** Pide a la IA que revise toda la cápsula. Una barra muestra el avance por lotes («Lote 1 de 3 revisado») y, al terminar, el aviso **Revisión terminada** con cuántas dejó la IA y cuántas las reglas. Cada revisión nueva reemplaza las observaciones de la IA que seguían abiertas. La generación también la hace sola en su etapa 10. Si ya hay una revisión en curso en el proyecto, espera a que termine.

**Título y actividad.** Si el título pide una actividad y la pantalla tiene otra (por ejemplo, «Ordena los pasos» con una sopa de letras, porque cambiaste la actividad), aparece un aviso de **Coherencia**: cambia el título para que diga qué hay que hacer.

**Ir a corregir.** Cada observación lleva al lugar donde se arregla: al editor, con la pantalla abierta y el elemento ya elegido; a **Idiomas**, si es del inglés; o a **Alineación**, si una actividad no tiene objetivo.

**Descartar.** Si una observación de la IA no aplica, pulsa **Descartar**: desaparece y no vuelve a aparecer en la próxima revisión (si la IA la dice con otras palabras, sí puede volver). El filtro **Revisar** de la lista se actualiza.

**Del curso.** Debajo de las de la pantalla, la sección **Del curso** reúne lo que no es de una pantalla en particular: un objetivo que ninguna actividad practica o un kit de marca con poco contraste (el reproductor ya oscurece el color cuando lo usa como texto, pero conviene revisar la paleta).

La IA deja como mucho 120 observaciones por revisión. Si llega a ese tope, la tarjeta lo avisa: resuelve o descarta esas y vuelve a pedir la revisión. Piden la revisión y descartan Administración, Diseño instruccional, Diseño gráfico y Producción; el revisor del cliente ve las observaciones, sin los botones.

### 15.5 Alineación pedagógica

**Qué es.** La matriz que muestra si cada objetivo se presenta, se practica y se evalúa a su nivel de Bloom.

**Por qué.** Garantiza que la cápsula enseñe lo que promete, no solo que se vea bien.

**Cómo se usa.**

En el proyecto, el botón **Alineación** abre la vista **Alineación pedagógica**. Cada objetivo necesita al menos una pantalla que lo **presente**, una que lo **practique** y una que lo **evalúe**, al nivel de Bloom del objetivo (recordar, comprender, aplicar…). La aplicación lo calcula sola con cada cambio del curso, sin IA.

- **Arriba**, las cifras: cuántos objetivos hay, cuántas alertas, cuántos objetivos están alineados, cuántas pantallas no tienen objetivo y el reparto entre presentar, practicar y evaluar.
- **Una fila por objetivo**, con su nivel. En las columnas **Presenta**, **Practica** y **Evalúa** aparece cada pantalla como un chip con su número y su nivel (por ejemplo, «15 · aplicar»). En el reto final cuenta cada pregunta por separado, con su objetivo.
- **Estado:** «✓ Alineado» o la alerta, por ejemplo «Se evalúa solo en «recordar», menor que «aplicar»» o «No tiene práctica».

**De dónde sale el nivel de una pantalla.** Si nadie lo cambió, sale de su diseño: memoria, quiz, dato, lista y resumen son «recordar»; clasificar, verdadero o falso, hotspot, idea, personaje y video son «comprender»; ordenar y decisión son «aplicar».

**Cambiar un nivel.** Administración y Diseño instruccional pueden:
- cambiar el nivel de un objetivo con el selector de su fila;
- pulsar un chip y elegir el nivel de esa pantalla o pregunta (por ejemplo, si una pregunta del reto final sí pide aplicar lo aprendido).

Al guardar, la matriz se recalcula y el aviso dice cuántas alertas quedan. Cada cambio guarda una versión del curso. Desde el chip, **Abrir en Revisión** lleva a esa pantalla.

Diseño gráfico y Producción ven la matriz sin poder cambiar niveles; el revisor del cliente no la ve. Las alertas no impiden exportar: en **Entrega**, la verificación avisa «N objetivos sin alinear» con **Ir a Alineación**.

**Corregir con la IA.** Cuando hay alertas, Administración y Diseño instruccional ven **✦ Proponer correcciones**. La IA prepara en unos segundos una propuesta, sin cambiar todavía el curso:
- la franja **✦ Propuesta de la IA** resume qué agrega (por ejemplo, dos preguntas nuevas en el Reto final) y lista cada cambio con su objetivo, su nivel, la pantalla y el motivo;
- **Aplicar** la guarda como una versión nueva del curso: la matriz se recalcula (en el ejemplo, 0 alertas) y el aviso **«1 pantalla por revisar»** abre Revisión en la pantalla que cambió. Esa pantalla vuelve a borrador y las preguntas nuevas quedan marcadas como propuestas de la IA, sin revisar, hasta que alguien las apruebe;
- **Descartar** la deja sin aplicar.

Si alguien cambia el curso antes de aplicar, la propuesta vence y aparece **Recalcular propuesta** para pedir otra. Para deshacer una propuesta aplicada, restaura la versión anterior del curso: vuelven las alertas.

### 15.6 Navegación

**Qué es.** El patrón de recorrido (clásico, historias, mapa, menú y otros), las reglas de avance y los paneles de glosario, ayuda y accesibilidad.

**Por qué.** La misma cápsula se puede recorrer de otra forma sin rehacer su contenido.

**Cómo se usa.**

En el proyecto, el botón **Navegación** abre la vista del mismo nombre. El **patrón** define cómo se recorre la cápsula y las **reglas**, qué se puede saltar; se combinan como quieras.

**Patrón de navegación.** Hay 7 tarjetas, cada una con su dibujo y para qué sirve:

| Patrón | Cómo se ve | Para qué |
| --- | --- | --- |
| Clásico | Barra arriba con el temario y Anterior / Siguiente abajo | Cursos formales, escritorio |
| Historias | Pantalla completa con barritas de avance arriba; se toca a los lados («‹ ›»), se desliza o se usan las flechas | Cápsulas cortas en celular |
| Desplazamiento vertical | «↑ Volver» y «Continuar ↓» | Lectura con actividades |
| Mapa de misiones | Las partes del curso son estaciones que se desbloquean; «← Mapa» vuelve | Gamificación |
| Menú de temas | Tarjetas por tema, en cualquier orden si la regla lo permite; «← Temas» vuelve | Consulta y onboarding |
| Ramificado | Como Clásico, sin temario; el camino cambia en las decisiones | Escenarios y casos |
| Inmersivo / juego | Sin barras, con un marcador flotante de puntos y botones flotantes | Retos y quiz gamificado |

En el Mapa y en el Menú, cada parte del curso empieza en una pantalla de **sección**: LOTO tiene 3 estaciones. Una estación bloqueada muestra 🔒 hasta que se cumpla la regla.

**Reglas.** El avance puede ser **Libre** (va a cualquier pantalla), **Libre con actividades obligatorias** (no salta una actividad sin hacerla) o **Secuencial** (cada pantalla en orden). **Al volver** al curso se puede preguntar «¿Continuar donde lo dejaste?», continuar sin preguntar o empezar desde el inicio. En todos los patrones, si falta una actividad, Siguiente se apaga y dice «Completa la actividad para continuar».

**Narración.** **Empezar sola en cada pantalla** viene encendida: el alumno oye la narración al llegar y la puede pausar. Apágala si el curso se usa en un lugar donde el sonido molesta; así, el alumno la inicia con **Escuchar narración**. En un curso ya exportado, el cambio se ve al exportarlo otra vez.

**Saludo.** Con **Saludar con el nombre**, cuando el participante abre el curso en el LMS, la primera pantalla lo saluda con su nombre («¡Hola, Ana!») hasta que avanza. El nombre lo da el LMS: el curso no lo guarda ni lo envía a ningún lado. En la vista previa y en el HTML no hay saludo, y si el LMS no da el nombre, tampoco.

Con **Pedir el nombre al participante**, la pantalla de entrada muestra el campo **Ingresa tu nombre**. Al escribirlo y pulsar **Listo**, el curso lo saluda y pone su nombre donde un texto de pantalla diga `{nombre}` (por ejemplo, «Buen trabajo, {nombre}»); si no lo escribe, esa marca no se ve. El nombre queda en el navegador del participante: no va al LMS, funciona también en el HTML y la próxima vez el curso lo recuerda (con **Cambiar nombre** se corrige). La narración no dice el nombre. Las dos opciones conviven: si el LMS ya dio el nombre, no se pregunta.

**Configuración recomendada por tipo de curso.**

| Tipo de curso | Patrón | Regla | Saludo |
| --- | --- | --- | --- |
| Curso formal tipo institución pública (temario a la vista, botones Anterior / Siguiente) | Clásico | Libre | Pedir el nombre al participante |
| Cápsula corta para celular | Historias | Libre con actividades obligatorias | Sin saludo o con el nombre del LMS |
| Curso con evaluación que debe hacerse en orden | Clásico | Secuencial | A elección |
| Consulta u onboarding | Menú de temas | Libre | A elección |

Con la regla **Libre** ninguna pantalla frena el avance. Con **actividades obligatorias**, Siguiente se apaga hasta responder: úsala solo si de verdad quieres ese freno.

**Elementos visibles.** Temario, progreso, «Pantalla X de Y» y puntos. Glosario, ayuda y accesibilidad también se encienden aquí: el **glosario** muestra los términos que escribas en **Glosario del curso** (término y definición en cada idioma; sin términos, el botón no aparece), la **ayuda** explica cómo se usa la cápsula con lo que tenga encendido, y el panel de **accesibilidad** deja al participante agrandar el texto (normal, grande o muy grande), activar alto contraste y reducir las animaciones. Lo que elija el participante se recuerda en su navegador. El inglés del glosario se escribe a mano: la traducción automática todavía no lo traduce.

**Recursos descargables.** Enciende **Recursos descargables** para ofrecer documentos al participante, como una guía o una ficha de verificación. Pulsa **+ Subir PDF** (solo PDF, hasta 10) y escribe el **título** de cada uno en cada idioma del curso; viene escrito el nombre del archivo. **Subir el recurso N** cambia el orden y **Quitar el recurso N** lo saca. Pulsa **Guardar navegación**. En el curso aparece el botón **Recursos**, con un enlace de descarga por documento, y los PDF van dentro del paquete. Los documentos del cliente que usaste para crear el curso nunca se incluyen.

**Probar y guardar.** **▶ Probar este patrón** abre la Vista previa con el patrón y la regla elegidos, sin guardar. **Guardar navegación** crea una versión nueva del curso. Marca **Usar como preferido del cliente** para guardarlo en su kit: su tarjeta mostrará «Preferido del cliente» en los próximos cursos. Si el cliente aún no tiene kit, primero créalo.

**Patrón con IA.** **✦ Recomendar** pide a la IA el patrón que mejor va con el curso (su duración, público, celular, actividades, gamificación y estaciones del mapa). Para crear uno propio, escribe en **Describe un patrón** cómo lo quieres, por ejemplo «tablero de misiones de seguridad», y pulsa **✦ Crear con IA**. En unos segundos aparece la franja **✦ Propuesta de la IA** con el motivo y el dibujo del patrón (marcado con ✦ y, si suma puntos, con el marcador):

- **Aplicar** cambia solo el patrón y crea una versión nueva del curso; las reglas y los elementos visibles quedan como estaban.
- **Descartar** la quita sin tocar el curso.
- Al recomendar, la franja también trae una **alternativa** con su motivo; **Probar alternativa** la muestra en la Vista previa sin guardar.
- Si alguien cambió el curso mientras tanto, la propuesta vence: pulsa **Recalcular propuesta**.

Un patrón creado aparece como una tarjeta más con su nombre y la insignia **✦ IA**; elígelo y pulsa **▶ Probar este patrón** para recorrerlo. Por ejemplo, el «Tablero de misiones de seguridad» muestra el mapa con las 3 estaciones de LOTO, el avance con puntos y un marcador de puntos flotante.

Administración y Diseño instruccional cambian la navegación y usan la IA; Diseño gráfico y Producción la ven y pueden probarla; el revisor del cliente no la ve.

### 15.7 Video interactivo

**Qué es.** Preguntas que pausan el video del cliente en el momento justo.

**Por qué.** Vuelve interactivo un video que el cliente ya tenía.

**Cómo se usa.**

En el proyecto, el botón **Video interactivo** abre las pantallas que tienen un video del cliente. Si hay más de una, elígela en **Pantalla con video**; si el curso no tiene ninguna, la vista te dice cómo agregarla.

Arriba ves el video y, debajo, su **línea de marcadores**: cada pregunta es un círculo con **?**, los capítulos son una raya y los puntos interactivos, un cuadrado. Capítulos y puntos se ven y se conservan, pero todavía no se editan.

Para agregar una pregunta:
1. Reproduce el video y detente en el momento donde quieres preguntar (o mueve la barra del video).
2. Pulsa **+ Pregunta en 0:45** (el botón muestra el segundo en que estás).
3. En el panel **Marcadores**, escribe el **Enunciado** y las **Opciones**, y marca cuál es la correcta. Puedes agregar opciones (hasta 6) y cambiar la **Retroalimentación al acertar** y **al fallar**.
4. Deja marcada **Obligatoria** si el participante debe acertarla para seguir; si la desmarcas, verá el botón **Saltar**.

La pregunta se guarda sola un segundo después de tu último cambio. Si algo falta (el enunciado, una opción vacía, la correcta) o el segundo pasa el final del video, la pregunta queda marcada «Por corregir» y no se guarda hasta que lo arregles. **↶ Deshacer** vuelve al último cambio guardado y **Quitar pregunta** la borra.

En la vista previa y en el paquete, al llegar a ese segundo el video se detiene y la pregunta aparece encima. Si el participante acierta, el video sigue solo; si falla, ve la retroalimentación y vuelve a intentar. Si la pantalla del video es obligatoria, el participante no puede avanzar hasta ver el video entero y acertar las preguntas obligatorias; el botón Siguiente le dice por qué. Las preguntas del video ayudan a repasar y no cuentan para la nota.

Debajo del video está la casilla **Impedir adelantar hasta responder**. Si la marcas, el participante no puede mover la barra del video más allá de una pregunta que no respondió (o que no saltó, si es opcional): el video vuelve al segundo de esa pregunta, la muestra y le avisa «No puedes adelantar: responde primero la pregunta de 0:30.». Retroceder siempre se puede, y después de responder puede adelantar libremente. La casilla se guarda sola, como las preguntas, y **↶ Deshacer** también la deshace. El porcentaje mínimo del video que hay que ver todavía no se aplica.

Si el video ya tiene su transcripción en **Material del cliente** (ahí se transcribe), el botón **✦ Proponer pausas desde la transcripción** le pide a la IA que lea lo que se dice en el video y proponga dónde pausar: un capítulo al empezar cada tema, preguntas después de los pasos clave y puntos para destacar algo en pantalla. Si el video no está transcrito, la herramienta te lo dice («Transcribe el video en Material del cliente»). Mientras la IA trabaja verás «La IA está leyendo la transcripción del video…». Cuando termina, las marcas propuestas aparecen **en espera** sobre la línea de tiempo, con otro estilo, y debajo hay una lista con una casilla por cada una: revísalas, deja marcadas las que quieras y pulsa **Aplicar las elegidas**, o **Descartar la propuesta** si no te sirve ninguna. La IA nunca pone una pausa en mitad de una frase. Las que aplicas se suman a las que ya tenías (no reemplazan ninguna) y quedan marcadas como de la IA hasta que las revises; si una queda a menos de 2 segundos de otra del mismo tipo, se omite y te dice por qué. **↶ Deshacer** quita todas las que acabas de aplicar. Si alguien cambió la pantalla después de pedir la propuesta, la herramienta te pide pedirla de nuevo.

Prueba todo con **▶ Probar en la vista previa** (en modo Revisión puedes ir directo a la pantalla del video).

### 15.8 Idiomas

**Qué es.** La traducción al inglés de cada texto, con el glosario del cliente y su revisión.

**Por qué.** Se entrega en español e inglés sin rehacer el curso.

**Cómo se usa.**

En el detalle del proyecto, **Idiomas** muestra cada texto del curso con su inglés, agrupado por pantalla. Cada texto tiene un estado:

- **Pendiente:** aún no tiene inglés, o su español cambió después de traducirlo (en ese caso verás el inglés anterior y el aviso «El español cambió»).
- **Traducido por IA:** la IA lo tradujo y falta que una persona lo revise.
- **Revisado:** una persona lo confirmó o lo escribió.

**Traducir.** **✦ Traducir pendientes** manda a la IA solo los textos Pendientes, por lotes, con el glosario del cliente (lo ves a la derecha). Una barra muestra el avance («Lote 2 de 5 traducido») y la tabla se actualiza al terminar cada lote. Los textos Revisados nunca se mandan ni cambian. Si la IA no respeta el glosario (por ejemplo, traduce «LOTO» cuando está marcado «no traducir»), se le vuelve a pedir; si tras 3 intentos no lo cumple, el trabajo termina con error y ese lote no se guarda.

**Revisar.** Escribe en la celda de inglés y sal de ella (o pulsa Enter): el texto queda **Revisado**. Si el inglés de la IA está bien, pulsa **Marcar revisado**. **Por revisar** oculta lo ya revisado. Cada cambio crea una versión del curso.

**Marcar todo como revisado.** Cuando hay muchos textos y decides no revisarlos uno por uno, pulsa **Marcar todo como revisado**. Aparece un mensaje que pregunta si estás seguro y dice cuántos textos traducidos por la IA se van a marcar, cuántos no caben en su espacio y cuántos faltan traducir. Con **Sí, marcar N como revisados** todos los textos traducidos por la IA quedan Revisados; con **Cancelar** no cambia nada. Los Desbordes quedan para que los decidas aparte y lo que falta traducir sigue Pendiente. Después puedes corregir cualquier texto.

**Voz en inglés.** Cuando termina la traducción o escribes un inglés a mano, el recuadro **Voz en inglés** se actualiza solo: **✦ Generar voz en inglés** se habilita sin recargar la página.

**Desbordes: textos que no caben.** Cada texto en pantalla tiene un espacio según su componente (por ejemplo, un título 45 caracteres y una tarjeta de memoria 24). Bajo cada inglés verás el contador («19 / 24»), que cambia mientras escribes y avisa «no cabe». Si la IA traduce un texto que no cabe, queda en **Desborde** con el detalle («26 de 24 caracteres») y una **versión corta propuesta** por la IA. Puedes:

- pulsar **Usar versión corta**: el inglés pasa a ser la propuesta y queda Revisado;
- escribir otro inglés: si cabe, queda Revisado; si no, sigue en Desborde;
- pulsar **Marcar revisado** para aceptarlo largo, si sabes que en esa pantalla sí hay espacio.

Los Desbordes aparecen en **Por revisar** y se cuentan en el resumen. Si la IA no logró una versión corta, **✦ Traducir pendientes** la vuelve a pedir.

El revisor del cliente ve el inglés y los estados, pero no traduce ni edita.

### 15.9 Comentarios del cliente

**Qué es.** La conversación por pantalla entre el equipo y el revisor del cliente.

**Por qué.** Las observaciones del cliente quedan junto a la pantalla, no perdidas en correos.

**Cómo se usa.**

En **Revisión**, cada pantalla tiene la tarjeta **Comentarios**, a la derecha. Ahí se conversa sobre esa pantalla sin cambiarla.

**Si eres el revisor del cliente.** Entras a Revisión en **modo solo lectura**: recorres las pantallas y ves su origen y sus observaciones, pero no corriges textos, no apruebas, no abres el editor ni pides revisiones a la IA.
1. Elige la pantalla en la lista de la izquierda.
2. En **Comentar esta pantalla** escribe lo que quieres que cambie (hasta 1000 caracteres; el contador te avisa si te pasas).
3. Pulsa **Comentar**. Tu comentario aparece con tu nombre, la marca **Cliente**, la fecha y el estado **Abierto**.

Un comentario no se edita ni se borra después de publicarlo: si te equivocaste, escribe otro.

**Si eres del equipo.** Arriba ves la cifra **Comentarios abiertos**, y cada miniatura con comentarios sin resolver lleva el contador 💬 con cuántos tiene. El filtro **Con comentarios** deja solo esas pantallas. Tú también puedes comentar. Cuando atiendas un comentario, pulsa **Resolver**: queda **Resuelto** con tu nombre y la fecha. Si hace falta volver a verlo, pulsa **Reabrir**. Resolver y reabrir lo hacen administración, diseño instruccional, diseño gráfico y producción.

Comentar no cambia el estado de la pantalla: una pantalla aprobada sigue aprobada aunque tenga comentarios abiertos. Si el comentario lleva a corregir algo, la corrección sí la vuelve a borrador, como siempre. Cuando el revisor del cliente comenta, quien creó el proyecto y diseño instruccional reciben un correo con el comentario y el enlace a esa pantalla en Revisión. Los comentarios del equipo no envían correo.

## 16. Entregar

### 16.1 Entrega: validar, exportar y descargar

**Qué es.** La validación del paquete y la exportación a SCORM 1.2, con las letras del kit incluidas.

**Por qué.** El paquete cumple el estándar y cualquier LMS lo recibe; la validación avisa antes de que el cliente lo suba.

**Cómo se usa.**

Desde el proyecto, **Exportar SCORM** abre **Entrega**. Primero eliges el **formato**: **SCORM 1.2** (el de siempre, para subir al LMS), **SCORM 1.2 dinámico**, que se sube una vez y recibe las correcciones sin volver a subirlo (ver 16.8), **HTML autocontenido**, para presentar sin LMS (ver 16.3), o **Video narrado · MP4** (ver 16.9). El video corto para redes se pide en su propia sección, más abajo (ver 16.10). Debajo del formato, una línea explica la diferencia entre el paquete de siempre y el dinámico. Con SCORM 1.2 eliges el **LMS destino** (Genérico, Moodle 4.5+, Blackboard, Chamilo o Canvas). El paquete es el mismo para todos: el LMS solo cambia la recomendación que ves debajo.

**Verificación automática.** Antes de exportar, Entrega revisa el curso para ese LMS y lo vuelve a revisar si cambias de LMS:
- **Peso estimado** frente al límite de subida del destino. El límite sale de la ficha de compatibilidad del cliente; si no la tiene, se usa un valor de referencia de 100 MB, que el LMS del cliente puede superar. Si el paquete pesa más, ves las alternativas (pedir al administrador que amplíe el límite, comprimir, dividir el curso, alojar el video fuera o el paquete de distribución) y los recursos que más pesan. **Puedes exportar igual**: el peso nunca bloquea.
- **Pantallas aprobadas.** Si quedan pantallas sin aprobar, al pulsar **Exportar SCORM 1.2** se pide confirmación: **Cancelar** (elegido de entrada) o **Exportar igual**. El enlace **Ir a revisión** te lleva a aprobarlas.
- **Avance y reanudación** (si caben en lo que guarda el LMS), **archivos que faltan** (el paquete muestra su texto alternativo) y **esquema del curso**. Si el curso no cumple el esquema, el botón Exportar queda deshabilitado y ves qué corregir.

**Lista de control del paquete.** Debajo de esas líneas, la verificación revisa 9 puntos que conviene cumplir antes de entregar:
- **Nota reportada al LMS** y **Respuestas de la evaluación reportadas**: con una evaluación sumativa, el LMS recibe la nota, «aprobado» o «desaprobado», y lo que respondió bien o mal cada alumno.
- **Avance guardado** dentro de lo que el LMS admite.
- **Sonido al llegar a una pantalla**: dice en cuántas pantallas la narración arranca sola cuando el alumno llega, o que la inicia él si la apagaste en Navegación. Los videos siempre los inicia el alumno. Aquí solo se informa: no hay nada que corregir.
- **Medios dentro de la meta de peso**: videos livianos, ilustraciones de hasta 120 KB y un total de unos 10 MB por cada 23 pantallas.
- **Sin restos de otros cursos del cliente**: busca en los textos los nombres de sus otros proyectos.
- **Tipografías del kit**, con licencia para ir dentro del paquete.
- **Subtítulos en todo audio y video.**
- **Nombre del alumno**: el paquete no lo lee ni lo pide.

Arriba ves cuántos puntos hay por arreglar. Cada uno que falla dice **Cómo arreglarlo**. La lista no impide exportar: decide tú si lo arreglas antes de entregar.

Cada línea muestra ✓ si está bien o ! si conviene revisarla. Al exportar, el historial muestra el avance hasta **Listo** y el botón **Descargar**. Más abajo está la tarjeta del **kit de gamificación** para el LMS del cliente (ver 16.4).

**Entrega al cliente.** Cuando el cliente ya recibió el paquete, pulsa **Marcar como entregado** en esa tarjeta y confirma. Se puede con el proyecto en revisión y al menos un paquete exportado (el kit de gamificación no cuenta); si falta algo, el botón queda deshabilitado y te dice qué hacer. Al marcarlo, el proyecto pasa a **Entregado** y ves la fecha en que se borrarán los documentos que subió el cliente, según sus días de retención. El curso, las ilustraciones, las voces y los paquetes se conservan. Lo hacen administración, diseño instruccional y producción; el revisor del cliente no ve esta tarjeta.

**Si falta un archivo.** La comprobación de archivos dice cuál falta y trae **Ir a corregir en pNN**: abre el editor en la primera pantalla que lo usa, con esa imagen elegida, para reemplazarla.

**Las imágenes van livianas.** Al exportar, cada imagen grande (por ejemplo, una escena del kit en 4K) se reduce a 1920 px de ancho y se guarda en WebP, con su transparencia. El **Peso estimado** ya cuenta las escenas del kit y las imágenes reducidas. La primera exportación tarda un poco más; las siguientes reutilizan las copias.

**Las letras del kit van dentro del paquete.** El SCORM y el HTML llevan las dos familias tipográficas del kit con su licencia, así la cápsula se ve igual en cualquier computadora, aunque no tenga esas letras instaladas. Suman entre 40 y 100 KB, y la verificación ya las cuenta.

**La narración va liviana y pareja.** Al exportar SCORM 1.2, SCORM dinámico o HTML, cada narración se guarda en MP3 mono a un volumen parejo: un minuto pesa unos 480 KB y ninguna pantalla suena más fuerte que otra, venga de la voz generada o de una grabación. La primera exportación tarda un poco más porque prepara esas copias; las siguientes las reutilizan. Si alguna no se pudo preparar, va la original y el informe del paquete lo dice. La narración empieza sola al llegar a cada pantalla, salvo que la apagues en Navegación (15.6).

### 16.2 Español e inglés en el mismo paquete

**Qué es.** Un solo paquete con selector de idioma.

**Por qué.** El participante elige su idioma y el cliente sube un solo archivo.

**Cómo se usa.**

En **Entrega**, el grupo **Idioma** tiene dos opciones: **Español** (el paquete de siempre) y **ES + EN en el mismo paquete**. Con la segunda, la verificación automática muestra **Textos en inglés N / Total**:

- si falta algún texto en inglés, dice cuántos faltan, ofrece **Ir a Idiomas** y no deja exportar;
- los textos en **Desborde** sin revisar y las pantallas sin voz en inglés se avisan, pero no impiden exportar. Sin voz en inglés, la pantalla en inglés muestra la narración como texto.

Funciona con **SCORM 1.2** y con **HTML autocontenido**, y en el historial la exportación dice **· ES + EN**.

**En la cápsula.** El paquete abre en español la primera vez. En la barra aparece el botón **EN** (o **ES**, si ya está en inglés): al pulsarlo, la cápsula cambia de idioma en la misma pantalla, con lo visto y los puntos. Si estabas a mitad de una actividad, esa actividad vuelve a empezar. El LMS guarda el idioma elegido: al volver, la cápsula abre en ese idioma. El botón se usa con dedo, ratón o teclado.

**En la vista previa.** Si el curso ya tiene textos en inglés, la vista previa también muestra el botón para revisar el inglés antes de exportar.

**Voz en inglés.** En **Idiomas**, el bloque **Voz en inglés** dice cuántas narraciones ya tienen su voz en inglés («5 de 30 narraciones con voz en inglés») y cuántas hay que regenerar porque cambió su inglés. **✦ Generar voz en inglés** hace, para cada narración que ya tiene su inglés, el audio, la boca del personaje y los subtítulos en inglés; una barra muestra el avance (voz, boca y subtítulos). Lo que no cambió no se vuelve a generar ni a pagar, y el español no se toca. Se usa la voz en inglés del kit del cliente y, si el kit no tiene una, una voz femenina de Google en inglés con la misma velocidad que la voz en español; la pronunciación usa solo los términos en inglés del diccionario del cliente. Debajo, **pantallas narradas aún no tienen su inglés** lista las que faltan: tradúcelas primero. El revisor del cliente ve la cifra pero no genera la voz.

En el paquete ES + EN, al cambiar a inglés, cada pantalla con voz en inglés suena en inglés, con la boca y los subtítulos (**CC**) en inglés. Las que aún no tienen voz en inglés muestran la narración como texto, y **Entrega** avisa «Sin voz en inglés en N pantallas».

### 16.3 HTML autocontenido

**Qué es.** Una carpeta que se abre sin LMS ni internet.

**Por qué.** Para presentar en una sala, una feria o una computadora sin plataforma.

**Cómo se usa.**

Cuando el cliente quiere mostrar la cápsula en una sala, en una feria o en una computadora sin plataforma, elige en Entrega **HTML autocontenido · para presentar sin LMS** y pulsa **Exportar HTML**.

- Se descarga un ZIP con una carpeta. **Descomprímelo y abre `index.html` con doble clic**: funciona sin internet y sin LMS, con imágenes, personaje, video, subtítulos y todas las actividades. Dentro va un `LEEME.txt` con esa misma instrucción.
- **No guarda el avance ni la nota.** Si se cierra, empieza de nuevo. Para registrar el seguimiento de los participantes, exporta SCORM 1.2 y súbelo al LMS.
- La verificación no muestra el límite de subida ni `suspend_data`, porque no hay LMS. El peso aparece solo como dato. Si quedan pantallas sin aprobar, se pide la misma confirmación que en SCORM.
- En el historial, la columna **Formato** dice «HTML» y el archivo se llama `<proyecto>-html-v<versión>.zip`.

### 16.4 Kit de gamificación

**Qué es.** Insignias e instrucciones para gamificar dentro del LMS del cliente.

**Por qué.** El cliente gamifica en su propia plataforma sin desarrollo.

**Cómo se usa.**

Cuando el cliente quiere gamificar en su propia plataforma, en **Entrega** está la tarjeta **Kit de gamificación para el LMS**.

1. Elige el **LMS del cliente**. Empieza en el que dicen los datos del proyecto; puedes cambiarlo sin tocar el LMS del paquete SCORM.
2. Elige cómo van los **nombres de las insignias**: en el **idioma del curso** o **ES + EN** (los dos nombres en cada insignia; la guía sale en español).
3. Pulsa **Exportar kit**. El kit aparece en el **historial** como «Kit de gamificación», con su avance hasta **Listo** y el botón **Descargar**. El archivo se llama `<proyecto>-kit-<lms>-v<versión>.zip`.

Dentro del ZIP encuentras:
- **Insignias** con los colores, la tipografía y el logo de la marca del cliente, en PNG de 512 × 512 (para subir al LMS) y en SVG. Hay una por cápsula, una por módulo y una del curso: la de cápsula tiene un anillo, la de módulo dos y la del curso tres y una cinta. Si el curso ya tenía sus propias insignias definidas, se usan esas.
- **La guía** (`guia-<lms>.html`), que abres en el navegador y puedes imprimir o guardar como PDF. Trae el plan (qué insignia se gana con qué y con qué nota mínima, por ejemplo 70 en LOTO), el orden en que se abren las cápsulas, los niveles sugeridos y los pasos en el LMS elegido.
- `plan.json` con el mismo plan, para quien configure el LMS, y `LEEME.txt` con el contenido y los créditos.

Los nombres de los menús de cada LMS cambian entre versiones: por eso la guía dice «Verificar con la versión del cliente». Revísala con quien administra el LMS antes de configurarlo.

### 16.5 Accesibilidad de la cápsula

**Qué es.** El uso completo con teclado y lector de pantalla.

**Por qué.** Cumple WCAG 2.2 AA, que exigen los clientes del sector público.

**Cómo se usa.**

La cápsula exportada (SCORM o HTML) y la vista previa se usan completas sin ratón:

- **Tab** y **Mayús+Tab** recorren los botones; **Enter** o **Espacio** los usan. Con el foco fuera de una actividad, las **flechas** izquierda y derecha cambian de pantalla.
- El control enfocado siempre se ve: lleva un contorno grueso con un borde blanco, también sobre fondos oscuros.
- Al cambiar de pantalla, el lector anuncia el título. Al comprobar o terminar una actividad, el resultado se anuncia y queda enfocado, así no hay que buscarlo. Al pasar de pregunta, el foco va al enunciado.
- En el reto con tiempo aparece **Quitar el límite de tiempo** junto al reloj. Detiene la cuenta para el resto del reto, sin quitar vidas ni puntaje.
- Las actividades responden con movimiento: el acierto crece y brilla, el error tiembla, las tarjetas giran, los contadores laten y el resultado cuenta hasta su cifra. Nada dura más de medio segundo ni destella. Quien activa **reducir movimiento** en su sistema o en el panel de accesibilidad de la cápsula ve todo quieto y la cifra completa de una vez; el texto del resultado y lo que anuncia el lector no cambian.
- Las pantallas de portada, contenido y cierre tienen profundidad: un fondo y unas formas suaves con los colores del kit, detrás del texto, entran con un movimiento corto (menos de 2 segundos) y la imagen y el personaje aparecen delante. Con el ratón, el fondo se mueve un poco. Son solo decoración: el lector de pantalla no las lee. Las pantallas con actividad no las llevan, para no distraer. En el editor se ven quietas. Con **reducir movimiento** quedan quietas.
- Si el verde o el naranja del kit tienen poco contraste, la cápsula usa un tono más oscuro del mismo color en los textos de acierto y error y en el contorno del foco. El kit no cambia.

Se verificó con un recorrido completo solo con teclado y con la revisión automática WCAG 2.2 AA (axe), en Chromium. Falta probar con NVDA, VoiceOver y en Firefox y Safari.

### 16.6 Créditos y licencias

**Qué es.** Con qué proveedor, modelo y licencia se hizo cada recurso.

**Por qué.** Respalda el uso comercial de lo generado con IA.

**Cómo se usa.**

Cada recurso que genera la plataforma guarda **con qué proveedor, con qué modelo y con qué licencia** se hizo. En **Entrega**, la sección **Créditos y licencias** lo muestra:

- **Así saldrán los créditos en el paquete:** la frase de revisión y la tabla que verá el participante. La frase depende de lo que se generó con IA: «Voz e ilustraciones generadas con IA y revisadas por AulasEducativas», «Voz generada con IA…», «Ilustraciones generadas con IA…» o, si solo hay video u otro contenido, «Contenido generado con IA…». Si nada se generó con IA, el paquete no lleva créditos.
- **Recursos generados del curso:** la voz, las ilustraciones y los subtítulos que usa el curso, lo de IA primero. **Abrir** muestra el tipo, el proveedor, el modelo, la licencia, si sale en los créditos y el archivo.

Los subtítulos y el paquete los arma la propia plataforma sin IA: se registran con proveedor `aptio` y no salen en los créditos. El revisor del cliente ve la lista de sus recursos, sin la vista previa de los créditos.

**En la cápsula.** Si el curso tiene algo generado con IA, la barra superior suma el botón **Créditos**. Abre un cuadro con la frase de revisión y la tabla Qué, Proveedor, Modelo y Licencia. Se usa con teclado y lector de pantalla: **Escape** o **Cerrar** lo cierran y el foco vuelve al botón.

### 16.7 Modo diagnóstico del paquete

**Qué es.** Un registro, a pedido, de cómo habla el paquete con el LMS.

**Por qué.** Cuando «no guarda el avance», el soporte ve la causa sin adivinar.

**Cómo se usa.**

Cuando un cliente dice «el curso no guarda el avance» o «no llega la nota», el propio paquete puede mostrar qué pasa en su LMS. El participante nunca lo ve: se abre solo a pedido.

1. Con el curso abierto en el LMS, haz clic dentro del curso y pulsa **Ctrl + Alt + Shift + D**. También se abre si a la dirección del paquete se le agrega `?diagnostico=1`.
2. El panel **Modo diagnóstico** dice si encontró la conexión con el LMS (la API SCORM 1.2) y en qué ventana, qué ventanas revisó, lo que el LMS tenía guardado al entrar y la lista de llamadas al LMS, que se actualiza mientras avanzas. Las filas con error se marcan en rojo.
3. Pulsa **Copiar informe** y pégalo en la ficha del cliente (12.6). Si el LMS no deja copiar, el informe queda seleccionado: cópialo con **Ctrl + C**.
4. Cierra con **Cerrar** o **Escape**.

Si dice **«No se encontró la API SCORM 1.2»**, el curso funciona pero el LMS no recibe avance ni nota: suele pasar cuando el paquete se abrió fuera del LMS o en una ventana que el LMS no controla. El informe no incluye el nombre ni el código del participante.

### 16.8 SCORM dinámico

**Qué es.** Un paquete SCORM 1.2 pequeño que se sube una vez al LMS y, cada vez que un participante entra, trae el curso del servidor de Aptio.

**Por qué.** Con el paquete de siempre, una corrección hecha en Aptio no llega al LMS hasta exportar y volver a subir el paquete. Con el dinámico basta con exportarlo de nuevo: los participantes ven la versión nueva la próxima vez que entran.

**Cómo se usa.**

1. En **Entrega**, elige el formato **SCORM 1.2 dinámico · se sube una vez** y el LMS destino. La verificación avisa que el curso se carga desde el servidor de Aptio.
2. Pulsa **Exportar SCORM dinámico**, descarga el ZIP (`<proyecto>-scorm12-dinamico-v<versión>.zip`) y súbelo al LMS como cualquier SCORM. El avance y la nota llegan al LMS igual que con el paquete de siempre.
3. Para publicar una corrección, corrígela en Aptio y vuelve a pulsar **Exportar SCORM dinámico**. **No hace falta volver a subir nada**: el paquete que ya está en el LMS muestra la versión nueva en el siguiente ingreso.
4. La sección **SCORM dinámico publicado** dice qué versión ven hoy los participantes, por idioma. **Desactivar** hace que el curso no abra desde el LMS (el participante ve «No se pudo cargar el curso»); **Activar** lo devuelve con la misma versión.

Ten en cuenta:

- Lo que está en borrador no llega a los participantes: solo lo que exportas.
- El curso necesita internet y que el servidor de Aptio esté disponible. Si no responde, el participante ve un aviso con **Reintentar**. Díselo al cliente al contratar: si necesita el curso sin depender del servidor, usa el SCORM 1.2 de siempre.
- Todavía no se ha probado en Moodle ni en SCORM Cloud: pruébalo con una cuenta de prueba del LMS antes de entregarlo.

### 16.9 Video narrado

**Qué es.** Un video MP4 del curso: cada pantalla aparece en orden y en movimiento, como en la vista previa (el personaje habla y hace sus gestos, y los elementos entran en su momento), con su narración, sus subtítulos y un fundido entre una y otra.

**Por qué.** Hay clientes que piden un video corto antes que un SCORM, para compartirlo o proyectarlo. Sale del mismo curso, con la misma voz, el mismo personaje y los mismos colores, y no se paga ninguna generación nueva.

**Cómo se usa.**

1. En **Entrega**, elige el formato **Video narrado · MP4**. No hay LMS destino y el video se arma en el idioma del curso (no hay opción de español e inglés juntos).
2. La verificación muestra cuánto durará el video y avisa qué pantallas tienen una actividad o un video: en el video se ven quietas, sin responder.
3. En **Música de fondo** elige el **Tono** (viene «Corporativo») y la **Pista**: solo aparecen las aprobadas en Empresa › Música y efectos (ver 17.4). Elige **Sin música** si no la quieres.
4. Pulsa **Exportar video**. Cuando el historial diga **Listo**, descarga `<proyecto>-video-v<versión>.mp4`.

Ten en cuenta:

- Cada pantalla dura lo que dura su voz más un segundo; una pantalla sin voz dura 3 segundos en silencio.
- La música baja mientras se habla y sube en las pausas, y todo el video queda al mismo volumen que usan las redes. El informe del historial dice qué pista lleva.
- Los subtítulos van dentro del archivo como una pista que se activa en el reproductor de video (CC o Subtítulos); algunos reproductores no los muestran hasta activarlos.
- El video no lleva actividades, evaluación ni seguimiento: para medir el avance y la nota, entrega el SCORM.
- Si una pantalla tiene más contenido del que cabe en una pantalla de computadora, lo que sobra no se ve en el video.

### 16.10 Video corto para redes

**Qué es.** Un video de 30 a 90 segundos del curso para historias, reels o el muro de una red social, en vertical (9:16), cuadrado (1:1) u horizontal (16:9). Empieza con una frase que engancha, sigue con algunas pantallas del curso en movimiento, con su voz y sus subtítulos escritos en la imagen, y termina con una frase de cierre. Las dos frases van sobre los colores y las letras del kit del cliente.

**Cómo se ve.** En los tres formatos la pantalla ocupa todo el cuadro: el rótulo arriba, el contenido completo a todo el ancho y, abajo, el narrador con los subtítulos a su lado. La letra se ajusta sola para que nada se corte; con listas largas (seis o más puntos) queda más chica, así que para un celular conviene elegir pantallas con pocos puntos.

**Por qué.** Para que el tema del curso circule fuera del LMS sin producir otra pieza. La IA elige las pantallas que mejor lo cuentan y escribe las frases; tú decides qué sale. No se genera voz nueva: cada pantalla lleva la narración que ya tiene.

**Cómo se usa.**

1. En **Entrega**, baja a **Video corto para redes** y elige la **plantilla** (ver abajo) y cuánto debe durar: 30, 45, 60 o 90 segundos.
2. Pulsa **✦ Proponer guion**. En unos segundos aparece el guion: el **gancho** del inicio, las **pantallas** en el orden del video (cada una con su duración, un **rótulo** opcional y, con ✦, por qué la eligió la IA), el **cierre** y el **título de la publicación**.
3. Ajústalo: cambia los textos, sube o baja una pantalla con ↑ y ↓, quítala con ✕ o agrega otra con **Agregar pantalla**. Debajo ves cuánto dura el video; si queda fuera de 30 a 90 segundos, o si algo no está bien, lo dice y no deja exportar.
4. En **Música de fondo**, el tono viene con el que propuso la IA (marcado «propuesto por la IA»); cámbialo si quieres y elige la pista aprobada, o **Sin música**. El video corto suma efectos suaves según la plantilla (al pasar de pantalla y al aparecer el gancho y el cierre), si están aprobados en Música y efectos.
5. En **Formatos**, deja marcados los que necesitas (vienen los tres).
6. Pulsa **Exportar video corto**. Cada formato aparece en el historial como **Video corto · 9:16**, **· 1:1** o **· 16:9**; cuando diga **Listo**, descarga `<proyecto>-corto-9x16-v<versión>.mp4` (o el formato que corresponda).

Ten en cuenta:

- Solo se ofrecen pantallas con narración y sin actividades ni videos: en un video no se pueden responder.
- El gancho dura 2,5 segundos y el cierre 3; cada pantalla dura lo que dura su voz más un segundo.
- En el formato vertical las pantallas se ven como en un teléfono.
- Si cambias el curso después de proponer el guion, vuelve a revisarlo: al exportar se comprueba contra la versión actual del curso.
- **✦ Proponer otro guion** reemplaza el que tienes en pantalla.

**Plantillas.** Le dan al video una estructura probada en redes. Debajo de los botones ves qué hace la que elegiste:

| Plantilla | Cómo es el video |
| --- | --- |
| Libre | La IA elige la estructura que mejor cuenta el tema. |
| Dato impactante | Abre con una cifra del curso que sorprende y la explica. El gancho lleva la cifra en números y la primera pantalla, un rótulo con el dato. |
| Mito o realidad | Desmiente una creencia común. Cada rótulo empieza con «Mito:» o «Realidad:»; el primero es un mito. |
| Paso a paso | Enseña un procedimiento en orden, un paso por pantalla, cada una con su rótulo. |
| Pregunta al espectador | El gancho es una pregunta (termina en «?») y el cierre la responde. |
| Caso | Cuenta un caso del curso en al menos 3 pantallas, cada una con un rótulo de su parte («El caso», «Por qué pasó», «La lección»). |
| Historia | Cuenta el tema como la historia de una persona del puesto, sin nombre propio, que tiene un problema y lo resuelve con lo que enseña el curso. Al menos 3 pantallas con rótulos «El problema:», «Lo que pasó:» y «Cómo lo resolvió:»; el cierre es la lección. |

Cuando el guion tiene plantilla, arriba lo dice. Si al ajustarlo dejas de cumplir una de sus reglas, el aviso de la duración te dice cuál y no deja exportar hasta corregirla. Si quieres salirte de la plantilla, elige **Libre** y propón otro guion. El gancho del video muestra el nombre de la plantilla junto al título del curso. Revisa siempre que la cifra, el mito o el caso sean del curso: la IA tiene la orden de no inventarlos, pero quien decide eres tú.

**Llamado a la acción.** Debajo del cierre, marca **Agregar un llamado a la acción** para sumar una tarjeta de 3 segundos que le pide algo al espectador, por ejemplo «Inscríbete en el curso completo». Escribe el **texto del llamado** (hasta 60 caracteres) y, si quieres, el **enlace** (hasta 80), que se ve debajo del texto. Elige dónde va: **Al inicio, después del gancho**, **En medio del video** o **Al final, después del cierre** (viene marcado). La duración del video suma esos 3 segundos y, mientras falte el texto, el aviso lo dice y no deja exportar. La IA no escribe el llamado: lo pones tú, en el idioma del video.

**Voz del video (plantilla Historia).** Con la plantilla **Historia**, la IA también escribe la narración de cada pantalla contada como parte de la historia. En **Voz del video** eliges:

- **La voz del curso (sin costo):** cada pantalla lleva la narración que ya tiene. Es la opción que viene marcada.
- **La historia narrada con voz nueva:** cada pantalla se dice con su **Narración de la historia**, que puedes corregir debajo de cada pantalla (hasta 400 caracteres), con la misma voz que tiene en el curso, su boca y sus subtítulos.

Con la voz nueva ves cuánto cuesta por formato y, si exportas varios formatos, el total: la voz se paga en cada formato que exportas. Marca **Confirmo el costo de la voz nueva** para poder exportar; si cambias una narración, el costo cambia y debes confirmarlo otra vez. Es un estimado: el costo real aparece en Costos. La duración del video también es un estimado hasta que se graba. Revisa que la narración no agregue datos que el curso no dice.

**Qué se ve en cada pantalla.** Junto a la duración de cada pantalla del guion ves su escena:

- **Clip del personaje:** si la pantalla tiene el clip hablado del personaje del cliente, el video lo muestra. Con **solo el personaje**, el personaje aparece sin fondo, parado abajo y al centro sobre el color principal del kit; con **con su fondo**, el clip llena la pantalla.
- **Pantalla del curso:** si no tiene clip, se graba la pantalla del curso tal como se ve, con su escena, su contenido y el narrador, en movimiento.

El rótulo va arriba y los subtítulos abajo, con las letras del kit. Con la voz nueva de la historia no se usa el clip, porque el personaje diría otras palabras: va la pantalla del curso.

### 16.11 Probar SCORM

**Qué es.** Un lugar para abrir el zip que exportaste y recorrerlo como lo verá el alumno, sin subirlo a un LMS.

**Por qué.** Revisas el archivo que vas a entregar, no una vista previa, y ves qué le reporta al LMS.

**Cómo se usa.**

1. En **Entrega**, pulsa **Probar** al lado del paquete. O entra a **Inicio → Probar SCORM** y arrastra el zip (también puedes usar **Elegir el zip**).
2. Recorre el material. Con **Computadora**, **Tableta** y **Celular** cambias el tamaño, y con **Pantalla completa** lo ves solo.
3. Mira **Lo que recibe el LMS**: estado, nota, pantalla guardada, tiempo y cuántas veces guardó.
4. Pulsa **Salir y volver a entrar** para comprobar que retoma donde quedó. **Empezar de cero** borra ese avance de prueba.
5. Lee **Revisión del paquete**: avisa si falta un archivo o si algo falló al abrirlo.

**Qué puede abrir.** Los paquetes **SCORM 1.2** y **HTML autocontenido** hechos en Aptio. El HTML no reporta nota ni avance. El SCORM dinámico se revisa con la **Vista previa**, y los paquetes de otras herramientas no se abren aquí.

**Tu archivo no se sube.** Se abre en tu navegador y no se guarda: al cerrar la página desaparece.

**Es un LMS simulado.** Cada LMS tiene sus particularidades: antes de una entrega importante, pruébalo también en el del cliente.

### 16.12 Compartir el material con un enlace

**Qué es.** Una dirección que cualquiera puede abrir para ver y usar el material, sin cuenta y sin LMS.

**Por qué.** Sirve para mostrar una cápsula a un cliente o darla a un grupo que no tiene LMS.

**Cómo se usa.**

1. En **Entrega**, pulsa **Compartir** al lado de un paquete **SCORM 1.2** o **HTML**. También puedes hacerlo desde **Probar SCORM** con el zip abierto.
2. Pulsa **Crear enlace público** y luego **Copiar enlace**.
3. Envíalo. Quien lo abre ve el material a ventana completa, en computadora, tableta o celular.

**Qué debes saber.**

- Quien tenga el enlace puede entrar y también pasarlo a otros: no lo uses con material reservado.
- No guarda nota ni avance. Si necesitas nota, sube el SCORM al LMS.
- Muestra el paquete que compartiste. Si cambias el curso, exporta de nuevo y comparte el paquete nuevo.
- El mismo cuadro dice cuántas veces se abrió.
- **Desactivar enlace** cierra esa dirección para siempre. Si vuelves a compartir, se crea otra.
- Desde **Probar SCORM** solo se comparten los zip que están en el historial de tu organización. Si no lo encuentra, expórtalo de nuevo.
- Lo comparten administración, diseño instruccional y producción.

## 17. Empresa: rentabilidad, conexiones y operación

### 17.1 Rentabilidad y costo de IA

**Qué es.** El costo real de IA por proyecto y por cliente, y la calculadora para comparar con tu precio.

**Por qué.** Sabes si puedes vender un SCORM a S/ 1.500–1.800 y ganar.

**Cómo se usa.**

#### Rentabilidad: ¿puedes competir con tu precio?

Arriba de **Costo de IA**, en **Empresa → Rentabilidad**, la calculadora compara tu proceso actual con el generador para un SCORM de 30 pantallas:
1. Las cuatro cifras muestran **hoy → con el generador**: días por SCORM (con la espera del cliente), SCORM al mes que produce tu equipo, costo por SCORM y margen al precio de la competencia (y a tu nuevo precio). El costo es horas × tarifa del equipo + IA por API + licencias del mes repartidas entre los SCORM que produces.
2. En **Horas por SCORM de 30 pantallas** cambia las horas de cada una de las 8 etapas: las cifras y las barras se recalculan al momento.
3. En **Tus datos** están los precios, el equipo, la tarifa, los días de espera, las licencias, la IA por SCORM y el tipo de cambio. Al lado de **IA por API por SCORM** ves el promedio real de tus proyectos; **Usar el real** lo copia. Pulsa **Guardar** para conservar los cambios; mientras no guardes, la calculadora muestra los valores de ejemplo y lo avisa. Solo administración guarda; diseño instruccional los ve.
4. Elige **Supuestos** (las horas de la tabla) o **Mediciones** (las horas reales que registró el equipo). Con **Mediciones**, cada escenario usa el promedio de sus proyectos medidos; si uno de los dos aún no tiene mediciones, usa los supuestos y te lo avisa.

**Registrar mediciones.** En **Mediciones**, escribe el proyecto (puede ser uno de la herramienta o uno anterior), elige **Hoy** o **Con el generador**, la etapa y las horas reales del equipo, sin contar la espera del cliente, y pulsa **Registrar**. Si te equivocas, pulsa **Borrar** en esa fila. Para comparar bien, mide al menos 2 proyectos completos por escenario, como dice la guía de medición.

#### Costo de IA en Rentabilidad

En **Empresa → Rentabilidad**, la sección **Costo de IA** dice cuánto se gastó en IA, con el consumo que queda registrado en cada llamada a un proveedor (texto, imágenes y voz):
1. Elige el periodo: **Este mes** (el de entrada), **Mes anterior** o **Todo**. Los meses se cuentan con la hora de Lima.
2. Si quieres ver un solo cliente, elígelo en **Cliente**.
3. Arriba ves el **Total del periodo**, el **Promedio por SCORM** y los **SCORM contados**. El promedio se calcula sobre los proyectos que ya tienen un paquete exportado; mientras no haya ninguno, sobre los proyectos con gasto, y debajo del monto se indica cuál de los dos se usó.
4. Debajo, tres tablas: **Por proyecto** (con su cliente, las llamadas y si ya se exportó; el nombre abre el proyecto), **Por cliente** (lo de sus proyectos y lo hecho **sin proyecto**, como la propuesta del kit desde un curso anterior) y **Por proveedor y tarea**.

Los montos están en dólares, como los cobra cada proveedor, y debajo del total y del promedio va su equivalente en soles con el tipo de cambio guardado en **Tus datos** (17.1). Esta sección la ven administración y diseño instruccional; para los demás roles no aparece en el menú.

### 17.2 Conexiones IA

**Qué es.** El proveedor, el modelo y el límite de gasto de cada tarea de IA.

**Por qué.** Controlas el costo y eliges calidad o ahorro por tarea.

**Cómo se usa.**

En **Empresa → Conexiones IA** (solo administración) hay una fila por tarea: resumen, estructura y guion; pantallas animadas; traducción al inglés; control de calidad; voz; ilustraciones; boca del personaje; transcripción y **personaje hablado** (los clips del personaje del cliente en video).
1. En **Proveedor y modelo** elige el proveedor y el modelo. En las tareas de texto puedes elegir **Claude (Anthropic)**, **ChatGPT (OpenAI)** o **Gemini (Google)**: al cambiar de proveedor, la lista de modelos cambia a la de ese proveedor. Los tres siguen las mismas reglas y su resultado se revisa igual antes de usarse. En **Voz** puedes elegir Google Text-to-Speech, ElevenLabs o **Eleven v4 (fal.ai)** (Azure Speech no está conectado) y escribir la voz en español y en inglés: se usa cuando la voz del kit es de otro proveedor. Si el kit del cliente ya narra con Eleven v4, esa voz manda. Debajo de cada tarea, **Usado este mes** dice con qué proveedor y modelo se trabajó de verdad y cuánto costó; si no coincide con lo elegido aparece **Distinto del elegido**, que en Voz es normal cuando el kit trae su propia voz. Boca y transcripción tienen un proveedor fijo. En **Ilustraciones** el proveedor lo elige cada kit de marca, en **Estilo de las ilustraciones**: la fila muestra cada proveedor en uso con sus clientes, y para cambiarlo se entra al kit. Su **Clave** y su botón **Probar** revisan los proveedores que usan los kits.
2. **Clave** dice **Sí** o **No**: si el servidor tiene la clave de ese proveedor. La clave nunca se muestra ni se escribe aquí; la configura quien administra el servidor.
3. Verás el **costo estimado por SCORM** y el **gasto del mes** (con la hora de Lima). En **Límite mensual (US$)** escribe el tope de esa tarea o déjalo vacío para no tener límite.
4. Pulsa **Guardar** en la fila. El cambio vale para lo próximo que se genere: lo ya generado no se rehace.
5. **Probar** hace una llamada mínima al proveedor y te dice si respondió y cuánto tardó. En el modo simulado responde «simulado, OK» sin costo.

**Cuando una tarea llega a su límite.** Arriba aparece un aviso con las tareas al límite, la fila se marca **Al límite** y el medidor **Costo de IA del mes** del menú se pone en rojo. La IA de esa tarea se detiene antes de gastar: en **Producción**, la generación se queda en la etapa que la usaba con el aviso **Se alcanzó el límite de gasto de IA del mes**. Administración recibe además un correo la primera vez que una tarea llega a su límite en el mes. Sube el límite en Conexiones IA, vuelve al proyecto y pulsa **Continuar**: sigue desde esa etapa sin repetir lo hecho. En **Personaje hablado** el límite se revisa al pedir los clips: si lo gastado en el mes, más los clips que se están haciendo, más los que pides pasaría el límite, no se pide ninguno y un aviso te dice cuánto falta. Cada clip terminado suma en el costo del proyecto y en el gasto del mes. Como es lo más caro de producir, conviene ponerle siempre un límite. El medidor compara lo gastado en el mes con la suma de los límites que definiste.

### 17.3 Operación y copias de seguridad

**Qué es.** El estado de la plataforma: errores, colas, tiempos y copias.

**Por qué.** Detectas un problema antes que el equipo, y puedes pedir una copia en el momento.

**Cómo se usa.**

En **Empresa → Operación** (solo administración) ves en una sola página cómo va la plataforma. **Actualizar** trae lo último.

1. **Errores por proveedor.** Una fila por proveedor (Claude, Google, ElevenLabs…) con los errores de las últimas 24 horas y de los últimos 7 días, cuántos trabajos hubo y el último error con su fecha. Lo que se detuvo por el límite de gasto no cuenta como error: aparece aparte como «detenidos por el límite». Las filas «Plataforma (cola …)» son fallos de la propia herramienta, como armar un paquete.
2. **Colas.** Cuántos trabajos esperan, cuántos están en curso y cuántos fallaron en cada cola (IA, voz, medios, paquetes y mantenimiento). Si dice que las colas no responden, avisa a quien administra el servidor.
3. **Tiempo y costo por etapa.** Para las 11 etapas de la generación, cuántas veces terminaron bien en los últimos 30 días, cuánto tardan en promedio y cuánto cuestan. Al final, la fila **Personaje hablado (por clip)** dice lo mismo de los clips del personaje del cliente.
4. **Copias de seguridad.** Todos los días a las 03:00 (hora de Lima) se copia la base de datos y todos los archivos. Ves la última copia exitosa y la lista de los últimos 14 días con su fecha, estado (**Exitosa**, **Fallida** con su motivo, **En curso**), si fue programada o manual, su tamaño, cuánto tardó y cuántos archivos tiene. Las copias de más de 14 días se borran solas.

**Respaldar ahora** pide una copia en ese momento, por ejemplo antes de un cambio grande. Aparece **En curso** y, en unos minutos, **Exitosa**. Mientras haya una en curso, el botón queda desactivado.

Para recuperar una copia, pide a quien administra el servidor que la restaure: se restaura siempre en una base y un lugar de archivos nuevos, nunca encima de los que están en uso.

### 17.4 Música y efectos

**Qué es.** La biblioteca de pistas de música de fondo y de efectos de sonido de tu empresa, generadas con IA y aprobadas por la administración.

**Por qué.** El equipo solo elige entre piezas que alguien escuchó y aprobó: nada suena con voces, cortes o un tono que no va con la marca.

**Cómo se usa.**

En **Empresa → Música y efectos** la administración genera y aprueba; el diseñador instruccional, el diseñador gráfico y el productor solo ven las piezas aprobadas.

1. En **Generar pieza** elige el **Tipo**. Para **Música**, elige el **Tono** (tranquilo, corporativo, alegre, tensión o inspirador), el **Modelo** y la **Duración**, de 60 a 120 segundos. Para **Efecto**, elige el **Uso** (whoosh, pop, clic, campana o alerta) y la duración, de 1 a 5 segundos.
2. Si quieres afinar el resultado, escribe un **Detalle**, en inglés (por ejemplo, «industrial plant ambience»). La música sale siempre sin voz.
3. Antes de pedirla ves el **Costo previsto**. Pulsa **Generar**: la pieza aparece como **Generando** y, en menos de un minuto, como **Propuesta**.
4. Escúchala. Su ficha dice el modelo, las instrucciones que se usaron, la duración, el costo y la referencia de la petición.
5. Si al repetirse el final empalma con el inicio sin corte, marca **El final empalma con el inicio**. Pulsa **Aprobar** para que el equipo la pueda elegir; la ficha guarda quién la aprobó y cuándo. Si no sirve, pulsa **Descartar**.
6. Una pieza aprobada se puede **Retirar**: deja de aparecer para elegir, pero las cápsulas que ya la usan no cambian.

Si la generación falla, la pieza queda en **Error** con el motivo y puedes **Quitarla** de la lista.

## 18. Sitio web (superadmin)

### 18.1 Sitio web: resumen, páginas y contenido

**Qué es.** El sitio comercial de Aptio SCORM: páginas, bloques, menú, pie, versiones y publicación.

**Por qué.** Cambias el sitio sin programar, con vista previa y vuelta atrás.

**Cómo se usa.**

Quien tiene el usuario de **superadmin de la plataforma** entra directo a **Sitio web › Resumen**. Las demás opciones del grupo son Páginas, Contenido, Blog, SEO y SEO para IA.

**Resumen.** Muestra cómo le va al sitio comercial, para decidir dónde invertir:

1. Elige el período arriba a la derecha: **7 días**, **30 días** (viene marcado) o **Trimestre**. Los días van en hora de Lima y hoy cuenta.
2. Los cuatro indicadores son **Visitas**, **Leads**, **Demos agendadas** y **Suscripciones nuevas**. Debajo de cada cifra ves cuánto subió o bajó frente al período anterior del mismo largo, o «Sin datos del período anterior». Suscripciones nuevas muestra «—» hasta que lleguen las suscripciones.
3. **Visitas y conversiones** dibuja por día las visitas (escala de la izquierda) y los leads y demos (escala de la derecha), con una frase que resume el período. En **Ver los datos por día** está la misma información en una tabla.
4. **Origen de los leads** reparte los leads del período por canal (Formulario, Popup, Chatbot, Agendador, Suscripción, Boletín o Asistente IA); los porcentajes siempre suman 100 %.
5. **Páginas con más conversiones** lista hasta 5 páginas: cuántas visitas empezaron en ella, cuántos leads entraron por ella y la conversión. **Ver páginas** lleva a Páginas.
6. **Próximas demos** muestra las 5 siguientes citas confirmadas; **Agendamiento** lleva a la agenda.
7. Al final sigue la cuenta de páginas publicadas, programadas o en borrador, con **Ir a Páginas**.

Los leads y las demos son los mismos de Captación. Las visitas se cuentan sin cookies ni datos personales: no cuentan los buscadores ni los robots, ni tus visitas cuando entras al sitio con tu sesión de superadmin. Empiezan a contarse cuando publicas el sitio después de esta actualización.

En **Sitio web › Páginas** están todas las páginas del sitio comercial, con su ruta, idioma, estado y fecha.

**Sitio inicial.** En un entorno nuevo, el equipo técnico puede cargar un sitio de partida para que no empieces de cero: el Inicio (con portada, cifras, pasos, funcionalidades, LMS, testimonios, planes, preguntas frecuentes y llamado a la acción), Precios, Agendar demo y Contacto, con el menú y el pie. Todo llega en **borrador**: revisa cada página, cambia los textos que quieras y publícala desde aquí. Las cifras y los testimonios son de ejemplo y van marcados como ficticios: en el sitio de pruebas se ven con el aviso «Dato de ejemplo», y en producción no se pueden publicar hasta que los reemplaces por datos reales en **Contenido**.


1. **Nueva página:** escribe el título, la ruta (empieza con `/` y solo lleva minúsculas, números y guiones, por ejemplo `/precios` o `/sectores/mineria`) y el idioma, y pulsa **Crear borrador**. No puede haber dos páginas con la misma ruta en el mismo idioma.
2. **Publicar:** la página se ve en el sitio desde ese momento y entra al sitemap. Publicar una página también publica todo lo que tengas pendiente (ver «Publicar cambios y versiones»).
3. **Programar:** elige el día y la hora **de Lima** y pulsa **Programar publicación**. La página se publica sola a esa hora (en menos de un minuto). La hora tiene que ser futura.
4. **Pasar a borrador:** la página deja de verse en el sitio y sale del sitemap (también publica lo pendiente). Si cambias la ruta de una página publicada, la anterior lleva sola a la nueva (ver «SEO»).
5. **Borrar:** solo para borradores. Pide confirmación y no se puede deshacer.

Un borrador o una página programada no se ven en el sitio: quien abra su dirección recibe «no encontrada».

**Menú principal y pie de página.** Debajo de la lista de páginas están las tarjetas **Menú principal** (los enlaces de la cabecera; el menú del celular muestra los mismos, en el mismo orden) y **Pie de página** (columnas, cada una con sus enlaces).

1. **Agregar:** pulsa **Agregar enlace** (o **Agregar columna** en el pie), escribe el texto y la ruta y pulsa **Agregar**. Entra al final y **oculto**. La ruta es una página del sitio, como `/precios`, una sección, como `/#testimonios`, o una dirección que empiece con `https://`, que se abre en otra pestaña y se marca «Externo». Las columnas del pie no necesitan ruta.
2. **Editar:** cambia el texto o la ruta y pulsa **Guardar**. Solo se acepta texto, sin etiquetas HTML, y no se aceptan direcciones con `http://` ni `javascript:`.
3. **Mostrar u ocultar:** con el interruptor. Ocultar no borra: al volver a mostrarlo aparece igual. Ocultar una columna del pie oculta todos sus enlaces, y una columna sin enlaces visibles no se ve.
4. **Cambiar el orden** con las flechas ↑ y ↓ (también con el teclado). En el pie, las columnas se ordenan entre sí y los enlaces dentro de su columna.
5. **Borrar** pide confirmación. Borrar una columna borra también sus enlaces.

La línea **En el sitio** de cada tarjeta muestra lo que verá el visitante cuando publiques. Los cambios del menú y del pie llegan al sitio con **Publicar cambios**.

**Editar los bloques de una página.** En Páginas, pulsa **Editar** en la página que quieras. Se abre el **Editor de página** con sus bloques en el orden en que se ven en el sitio (Portada, Cifras, Logos de clientes, Testimonios…). Arriba a la derecha puedes cambiar a otra página.

1. **Agregar bloque:** elige el tipo en la lista y pulsa **Agregar bloque**. Entra al final y **oculto**, para que no aparezca en el sitio antes de tiempo.
2. **Mostrar u ocultar:** usa el interruptor de cada bloque. El contador «N visibles» se actualiza. Un bloque oculto se ve tachado y con línea punteada, y **conserva sus datos**: al volver a mostrarlo aparece igual que antes.
3. **Cambiar el orden:** usa las flechas ↑ y ↓ de cada bloque (también con el teclado: Tab hasta la flecha y Enter). La flecha de subir del primero y la de bajar del último están desactivadas.
4. **Borrar:** pide confirmación y se pierden los datos del bloque. Si solo quieres que no se vea, mejor ocúltalo.

**Contenido del sitio.** En **Sitio web › Contenido** están los datos que usan los bloques de todas las páginas, en siete pestañas: Cifras, Testimonios, Logos, Funcionalidades, Pasos, LMS y Preguntas. Con el teclado, las flechas izquierda y derecha pasan de una pestaña a otra.

1. **Agregar:** completa los campos y pulsa **Guardar**. El elemento entra al final y **oculto**.
2. **Editar:** cambia los campos y pulsa **Guardar** (se activa solo cuando hay cambios). Solo se acepta texto: si escribes etiquetas HTML como `<b>`, se rechaza.
3. **Mostrar u ocultar:** con el interruptor. Un elemento oculto deja de verse en **todas** las páginas y conserva sus datos.
4. **Cambiar el orden** con las flechas ↑ y ↓, y **borrar** con confirmación.

**Datos ficticios.** Si un dato es inventado (por ejemplo, un testimonio de ejemplo), marca su casilla **Ficticio**: aparece el distintivo «Ficticio» y sube el contador **Datos ficticios visibles** de arriba. Mientras haya alguno visible:

- **En el sitio real (producción)** no se puede publicar: al pulsar **Publicar** o **Publicar cambios** aparece la lista de los datos ficticios y el botón **Ocultar todos los ficticios**, que los oculta y publica la página en un solo clic. Una página programada espera y se publica sola cuando ya no queda ninguno. El sitio real nunca muestra un dato ficticio.
- **En el sitio de pruebas** la página se publica igual y aparece un aviso con la cantidad.

El mismo botón **Ocultar todos los ficticios** está en Contenido. También oculta los planes marcados como ficticios; para volver a mostrarlos, ve a **Ventas › Planes**. Ocultarlos no los borra ni les quita la marca.

Las preguntas sin página salen en el bloque Preguntas de todas las páginas; si les pones una ruta (por ejemplo `/precios`), salen además solo en esa página. Los logos por ahora son solo el nombre. Un elemento se ve en el sitio solo si su página está publicada y su bloque está visible.

Los cambios de bloques y de contenido llegan al sitio con **Publicar cambios**. Si la página está en borrador o programada, el sitio no muestra nada de ella. El SEO de la página está en la pestaña **SEO** del editor (ver «SEO»); la edición del contenido de cada bloque llegará en próximas entregas.

**Vista previa.** Debajo de los bloques, en el Editor de página, la **Vista previa** muestra cómo queda la página con lo que hay ahora en el panel, aunque no esté publicada: el menú, los bloques visibles en su orden con los textos de sus elementos y el pie. Los datos ficticios salen marcados «Ficticio». Con **Escritorio (1280 px)** y **Celular (390 px)** cambias el ancho; en Escritorio desliza a los lados para ver toda la página. Se actualiza sola al mostrar, ocultar u ordenar un bloque. Por ahora muestra la estructura de la página; el diseño final de cada bloque llegará con el sitio público.

**Publicar cambios y versiones.** Lo que cambias en bloques, contenido, menú y pie no se ve en el sitio hasta que publicas. Arriba de Páginas y del Editor de página está el distintivo **Cambios sin publicar** (o **Sitio al día**) y el botón **Publicar cambios**, que publica todo el sitio de una vez y guarda una **versión**. Publicar o pasar a borrador una página, o una página programada al llegar su hora, también crea una versión.

La tarjeta **Versiones**, al final de Páginas, lista las últimas 50 con su número, fecha, quién la publicó y cómo (Publicar cambios, una página, programada o restauración). La que ve el público lleva **En el sitio**.

Para volver atrás, pulsa **Restaurar** en una versión anterior y confirma con **Sí, restaurar**. El sitio vuelve a mostrar exactamente esa versión y se guarda como una versión nueva (por ejemplo, restaurar la 1 cuando el sitio está en la 3 crea la 4). Lo que estás editando en el panel **no cambia**: por eso, después de restaurar, puede aparecer **Cambios sin publicar**. En el sitio real no se puede restaurar una versión que tenga datos ficticios.

**Ver el sitio.** En la tarjeta **Versiones**, el botón **Ver el sitio** abre en otra pestaña el sitio tal como lo ve el público. Después de cada publicación el sitio se prepara solo y el distintivo de la tarjeta lo indica:

- **Preparando el sitio:** el sitio se está preparando; en unos segundos muestra la versión nueva. La tarjeta se actualiza sola.
- **Sitio listo:** el público ya ve la versión que dice **En el sitio**.
- **Error al preparar el sitio:** el público sigue viendo la versión anterior. La tarjeta muestra el motivo; se vuelve a intentar con la próxima publicación.

El sitio público tiene un diseño editorial: secciones numeradas, textos a la izquierda y muestras del curso dibujadas en la propia página. **Cada funcionalidad lleva una muestra según su etiqueta** en **Sitio web › Contenido › Funcionalidades**: si la etiqueta (o, si no, el título) habla de revisión, personaje o voz, idiomas, interacciones o accesibilidad, navegación, entregas o generación con IA, sale la muestra de ese tema; con cualquier otra etiqueta, la funcionalidad sale solo con su texto. El primer elemento de Preguntas aparece abierto. Después de una actualización del diseño, publica de nuevo el sitio para que los visitantes lo vean.

El sitio público carga rápido en el celular y se puede recorrer con el teclado. En el celular el menú se abre con el botón **Menú**. Los enlaces a otros sitios se abren en otra pestaña. Una dirección que no existe muestra **Página no encontrada** con el botón **Ir al inicio**. Los cambios pueden tardar hasta un minuto en verse. En el sitio de pruebas, arriba aparece un aviso y cada dato ficticio lleva la marca «Dato de ejemplo».

Si otra persona escribe la dirección del sitio web en el navegador, ve «Página no encontrada».

### 18.2 Ajustes del sitio

**Qué es.** Los datos generales: dominio, logo, contacto, analítica y modo mantenimiento.

**Por qué.** Un solo lugar para lo que aparece en todo el sitio.

**Cómo se usa.**

En **Configuración › Ajustes del sitio** el superadmin define los datos generales del sitio comercial. Cada tarjeta se guarda con su propio botón. Si algo no es válido, la tarjeta lo dice antes de guardar.

**Dominio e identidad.**

1. **Dominio:** escribe solo el dominio, sin `https://` ni rutas (por ejemplo `aptioscorm.com`). Es la dirección que ven los buscadores.
2. **Comprobar el dominio:** revisa si el dominio guardado abre con un certificado de seguridad válido. Muestra **SSL activo · vence** con la fecha, o el problema encontrado. El certificado lo gestiona el equipo que publica el sitio; aquí solo se comprueba.
3. **Nombre del sitio:** sale en el título de cada página, en la cabecera y en el pie. Hasta 60 caracteres y solo texto.
4. **Logo y favicon:** pulsa **Subir logo** o **Subir favicon** y elige un archivo SVG o PNG de hasta 200 KB. Se ve una miniatura y puedes cambiarlo o quitarlo. Sin logo, el sitio usa el de Aptio.

El dominio, el nombre, el logo y el favicon llegan al sitio con **Publicar cambios** (en Sitio web › Páginas).

**Contacto.**

- **Botón de WhatsApp:** con el interruptor se muestra un botón verde flotante en todas las páginas del sitio. Para mostrarlo hay que escribir el número con el código de país (por ejemplo `+51 987 654 321`). El **mensaje inicial** es opcional y aparece escrito cuando el visitante abre el chat. El botón llega al sitio con **Publicar cambios**.
- **Correo que recibe los leads:** vale desde que lo guardas. Con **Enviar correo de prueba** confirmas que llega.

**Analítica.** Guarda los identificadores de Google Analytics 4 (empieza con `G-`), Tag Manager (empieza con `GTM-`) y Meta Pixel (de 10 a 20 dígitos). Llegan al sitio con **Publicar cambios** y cada etiqueta se activa solo para los visitantes que acepten su categoría en el aviso de cookies: Google Analytics 4 y Tag Manager son **Analítica**, Meta Pixel es **Publicidad**. Lo que cargue tu contenedor de Tag Manager corre bajo «Analítica»: no pongas en él etiquetas de publicidad, y las de proveedores que no sean Google no cargan.

**Privacidad.** Controla el aviso de cookies del sitio (Ley 29733).

- **Mostrar banner de cookies:** viene encendido. El aviso aparece solo si hay al menos un identificador en Analítica; si no hay ninguno, la tarjeta te lo recuerda. Si lo apagas, el sitio no muestra el aviso y no carga ninguna etiqueta.
- **Versión de la política:** el número de la política de cookies vigente. Si cambias la política de privacidad, pulsa **Pedir de nuevo el consentimiento** y confirma con **Sí, subir la versión**: al publicar, el sitio vuelve a preguntar a todos los visitantes.
- Los cambios de esta tarjeta llegan al sitio con **Publicar cambios**.

**Lo que ve el visitante.** Abajo de la página, un aviso con **Rechazar**, **Configurar** y **Aceptar**, que no mueve el contenido. **Configurar** abre las preferencias: **Necesarias** (siempre activas), **Analítica** y **Publicidad**, con **Guardar preferencias**. La decisión se recuerda 12 meses en ese navegador; después, o si subes la versión de la política, se vuelve a preguntar. El pie de cada página tiene **Configurar cookies** para cambiar la decisión cuando quiera; al retirar un permiso, la página se recarga y se borran las cookies de esas etiquetas. Si publicaste una página `/privacidad`, el aviso la enlaza. Todo funciona con el teclado y con lector de pantalla, en español y en inglés.

**Mantenimiento.** Sirve para pausar el sitio mientras se hacen cambios grandes.

1. Escribe, si quieres, un **mensaje para los visitantes** (por ejemplo «Volvemos hoy a las 3 p. m.»).
2. Activa el interruptor **Modo mantenimiento** y confirma con **Sí, activar**.
3. Desde ese momento, cualquier visitante que entre a cualquier página ve **Volvemos pronto** con tu mensaje. Los buscadores lo entienden como una pausa y no pierden las páginas.
4. Tú, con tu sesión de superadmin, sigues viendo el sitio normal, con un aviso arriba que te recuerda que está en mantenimiento.
5. Para terminar, apaga el interruptor. El cambio se aplica al instante, sin publicar.

### 18.3 Landings por sector

**Qué es.** Páginas pensadas para un sector, con sus testimonios y preguntas.

**Por qué.** Habla el idioma de cada sector y mejora la conversión de sus campañas.

**Cómo se usa.**

Una **landing de sector** es una página del sitio pensada para un sector (por ejemplo «Minería y energía»), con su propia portada, sus testimonios y sus preguntas. Se publica en la dirección `/sectores/` seguida del nombre del sector.

**Crear una landing.**

1. En **Sitio web › Páginas**, pulsa **Nueva landing de sector**.
2. Escribe el **Sector** y elige el **Idioma**. Debajo ves la dirección que tendrá (por ejemplo `/sectores/mineria-y-energia`).
3. Pulsa **Crear landing**. Se abre el **Editor de página** con la landing en **borrador** y los bloques de la plantilla ya puestos y **ocultos**: Portada, Cifras, Cómo funciona, Testimonios, Preguntas frecuentes, Blog y Llamada final.

En la lista de Páginas, la columna **Tipo** marca las landings con **Sector** y el nombre del sector; las demás páginas dicen **General**.

**Completar la landing.** En el Editor de página, la tarjeta **Página** tiene la sección **Landing de sector**:

- **Sector:** debajo dice cuántos testimonios de ese sector hay. Si cambias el nombre, avisa cuántos dejan de coincidir. La dirección de la landing no cambia.
- **Título** y **Texto de la portada:** es lo primero que ve el visitante, en lugar de la portada del inicio.
- **Meta título:** el título que aparece en la pestaña del navegador y en los buscadores (hasta 60 caracteres). La meta descripción y el resto del SEO de la landing están en la pestaña **SEO** del editor (ver «SEO»).
- **Categoría inicial del blog** (opcional): el bloque Blog empezará filtrado por esa categoría cuando el blog esté conectado.

Pulsa **Guardar landing**. Solo se acepta texto, sin etiquetas HTML. Luego muestra los bloques que quieras con su interruptor.

**Publicar.** Una landing **sin título y texto de portada o sin meta título no se puede publicar ni programar**: la sección dice qué falta y, si pulsas **Publicar** en Páginas, aparece el mismo aviso. Cuando está completa, dice «Tiene portada y meta título: se puede publicar». Publícala desde Páginas como cualquier otra página.

**Qué muestra la landing en el sitio.**

- **Testimonios:** los que tienen ese sector. Si no hay ninguno, muestra todos los testimonios visibles.
- **Preguntas:** las asignadas a la dirección de la landing, las del inicio y las que no tienen página.
- **Bloque Sectores del inicio y columna Sectores del pie:** listan solo las landings **publicadas**, con un enlace a cada una. Una landing en borrador no aparece y su dirección muestra «Página no encontrada».

**Asignar testimonios a un sector.** En **Contenido › Testimonios**, el campo **Sector** de cada testimonio es una lista con **General** (vale para todas las landings) y los sectores de las landings creadas. Elige el sector, pulsa **Guardar** y publica los cambios.

### 18.4 Sitio en inglés

**Qué es.** Las páginas, el menú y el pie en inglés.

**Por qué.** Para captar clientes fuera del Perú.

**Cómo se usa.**

El sitio puede tener una versión en inglés, con sus propias páginas, contenido, menú y pie. Las páginas en inglés se publican en direcciones que empiezan con `/en` (por ejemplo `/en/precios`, y `/en` para el inicio).

**Crear las páginas en inglés.** En **Sitio web › Páginas**, al crear una página o una landing elige el **Idioma** Inglés. Usa la misma dirección que su página en español (por ejemplo `/precios`): así el sitio sabe que son la misma página en dos idiomas.

**Cargar el contenido en inglés.** En **Sitio web › Contenido**, arriba de las pestañas, elige **Inglés**. Verás solo los elementos en inglés (cifras, testimonios, preguntas…), con su propio orden. Agrega, ordena, muestra u oculta igual que en español; lo que hagas en un idioma no cambia el otro. Vuelve a **Español** para ver los de siempre.

**Menú y pie en inglés.** En **Sitio web › Páginas**, arriba de las tarjetas **Menú principal** y **Pie de página**, elige **Inglés**. Las tarjetas muestran el menú y el pie de las páginas en inglés. Escribe las direcciones de los enlaces con `/en` (por ejemplo `/en/precios`). Un enlace de una columna del pie es del mismo idioma que su columna.

**El selector ES · EN del sitio.** En la cabecera, y dentro del botón **Menú** en el celular, el visitante ve **ES · EN** para cambiar de idioma:

- Aparece cuando el inicio del otro idioma (`/en` o `/`) está publicado.
- Si la página que está viendo también está publicada en el otro idioma, lo lleva a esa misma página; si no, lo lleva al inicio de ese idioma.
- Para ocultarlo, ve a **Configuración › Ajustes del sitio**, tarjeta **Idiomas**, y apaga **Mostrar selector ES/EN**. Viene encendido. El cambio llega al sitio con **Publicar cambios**.

**Para los buscadores.** Cuando una página está publicada en los dos idiomas, el sitio les avisa a los buscadores que una es la traducción de la otra. Si una de las dos está en borrador, no lo hace.

**Ten en cuenta:** los textos fijos de los bloques en inglés (por ejemplo los títulos de las secciones y la llamada final) son una traducción inicial que se revisará. Los datos ficticios en inglés también impiden publicar en producción y se ocultan con **Ocultar todos los ficticios**.

### 18.5 Blog

**Qué es.** Los artículos de WordPress dentro del sitio.

**Por qué.** El equipo escribe donde ya sabe y el sitio los muestra solo.

**Cómo se usa.**

Los artículos del blog se escriben y se publican en WordPress. El sitio muestra, al final de cada página que tenga el bloque **Blog (WordPress)**, los artículos más nuevos con un filtro por categoría, y en el pie la columna **Últimos artículos** con los tres más nuevos. En **Sitio web › Blog** eliges qué se muestra.

**Conectar el WordPress.** En la tarjeta **Conexión**, escribe la **URL de WordPress** (empieza con `https://`, por ejemplo `https://blog.tuempresa.com`), elige cada cuánto se **sincroniza** (cada 15 minutos, cada 30 minutos o cada hora), cuántos **artículos por filtro** muestra la sección (de 3 a 12; 6 por defecto) y si muestra la **imagen** y el **autor**. Pulsa **Guardar**: la primera sincronización empieza en unos segundos. Para desconectar, borra la URL y guarda: la sección Blog y la columna del pie dejan de salir.

**Sincronizar ahora.** El botón de arriba trae enseguida lo publicado en WordPress, sin esperar la frecuencia. Solo llegan los artículos publicados y sin clave: los borradores, los privados y los protegidos con contraseña no se muestran. La tarjeta **Conexión** dice cuándo fue la última sincronización. Si WordPress no responde, verás el error en rojo; el sitio sigue mostrando los artículos de la última vez que funcionó.

**Categorías.** Las categorías visibles son los filtros de la sección, en el orden de la lista; cámbialo con las flechas ↑ y ↓. Al lado de cada una ves cuántos artículos tiene. Apaga el interruptor para ocultar una categoría: deja de salir como filtro y sus artículos dejan de mostrarse, salvo los que también estén en otra categoría visible. Una categoría nueva en WordPress llega visible, al final.

**Artículos.** La tabla lista los artículos publicados, del más nuevo al más viejo. Apaga **Mostrar** para ocultar uno; **Editar en WordPress** abre ese artículo en WordPress en otra pestaña. Lo que ocultes sigue oculto aunque lo edites en WordPress.

**Sin publicar.** Todo lo de esta vista llega al sitio en unos segundos: no hace falta **Publicar cambios**.

**En el sitio.** El visitante elige una categoría y ve sus artículos; funciona con el dedo, el ratón y el teclado (las flechas cambian de filtro). **Ver todos los artículos en el blog** lo lleva a WordPress. En una landing por sector, la sección empieza en su **Categoría inicial del blog** (18.3); si esa categoría está oculta, empieza en **Todas**.

### 18.6 SEO

**Qué es.** Título, descripción, redirecciones y robots de cada página.

**Por qué.** Para aparecer bien en Google.

**Cómo se usa.**

**SEO de cada página.** En el editor de una página, la columna de la derecha tiene dos pestañas: **Página** y **SEO**. En **SEO** están:

- **Ruta de la página:** si la página ya está publicada y la cambias, la ruta anterior lleva sola a la nueva (redirección 301) y lo ves en el aviso al guardar.
- **Meta título:** el título de la pestaña del navegador y de Google, hasta 60 caracteres. El contador dice cuántos llevas y cuántos sobran. Si lo dejas vacío se usa el título de la página con el nombre del sitio.
- **Meta descripción:** el texto que muestra Google bajo el título, hasta 160 caracteres, con su contador.
- **URL canónica** (opcional): la dirección que Google debe tomar como la principal. Vacía, es la de la página. Puede ser una ruta del sitio, como `/precios`, o una dirección que empiece con `https://`.
- **Datos estructurados:** ayudan a Google a entender la página. **WebPage** sirve para casi todas; **FAQPage** arma las preguntas visibles de la página; **Product**, para una página de producto o de planes.
- **Indexar en buscadores:** apágalo para que Google no muestre la página; sale también del sitemap.

La **Vista previa en Google** cambia mientras escribes. Pulsa **Guardar SEO**; si la página está publicada, llega al sitio con **Publicar cambios**.

**Sitio web › SEO.** Reúne lo de todo el sitio:

- **Problemas:** las páginas sin meta descripción, con títulos o descripciones demasiado largos o sin indexar, y las redirecciones que llevan a una página que no existe o no está publicada. Los más graves van primero. **Corregir** abre la pestaña SEO de esa página o la redirección.
- **Redirecciones 301:** escribe la ruta vieja en **Desde** y la nueva en **Hacia** y pulsa **Agregar**. Las dos son rutas del sitio en minúsculas, como `/precios-2025` y `/precios`. No se acepta una redirección hacia sí misma, en círculo o en cadena, ni desde una página publicada o desde el inicio. Con el interruptor la activas o la pausas, y **Borrar** pide confirmación.
- **robots.txt:** la vista previa muestra el archivo que leen los buscadores. En **Reglas extra** puedes sumar líneas `Allow:` y `Disallow:` (por ejemplo `Disallow: /gracias`) y comentarios que empiecen con `#`, y pulsa **Guardar reglas**. No se acepta bloquear todo el sitio.

Las redirecciones y las reglas de robots.txt llegan al sitio con **Publicar cambios**. En el sitio de pruebas los buscadores siguen bloqueados.

### 18.7 SEO para IA

**Qué es.** Lo que ayuda a que los asistentes de IA encuentren y citen el sitio.

**Por qué.** Cada vez más compradores preguntan a un asistente en lugar de buscar.

**Cómo se usa.**

Cada vez más personas preguntan a un asistente de IA (ChatGPT, Claude, Gemini, Perplexity) en lugar de buscar en Google. **Sitio web › SEO para IA** reúne lo que ayuda a que esos asistentes encuentren y citen el sitio. Tiene cuatro tarjetas:

**Preguntas objetivo.** Son las preguntas con las que quieres que un asistente mencione la marca, por ejemplo «mejor herramienta para crear cursos SCORM con IA».

- Escribe la pregunta en **Nueva pregunta objetivo** y pulsa **Agregar pregunta**. Lleva de 5 a 200 caracteres, no se puede repetir y la lista admite hasta 50.
- Para saber si te mencionan, haz tú la pregunta en cada asistente y marca el resultado en su lista: **Sí**, **No** o **Sin revisar**. La herramienta guarda la fecha de la revisión y no consulta a los asistentes por su cuenta.
- **Borrar** pide confirmación.

**Rastreadores de IA.** Son los programas con los que cada empresa de IA lee los sitios: GPTBot, ClaudeBot, Google-Extended, PerplexityBot y CCBot. Todos están permitidos. Apaga el interruptor de uno para bloquearlo: el sitio se lo indica en robots.txt. Cumplir esa indicación depende de cada empresa.

**llms.txt.** Es un archivo de texto que resume el sitio para los asistentes de IA. Empieza vacío y, mientras lo esté, el sitio no lo tiene.

- **Armar con las páginas publicadas** escribe un borrador con el nombre del sitio y el título, la dirección y la descripción de cada página publicada. No usa IA ni tiene costo.
- Corrige el texto a mano si hace falta (hasta 20 000 caracteres, solo texto; el contador dice cuántos llevas) y pulsa **Guardar llms.txt**.
- Para quitar el archivo, borra todo el texto y guarda.

**Sugerencias de la IA.** Pulsa **✦ Proponer contenido** (arriba a la derecha) y la IA revisa tus preguntas objetivo y las páginas del sitio, y propone páginas nuevas o preguntas frecuentes que ayudarían a responderlas. Necesitas al menos una pregunta objetivo.

- Cada sugerencia dice qué es (**Página nueva** o **Pregunta frecuente**), su texto y **por qué** la propone.
- **Crear borrador** crea la página en borrador o la pregunta frecuente oculta; **Crear borradores** lo hace con todas. **Descartar** la quita de la lista.
- **Nada se publica solo.** La página queda en borrador, con su ruta, meta título y meta descripción, para que la completes en el editor (el aviso trae el enlace **Abrir el borrador**). La pregunta queda oculta en **Contenido › Preguntas**, para que revises la respuesta y la muestres.
- Si la IA pide revisar algo antes de publicar (por ejemplo, completar cifras reales), lo ves en una nota bajo la lista.
- La tarjeta también dice cuántas páginas publicadas usan los datos estructurados de preguntas frecuentes (FAQPage), que los asistentes leen con facilidad; se eligen en la pestaña SEO de cada página.

Los cambios en los rastreadores y en llms.txt llegan al sitio con **Publicar cambios**. En el sitio de pruebas todos los rastreadores siguen bloqueados.

## 19. Captación (superadmin)

### 19.1 Leads y CRM

**Qué es.** Las personas que dejan sus datos, con su origen, su etapa y su envío al CRM, y el borrado a pedido del titular.

**Por qué.** Ventas sabe a quién llamar y de dónde vino, y la empresa cumple la Ley 29733 de protección de datos.

**Cómo se usa.**

Un **lead** es una persona que deja sus datos en el sitio para que ventas la contacte. **Captación › Leads y CRM** muestra todos los que llegan, con el canal por el que llegaron y la página por la que entraron al sitio.

**Recibir leads.** Agrega el bloque **Formulario de contacto** a una página del sitio (por ejemplo, Contacto) y publícala. El formulario pide nombre, correo de trabajo, empresa y mensaje (estos dos, opcionales) y la casilla de aceptación del tratamiento de datos personales (Ley 29733), que es obligatoria. Si tienes publicada la página `/privacidad`, la casilla la enlaza. Al enviarlo, la persona ve «Recibimos tus datos» y, si configuraste el **correo que recibe los leads** en Ajustes del sitio, llega un aviso a ese correo. El formulario funciona aunque el navegador tenga desactivado JavaScript.

**La lista.** Cada fila es un lead, del más nuevo al más antiguo, de a 25 por página:

- **Contacto:** nombre, empresa y correo. Si la persona escribió más de una vez, dice cuántos contactos lleva.
- **Origen:** el canal (Formulario, Popup, Chatbot, Agendador, Suscripción, Boletín). Si llegó desde un asistente de IA como ChatGPT o Perplexity, dice **Asistente IA** y debajo «vía» el canal por el que dejó sus datos.
- **Entrada:** la primera página que visitó y la campaña (UTM) del enlace por el que llegó, por ejemplo «linkedin / social», o «directo» si no venía de una campaña.
- **Etapa:** dónde está en el embudo: Nuevo, Contactado, Demo, Propuesta, Ganado o Perdido. Cámbiala en la misma fila; el cambio queda registrado.
- **Fecha:** cuándo llegó, en hora de Lima.

Cada correo es un solo lead: el origen, la entrada y la campaña son los de su primer contacto. Si vuelve a escribir, no se duplica: se suma a su historial y se completan los datos que faltaban.

**Filtrar y exportar.** Usa **Origen** y **Etapa** para ver solo una parte. **Exportar CSV** descarga los leads con los filtros que elegiste, listos para abrir en una hoja de cálculo (hasta 5 000 por archivo). Cada exportación queda registrada.

**Enviar los leads al CRM.** Debajo de la lista hay tres tarjetas:

- **Conexiones:** HubSpot, Pipedrive, Zoho CRM y Webhook, cada uno con su interruptor. Cada CRM dice **Clave configurada** o **Falta la clave**; la clave la configura el equipo técnico en el servidor, no se escribe en el panel. Al activar una conexión se le envían los leads nuevos, los que vuelven a escribir y cada cambio de etapa; los leads anteriores no se envían.
- **Mapeo de campos:** elige el CRM y escribe, para cada campo del sitio (nombre, empresa, origen, etapa, UTM…), la propiedad del CRM donde va. Un campo vacío no se envía. El correo va siempre a su propiedad, porque con él el CRM encuentra el contacto y no lo duplica. **Volver al de por defecto** recupera el mapeo inicial.
- **Webhook:** para enviar los leads a otro sistema. Escribe su dirección (empieza con https://) y pulsa **Guardar URL**. La **clave para verificar la firma** se crea al activar el webhook: **Copiar** la copia para pegarla en tu sistema y **Regenerar** crea otra (pide confirmación; la anterior deja de valer). **Enviar prueba** manda un lead de ejemplo. La tarjeta explica cómo tu sistema comprueba que el envío viene de Aptio SCORM.

La columna **CRM** de cada lead dice **Sincronizado**, **Pendiente**, **Error** con el motivo, o **Sin enviar** si no había conexiones activas. Si un CRM no recibe el lead, se reintenta solo 3 veces (a los 30 segundos, 2 minutos y 8 minutos); si sigue sin entrar, queda en Error. Corrige la causa (por ejemplo, la clave o el mapeo) y pulsa **Reintentar** en la fila.

**Borrar los datos a pedido del titular (Ley 29733).** Si una persona pide que borren sus datos, en **Leads y CRM** usa la tarjeta **Borrar datos a pedido del titular**: escribe su correo y el motivo, pulsa **Borrar** y confirma. Se borra su lead, sus citas pasadas quedan anónimas y las que venían se cancelan. La respuesta lista las copias que quedaron en los CRM conectados (HubSpot, Pipedrive, Zoho o el webhook): pide su borrado allí, porque el sitio no las borra. La auditoría guarda solo una huella del correo, no el correo.

**Los leads no se guardan para siempre.** Un lead sin actividad durante 2 años (730 días) se borra solo, y las citas de esa antigüedad quedan anónimas.

### 19.2 Popups

**Qué es.** Avisos sobre el sitio para invitar a dejar el correo o ir a otra página.

**Por qué.** Convierten visitas en leads sin interrumpir de más.

**Cómo se usa.**

Un **popup** es un aviso que aparece sobre el sitio para invitar al visitante a dejar su correo o a ir a otra página, por ejemplo para descargar una guía o agendar una demo. Se administran en **Captación › Popups**.

**Tipos.** Hay tres:

- **Modal:** una ventana en el centro que oscurece el resto de la página.
- **Deslizable:** una tarjeta en la esquina inferior que no interrumpe la lectura.
- **Barra:** una franja abajo de la pantalla, por ejemplo para un anuncio.

**Crear un popup.** Pulsa **Nuevo popup** y completa:

- **Nombre interno:** solo lo ves tú en el panel.
- **Tipo** e **Idioma:** un popup en español solo sale en las páginas en español, y uno en inglés, en las de inglés.
- **Disparador:** cuándo aparece.
  - **Al cargar:** apenas se abre la página.
  - **Tiempo:** después de unos segundos.
  - **Desplazamiento:** cuando el visitante bajó un porcentaje de la página.
  - **Intención de salida:** cuando el puntero se va hacia arriba para cerrar la pestaña. En celulares y tabletas no se usa, porque no se puede saber.
  - **Clic en elemento:** cuando el visitante pulsa un enlace del contenido que apunta a `#popup-` seguido del código del popup.
  - La barra siempre aparece al cargar.
- **Frecuencia (días):** cada cuántos días puede volver a verlo la misma persona. Lo mínimo son 7 días.
- **Páginas:** una por línea. Por ejemplo, `/` para el inicio, `/precios` para esa página, `/blog/*` para el blog y todo lo que cuelga de él, o `*` para todo el sitio. Los popups nunca aparecen en las páginas de pago.
- **Título**, **Texto** y **Botón:** lo que lee el visitante.
- **Al pulsar el botón:** hay dos opciones.
  - **Pedir el correo:** muestra un campo de correo y la casilla de aceptación del tratamiento de datos (Ley 29733). El correo entra a **Leads y CRM** con origen «Popup» y la campaña con la que llegó la persona.
  - **Abrir un enlace del sitio:** lleva a una página tuya, por ejemplo `/agendar-demo`.
- **Dato ficticio:** márcalo si el popup es de ejemplo. Un popup ficticio nunca aparece en el sitio real.

Debajo del formulario, **Reglas** resume en una frase dónde, cuándo y cada cuánto se mostrará. Pulsa **Guardar popup**. El popup se crea **apagado**.

**La tabla.** Cada fila es un popup, con su tipo, disparador, páginas, **impresiones** (las veces que se mostró) y **conversión** (el porcentaje que dejó su correo o pulsó el enlace). En cada fila:

- **Interruptor:** lo activa o lo apaga. El cambio se ve en el sitio en menos de un minuto, sin publicar nada.
- **↑ ↓:** cambian el orden. Si dos popups pueden salir en la misma página, se muestra uno solo: el primero cuyo disparador se cumpla.
- **Editar:** cambia cualquier dato.
- **Probar en el sitio:** abre la página en otra pestaña con el popup a la vista. Solo aparece si el popup está activo.
- **Reiniciar:** pone en cero las impresiones y las conversiones, por ejemplo al empezar una campaña nueva.
- **Borrar:** pide confirmación. Para que no se vea, basta con apagarlo.

**Lo que ve el visitante.**

- Cada persona ve un mismo popup como máximo una vez cada 7 días (o cada lo que diga su frecuencia), y nunca más si ya dejó su correo en él.
- En cada página aparece un solo popup.
- Se cierra con la ✕, con **No, gracias** o con la tecla Escape.

### 19.3 Agendamiento de demos

**Qué es.** El calendario donde el visitante reserva su demo solo.

**Por qué.** Elimina los correos de ida y vuelta para coordinar.

**Cómo se usa.**

El **agendador** deja que un visitante del sitio elija día y hora para una demo y la reserve solo, sin escribir correos de ida y vuelta. Se administra en **Captación › Agendamiento**. Todas las horas son **hora de Lima**.

**Asesores.** Son las personas del equipo que dan las demos. Pulsa **Nuevo asesor** y escribe su nombre, su correo y su **enlace fijo de videollamada** (por ejemplo, el de su sala de Google Meet o Zoom, que empieza con `https://`). Ese enlace va en la invitación de cada cita. El interruptor **Recibe citas** apagado hace que no reciba citas nuevas; las que ya tiene siguen.

**Tipos de reunión.** Cada tipo es una reunión que se ofrece, por ejemplo «Demo del generador».

- Pulsa **Nuevo tipo** y completa el **nombre en español**, el **nombre en inglés** (si lo dejas vacío, el sitio en inglés usa el español), la **duración** en minutos (de 15 a 120) y los **asesores** que la pueden dar.
- El tipo se crea **sin ofrecer**. Enciende **Ofrecer [tipo]** cuando quieras que aparezca en el sitio. El cambio vale de inmediato, sin publicar.
- Un tipo sin asesores no se ofrece.
- Con **↑ ↓** cambias el orden en que aparecen en el sitio. **Editar** cambia sus datos y **Borrar** lo quita (si ya tiene citas, apágalo para conservarlas).

**Horarios ofrecidos.** La tabla muestra las horas de inicio de lunes a viernes.

- En **Horas de inicio** escribe las horas separadas por comas, por ejemplo `09:00, 10:00, 15:00`.
- **Anticipación mínima:** cuántas horas antes como mínimo se puede reservar (4 por defecto).
- **Se puede agendar hasta:** cuántos días hacia adelante se ofrecen (30 por defecto).
- Pulsa **Guardar horarios**.
- Los **feriados de Perú** del año aparecen en la lista y no se ofrecen nunca.
- Para cerrar otro día (un feriado puente o una capacitación interna), elige la fecha en **Días bloqueados** y pulsa **Bloquear día**. **Desbloquear** lo vuelve a abrir.

**Integraciones y recordatorios.** Hoy las citas usan el **calendario de Aptio**: cada cita ocupa al asesor y ya no se ofrece esa hora con él. Google Calendar y Outlook dicen **Próximamente**. Con **Recordatorios por correo** encendido, el visitante recibe un recordatorio 24 horas y otro 1 hora antes. La invitación siempre se envía.

**Lo que ve el visitante.** En la página **Agendar demo** del sitio:

1. Elige el tipo de reunión, si hay más de uno.
2. Elige un día en el calendario. Los días sin horarios se ven tachados. Con el teclado, las flechas pasan de un día disponible a otro.
3. Elige una hora.
4. Escribe su nombre y su correo de trabajo (la empresa y el LMS son opcionales) y marca la casilla de aceptación del tratamiento de datos (Ley 29733).
5. Pulsa **Confirmar demo**. Ve «Tu demo está agendada» con **Añadir a Google Calendar** y **Descargar .ics**.

Si otra persona tomó esa hora un instante antes, el sitio lo avisa y muestra los horarios actualizados. Sin JavaScript, la página ofrece el formulario de contacto y el botón de WhatsApp.

El visitante recibe la **invitación** por correo con la videollamada, el archivo de calendario y un enlace para **cancelar**; el asesor recibe una copia. El enlace de cancelación pide confirmar con un botón y vale hasta la hora de inicio. Para cambiar la hora, el visitante cancela y reserva otra.

**Las citas.** La lista muestra por defecto las confirmadas desde hoy; cambia **Estado**, **Desde** y **Hasta** para ver otras. En cada cita:

- **Cancelar:** pide confirmación y avisa por correo al visitante y al asesor.
- **Realizada** y **No asistió:** aparecen cuando la cita ya empezó.

Cada reserva entra también a **Leads y CRM** con vía «Agendador» y pasa a la etapa **Demo** (si estaba en Nuevo o Contactado). **Ver página de agenda** abre la página del sitio en otra pestaña.

### 19.4 Chatbot del sitio

**Qué es.** El asistente que responde con la información del sitio y ofrece agendar.

**Por qué.** Atiende a cualquier hora y pasa a una persona cuando hace falta.

**Cómo se usa.**

El **chatbot** es un asistente que responde las preguntas de los visitantes del sitio con la información que el sitio ya publica, y les ofrece agendar una demo o hablar con una persona. Se administra en **Captación › Chatbot**.

**Mostrar u ocultar.** El interruptor **Mostrar chatbot en el sitio**, arriba a la derecha, lo enciende o lo apaga. El cambio vale de inmediato, sin publicar. Viene apagado.

**Identidad y objetivo.**

- **Nombre:** el nombre del asistente (por defecto, Ana).
- **Saludo (español)** y **Saludo (inglés):** el primer mensaje que ve el visitante.
- **Tono:** cercano y profesional, formal o directo.
- **Objetivo principal:** agendar demo, captar lead o derivar a WhatsApp. El asistente lo tiene en cuenta al responder.
- **Horario de traspaso a una persona (hora de Lima):** desde qué hora y hasta qué hora hay alguien del equipo, y qué días. Debajo dice el horario actual.
- Pulsa **Guardar**.

**Respuestas rápidas.** Son los botones que el visitante ve debajo del saludo, por ejemplo «¿Funciona con Moodle?».

- Pulsa **Nueva respuesta**, escribe el **texto en español** (y en inglés, si quieres) y elige qué pasa **al pulsarla**: **Pregunta a la IA** (el asistente responde esa pregunta), **Agendar demo** o **Hablar con una persona**.
- **Subir** y **Bajar** cambian el orden. **Editar** cambia el texto y **Borrar** la quita después de confirmar.
- El interruptor **Mostrar [respuesta]** la muestra u oculta en el chat. Una marcada como **Ficticio** nunca aparece en producción.
- El chat muestra hasta 8.

**Base de conocimiento.** El asistente solo responde con lo que está aquí, y siempre dice de dónde sacó la respuesta:

- Las **páginas publicadas** y las **preguntas frecuentes** del sitio, en el idioma del visitante. La tarjeta dice cuántas toma.
- Las **fuentes** que agregues tú con **Agregar fuente**: un título, el contenido en texto simple (sin etiquetas HTML, hasta 4 000 caracteres) y el idioma. Sirven para datos que no están en el sitio, como los plazos de entrega.
- El interruptor **Usar [fuente]** la deja fuera sin borrarla.

Si la respuesta no está en la base, el asistente dice que no lo sabe y ofrece **Agendar demo** y **Hablar con una persona**. Nunca inventa.

**Conversaciones.** La lista muestra las conversaciones de los últimos 90 días, de la más reciente a la más antigua; después se borran solas. Cada una dice su **resultado**: Respondida, Pidió una persona, Lead, Demo agendada o Sin conversión. Con **Resultado** filtras la lista. Pulsa una para leer los mensajes, las fuentes que citó y los botones que ofreció.

**Probar.** **Abrir el chat en el sitio** abre el sitio en otra pestaña con el chat abierto.

**Lo que ve el visitante.** Un botón abajo a la derecha (encima del de WhatsApp) abre el chat, en todas las páginas menos las de pago. Puede escribir su pregunta o pulsar una respuesta rápida. Con **Agendar demo** elige un horario y deja sus datos sin salir del chat; la cita aparece en **Agendamiento** y el lead entra a **Leads y CRM** con vía «Chatbot» y en la etapa **Demo**. Con **Hablar con una persona**, dentro del horario ve el botón de WhatsApp y siempre puede dejar su correo y su pregunta; fuera del horario se le avisa que le responderán el siguiente día hábil. La conversación sigue si cambia de página, y se cierra con **Escape** o con el botón de cerrar. Todo funciona con el teclado.

## 20. Ventas y facturación (superadmin)

### 20.1 Planes y precios

**Qué es.** Los planes que ve el visitante en Precios, con su precio y lo que incluyen.

**Por qué.** Cambias la oferta sin tocar el sitio.

**Cómo se usa.**

En **Ventas › Planes** decides qué planes ve el visitante en la página **Precios** del sitio, con qué precio y qué incluye cada uno.

**Cada plan es una tarjeta.** Arriba, su nombre y unas etiquetas: **Más elegido**, **Ficticio** u **Oculto**. Debajo, una línea con el precio tal como lo verá el visitante (por ejemplo, «S/ 490 al mes + IGV · S/ 4,704 al año»). En la tarjeta:

- **Mostrar plan** lo pone o lo quita de la página de precios. Los planes no se borran: si ya no lo ofreces, ocúltalo.
- **Destacar como «Más elegido»** marca el plan recomendado. Solo puede haber uno: al destacar otro, el anterior deja de estarlo.
- **Nombre**, **Descripción**, **Precio al mes**, **Precio al año**, **Cápsula adicional**, **Cápsulas al mes**, **Usuarios** y **Texto del botón**. Los precios van en soles, sin IGV y sin decimales. Si dejas vacío el precio al año, se calcula con el descuento anual de la página de precios.
- **Precio a medida** quita el precio: el visitante ve «A medida» y el botón lo lleva a agendar con ventas.
- **Características:** **Agregar característica**, el interruptor para mostrarla u ocultarla y **×** para quitarla.
- **Tope de gasto en IA** (interno, no se publica): **Tope por curso** y **Tope por video**, en dólares y con hasta 2 decimales. Antes de pedir cada ilustración, voz, audio o clip de avatar, se calcula su costo con las tarifas del día; si con ese pedido el curso pasaría su tope, o el clip pasa el suyo, el pedido se detiene sin gastar. Vacío: sin tope.
- **Dato ficticio** marca el plan como de ejemplo: en producción nunca se muestra.
- **↑** y **↓** cambian el orden en la página.
- **Guardar plan** guarda los campos de la tarjeta. Los interruptores se guardan al tocarlos.

**Nuevo plan.** Escribe el nombre; el identificador se completa solo y va en el enlace del plan, así que después no cambia. El plan nace oculto y sin precio: complétalo y muéstralo cuando esté listo.

**Página de precios.** **Mostrar opción anual** agrega a cada plan la línea «o S/ … al año (ahorras S/ …)». **Descuento anual (%)** vale para los planes sin precio al año propio. **Precios con IGV incluido** muestra los precios con el 18 % de IGV. Pulsa **Guardar ajustes**.

**Publicar.** Lo que cambias aquí se ve en el sitio cuando pulsas **Publicar cambios** (arriba a la derecha). Hasta entonces, la página Precios sigue con lo de antes. Si un plan visible está marcado como ficticio, en producción no se puede publicar: el aviso lo nombra y te trae aquí para ocultarlo o desmarcarlo.

**Lo que ve el visitante.** En **Precios** (y en el resumen de planes del inicio, si la página lo tiene), cada plan con su precio al mes o «A medida», la línea anual si la activaste, sus características visibles y la etiqueta **Más elegido** en el destacado. El botón de un plan con precio lleva a **Suscribirse** (22.1); el de un plan a medida lleva a **Agendar demo** con el plan elegido. Si cambias un precio, las suscripciones que ya existan conservan el suyo.

### 20.2 Ingresos del mes

**Qué es.** El resumen del negocio: ingresos recurrentes, altas, bajas e ingreso en riesgo.

**Por qué.** Para decidir con números.

**Cómo se usa.**

Arriba de **Ventas › Planes**, la tarjeta **Ingresos de** (el mes) resume cómo va el negocio. Todos los montos van sin IGV y en soles; si hay clientes que pagan en dólares, el monto en dólares aparece debajo, por separado (no se convierte a soles).

- **Ingreso mensual recurrente:** lo que suman al mes las suscripciones vigentes, incluidas las que tienen el pago pendiente. No cuenta las canceladas ni las cuentas en solo lectura. Un plan anual cuenta su precio dividido entre 12, y un cupón se descuenta mientras siga vigente. **En riesgo** es la parte de las organizaciones que pidieron cancelar al fin de su período.
- **Suscripciones activas:** cuántas están vigentes, también las de pago pendiente.
- **Cancelación mensual:** qué porcentaje de las suscripciones vigentes al empezar el mes se canceló dentro del mes, y cuántos puntos más o menos que el mes anterior.
- **Ingreso promedio por cliente:** el ingreso mensual recurrente dividido entre las organizaciones que lo pagan.

Pulsa **Mes anterior** o **Mes siguiente** para ver otro mes (no se puede pasar del mes en curso). Los meses van con la hora de Lima. Para los meses pasados se usa el plan, el precio y el estado que cada suscripción tiene hoy. Las cápsulas adicionales no entran, porque no son un pago recurrente. Todo se usa con el teclado y el lector de pantalla anuncia los montos al cambiar de mes.

### 20.3 Suscripciones

**Qué es.** El estado de cobro de cada organización.

**Por qué.** Ves quién está al día, quién debe y quién se fue.

**Cómo se usa.**

En **Ventas › Suscripciones** ves el estado de cobro de cada organización: **Activa**, **Pago pendiente**, **Suspendida** o **Cancelada**. Para cada una, la tabla muestra el plan, la pasarela con los últimos 4 dígitos de la tarjeta y el cobro: el total de la renovación, en qué intento va y la fecha del siguiente, la fecha de la suspensión o el motivo del último rechazo. Usa **Estado** para ver solo las de un estado y **Actualizar** para traer los cambios.

**Reintentar ahora** cobra otra vez una renovación pendiente o vencida sin esperar el próximo intento: con la pasarela de pruebas cobra con la tarjeta guardada; con Stripe o Culqi le envía otra vez al administrador el correo con el enlace para pagar. Con **Actualizar** ves el resultado. El reintento queda registrado. Todo se usa con el teclado.

### 20.4 Pasarelas de pago

**Qué es.** Con qué se cobra: Culqi en soles, Stripe en dólares y la pasarela de pruebas.

**Por qué.** Pasas de pruebas a producción sin cambiar el sitio.

**Cómo se usa.**

En **Ventas › Pasarelas** decides con qué se cobra en la página de pago. Hay tres: la **pasarela de pruebas** (solo en el sitio de pruebas, no cobra), **Culqi** (soles) y **Stripe** (dólares). En cada moneda cobra la primera pasarela que esté visible y activa, en el orden de la lista.

- **Activa o Sin llaves.** Una pasarela está activa cuando el equipo técnico configuró sus llaves en el servidor. Las llaves nunca se escriben ni se ven aquí: si faltan, la tarjeta dice qué datos pedirle al equipo técnico.
- **Mostrar en el pago.** El interruptor ofrece u oculta la pasarela en la página de pago al instante. Si ocultas la única que cobra en dólares, la página deja de ofrecer dólares.
- **Nombre visible y Modo.** Cambia el nombre que ve el cliente y elige **Pruebas (sandbox)** o **Producción**; pulsa **Guardar**.
- **Orden.** Con las flechas ↑ y ↓ cambias qué pasarela va primero.

**Pagos aprobados sin cuenta.** Si la pasarela aprobó un pago pero no se pudo crear la cuenta (por ejemplo, el correo ya tenía cuenta o el monto no coincidía), el pago aparece en esta tabla con el motivo. Revísalo y pulsa **Reembolsar**, y confirma con **Sí, reembolsar**: la pasarela devuelve el dinero y el pago queda como reembolsado. Si la pasarela no responde, se avisa y el pago sigue sin reembolsar para que lo intentes de nuevo.

**Precios en dólares.** En **Ventas › Planes** cada plan tiene **Precio al mes en dólares** y **Precio al año en dólares** (opcionales, sin IGV). Si el plan no tiene precio en dólares o Stripe no está activa, solo se cobra en soles.

### 20.5 Comprobantes electrónicos

**Qué es.** Las facturas, boletas y notas de crédito de cada pago, enviadas a SUNAT por Mifact.

**Por qué.** Cada cobro queda facturado sin trabajo manual.

**Cómo se usa.**

En **Ventas › Facturación** están los comprobantes electrónicos de cada pago aprobado. Cada pago emite una **factura** si el cliente pidió factura y su RUC es válido, o una **boleta** si no. Cuando se reembolsa un pago en **Ventas › Pasarelas**, se emite una **nota de crédito** que corrige su comprobante. El cliente recibe por correo cada comprobante aceptado, con el PDF y el XML, y con el proveedor Mifact también la **constancia de SUNAT (CDR)**.

**Pestaña Comprobantes.** La tabla muestra el número (por ejemplo F001-00000001), el cliente, el total con el IGV y el **Estado SUNAT**:

- **Aceptado:** el comprobante es válido y ya se envió al cliente.
- **Pendiente:** aún no hay respuesta, o faltan los datos fiscales del emisor; el motivo lo dice.
- **Observado:** con el ambiente de pruebas, hay que corregir algo, por ejemplo el RUC del cliente; el motivo lo explica. Con Mifact, observado significa «aceptado con observaciones»: ya es válido, se envía al cliente y, si hay que cambiarlo, se emite una nota de crédito.
- **Rechazado:** no vale; su número no se vuelve a usar.

Usa **Estado SUNAT** para ver solo los de un estado y **Actualizar** para traer los cambios. Los botones **PDF**, **XML** y **CDR** descargan cada archivo (el CDR solo existe con Mifact). La columna del cliente muestra su RUC o, en una boleta, su DNI. Si SUNAT tarda en responder, el comprobante queda **Pendiente** con el aviso «En proceso en SUNAT» y el sistema lo vuelve a consultar solo cada 10 minutos.

**Corregir y reenviar.** En un comprobante observado o pendiente, pulsa **Corregir y reenviar**. Revisa lo que respondió el sistema de SUNAT, corrige el **RUC**, el **DNI** (en una boleta, obligatorio desde S/ 700), la **Razón social o nombre**, la **Dirección** o el **Correo de facturación** y pulsa **Reenviar al OSE**. Una factura necesita un RUC válido. El comprobante conserva su número y queda **Pendiente** hasta la respuesta; con **Actualizar** ves cuando pasa a **Aceptado**.

**Pestaña Datos fiscales.** Aquí están el **RUC del emisor**, la **Razón social** y el **Domicilio fiscal**; las series de facturas (F001), boletas (B001) y notas de crédito (FC01 y BC01); el **Proveedor** que envía los comprobantes a SUNAT y el **Ambiente** (pruebas o producción). Las credenciales del proveedor no se escriben aquí: las configura el equipo técnico. Sin el RUC del emisor, los comprobantes quedan pendientes. Con el proveedor **Mifact** completa también el **Ubigeo** del domicilio fiscal (6 dígitos), el **Código de anexo** (0000 si es el local principal) y, si activas la detracción, la **Cuenta de detracciones** del Banco de la Nación y el **Código del servicio** (SPOT). El RUC del emisor debe ser el mismo con el que se contrató Mifact. La **Detracción** dice «Por validar con el contador»: déjala desactivada hasta que el contador confirme la tasa y el umbral. Pulsa **Guardar los datos fiscales**.

Con el proveedor **Mifact** los comprobantes se envían a SUNAT y tienen valor tributario (en su ambiente de pruebas, Mifact usa su demostración sin valor tributario). El proveedor **OSE de pruebas** solo existe en el sitio de pruebas y no envía nada a SUNAT. Por ahora, los cobros en dólares con Mifact quedan pendientes hasta definir el tipo de cambio. Todo se usa con el teclado: las pestañas cambian con las flechas y los botones con Enter.

### 20.6 Cupones y convenios

**Qué es.** Descuentos de campaña y convenios por código.

**Por qué.** Para lanzar promociones y acuerdos con gremios o instituciones.

**Cómo se usa.**

En **Ventas › Facturación**, la pestaña **Cupones** lista los cupones de campaña y los convenios con su beneficio, cuántas veces se usó (y el límite), la vigencia y su estado: **Activo**, **Programado** (todavía no empieza), **Vencido**, **Agotado** u **Oculto**. Un uso cuenta cuando el pago del alta se aprueba.

- **Nuevo cupón:** escribe el código (letras, números y guiones; se guarda en mayúsculas), el nombre, el tipo (**Campaña** o **Convenio**), el **Descuento (%)** de 1 a 100 y, si quieres, los **Pagos con descuento** (contando el primero; vacío es en cada pago), **Vigente desde** y **Vence** (vale todo ese día, hora de Lima), el **Límite de usos** y los **Planes** a los que aplica (vacío es todos los planes con precio). Un convenio pide los **Dominios de correo**, por ejemplo pucp.edu.pe; vale también un subdominio. Pulsa **Crear el cupón**; si falta algo, se indica qué corregir.
- **Editar:** cambia lo que necesites y pulsa **Guardar el cupón**. Si ya se usó, los cambios rigen para los pagos nuevos: quienes ya lo usaron conservan su descuento.
- **Ocultar** y **Activar:** ocultar no borra el cupón ni sus usos, solo deja de aceptarse en el pago. Activar lo devuelve al pago.

Los descuentos son siempre en porcentaje: por ahora no hay descuentos por un monto fijo, ni pruebas gratis, ni cupones para cápsulas adicionales o cambios de plan. Un cupón del 100 % no se puede pagar en línea. Todo queda registrado y se usa con el teclado.

### 20.7 Llaves de los proveedores

**Qué es.** El lugar donde guardas las llaves de los servicios que usa Aptio SCORM: la IA, las pasarelas de pago, la facturación electrónica, los CRM, el correo y el ingreso con Google.

**Por qué.** Para poner o cambiar una llave sin pedir ayuda técnica, y sin que nadie, ni tú, pueda volver a verla.

**Cómo se usa.**

En **Configuración › Llaves** hay una pestaña por sección: **IA**, **Pasarelas**, **Facturación**, **CRM**, **Correo** e **Ingreso con Google**. Te mueves entre ellas con un clic o con las flechas del teclado. Cada servicio tiene su tarjeta con el botón **Conseguir la llave**, que abre la página del proveedor donde la creas.

Entre los servicios de **IA** están **Claude (Anthropic)**, **ChatGPT (OpenAI)** y **Gemini (Google)**: guarda la llave del que vayan a usar en Conexiones IA.

Cada llave muestra su estado:

- **Guardada ✓:** la pusiste aquí. Se ve la fecha y quién la guardó, nunca la llave.
- **Desde el servidor (.env):** el sistema usa la que dejó el equipo técnico en el servidor. Si guardas una aquí, la tuya pasa a mandar.
- **Sin configurar:** no hay llave; ese servicio no funciona hasta que la pongas.

Para guardar una llave:

1. Copia la llave en la página del proveedor.
2. Pégala en su campo (los caracteres se ven como puntos) y pulsa **Guardar**.
3. La llave queda **Guardada ✓** y el campo desaparece. Desde ese momento el sistema la usa, sin reiniciar nada.

Una llave guardada **no se puede ver ni editar**: solo **Probar** o **Eliminar**. Para cambiarla, pulsa **Eliminar**, confirma con **Sí, eliminar** y pega la nueva. Al eliminarla, si el servidor tiene una en su .env, se vuelve a usar esa.

**Probar** hace una consulta mínima al proveedor y te dice si la llave funciona, sin mostrarla. Algunos servicios (Culqi, Mifact, Speech-to-Text y el ingreso con Google) todavía no tienen prueba automática: los verás funcionar al usarlos.

Cada vez que alguien guarda o elimina una llave, todos los superadmins reciben un correo con quién lo hizo y cuándo. Si no reconoces el cambio, elimina la llave y cámbiala en la página del proveedor. Si el panel dice que el servidor **todavía no puede guardar llaves**, pide al equipo técnico que lo prepare; mientras tanto se usan las del servidor. Todo se usa con el teclado.

### 20.8 Otros superadmins

**Qué es.** La lista de las personas que administran la plataforma contigo, y el lugar para invitar a otra.

**Por qué.** Para repartir el trabajo del sitio, la captación y las ventas sin compartir tu usuario, y para quitar el acceso a quien ya no debe tenerlo.

**Cómo se usa.**

En **Configuración › Superadmins**:

1. En **Invitar a un superadmin**, escribe su **Nombre** y su **Correo** y pulsa **Enviar invitación**.
2. Le llega un correo con un enlace para crear su clave. El enlace vale 60 minutos y sirve una sola vez.
3. En su primer ingreso configura su aplicación de autenticación (§3.3.1), como hiciste tú. Tendrá los mismos permisos que tú.

Cada superadmin muestra su estado: **Activo**, **Invitado: falta crear la clave** o **Desactivado**, si ya configuró su **Autenticador** y cuándo ingresó por última vez. Tú apareces con **(tú)**.

- **Reenviar invitación:** si el enlace venció antes de que creara su clave.
- **Desactivar:** pide confirmación con **Sí, desactivar**. Se cierran sus sesiones y ya no puede ingresar. Nadie puede desactivarse a sí mismo, así que siempre queda al menos un superadmin.
- **Reactivar:** le devuelve el acceso con la clave y el autenticador que ya tenía.

Cada invitación, desactivación o reactivación avisa por correo a los demás superadmins. Si alguien perdió su teléfono con el autenticador, pide al equipo técnico que le restablezca la verificación en dos pasos. Todo se usa con el teclado.

## 21. Plan y facturación de tu organización (administrador)

### 21.1 Cápsulas del mes

**Qué es.** Cuántas cápsulas incluye tu plan, cuántas usaste y cómo comprar adicionales.

**Por qué.** Sabes cuánto te queda antes de empezar un proyecto.

**Cómo se usa.**

Cada plan incluye una cantidad de cápsulas al mes. En **Proyectos** ves cuántas usaste, por ejemplo **Cápsulas del mes: 17 de 20**, con una barra y el día en que se renueva la cuota. Si tu plan no tiene límite, dice **sin límite** y solo cuenta las del mes.

- **Qué cuenta como una cápsula.** Un proyecto usa una cápsula la primera vez que pulsas **Generar SCORM**. Volver a generarlo, o seguir editando una cápsula en revisión, no usa otra.
- **Cuándo se renueva.** Cada mes, el mismo día en que empezó tu suscripción, también si pagas el año. Las cápsulas que no usaste no pasan al mes siguiente.

**Si se agotan.** Al generar una cápsula nueva sin cuota, el aviso dice **Se agotaron las cápsulas de este mes**. Las cápsulas en revisión siguen editables.

- **Si eres administrador,** elige en **Cantidad** de 1 a 10 y pulsa **Comprar 1 cápsula adicional** (el botón dice el total con IGV), o **Ver planes** para subir de plan. El pago se hace con la misma pasarela de tu suscripción: en el sitio de pruebas, escribe la tarjeta de prueba (4111 1111 1111 1111 aprueba, 4000 0000 0000 0002 rechaza) y pulsa **Pagar**; con Stripe vas a su página de pago y vuelves a **Proyectos**. Cuando se aprueba, dice **Listo: se sumó 1 cápsula adicional. Ya puedes generar.** Las adicionales valen hasta que se renueva la cuota.
- **Si tienes otro rol,** el aviso te pide que el administrador de tu organización compre una cápsula adicional o suba de plan.

Todo se usa con el teclado: **Cantidad** cambia con las flechas y los botones con Enter.

### 21.2 Plan y suscripción

**Qué es.** Tu plan, su precio y cómo cambiarlo o cancelarlo.

**Por qué.** Ajustas el plan a tu volumen de trabajo.

**Cómo se usa.**

Si eres el administrador de tu organización, en el menú **Empresa** está **Plan y suscripción**. Ahí ves tu plan, cuántas cápsulas al mes incluye, cuánto pagas sin IGV, el día en que se renueva y las cápsulas que usaste este mes. Los demás roles no ven esta opción.

**Subir de plan.** En **Cambiar de plan** están los planes publicados. Pulsa **Cambiar a** y el nombre del plan. Antes de pagar ves el resumen: los días que faltan del período, la diferencia que pagas solo por esos días, el IGV y el total. Por ejemplo, de Inicial (S/ 490 al mes) a Productora (S/ 1.290 al mes) con 15 de 30 días por delante pagas S/ 400 más S/ 72 de IGV: S/ 472. Pulsa **Confirmar y pagar** y paga con la misma pasarela de tu suscripción: en el sitio de pruebas, escribe la tarjeta de prueba (4111 1111 1111 1111 aprueba, 4000 0000 0000 0002 rechaza) y pulsa **Pagar**; con Stripe vas a su página de pago y vuelves a **Plan y suscripción**. Cuando se aprueba, el plan nuevo y su cuota rigen desde ese momento, y desde la renovación pagas el precio nuevo completo. Si el pago se rechaza, tu plan no cambia.

**Bajar de plan.** Con un plan más barato, el resumen dice desde qué día pasas al plan nuevo: el de la renovación. Pulsa **Confirmar el cambio**. No se cobra nada ahora ni se devuelve la diferencia, y hasta la renovación sigues con tu plan actual.

**Cancelar.** En **Cancelar la suscripción**, pulsa **Cancelar al fin del período** y confirma con **Sí, cancelar al fin del período** (o **No, seguir** si te arrepientes). Sigues con tu plan hasta el fin del período pagado y no se devuelve lo pagado. Después no puedes generar cápsulas nuevas, pero las cápsulas en revisión siguen editables y lo exportado se puede descargar siempre.

**Seguir con mi plan.** Mientras no llegue el fin del período, si pediste cancelar o bajar de plan, pulsa **Seguir con mi plan** para dejarlo todo como estaba.

Desde el aviso **Se agotaron las cápsulas de este mes**, el enlace **Ver planes** lleva al administrador a esta pantalla. Todo se usa con el teclado: los botones con Enter y el resumen recibe el foco al abrirse.

### 21.3 Facturación de tu organización

**Qué es.** Tus comprobantes, tu medio de pago y tus datos de facturación.

**Por qué.** Descargas tus facturas y corriges tus datos sin pedirlo a nadie.

**Cómo se usa.**

En el menú **Empresa**, **Facturación** reúne todo lo que tu organización paga. Solo la ve el administrador; también entra con la cuenta en solo lectura, para descargar sus comprobantes y corregir sus datos.

- **Plan y consumo:** tu plan, su precio sin IGV, el estado y la fecha de la próxima renovación, con las cápsulas usadas en el mes. El enlace **Plan y suscripción** te lleva a cambiar de plan o cancelar.
- **Comprobantes:** tus facturas, boletas y notas de crédito con su número, fecha, monto y estado ante SUNAT. Pulsa **PDF**, **XML** o **CDR** (la constancia de SUNAT, cuando la hay) para descargarlos; si el comprobante aún se está generando, los botones quedan desactivados con el aviso «Archivos en preparación».
- **Medio de pago:** la pasarela y la tarjeta (solo sus 4 últimos dígitos). En el entorno de pruebas puedes cambiarla con una tarjeta de prueba: 4111 1111 1111 1111 aprueba los cobros y 4000 0000 0000 0002 los rechaza. Nunca se pide el código de seguridad. Si pagas con Stripe o Culqi, la tarjeta no se guarda en Aptio SCORM: cada renovación te llega por correo con el enlace para pagar.
- **Datos de facturación:** elige **Factura (con RUC)** o **Boleta** y escribe la razón social o el nombre, el RUC, la dirección (opcional) y el correo donde llegan el PDF y el XML. La factura exige un RUC de 11 dígitos válido; con boleta puedes dejarlo vacío, y escribes el **DNI** (8 dígitos), obligatorio si tu plan pasa de S/ 700 (o US$ 200) con IGV. Mientras no los edites, se muestran los datos de tu alta. Al pulsar **Guardar los datos**, los cambios rigen para los próximos comprobantes; los ya emitidos no cambian.

Todo se usa con el teclado: si falta un dato, el aviso dice cuántos campos revisar y el cursor va al primero.

### 21.4 Pago de la renovación y cuenta en solo lectura

**Qué es.** Qué pasa si un cobro de renovación no se completa.

**Por qué.** Tienes días para pagar antes de que la cuenta quede en solo lectura, y nunca pierdes tus proyectos.

**Cómo se usa.**

Al terminar cada período de tu plan se cobra la renovación. Si el cobro no se completa, verás arriba de todas las pantallas un aviso para tu organización:

- **Falta el pago de la renovación:** el período terminó y falta pagar. El aviso dice el total y la fecha límite. Mientras tanto se trabaja con normalidad. El cobro se vuelve a intentar a los 1, 3 y 7 días, y en cada intento el administrador recibe un correo con el enlace para pagar.
- **Cuenta en solo lectura:** pasaron 10 días sin pago. Puedes ver los proyectos y descargar lo exportado (**Exportar SCORM** sigue disponible), pero no puedes crear proyectos ni clientes, generar ni editar hasta regularizar. **Nuevo SCORM** y **Generar SCORM** no aparecen y, si intentas guardar algo, se explica por qué no se puede.

Pulsa **Cómo regularizar** en el aviso para ver qué hacer. Si eres el administrador, pulsa **Pagar ahora**: te lleva a **Plan y suscripción**, donde la sección **Paga la renovación** (o **Reactiva tu cuenta**, si ya está en solo lectura) muestra el monto sin IGV, el IGV y el total. Pulsa **Pagar ahora** con el total y paga con la pasarela de tu suscripción: en el sitio de pruebas, escribe la tarjeta de prueba (4111 1111 1111 1111 aprueba, 4000 0000 0000 0002 rechaza) y pulsa **Pagar**; con Stripe vas a su página de pago y vuelves a **Plan y suscripción**. Cuando el pago se aprueba, el aviso desaparece y todo vuelve a la normalidad al instante. Si pagas antes de los 10 días, el período nuevo sigue al anterior; si ya estaba en solo lectura, el período nuevo empieza el día del pago. Si el pago se rechaza, nada cambia y puedes intentarlo otra vez. Si no eres el administrador, pídele que pague.

Mientras hay un pago pendiente no se puede cambiar de plan. Si pediste cancelar al fin del período, no se cobra la renovación. Si habías programado bajar de plan, la renovación ya se cobra con el plan nuevo.

## 22. Comprar en el sitio (visitante y comprador)

### 22.1 Suscribirse desde Precios

**Qué es.** El pago de un plan en tres pasos: empresa, resumen y pago.

**Por qué.** Una empresa nueva empieza a trabajar el mismo día, sin esperar a ventas.

**Cómo se usa.**

En **Precios**, el botón de un plan con precio (por ejemplo, **Suscribirme**) abre la página **Suscríbete a Aptio SCORM**, que se completa en tres pasos. Todo se puede hacer con el teclado y con un lector de pantalla; los errores se nombran arriba y junto a cada campo.

1. **Empresa.** Escribe la razón social (o tu nombre), el RUC si quieres factura, el nombre y el correo de quien administrará la cuenta, y marca la casilla de los términos y del tratamiento de datos personales. Con RUC se emite **factura**; sin RUC, **boleta de venta**. Si el RUC no es válido, la página lo dice antes de seguir. Con boleta, escribe tu **DNI** (8 dígitos): es obligatorio si el total pasa de S/ 700 (o de US$ 200), y si falta la página te devuelve a este paso con el cursor en el campo.
2. **Resumen.** Si el plan también se vende en dólares, elige **Soles (S/)** o **Dólares (US$)**; si no, el pago es en soles y no aparece la opción. Elige **Mensual** o **Anual** (si la página de precios muestra la opción anual) y revisa el subtotal, el IGV de 18 %, el comprobante y el **Total a pagar**. Con **Volver** cambias los datos.
3. **Pago.** Según la pasarela que cobre esa moneda:
   - **Pagar con Stripe** (dólares) te lleva a la página de pago segura de la pasarela; al pagar vuelves solo y la página espera la confirmación. Si cancelas allá, vuelves al pago con un aviso y puedes intentarlo de nuevo.
   - **Pagar con Culqi** (soles) abre la ventana de pago de la pasarela sobre la página.
   - En el sitio de pruebas, escribe la tarjeta y pulsa **Pagar**.

   La tarjeta nunca se escribe en Aptio SCORM: la recibe la pasarela. Si el pago se rechaza, la página lo avisa y te deja intentarlo de nuevo desde el resumen.

**Al terminar.** La página dice **Tu suscripción está activa**, con el plan, el total y hasta cuándo está pagado. Al correo del administrador llega la bienvenida con un enlace para crear su clave (vale 72 horas; si vence, usa **¿Olvidaste tu clave?** con el mismo correo). La cuenta de la empresa empieza vacía y esa persona es su administrador. En **Captación › Leads y CRM** aparece el contacto con origen **Suscripción** y en la etapa **Ganado**.

**Si el correo ya tiene una cuenta,** la página pide iniciar sesión o usar otro correo. **Si el plan es a medida** o no está publicado, la página ofrece ver los planes o agendar una demo.

**Si no hay pago en línea.** Si ninguna pasarela está activa para esa moneda, en el paso 3 la página lo dice y ofrece **Agendar una demo** con el plan elegido. En el sitio de pruebas hay una pasarela de pruebas que no cobra nada: la tarjeta 4111 1111 1111 1111 aprueba y la 4000 0000 0000 0002 rechaza. Al aprobarse el pago, llega por correo el comprobante electrónico (factura o boleta) con su PDF y su XML.

### 22.2 Usar un cupón o un convenio

**Qué es.** El descuento de un código al suscribirse.

**Por qué.** Aplica la promoción o el convenio sin pedir un precio especial.

**Cómo se usa.**

Si tienes un cupón de una campaña o el código de un convenio, úsalo en el paso **Resumen de tu suscripción** de la página de pago:

1. Escribe el código en **Código de cupón (opcional)**. Da igual si lo escribes en mayúsculas o minúsculas.
2. Pulsa **Aplicar** (o la tecla Enter).
3. Si el cupón vale, verás el mensaje «Cupón … aplicado» con el descuento y cuántos pagos lo llevan (por ejemplo, «−20 % en los primeros 3 pagos»). El resumen suma la fila **Descuento**, y el IGV y el total se calculan sobre el precio ya descontado.
4. Si no vale, el mensaje explica por qué y el total no cambia: el cupón no existe, ya no está disponible, todavía no empieza o ya venció (con la fecha), se agotó, no aplica al plan elegido o tu empresa ya lo usó. Un convenio solo vale con el correo institucional de quien administrará la cuenta: si usaste otro correo, vuelve al paso **Empresa** y cámbialo.

Pulsa **Quitar el cupón** si prefieres pagar sin él. El descuento se mantiene si cambias entre mensual y anual. Si el cupón da descuento en varios pagos, las renovaciones siguientes también lo llevan hasta completar esos pagos; si dice «en cada pago», lo lleva siempre. En **Plan y suscripción** ves el descuento que te queda. Un pago rechazado no gasta un pago con descuento. Al subir de plan, la diferencia se cobra sin descuento, y el descuento sigue en las renovaciones que te queden. Todo se usa con el teclado y el mensaje lo lee el lector de pantalla.

---

# Parte IV · Ayuda

## 23. Preguntas frecuentes

**¿Qué ve el participante si cierra el curso a medias y vuelve?**
Si el LMS guardó su avance, el curso pregunta «¿Continuar donde lo dejaste?» y dice en qué pantalla quedó. Con **Continuar** vuelve a esa pantalla con sus puntos y actividades hechas; con **Empezar de nuevo** arranca desde la primera pantalla sin avance. Si ya había aprobado, el LMS lo sigue mostrando como aprobado y su nota no baja. El aviso se usa con teclado y lector de pantalla. Si quedó en la primera pantalla, no pregunta.

**¿Puedo crear un proyecto sin tener todos los datos?**
Sí. Solo necesitas el cliente y el nombre. Lo demás se completa después.

**¿Qué pasa si el cliente no tiene material?**
Escribe el tema en «O escribe solo el tema» y pulsa **Agregar tema**. La IA parte de ahí.

**¿La IA puede publicar algo sin que lo revisemos?**
No. Todo lo que hace la IA es una propuesta que el equipo revisa y aprueba.

**¿Se guardan para siempre los documentos del cliente?**
No. Se borran solos después de la entrega, según los días de retención del cliente. La cuenta empieza cuando alguien del equipo pulsa **Marcar como entregado** en Entrega (16.1).

**¿Lo que veo en la vista previa es lo que recibirá el cliente?**
Sí. La vista previa y el paquete usan el mismo reproductor, así que las pantallas se ven iguales.

**¿Por qué no puedo pasar a la siguiente pantalla en la vista previa?**
Porque la pantalla tiene una actividad obligatoria. Complétala y el botón **Siguiente** se activa. Si solo quieres revisar, cambia a **Revisión**.

**¿Por qué no puedo aprobar una pantalla?**
Porque tiene una observación que bloquea la entrega (míralas en **Control de calidad**). Resuélvela y podrás aprobarla. Si no ves el botón, tu rol no aprueba pantallas: pídeselo a Diseño instruccional.

**Corregí una pantalla aprobada y volvió a «Borrador». ¿Es un error?**
No. Todo cambio en una pantalla aprobada necesita una nueva aprobación, para que nada llegue al cliente sin revisar.

**¿Puedo borrar los datos de una persona que dejó sus datos en el sitio?**
Sí. El superadmin lo hace en **Captación › Leads y CRM** con **Borrar datos a pedido del titular** (19.1).

## 24. Lo que falta

El producto acordado está completo. Lo que sigue depende de cuentas, personas o decisiones fuera de la herramienta:

| Pendiente | De qué depende |
| --- | --- |
| Pantalla para invitar al equipo | Hoy el administrador invita desde la API; falta la vista **Equipo** en la web |
| Cobro automático con tarjeta en Stripe y Culqi, cambio de ciclo o moneda, y avisos por WhatsApp | Cuentas productivas de Stripe, Culqi y WhatsApp Business, y el tipo de cambio que defina el contador |
| Facturación electrónica real | Contratar Mifact para el RUC de la empresa y probarla en su demo |
| Puesta en marcha en la nube | La cuenta AWS, el dominio y sus certificados |
| Pruebas con servicios reales | Las llaves de Anthropic, Google, ElevenLabs, correo, Google OAuth y los CRM |
| Compatibilidad con LMS | Subir los paquetes a Moodle, Blackboard, Chamilo, Canvas y SCORM Cloud, y probar en Edge, Safari y un celular real |
| Revisiones legales | Consentimiento, política de privacidad, los 2 años de retención de leads y los contratos con los CRM |
| Precios y datos reales del sitio | Planes y precios definitivos, y reemplazar los datos ficticios (bloquean la publicación) |

---

## Historial

| Versión | Fecha | Cambios |
| --- | --- | --- |
| 1.46 | 15-12-2026 | Nano Banana Pro por fal.ai como proveedor por defecto de las ilustraciones (12.2 y 17.2). |
| 1.54 | 16-12-2026 | Las ilustraciones llegan sin recuadro de fondo y, si la dirección de arte no indica otro, piden el color de fondo del kit (12.3 y 14.1). |
| 1.55 | 16-12-2026 | Escenas de las pantallas en el kit: hasta 3 imágenes de fondo con la zona del contenido y el lado del narrador, alternadas en las pantallas (12.2 y 12.3.1). |
| 1.56 | 16-12-2026 | Generar escenas con IA desde el kit, con el costo a la vista, y usarlas o descartarlas (12.3.1). |
| 1.99 | 31-12-2026 | Si el navegador bloquea el sonido al abrir, la narración empieza con el primer toque en cualquier parte (14). |
| 1.98 | 31-12-2026 | Las pantallas llegan animadas desde la generación; con escena, la escena y el presentador entran con movimiento; el curso toma el título del módulo y la instrucción repetida ya no se ve dos veces (15). |
| 1.97 | 31-12-2026 | Los gestos del personaje se ven completos, también dentro del círculo, y la mirada es más natural (15.3). |
| 1.96 | 31-12-2026 | El editor, Revisión y las miniaturas de Diseños muestran la pantalla igual que el paquete (15.3). |
| 1.95 | 31-12-2026 | La ilustración con movimiento se ve también en el lienzo, y qué hacer si se queda quieta (15.3). |
| 1.94 | 31-12-2026 | La narración empieza sola en cada pantalla, con la opción de apagarla en Navegación (14 y 15.6). |
| 1.93 | 31-12-2026 | **Dar movimiento** a la ilustración de una pantalla, con el costo antes de generar (15.3). |
| 1.92 | 30-12-2026 | **Probar SCORM**: abrir el zip exportado y ver lo que recibe el LMS (16.11). **Compartir** el material con un enlace público (16.12). |
| 1.91 | 30-12-2026 | El video corto llena el cuadro en 1:1, 9:16 y 16:9, sin contenido cortado (16.10). |
| 1.90 | 30-12-2026 | Las pantallas llenan toda la ventana, las actividades tienen más lugar y clasificar va de a un elemento. |
| 1.89 | 30-12-2026 | Conexiones IA muestra qué proveedor de ilustraciones usa cada kit (17.2). |
| 1.88 | 30-12-2026 | El kit listo dibuja las ilustraciones con Gemini 3 Pro Image (12.8). |
| 1.87 | 29-12-2026 | Los correos llevan la marca y un botón. |
| 1.86 | 29-12-2026 | «Ocultar todos los ficticios» también oculta los planes ficticios. |
| 1.85 | 29-12-2026 | Diseño nuevo del sitio público y muestras por funcionalidad. |
| 1.84 | 29-12-2026 | Gemini 3 Pro Image (Google) como proveedor de las ilustraciones y su respaldo (12.2). |
| 1.83 | 28-12-2026 | Editar ordenar pasos y tarjetas, y cambiar unas tarjetas por ordenar pasos (15.3). |
| 1.82 | 28-12-2026 | El kit listo trae narradora animada y no necesita el proveedor de video (12.8). |
| 1.81 | 28-12-2026 | El kit listo narra con la voz de Google (12.8). |
| 1.80 | 28-12-2026 | Qué hacer si una generación dice «fal rechazó la petición» (12.8). |
| 1.79 | 28-12-2026 | Kit listo de calidad alta con personaje propio (12.8): qué trae y los pasos que faltan para usarlo. |
| 1.78 | 21-12-2026 | La ilustración como fondo de la pantalla cuando el kit tiene «Fondo libre para el texto» (Dirección de arte del kit). |
| 1.77 | 21-12-2026 | Navegación: «Pedir el nombre al participante» (campo «Ingresa tu nombre», marca `{nombre}` en los textos) y configuración recomendada por tipo de curso (15.6). |
| 1.76 | 21-12-2026 | El costo de los clips del personaje hablado suma en el proyecto y en el mes, tiene su límite en Conexiones IA y su fila en Operación (17.2 y 17.3). |
| 1.75 | 21-12-2026 | Personaje del cliente en video: la toma sobre verde es de cuerpo entero y el clip muestra al personaje completo; el clip ya no pide «Mira el video» ni bloquea «Siguiente» (12.3 y 14.2). |
| 1.74 | 19-12-2026 | Paso «Personaje hablado» en la generación, después de «Voz en español», con su avance y costo (14.2). |
| 1.73 | 19-12-2026 | Información adicional que dice el personaje: se pide al generar y se ajusta en el guion (9 y 14.2). |
| 1.72 | 18-12-2026 | Aviso de volver a generar el personaje cuando cambia el texto o la voz de una pantalla (14.2). |
| 1.71 | 18-12-2026 | El clip hablado es el personaje de la pantalla: habla con la narración, arranca al llegar a la pantalla y se pausa con ella (14.2). |
| 1.70 | 18-12-2026 | Al generar se puede pedir que el inglés (etapa 9) y el paquete de prueba (etapa 11) se hagan dentro de la generación (10.1). |
| 1.69 | 18-12-2026 | Conexiones IA ofrece Eleven v4 y muestra lo usado en el mes (17.2); cada ilustración dice con qué modelo y cuántas referencias se dibujó (12.2); la velocidad de Eleven v4 se aplica al audio ya narrado (kit, voces). |
| 1.68 | 17-12-2026 | Personaje del cliente animado dentro del curso, sin video: animación del personaje en la ficha y nuevo modo en el kit (12.3). La actividad ya no espera a la narración (15.1) y la escena da más espacio al contenido (12.3.1). |
| 1.67 | 17-12-2026 | Video corto: la pantalla del curso compuesta en lugar de la ilustración sola, el personaje recortado sobre el color del kit y el rótulo arriba (16.10). |
| 1.66 | 17-12-2026 | Personaje del cliente sin fondo: toma sobre verde en la ficha y fondo del clip «solo el personaje» o «con su fondo» (12.3, 12.3.1). |
| 1.65 | 17-12-2026 | Barra de pasos del proyecto (13.3) y aviso cuando el título pide otra actividad (15.4). |
| 1.64 | 17-12-2026 | **Reemplazar imagen** en el editor (15.3), **Ir a corregir** en Control de calidad (15.4) y en Entrega (16.1), y **✎ Editar** desde la lista de Revisión y la Vista previa (15.1 y 15.3). |
| 1.63 | 17-12-2026 | Escenario 16:9: en la computadora cada pantalla se ve entera, sin scroll, con el narrador a un lado; las actividades llevan escena y las escenas se eligen por tipo de pantalla (Escenas de las pantallas). |
| 1.62 | 17-12-2026 | Correcciones del piloto LOTO: número de pantallas libre de 5 a 120 (13.2), etapas 9 y 11 con **Ir a Idiomas** e **Ir a Entrega**, nombres de las etapas de voz en inglés y reintento en el nivel máximo (14.1), muestra de pronunciación con Eleven v4 (12.5) e imágenes livianas en el paquete (16.1). |
| 1.61 | 16-12-2026 | Sopa de letras como actividad de práctica (15.3) y saludo con el nombre del participante en el LMS (15.6). |
| 1.60 | 16-12-2026 | Video corto: cada pantalla con el clip del personaje o la ilustración en grande (16.10). |
| 1.59 | 16-12-2026 | Video corto: la historia narrada con voz nueva, con su costo a la vista (16.10). |
| 1.58 | 16-12-2026 | Video corto: plantilla «Historia» y llamado a la acción con texto, enlace y posición (16.10). |
| 1.57 | 16-12-2026 | Recursos descargables: PDF con su título en Navegación y botón «Recursos» en el curso (15.6). |
| 1.53 | 16-12-2026 | Con el personaje del cliente en video, aprobar la voz en español pide los clips de todas las pantallas, con su costo a la vista (14.2). |
| 1.52 | 16-12-2026 | Cómo aparece el personaje en el curso: narrador animado o personaje del cliente en video a pantalla completa, con la zona del contenido (12.3); clips de todas las pantallas de una vez (14.2). |
| 1.51 | 15-12-2026 | Kit de marca por secciones: índice lateral fijo, secciones que se abren y se cierran y «Guardar kit» siempre a la vista (12.2). |
| 1.50 | 15-12-2026 | Con el clip hablado del personaje del cliente, la pantalla ya no muestra al narrador dibujado al lado (14.2). |
| 1.49 | 15-12-2026 | Idiomas: «Marcar todo como revisado» con confirmación; «Generar voz en inglés» se habilita sin recargar (15.8). |
| 1.48 | 15-12-2026 | Quitar un material del proyecto; avance de la subida y de la lectura del material; aviso cuando la generación se queda en espera (13.4 y 14.1). |
| 1.47 | 15-12-2026 | La ficha del personaje del kit se ve con los colores del kit, igual que la vista previa del editor. |
| 1.45 | 15-12-2026 | Subir un curso anterior de Storyline como material (HU-2018). |
| 1.44 | 15-12-2026 | Lista de control del paquete en Entrega (16.1, HU-2017). |
| 1.43 | 15-12-2026 | Voces diseñadas en el kit (12.2, HU-2016). |
| 1.42 | 15-12-2026 | Clips hablados del personaje en Personaje y voz (14.2, HU-2015). |
| 1.41 | 15-12-2026 | El personaje del cliente en las ilustraciones (12.3, HU-2014). |
| 1.40 | 15-12-2026 | Ficha del personaje del cliente: generarla, revisarla y aprobarla (12.3, HU-2013). |
| 1.39 | 15-12-2026 | Personaje del cliente en el kit: imágenes por vista, escenario, voz, rasgos y derechos (12.3, HU-2012). |
| 1.38 | 15-12-2026 | Música de fondo en el video narrado y el video corto, con efectos según la plantilla (16.9 y 16.10, HU-2011). |
| 1.37 | 15-12-2026 | Música y efectos: generar, escuchar, aprobar y retirar pistas y efectos (17.4, HU-2010). |
| 1.36 | 14-12-2026 | Narración liviana y al mismo volumen en el paquete (16.1, HU-2009). |
| 1.35 | 14-12-2026 | Subtítulos con el tiempo de cada palabra cuando la voz es Eleven v4 (14, HU-2008). |
| 1.34 | 14-12-2026 | Voz Eleven v4 en el kit: voz de respaldo y de último recurso, velocidad en videos y «Usar las voces de Aptio» (12.2, HU-2007). |
| 1.33 | 14-12-2026 | Estilo vectorial con Recraft: «Colores del SVG» y la marca «Revisar color» (12.2 y 14.1, HU-2006). |
| 1.32 | 14-12-2026 | GPT Image como proveedor de ilustraciones y respaldo automático, marcado «Del respaldo» en la revisión (12.2 y 14.1, HU-2005). |
| 1.31 | 14-12-2026 | Referencias de estilo del kit y Nano Banana Pro en la dirección de arte, con fondo libre y suelo (12.2, HU-2004). |
| 1.30 | 14-12-2026 | Tope de gasto en IA por curso y por video en cada plan (Ventas › Planes, HU-2003). |
| 1.29 | 14-12-2026 | Nivel de calidad de los cursos: estándar, alto o máximo en el kit del cliente y en cada curso, con su costo (12.2 y 13.3, HU-2001). |
| 1.28 | 14-12-2026 | Generar el personaje del kit con IA: 3 propuestas con los colores del kit, ajustar sus piezas y usarlo (12.3, HU-1827). |
| 1.27 | 12-12-2026 | Plantillas del video corto: libre, dato impactante, mito o realidad, paso a paso, pregunta al espectador y caso (16.10, HU-1902). |
| 1.26 | 12-12-2026 | Video corto para redes: proponer el guion con IA, ajustarlo y exportarlo en 9:16, 1:1 y 16:9 (16.10, HU-1901). |
| 1.25 | 12-12-2026 | Video narrado en movimiento: cada pantalla se ve como en la vista previa, con los gestos y las entradas (16.9, HU-1828). |
| 1.24 | 12-12-2026 | Personajes base: elegir para el kit a Ana, Luis, Rosa o Mateo, con los colores del cliente (12.3, HU-1826). |
| 1.23 | 12-12-2026 | Diálogo con el personaje: el participante conversa con Ana, que reacciona con texto y gestos; en el editor se edita y una decisión se convierte en diálogo (15.3, HU-1829). |
| 1.22 | 12-12-2026 | «✦ Gestos según la narración»: la IA propone los gestos de Ana en la línea de tiempo y la pista «Gestos de Ana» permite ajustarlos (15, HU-1825). |
| 1.21 | 12-12-2026 | Personaje con gestos: con su esqueleto, Ana saluda, señala, enumera y pasa de un gesto a otro; «Gesto» en Propiedades del editor (12.3, HU-1824). |
| 1.20 | 12-12-2026 | Video narrado: exportar el curso como MP4 con cada pantalla, su voz y sus subtítulos, desde Entrega (16.9, HU-1816). |
| 1.19 | 12-12-2026 | «✦ Animar con intención» en la línea de tiempo: la IA propone qué entra primero, qué se resalta cuando Ana lo nombra y la transición (15, HU-1819). |
| 1.18 | 12-12-2026 | Las pantallas de portada, contenido y cierre se ven por capas, con fondo y formas que entran con movimiento suave; con «reducir movimiento» quedan quietas (16.5, HU-1817). |
| 1.17 | 12-12-2026 | Las actividades responden con una animación al acertar o fallar y el resultado cuenta hasta su cifra; con «reducir movimiento» quedan quietas (16.5, HU-1820). |
| 1.16 | 12-12-2026 | SCORM dinámico: se sube una vez al LMS y cada corrección exportada se ve sin volver a subirlo; desactivarlo y volver a activarlo (16.8, HU-1815). |
| 1.15 | 11-12-2026 | Editar la actividad de una pantalla (quiz, verdadero o falso y decisión) desde el Editor o Revisión, y permitir que el revisor del cliente lo haga (HU-1814). |
| 1.14 | 11-12-2026 | Revisión imagen por imagen de las ilustraciones: dejarla, rehacerla con su indicación y variantes, cambiarla por una de la biblioteca o elegir otra variante (HU-1807, HU-1806), con el gasto previsto antes de confirmar (HU-1812). |
| 1.13 | 11-12-2026 | Ilustraciones con dirección de arte: muestra de 4 imágenes que se aprueba o se rehace con indicaciones, y luego el resto (HU-1805); la dirección de arte en el kit del cliente (HU-1808). |
| 1.12 | 11-12-2026 | Abrir cada pantalla en grande durante la revisión y editarla (HU-1821, HU-1822); «Rehacer con indicaciones» conserva lo editado a mano. |
| 1.11 | 11-12-2026 | Corregir los textos de cada pantalla al aprobar la etapa Pantallas (HU-1823). |
| 1.10 | 07-12-2026 | Corregir los textos de las etapas 1 a 3 al aprobarlas (§ Revisar y aprobar cada etapa). |
| 1.09 | 03-12-2026 | Rehacer con indicaciones también en Pantallas con el kit (solo las pantallas que cites) y en Control de calidad (§ Revisar y aprobar cada etapa). |
| 1.08 | 03-12-2026 | Informe de la IA revisora después de rehacer una etapa: qué indicaciones se cumplieron, contradicciones y mejoras (§ Revisar y aprobar cada etapa). |
| 1.07 | 03-12-2026 | Cada etapa de la generación espera tu revisión: aprobar y continuar, o rehacer con indicaciones en las etapas 1 a 3 (§ Revisar y aprobar cada etapa). |
| 1.06 | 03-12-2026 | El avance de la generación ya no se queda en 73 %: no cuenta las etapas que se habilitan en un sprint siguiente (§ Lanzar la generación). |
| 1.05 | 02-12-2026 | Gemini (Google) como otra alternativa en las tareas de texto de **Conexiones IA** (§17.2) y su llave en **Configuración › Llaves** (§20.7). |
| 1.04 | 02-12-2026 | ChatGPT (OpenAI) como alternativa a Claude en las tareas de texto de **Conexiones IA** (§17.2) y su llave en **Configuración › Llaves** (§20.7). |
| 1.03 | 01-12-2026 | Nuevo módulo **Configuración › Superadmins** (§20.8): invitar a otros superadmins, reenviar la invitación, desactivar y reactivar. |
| 1.02 | 01-12-2026 | Nuevo módulo **Configuración › Llaves** del superadmin (§20.7): guardar una vez, nunca ver, probar y eliminar. |
| 1.01 | 01-12-2026 | La dirección principal muestra el sitio comercial a quien no ha ingresado y el ingreso pasa a `/ingresar`, con el botón **Ingresar** en el sitio. Sitio inicial en borrador para el superadmin. |
| 1.00 | 19-11-2026 | Pasa a `docs/manuales/`. Organizado por los 6 roles más el visitante y comprador, con qué es, por qué y cómo se usa cada módulo, y capturas del caso LOTO. Suma arrastrar y soltar en clasificar y ordenar, el glosario, la ayuda y el panel de accesibilidad de la cápsula, las letras del kit dentro del paquete, la reutilización de pantallas al continuar, la retención de leads y del material del kit, y el borrado a pedido del titular. |
| 0.65 y anteriores | hasta 13-11-2026 | `MANUAL-USUARIO.md` en la raíz; su historial completo está en el historial de git de ese archivo. La 0.90 se armó en la rama `docs/manuales` y no llegó a main: su contenido está incluido en esta 1.00. |
