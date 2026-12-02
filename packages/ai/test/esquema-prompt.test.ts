// SUP-370 · IA-04 fallaba tras 3 intentos con un modelo real: la cápsula salía sin objetivoIds ni duracionEstimadaMin y
// las pantallas traían campos de más. La IA solo conocía el nombre del archivo del esquema. Ahora el esquema empaquetado
// va en el mensaje de sistema y el reintento dice qué campo falta o sobra.
import { describe, expect, it } from 'vitest';
import { describirError, esquemaCurso, esquemaSalida, leerSalidaSimulada, tareasSimuladas, validarSalida } from '../src/simulado.js';
import { armarPrompt, ejecutarTarea, proveedorSimulado } from '../src/texto.js';

const refs = (n: unknown, acc: string[] = []): string[] => {
  if (Array.isArray(n)) n.forEach((x) => refs(x, acc));
  else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) {
    if (k === '$ref' && typeof v === 'string') acc.push(v);
    else refs(v, acc);
  }
  return acc;
};
const puntero = (raiz: unknown, ref: string) => ref.slice(2).split('/').reduce<unknown>((n, k) => (n as Record<string, unknown> | undefined)?.[k], raiz);

describe('esquema de salida empaquetado para el prompt', () => {
  it('IA-04 no tiene $ref externos y todos apuntan a $defs que existen', () => {
    const e = esquemaSalida('IA-04')!;
    const lista = refs(e);
    expect(lista.length).toBeGreaterThan(0);
    for (const r of lista) {
      expect(r).toMatch(/^#\/\$defs\//);
      expect(puntero(e, r)).toBeDefined();
    }
    expect(JSON.stringify(e)).not.toContain('aulaseducativas.local');
  });

  it('IA-04 exige objetivoIds y duracionEstimadaMin en la cápsula y no admite campos de más en la pantalla', () => {
    const e = esquemaSalida('IA-04') as { properties: { modulos: { items: { properties: { capsulas: { items: Record<string, unknown> & { properties: { pantallas: { items: Record<string, unknown> } } } } } } } } };
    const capsula = e.properties.modulos.items.properties.capsulas.items;
    expect(capsula.required).toEqual(expect.arrayContaining(['objetivoIds', 'duracionEstimadaMin']));
    expect(capsula.additionalProperties).toBe(false);
    expect(capsula.properties.pantallas.items.additionalProperties).toBe(false);
  });

  it('todas las tareas con esquema se empaquetan sin $ref externos y siguen validando su salida grabada', () => {
    for (const t of tareasSimuladas().filter((x) => /^IA-\d+$/.test(x))) {
      const e = esquemaSalida(t);
      if (!e) continue;
      expect(refs(e).filter((r) => puntero(e, r) === undefined)).toEqual([]);
      expect({ t, errores: validarSalida(t, leerSalidaSimulada(t).datos) }).toEqual({ t, errores: [] });
    }
  });

  it('SUP-372 · el esquema de una pantalla del curso, sin los campos que la tarea no escribe', () => {
    const e = esquemaCurso('pantalla', ['narracion', 'ajustes']) as { $ref: string; $defs: Record<string, { properties?: Record<string, unknown>; required?: string[] }> };
    expect(e.$ref).toBe('#/$defs/curso_pantalla');
    expect(refs(e).filter((r) => puntero(e, r) === undefined)).toEqual([]);
    expect(Object.keys(e.$defs.curso_pantalla!.properties!)).not.toContain('narracion');
    expect(Object.keys(e.$defs)).not.toContain('curso_narracion');
    expect(JSON.stringify(e.$defs.curso_datosQuiz)).toContain('"minItems":3');
    expect(e.$defs.curso_pantalla!.required).toEqual(expect.arrayContaining(['id', 'titulo', 'tipo', 'plantilla', 'estado', 'obligatoria', 'bloques']));
  });

  it('una tarea sin esquema devuelve null', () => {
    expect(esquemaSalida('VOZ')).toBeNull();
  });
});

describe('errores que la IA puede corregir', () => {
  it('nombra el campo que sobra y los permitidos, el que falta y los valores aceptados', () => {
    expect(describirError({ keyword: 'additionalProperties', instancePath: '/a', schemaPath: '', params: { additionalProperty: 'titulo' }, parentSchema: { properties: { id: {}, tipo: {} } } }))
      .toBe('/a tiene el campo «titulo», que no está permitido: quítalo (campos permitidos: id, tipo)');
    expect(describirError({ keyword: 'required', instancePath: '/b', schemaPath: '', params: { missingProperty: 'x' } }))
      .toBe("/b must have required property 'x' (falta el campo «x»: agrégalo)");
    expect(describirError({ keyword: 'enum', instancePath: '/c', schemaPath: '', params: { allowedValues: ['a', 'b'] }, message: 'must be equal to one of the allowed values' }))
      .toBe('/c must be equal to one of the allowed values: "a", "b"');
  });
});

describe('IA-04 con la salida que fallaba (SUP-370)', () => {
  const variables = {
    cliente: { nombre: 'Minera Andina' }, glosario: [],
    proyecto: { tema: 'LOTO', publico: 'Operarios', nivel: null, metaMinutos: 8, objetivos: null, pantallasMeta: 12, porcentajeActividades: 40, actividadesMinimas: 5 },
    fragmentos: 'f1 · concepto · p. 3 · Aplica el candado.', gamificacion: null,
  };
  const valida = leerSalidaSimulada('IA-04').datos as { modulos: { capsulas: Record<string, unknown>[] }[] };
  const mala = structuredClone(valida);
  const cap = mala.modulos[0]!.capsulas[0]! as Record<string, unknown> & { pantallas: Record<string, unknown>[] };
  delete cap.objetivoIds;
  delete cap.duracionEstimadaMin;
  cap.pantallas[0]!.titulo = 'Portada';

  it('el prompt v3 pide los campos de la cápsula y prohíbe campos extra en la pantalla', () => {
    const p = armarPrompt('IA-04', variables, 'v3');
    expect(p.usuario).toContain('objetivoIds (los objetivos que cubre');
    expect(p.usuario).toContain('duracionEstimadaMin');
    expect(p.usuario).toContain('nada de titulo');
    expect(p.usuario).toContain('personaje (tipo "contenido")');
  });

  it('envía el esquema en el sistema, el reintento nombra lo que falta y lo que sobra, y la corrección se acepta', async () => {
    const prov = proveedorSimulado({ 'IA-04': [JSON.stringify(mala)] });
    const r = await ejecutarTarea(prov, 'IA-04', variables, { version: 'v3' });
    expect(r.intentos).toBe(2);
    expect(r.versionPrompt).toBe('IA-04.v3');
    const sistema = prov.llamadas[0]!.sistema;
    expect(sistema).toContain('<esquema_salida>');
    expect(sistema).toContain('"duracionEstimadaMin"');
    const reintento = prov.llamadas[1]!.mensajes.at(-1)!.texto;
    expect(reintento).toContain("/modulos/0/capsulas/0 must have required property 'objetivoIds' (falta el campo «objetivoIds»: agrégalo)");
    expect(reintento).toContain('falta el campo «duracionEstimadaMin»');
    expect(reintento).toContain('/modulos/0/capsulas/0/pantallas/0 tiene el campo «titulo», que no está permitido: quítalo (campos permitidos: id, tipo, proposito, objetivoIds, fragmentoIds, actividadSugerida)');
  });
});
