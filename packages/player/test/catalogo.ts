// HU-1401 · Curso sintético con las 9 interacciones del catálogo, una por pantalla, armado con las del caso LOTO
// (que no trae Tarjetas, INT-04, ni Diálogo, INT-09): portada, INT-01 a INT-09 y cierre. Lo usan Vitest y Playwright (CP-101).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CursoReproductor, Pantalla } from '../src/tipos.ts';

// Ruta y no `URL`: con happy-dom, `URL` es la del navegador simulado y `readFileSync` no la acepta.
const LOTO = join(dirname(fileURLToPath(import.meta.url)), '../../ai/casos/loto/curso-esperado-es.json');

export const cursoLotoBase = (): CursoReproductor => JSON.parse(readFileSync(LOTO, 'utf8')) as CursoReproductor;

/** Pantalla de LOTO que se toma para cada interacción (el quiz es el reto final: sumativo, con tiempo y vidas). */
const DE_LOTO = { 'INT-01': 'p07', 'INT-02': 'p10', 'INT-03': 'p15', 'INT-05': 'p28', 'INT-06': 'p20', 'INT-07': 'p26', 'INT-08': 'p17' } as const;

const texto = (es: string, en: string) => ({ es, en });

/** Tarjetas (INT-04) con el mismo armado de pantalla que la memoria de LOTO. */
function tarjetas(base: Pantalla): Pantalla {
  const copia = structuredClone(base);
  copia.id = 'p-tarjetas';
  copia.titulo = texto('Repasa los conceptos', 'Review the concepts');
  delete copia.narracion;
  copia.bloques = copia.bloques.map((b) => (b.tipo !== 'interaccion' ? b : {
    ...b,
    id: 'p-tarjetas-int',
    interaccion: {
      tipo: 'INT-04', modo: 'formativa',
      instruccion: texto('Voltea cada tarjeta para ver su definición.', 'Flip each card to see its definition.'),
      datos: {
        tarjetas: [
          { id: 'tj-1', frente: { texto: texto('Bloqueo', 'Lockout') }, reverso: { texto: texto('Impide que la energía se libere.', 'Prevents energy release.') } },
          { id: 'tj-2', frente: { texto: texto('Etiquetado', 'Tagout') }, reverso: { texto: texto('Avisa quién bloqueó y por qué.', 'Shows who locked out and why.') } },
          { id: 'tj-3', frente: { texto: texto('Energía cero', 'Zero energy') }, reverso: { texto: texto('Se verifica antes de intervenir.', 'Verified before working.') } },
        ],
      },
    },
  }));
  return copia;
}

/**
 * HU-1829 · Diálogo con Ana (INT-09) sobre la pantalla de Ana de LOTO (p09): Ana cuenta que encontró a un compañero por
 * intervenir sin bloquear; según lo que responde el participante, reacciona y sigue o termina.
 */
export function dialogoLoto(base: Pantalla): Pantalla {
  const copia = structuredClone(base);
  copia.id = 'p-dialogo';
  copia.titulo = texto('Conversa con Ana', 'Talk to Ana');
  delete copia.narracion;
  const ana = copia.bloques.find((b) => b.tipo === 'personaje')!;
  ana.id = 'p-dialogo-ana';
  copia.bloques = [
    ...copia.bloques.filter((b) => b.tipo === 'texto' && (b as { rol?: string }).rol === 'titulo'),
    ana,
    {
      id: 'p-dialogo-int', tipo: 'interaccion',
      interaccion: {
        tipo: 'INT-09', modo: 'formativa',
        instruccion: texto('Responde a Ana.', 'Answer Ana.'),
        datos: {
          personajeId: 'p-dialogo-ana', nombre: 'Ana', inicioId: 'dl-1',
          nodos: [
            {
              id: 'dl-1', gesto: 'advertir',
              dice: texto('Vi a Luis a punto de cambiar la faja sin bloquear: dice que solo serán dos minutos. ¿Qué le dirías?', 'I saw Luis about to change the belt without locking out: he says it will only take two minutes. What would you tell him?'),
              respuestas: [
                { id: 'dl-1a', texto: texto('Que si es rápido, no pasa nada.', 'If it is quick, it is fine.'), reaccion: texto('No: la faja puede moverse en un segundo. El tiempo no cambia el riesgo.', 'No: the belt can move in a second. Time does not change the risk.'), puntaje: 0, siguienteId: 'dl-2' },
                { id: 'dl-1b', texto: texto('Que pare y bloquee primero.', 'To stop and lock out first.'), reaccion: texto('Exacto: sin bloqueo no se interviene, aunque sea un minuto.', 'Exactly: no lockout, no work, even for a minute.'), gesto: 'asentir', puntaje: 100, siguienteId: 'dl-2' },
              ],
            },
            {
              id: 'dl-2', gesto: 'pensar',
              dice: texto('Ya bloqueó. ¿Qué tiene que hacer antes de tocar la faja?', 'He has locked out. What must he do before touching the belt?'),
              respuestas: [
                { id: 'dl-2a', texto: texto('Verificar la energía cero.', 'Verify zero energy.'), reaccion: texto('Así es: intenta arrancarla y comprueba que no se mueve.', 'Right: he tries to start it and checks it does not move.'), gesto: 'celebrar', puntaje: 100 },
                { id: 'dl-2b', texto: texto('Nada más: ya está bloqueada.', 'Nothing else: it is locked out.'), reaccion: texto('Falta un paso: puede quedar presión guardada. Siempre se verifica.', 'One step is missing: stored pressure may remain. Always verify.'), puntaje: 30 },
              ],
            },
          ],
        },
      },
    } as unknown as Pantalla['bloques'][number],
  ];
  return copia;
}

/** El curso del catálogo: 11 pantallas (portada, las 9 interacciones en orden y cierre). */
export function cursoCatalogo(): CursoReproductor {
  const curso = cursoLotoBase();
  const todas = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
  const de = (id: string) => structuredClone(todas.find((p) => p.id === id)!);
  const pantallas = [
    de('p01'),
    de(DE_LOTO['INT-01']), de(DE_LOTO['INT-02']), de(DE_LOTO['INT-03']), tarjetas(de(DE_LOTO['INT-01'])),
    de(DE_LOTO['INT-05']), de(DE_LOTO['INT-06']), de(DE_LOTO['INT-07']), de(DE_LOTO['INT-08']), dialogoLoto(de('p09')),
    de('p30'),
  ];
  const [modulo] = curso.modulos;
  const [capsula] = modulo!.capsulas;
  return {
    ...curso,
    id: `${curso.id}-catalogo`,
    metadatos: { ...curso.metadatos, titulo: texto('Catálogo de interacciones', 'Interaction catalog') },
    modulos: [{ ...modulo!, capsulas: [{ ...capsula!, pantallas }] }],
  };
}

/**
 * ADR-029 · Sopa de letras (INT-10) de LOTO: cinco palabras del procedimiento, dos con pista. No entra en el curso del
 * catálogo (las pruebas cuentan sus 11 pantallas); se monta aparte con `pantallaSopa`.
 */
export const SOPA_LOTO = {
  palabras: [
    { id: 'w1', texto: texto('Bloqueo', 'Lockout'), pista: texto('Lo que se hace con el candado en la fuente de energía', 'What the padlock does at the energy source') },
    { id: 'w2', texto: texto('Candado', 'Padlock') },
    { id: 'w3', texto: texto('Etiqueta', 'Tag'), pista: texto('Dice quién bloqueó y por qué', 'Says who locked out and why') },
    { id: 'w4', texto: texto('Energía', 'Energy') },
    { id: 'w5', texto: texto('Verificar', 'Verify') },
  ],
};

/** ADR-029 · Una pantalla de LOTO (p26) con la sopa de letras en lugar de su actividad. */
export function pantallaSopa(): Pantalla {
  const p = structuredClone(cursoLotoBase().modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((x) => x.id === DE_LOTO['INT-07'])!);
  p.id = 'p-sopa';
  p.bloques = p.bloques.map((b) => (b.tipo === 'interaccion'
    ? { ...b, interaccion: { tipo: 'INT-10', modo: 'formativa', instruccion: texto('Encuentra las palabras del bloqueo.', 'Find the lockout words.'), datos: structuredClone(SOPA_LOTO) } }
    : b)) as Pantalla['bloques'];
  return p;
}

/** Datos de la interacción de una pantalla del catálogo, por tipo. */
export function datosDe(tipo: string): { id: string; modo: 'formativa' | 'sumativa'; datos: Record<string, unknown> } {
  if (tipo === 'INT-10') return { id: 'p-sopa', modo: 'formativa', datos: structuredClone(SOPA_LOTO) as unknown as Record<string, unknown> };
  for (const p of cursoCatalogo().modulos[0]!.capsulas[0]!.pantallas) {
    for (const b of p.bloques) if (b.tipo === 'interaccion' && b.interaccion.tipo === tipo) return { id: p.id, modo: b.interaccion.modo, datos: b.interaccion.datos };
  }
  throw new Error(`Sin ${tipo} en el catálogo`);
}
