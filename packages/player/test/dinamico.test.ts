// @vitest-environment happy-dom
// HU-1815 · SCORM dinámico: con `base` (la carpeta del servidor de Aptio) las rutas de los recursos se resuelven contra
// ella; sin `base`, quedan relativas al paquete como siempre.
import { afterEach, describe, expect, it } from 'vitest';
import { iniciarPaquete } from '../src/paquete.ts';
import { aplanar } from '../src/navegacion.ts';
import { type ApiScorm12 } from '../src/scorm12.ts';
import { codificarSuspend, huellaCurso } from '../src/suspend.ts';
import type { CursoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const BASE = 'https://app.aptio.pe/api/v1/scorm-dinamico/token/';

function abrirEnP20(base?: string) {
  const curso: CursoReproductor = cursoLotoBase();
  curso.navegacion = { ...curso.navegacion, reanudar: 'automatica' } as NonNullable<CursoReproductor['navegacion']>;
  const orden = aplanar(curso).map((x) => x.pantalla.id);
  const huella = huellaCurso(curso.id, orden);
  const valores: Record<string, string> = {
    'cmi.core.lesson_status': 'incomplete', 'cmi.core.entry': 'resume', 'cmi.core.lesson_location': 'p20',
    'cmi.suspend_data': codificarSuspend(orden, { idioma: 'es', vistas: orden.slice(0, orden.indexOf('p20') + 1), resultados: {} }, huella),
  };
  const api: ApiScorm12 = {
    LMSInitialize: () => 'true', LMSFinish: () => 'true', LMSGetValue: (k) => valores[k] ?? '', LMSSetValue: (k, v) => { valores[k] = v; return 'true'; },
    LMSCommit: () => 'true', LMSGetLastError: () => '0', LMSGetErrorString: () => '', LMSGetDiagnostic: () => '',
  };
  const ventana = Object.assign(Object.create(window) as Window, { API: api, addEventListener: () => undefined });
  const c = document.createElement('div');
  document.body.replaceChildren(c);
  const p = iniciarPaquete(c, { curso, idioma: 'es', rutas: { 'img-p20-faja': 'recursos/img-p20-faja.png' }, diagnostico: false, ...(base ? { base } : {}) }, ventana);
  return { c, p };
}

describe('SCORM dinámico en el reproductor (HU-1815)', () => {
  afterEach(() => document.body.replaceChildren());

  it('con base, la imagen de p20 sale del servidor de Aptio', () => {
    const { c, p } = abrirEnP20(BASE);
    expect(p.reproductor.estado().pantallaId).toBe('p20');
    const srcs = [...c.shadowRoot!.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(srcs).toContain(`${BASE}recursos/img-p20-faja.png`);
    p.reproductor.destruir();
  });

  it('sin base, la ruta queda relativa al paquete', () => {
    const { c, p } = abrirEnP20();
    const srcs = [...c.shadowRoot!.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(srcs).toContain('recursos/img-p20-faja.png');
    p.reproductor.destruir();
  });
});
