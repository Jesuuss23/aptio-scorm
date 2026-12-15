// HU-2012 · CP-251 · El personaje del cliente en el kit: no se guarda sin titular y licencia, una persona real exige su
// consentimiento, las imágenes van de 1 a 4 con su vista y la licencia de stock solo avisa.
import { describe, expect, it } from 'vitest';
import { AVISO_STOCK, avisosPersonajeKit, erroresPersonajeKit, normalizarPersonaje, type PersonajeKit, recursosPersonaje } from '../src/personaje-kit.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const base = (): PersonajeKit => ({
  nombre: 'Presentadora SUNAT',
  descripcionPrompt: 'Same woman: dark wavy shoulder-length hair, beige blazer, white blouse, red lanyard with a blank ID badge.',
  referencias: [{ recursoId: id(1), vista: 'frente' }, { recursoId: id(2), vista: 'perfil' }],
  escenarioRecursoId: id(3),
  voz: { id: 'roxas', nombre: 'Roxas', origen: 'catalogo' },
  logosComoCapa: true,
  derechos: { titular: 'SUNAT', licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false, consentimientoRecursoId: null },
  fichaAprobada: false,
});

describe('personaje del cliente en el kit (HU-2012)', () => {
  it('CP-251 · un personaje completo se guarda', () => {
    expect(erroresPersonajeKit(base())).toEqual([]);
    expect(erroresPersonajeKit({ ...base(), voz: null, escenarioRecursoId: null })).toEqual([]);
  });

  it('CP-251 · no se guarda sin titular ni licencia', () => {
    expect(erroresPersonajeKit({ ...base(), derechos: { ...base().derechos, titular: '  ' } })).toEqual(['Indica el titular del personaje: quién es dueño de él']);
    expect(erroresPersonajeKit({ ...base(), derechos: { ...base().derechos, licencia: 'otra' as never } })).toEqual(['Indica la licencia del personaje: propio, licenciado o de un banco de imágenes']);
    expect(erroresPersonajeKit({ ...base(), derechos: undefined as never })).toEqual(['Indica el titular y la licencia del personaje']);
  });

  it('CP-251 · una persona real exige el consentimiento firmado', () => {
    const real = { ...base(), derechos: { ...base().derechos, basadoEnPersonaReal: true } };
    expect(erroresPersonajeKit(real)).toEqual(['Un personaje basado en una persona real necesita su consentimiento firmado']);
    expect(erroresPersonajeKit({ ...real, derechos: { ...real.derechos, consentimientoRecursoId: id(9) } })).toEqual([]);
  });

  it('CP-251 · de 1 a 4 imágenes, sin repetir y con su vista; los rasgos y los logos como capa', () => {
    expect(erroresPersonajeKit({ ...base(), referencias: [] })).toEqual(['Sube al menos una imagen del personaje']);
    expect(erroresPersonajeKit({ ...base(), referencias: [1, 2, 3, 4, 5].map((n) => ({ recursoId: id(n), vista: 'frente' as const })) })).toEqual(['El personaje tiene hasta 4 imágenes de referencia']);
    expect(erroresPersonajeKit({ ...base(), referencias: [{ recursoId: id(1), vista: 'frente' }, { recursoId: id(1), vista: 'lado' as never }] })).toEqual(['La imagen 2 está repetida', 'Indica la vista de la imagen 2']);
    expect(erroresPersonajeKit({ ...base(), descripcionPrompt: '' })).toEqual(['Describe los rasgos fijos del personaje (en inglés): cara, peinado, ropa y accesorios']);
    expect(erroresPersonajeKit({ ...base(), logosComoCapa: false as never })).toEqual(['Los logos del cliente van como capa: la IA no los genera']);
    expect(erroresPersonajeKit({ ...base(), voz: { id: 'x', nombre: 'X', origen: 'otro' as never } })).toEqual(['Indica de dónde viene la voz: biblioteca, catálogo o diseñada']);
  });

  it('CP-251 · stock avisa sin impedir; al guardar la ficha vuelve a no aprobada y se listan sus archivos', () => {
    const stock = { ...base(), derechos: { ...base().derechos, licencia: 'stock' as const, evidenciaRecursoId: id(7) } };
    expect(erroresPersonajeKit(stock)).toEqual([]);
    expect(avisosPersonajeKit(stock)).toEqual([AVISO_STOCK]);
    expect(avisosPersonajeKit(base())).toEqual([]);
    const n = normalizarPersonaje({ ...stock, nombre: '  Ana  ', fichaAprobada: true, derechos: { ...stock.derechos, consentimientoRecursoId: id(8) } });
    expect(n).toMatchObject({ nombre: 'Ana', fichaAprobada: false, derechos: { consentimientoRecursoId: null } });
    expect(recursosPersonaje(n)).toEqual({ imagenes: [id(1), id(2), id(3)], documentos: [id(7)] });
  });
});
