// SUP-471 · Kit listo de calidad alta con personaje propio (`pnpm kit:listo`). Los datos de un kit completo, para no
// armarlo a mano en un entorno nuevo: paleta con contraste AA, tipografías, voces Eleven v4, dirección de arte de Nano
// Banana Pro con el fondo libre para el texto (la ilustración va de fondo de la pantalla, SUP-470), nivel de calidad
// «alto», el personaje del cliente en video recortado (ADR-031) con sus imágenes de referencia, y dos escenas. El
// personaje y las escenas son arte propio de Aptio, de ejemplo: se cambian por los del cliente en el mismo kit. Lo que
// gasta en IA (la ficha, la toma sobre verde y los clips) no lo hace el comando: lo pide una persona con el costo a la vista.
import { type EscenaKit, erroresEscenas } from './escenas-kit.js';
import { type DireccionArte, erroresDireccion } from './ilustraciones.js';
import { ESTILOS_KIT, type EstiloKit, FAMILIAS_KIT, type Paleta, revisarPaleta } from './marca.js';
import type { ModoPersonajeKit } from './modo-personaje.js';
import type { NivelCalidad } from './nivel-calidad.js';
import { erroresPersonajeKit, type PersonajeKit, type VistaPersonaje } from './personaje-kit.js';
import { VOCES_APTIO, type VozKit } from './voz.js';

const TITULAR = 'Aptio (arte de ejemplo del kit listo)';

export interface ImagenKitListo {
  /** Nombre del archivo en `packages/db/recursos/kit-listo/`. */
  archivo: string;
  /** Nombre con que queda en la biblioteca del cliente. */
  nombre: string;
  ancho: number;
  alto: number;
}

const vozV4: VozKit = {
  proveedor: 'eleven-v4', voz: VOCES_APTIO.principal.id, nombre: VOCES_APTIO.principal.nombre, velocidad: VOCES_APTIO.velocidadCursos,
  respaldo: VOCES_APTIO.respaldo.id, ultimoRecurso: VOCES_APTIO.ultimoRecurso.id, velocidadVideos: VOCES_APTIO.velocidadVideos,
};

export const KIT_LISTO = {
  cliente: {
    nombre: 'Kit listo · calidad alta con personaje propio',
    idiomas: ['es'],
    notas: 'Kit de partida cargado con `pnpm kit:listo`. El personaje y las escenas son de ejemplo: cámbialos por los del cliente. Falta generar y aprobar la ficha del personaje y pedir la toma sobre verde.',
  },
  estilo: 'Corporativo' as EstiloKit,
  paleta: { primario: '#1F4E79', secundario: '#1E7268', acento: '#F4A261', fondo: '#F7F9FB', texto: '#14202E' } satisfies Paleta,
  tipografias: { titulos: 'Plus Jakarta Sans', textos: 'Atkinson Hyperlegible' },
  voces: { es: vozV4 },
  nivelCalidad: 'alto' as NivelCalidad,
  modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' } satisfies ModoPersonajeKit,
  direccionArte: {
    tecnica: 'Ilustración editorial semiplana, formas limpias con volumen suave, texturas sutiles y acabado profesional',
    luz: 'Luz natural suave desde la izquierda, sombras difusas y cortas',
    escenario: 'Oficina moderna y luminosa con escritorios, pantallas y plantas',
    reglas: [
      'Sin personas reconocibles',
      'Sin texto, letras ni números dentro de la imagen',
      'Sin logotipos ni marcas comerciales',
      'El tercio izquierdo queda libre y despejado para el texto',
      'Los colores del kit dominan; un solo color de acento por imagen',
    ],
    proveedor: 'nano-banana',
    fondo: 'soft off-white',
    suelo: '',
  } satisfies DireccionArte,
  personaje: {
    nombre: 'Valeria',
    descripcionPrompt: 'Friendly Latin American woman in her early thirties, warm tan skin, dark brown straight bob haircut with side-swept fringe, small round orange earrings, navy blue blazer with two orange buttons over a teal blouse, white ID badge on the left chest, dark slate trousers, black flat shoes, calm confident smile.',
    derechos: { titular: TITULAR, licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false },
    referencias: [
      { archivo: 'personaje-cuerpo-entero.png', nombre: 'Valeria · cuerpo entero.png', ancho: 900, alto: 1200, vista: 'cuerpo_entero' },
      { archivo: 'personaje-de-frente.png', nombre: 'Valeria · de frente.png', ancho: 900, alto: 900, vista: 'frente' },
    ] satisfies (ImagenKitListo & { vista: VistaPersonaje })[],
  },
  escenas: [
    { id: 'oficina', archivo: 'escena-oficina.png', nombre: 'Oficina con ventana', ancho: 1920, alto: 1080, zona: { x: 44, y: 10, ancho: 50, alto: 74 }, personaje: 'izquierda', licencia: TITULAR },
    { id: 'estudio', archivo: 'escena-estudio.png', nombre: 'Estudio claro', ancho: 1920, alto: 1080, zona: { x: 5.5, y: 10, ancho: 50, alto: 74 }, personaje: 'derecha', licencia: TITULAR },
  ] satisfies (ImagenKitListo & Omit<EscenaKit, 'recursoId'>)[],
} as const;

const UUID_DE_PRUEBA = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** El personaje del kit listo como se guarda, con los recursos ya subidos (en el orden de `KIT_LISTO.personaje.referencias`). */
export function personajeKitListo(recursos: readonly string[]): PersonajeKit {
  const p = KIT_LISTO.personaje;
  return {
    nombre: p.nombre, descripcionPrompt: p.descripcionPrompt,
    referencias: p.referencias.map((r, i) => ({ recursoId: recursos[i]!, vista: r.vista })),
    escenarioRecursoId: null, voz: null, logosComoCapa: true, derechos: { ...p.derechos }, fichaAprobada: false,
  };
}

/** Las escenas del kit listo como se guardan, con los recursos ya subidos (en el orden de `KIT_LISTO.escenas`). */
export function escenasKitListo(recursos: readonly string[]): EscenaKit[] {
  return KIT_LISTO.escenas.map((e, i) => ({ id: e.id, nombre: e.nombre, recursoId: recursos[i]!, zona: { ...e.zona }, personaje: e.personaje, licencia: e.licencia }));
}

/** Lo que haría fallar el kit listo contra las mismas reglas que aplica la API al guardarlo; [] si sirve. */
export function erroresKitListo(): string[] {
  const k = KIT_LISTO;
  const errores: string[] = [];
  if (!(ESTILOS_KIT as readonly string[]).includes(k.estilo)) errores.push('El estilo no está en el catálogo');
  const paleta = revisarPaleta(k.paleta);
  if (!paleta.cumpleAA) errores.push('El texto sobre el fondo no cumple el contraste AA');
  errores.push(...paleta.advertencias.map((a) => a.mensaje));
  if (!FAMILIAS_KIT.includes(k.tipografias.titulos) || !FAMILIAS_KIT.includes(k.tipografias.textos)) errores.push('Una tipografía no está en el catálogo');
  errores.push(...erroresDireccion(k.direccionArte));
  errores.push(...erroresPersonajeKit(personajeKitListo(k.personaje.referencias.map((_r, i) => UUID_DE_PRUEBA(i + 1)))));
  errores.push(...erroresEscenas(escenasKitListo(k.escenas.map((_e, i) => UUID_DE_PRUEBA(i + 11)))));
  return errores;
}
