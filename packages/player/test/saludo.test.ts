// @vitest-environment happy-dom
// ADR-029 · CP-323 y CP-324 · Saludo con el nombre que da el LMS: se lee `cmi.core.student_name` solo si el curso lo
// pide, se saluda con el nombre de pila en la primera pantalla y el nombre nunca se escribe en el LMS (ni en
// suspend_data) ni sale en el informe de diagnóstico. Sin LMS (HTML, vista previa) no hay saludo.
import { afterEach, describe, expect, it } from 'vitest';
import { iniciarPaquete } from '../src/paquete.ts';
import { montar } from '../src/reproductor.ts';
import { type ApiScorm12, conectarScorm12, nombrePila } from '../src/scorm12.ts';
import type { CursoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

afterEach(() => { document.body.replaceChildren(); });

function lms(nombre = 'Quispe Mamani, Ana Lucía') {
  const valores: Record<string, string> = { 'cmi.core.lesson_status': 'not attempted', 'cmi.core.entry': 'ab-initio', 'cmi.core.student_name': nombre };
  const lecturas: string[] = [];
  const escrituras: [string, string][] = [];
  const api: ApiScorm12 = {
    LMSInitialize: () => 'true', LMSFinish: () => 'true',
    LMSGetValue: (k) => { lecturas.push(k); return valores[k] ?? ''; },
    LMSSetValue: (k, v) => { escrituras.push([k, v]); valores[k] = v; return 'true'; },
    LMSCommit: () => 'true', LMSGetLastError: () => '0', LMSGetErrorString: () => '', LMSGetDiagnostic: () => '',
  };
  const ventana = Object.assign(Object.create(window) as Window, { API: api, addEventListener: () => undefined });
  return { api, lecturas, escrituras, ventana };
}

const conSaludo = (saludar: boolean): CursoReproductor => {
  const curso = cursoLotoBase();
  curso.navegacion = { ...curso.navegacion, saludarConNombre: saludar } as NonNullable<CursoReproductor['navegacion']>;
  return curso;
};
const contenedor = () => {
  const c = document.createElement('div');
  document.body.replaceChildren(c);
  return c;
};
const saludo = (c: HTMLElement) => c.shadowRoot?.querySelector<HTMLElement>('.ap-saludo') ?? null;

describe('nombrePila (CP-323)', () => {
  it('toma el nombre de pila de «Apellido, Nombre» y de «Nombre Apellido», y ordena las mayúsculas', () => {
    expect(nombrePila('Quispe Mamani, Ana Lucía')).toBe('Ana');
    expect(nombrePila('Ana Quispe')).toBe('Ana');
    expect(nombrePila('QUISPE, JOSÉ')).toBe('José');
    expect(nombrePila('  María-José  ')).toBe('María-José');
    expect(nombrePila('')).toBe('');
    expect(nombrePila('12345')).toBe('');
    expect(nombrePila('<b>Ana</b>')).toBe('b');
    expect(nombrePila('A'.repeat(60))).toHaveLength(30);
  });

  it('sin `leerNombre` el adaptador nunca pide el nombre al LMS', () => {
    const l = lms();
    const c = conectarScorm12(l.api, { orden: ['p01'], idioma: 'es' });
    expect(c.nombre).toBe('');
    expect(l.lecturas).not.toContain('cmi.core.student_name');
  });

  it('con `leerNombre` lo lee una vez al entrar y no lo escribe nunca, ni en suspend_data', () => {
    const l = lms();
    const c = conectarScorm12(l.api, { orden: ['p01', 'p02'], idioma: 'es', leerNombre: true });
    expect(c.nombre).toBe('Ana');
    c.reportar({ pantallaId: 'p02', nota: null, leccion: 'incomplete', vistas: ['p01', 'p02'], resultados: {} });
    c.terminar();
    expect(l.lecturas.filter((k) => k === 'cmi.core.student_name')).toHaveLength(1);
    expect(l.escrituras.some(([k, v]) => k === 'cmi.core.student_name' || /Ana|Quispe/.test(v))).toBe(false);
  });
});

describe('saludo en el paquete (CP-324)', () => {
  it('con «saludar con el nombre», la primera pantalla dice «¡Hola, Ana!» hasta que se cambia de pantalla', () => {
    const l = lms();
    const c = contenedor();
    const p = iniciarPaquete(c, { curso: conSaludo(true), idioma: 'es', rutas: {} }, l.ventana);
    expect(saludo(c)?.textContent).toBe('¡Hola, Ana!');
    expect(saludo(c)?.getAttribute('role')).toBe('status');
    p.reproductor.siguiente();
    expect(saludo(c)).toBeNull();
    // El informe de diagnóstico no trae el nombre.
    const informe = JSON.stringify(p.informe());
    expect(informe).not.toMatch(/Ana|Quispe/);
    expect(informe).toContain('[omitido]');
    p.reproductor.destruir();
  });

  it('sin la opción no se lee el nombre ni se saluda', () => {
    const l = lms();
    const c = contenedor();
    const p = iniciarPaquete(c, { curso: conSaludo(false), idioma: 'es', rutas: {} }, l.ventana);
    expect(saludo(c)).toBeNull();
    expect(l.lecturas).not.toContain('cmi.core.student_name');
    p.reproductor.destruir();
  });

  it('en el HTML autocontenido (sin LMS) no hay saludo aunque la ventana tenga una API', () => {
    const l = lms();
    const c = contenedor();
    const p = iniciarPaquete(c, { curso: conSaludo(true), idioma: 'es', rutas: {}, modo: 'html' }, l.ventana);
    expect(saludo(c)).toBeNull();
    expect(l.lecturas).toHaveLength(0);
    p.reproductor.destruir();
  });

  it('un LMS sin nombre (vacío) no muestra un saludo a medias', () => {
    const l = lms('');
    const c = contenedor();
    const p = iniciarPaquete(c, { curso: conSaludo(true), idioma: 'es', rutas: {} }, l.ventana);
    expect(saludo(c)).toBeNull();
    p.reproductor.destruir();
  });

  it('en revisión (vista previa del equipo) el reproductor no saluda', () => {
    const c = contenedor();
    const r = montar(c, conSaludo(true), { revision: true, nombreAlumno: 'Ana' });
    expect(saludo(c)).toBeNull();
    r.destruir();
  });

  it('el saludo es texto: un nombre con etiquetas no se interpreta como HTML', () => {
    const c = contenedor();
    const r = montar(c, conSaludo(true), { nombreAlumno: '<img src=x onerror=alert(1)>' });
    expect(saludo(c)?.querySelector('img')).toBeNull();
    r.destruir();
  });
});
