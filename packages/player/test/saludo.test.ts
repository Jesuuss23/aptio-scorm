// @vitest-environment happy-dom
// ADR-029 · CP-323 y CP-324 · Saludo con el nombre que da el LMS: se lee `cmi.core.student_name` solo si el curso lo
// pide, se saluda con el nombre de pila en la primera pantalla y el nombre nunca se escribe en el LMS (ni en
// suspend_data) ni sale en el informe de diagnóstico. Sin LMS (HTML, vista previa) no hay saludo.
import { afterEach, describe, expect, it } from 'vitest';
import { iniciarPaquete } from '../src/paquete.ts';
import { montar, ponerNombre } from '../src/reproductor.ts';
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

// SUP-469 · CP-384 y CP-385 · El nombre que escribe el participante: campo en la pantalla de entrada, queda en el
// navegador (nunca en el LMS), vale fuera del LMS y se reutiliza donde un texto diga {nombre}.
describe('nombre escrito por el participante (CP-384, CP-385)', () => {
  const conCampo = (saludarLms = false): CursoReproductor => {
    const curso = cursoLotoBase();
    curso.navegacion = { ...curso.navegacion, pedirNombre: true, saludarConNombre: saludarLms } as NonNullable<CursoReproductor['navegacion']>;
    const texto = curso.modulos[0]!.capsulas[0]!.pantallas[0]!.bloques.find((b) => b.tipo === 'texto') as { contenido: { es: string } } | undefined;
    if (texto) texto.contenido.es = 'Bienvenida, {nombre}. Empecemos.';
    return curso;
  };
  const escribir = (c: HTMLElement, valor: string) => {
    const campo = c.shadowRoot!.querySelector<HTMLInputElement>('.ap-campo-nombre')!;
    campo.value = valor;
    campo.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  afterEach(() => { localStorage.clear(); });

  it('ponerNombre pone el nombre o quita la marca con su coma', () => {
    expect(ponerNombre('Bienvenida, {nombre}. Empecemos.', 'Ana')).toBe('Bienvenida, Ana. Empecemos.');
    expect(ponerNombre('Bienvenida, {nombre}. Empecemos.', '')).toBe('Bienvenida. Empecemos.');
  });

  it('fuera del LMS pide el nombre, saluda, lo recuerda en el navegador y lo pone donde el texto dice {nombre}', () => {
    const c = contenedor();
    const r = montar(c, conCampo(), {});
    const zona = saludo(c)!;
    expect(zona.querySelector('label')?.textContent).toBe('Ingresa tu nombre');
    expect(c.shadowRoot!.textContent).toContain('Bienvenida. Empecemos.');
    escribir(c, '   ');
    expect(zona.querySelector('form')).not.toBeNull();
    escribir(c, '  <b>Ana</b>   Lucía ');
    expect(zona.querySelector('[role="status"]')?.textContent).toBe('¡Hola, <b>Ana</b> Lucía!');
    expect(zona.querySelector('b')).toBeNull();
    expect(c.shadowRoot!.textContent).toContain('Bienvenida, <b>Ana</b> Lucía. Empecemos.');
    expect([...Array(localStorage.length)].map((_, i) => localStorage.getItem(localStorage.key(i)!))).toContain('<b>Ana</b> Lucía');
    // «Cambiar nombre» vuelve al campo con el nombre puesto.
    zona.querySelector<HTMLButtonElement>('.ap-cambiar-nombre')!.click();
    expect(c.shadowRoot!.querySelector<HTMLInputElement>('.ap-campo-nombre')!.value).toBe('<b>Ana</b> Lucía');
    escribir(c, 'Rosa');
    // La pantalla ya dibujada toma el nombre nuevo, también al volver a ella.
    expect(c.shadowRoot!.textContent).toContain('Bienvenida, Rosa. Empecemos.');
    r.siguiente();
    r.anterior();
    expect(c.shadowRoot!.textContent).toContain('Bienvenida, Rosa. Empecemos.');
    r.destruir();
    // Al volver, saluda sin preguntar.
    const r2 = montar(c, conCampo(), {});
    expect(saludo(c)!.querySelector('[role="status"]')?.textContent).toBe('¡Hola, Rosa!');
    expect(saludo(c)!.querySelector('form')).toBeNull();
    expect(c.shadowRoot!.textContent).toContain('Bienvenida, Rosa. Empecemos.');
    r2.destruir();
  });

  it('en el LMS el nombre escrito no se escribe en ningún elemento del LMS; si el LMS da el nombre, no se pregunta', () => {
    const l = lms();
    const c = contenedor();
    const p = iniciarPaquete(c, { curso: conCampo(false), idioma: 'es', rutas: {} }, l.ventana);
    expect(l.lecturas).not.toContain('cmi.core.student_name');
    escribir(c, 'Zoraida');
    p.reproductor.siguiente();
    expect(JSON.stringify(l.escrituras)).not.toContain('Zoraida');
    p.reproductor.destruir();
    localStorage.clear();
    const c2 = contenedor();
    const p2 = iniciarPaquete(c2, { curso: conCampo(true), idioma: 'es', rutas: {} }, lms().ventana);
    expect(saludo(c2)?.textContent).toBe('¡Hola, Ana!');
    expect(saludo(c2)?.querySelector('form')).toBeNull();
    expect(c2.shadowRoot!.textContent).toContain('Bienvenida, Ana. Empecemos.');
    p2.reproductor.destruir();
  });

  it('en revisión no hay campo, y sin la opción tampoco', () => {
    const c = contenedor();
    const r = montar(c, conCampo(), { revision: true });
    expect(saludo(c)).toBeNull();
    r.destruir();
    const r2 = montar(c, cursoLotoBase(), {});
    expect(saludo(c)).toBeNull();
    r2.destruir();
  });
});
