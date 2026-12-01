// SUP-365 · Usuarios de prueba: la invitación con sus valores por defecto, el medidor que ve la organización y los
// recordatorios a 3 días y a 1 día, uno por vez.
import { describe, expect, it } from 'vitest';
import {
  avisoPendiente, DIA_MS, diasRestantes, estadoPrueba, nombreOrganizacionPrueba, pruebaVencida, textoAvisoPrueba, validarExtension, validarInvitacionPrueba, venceEnDesde,
} from '../src/pruebas.js';

const AHORA = new Date('2026-12-01T12:00:00Z');
const BASE = { correo: '  Ana@Empresa.PE ', nombre: 'Ana  Pérez', empresa: 'Minera Andina', rol: 'DISENADOR_INSTRUCCIONAL' };

describe('validarInvitacionPrueba', () => {
  it('normaliza el correo y aplica 14 días, 1 cápsula y sin descarga por defecto', () => {
    expect(validarInvitacionPrueba(BASE)).toEqual({
      ok: true, datos: { correo: 'ana@empresa.pe', nombre: 'Ana Pérez', empresa: 'Minera Andina', rol: 'DISENADOR_INSTRUCCIONAL', dias: 14, capsulas: 1, permiteDescarga: false },
    });
  });

  it('el superadmin elige días, cápsulas y descarga dentro de los límites', () => {
    const r = validarInvitacionPrueba({ ...BASE, rol: 'REVISOR_CLIENTE', dias: 30, capsulas: 0, permiteDescarga: true });
    expect(r.ok ? r.datos : null).toMatchObject({ rol: 'REVISOR_CLIENTE', dias: 30, capsulas: 0, permiteDescarga: true });
  });

  it('rechaza el superadmin como rol, los límites fuera de rango y el HTML', () => {
    const r = validarInvitacionPrueba({ correo: 'no-es-correo', nombre: '<b>x</b>', empresa: '', rol: 'SUPERADMIN', dias: 61, capsulas: 1.5, permiteDescarga: 'si' });
    expect(r.ok ? [] : r.errores.map((e) => e.campo).sort()).toEqual(['capsulas', 'correo', 'dias', 'empresa', 'nombre', 'permiteDescarga', 'rol']);
  });

  it('la extensión va de 1 a 30 días', () => {
    expect(validarExtension({ dias: 7 })).toEqual({ ok: true, dias: 7 });
    expect(validarExtension({ dias: 0 }).ok).toBe(false);
    expect(validarExtension({ dias: 31 }).ok).toBe(false);
  });
});

describe('estadoPrueba', () => {
  const fila = (dias: number, capsulas = 1) => ({ estado: 'ACTIVA' as const, venceEn: new Date(AHORA.getTime() + dias * DIA_MS), capsulas, permiteDescarga: false });

  it('muestra los días y las cápsulas que quedan desde el primer día', () => {
    const e = estadoPrueba(fila(9), 0, AHORA);
    expect(e).toMatchObject({ activa: true, vencida: false, diasRestantes: 9, disponibles: 1, mensaje: 'Te quedan 9 días y 1 cápsula de prueba.' });
  });

  it('con las cápsulas usadas invita a revisar y suscribirse sin perder nada', () => {
    expect(estadoPrueba(fila(1), 1, AHORA).mensaje).toBe('Usaste tu 1 cápsula de prueba. Te queda 1 día para revisarla y suscribirte sin perder nada.');
  });

  it('vencida por fecha aunque la fila siga ACTIVA: 0 días y el trabajo guardado', () => {
    const e = estadoPrueba(fila(-0.01, 2), 1, AHORA);
    expect(e).toMatchObject({ activa: false, vencida: true, diasRestantes: 0, disponibles: 1 });
    expect(e.mensaje).toContain('Tu trabajo sigue guardado');
  });

  it('una convertida no está vencida', () => {
    expect(pruebaVencida({ estado: 'CONVERTIDA', venceEn: new Date(0) }, AHORA)).toBe(false);
  });

  it('el último día cuenta como 1 y la fecha de vencimiento suma los días', () => {
    expect(diasRestantes(new Date(AHORA.getTime() + 1000), AHORA)).toBe(1);
    expect(venceEnDesde(AHORA, 14).toISOString()).toBe('2026-12-15T12:00:00.000Z');
  });
});

describe('avisoPendiente', () => {
  const p = (faltaDias: number, a3: Date | null = null, a1: Date | null = null) => ({
    estado: 'ACTIVA' as const, venceEn: new Date(AHORA.getTime() + faltaDias * DIA_MS), aviso3DiasEn: a3, aviso1DiaEn: a1,
  });

  it('a 3 días sale el primero y a 1 día el segundo, nunca dos veces', () => {
    expect(avisoPendiente(p(5), AHORA)).toBeNull();
    expect(avisoPendiente(p(2.5), AHORA)).toBe(3);
    expect(avisoPendiente(p(2.5, AHORA), AHORA)).toBeNull();
    expect(avisoPendiente(p(0.5, AHORA), AHORA)).toBe(1);
    expect(avisoPendiente(p(0.5, null, AHORA), AHORA)).toBeNull();
  });

  it('si ya venció o no está activa, no avisa', () => {
    expect(avisoPendiente(p(-1), AHORA)).toBeNull();
    expect(avisoPendiente({ ...p(0.5), estado: 'CONVERTIDA' }, AHORA)).toBeNull();
  });

  it('el texto recuerda que el trabajo queda y enlaza los planes', () => {
    const t = textoAvisoPrueba('Ana', 1, 'https://ejemplo.test/s/precios');
    expect(t.asunto).toBe('Tu prueba de Aptio SCORM termina mañana');
    expect(t.texto).toContain('mismo correo');
    expect(t.texto).toContain('https://ejemplo.test/s/precios');
  });

  it('la organización se llama «Prueba · Empresa»', () => {
    expect(nombreOrganizacionPrueba('Minera Andina')).toBe('Prueba · Minera Andina');
  });
});
