// HU-2022 · CP-409 a CP-411: el HTML de los correos sale del texto plano, con botón solo para los enlaces del sistema.
import { describe, expect, it } from 'vitest';
import { correoHtml } from '../src/correo.js';

const URL_CLAVE = 'https://app.test/clave?token=abc&x=1';

describe('correoHtml (HU-2022)', () => {
  it('CP-409 · el enlace del sistema sale como botón y como dirección para copiar', () => {
    const html = correoHtml({ asunto: 'Cambia tu clave', texto: `Hola Ana:\n\nAbre este enlace:\n${URL_CLAVE}\n\nSi no lo pediste, ignora este correo.`, enlaces: [{ texto: 'Crear clave nueva', url: URL_CLAVE }] });
    expect(html).toContain('href="https://app.test/clave?token=abc&amp;x=1"');
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('>Crear clave nueva</a>');
    expect(html).toContain('copia esta dirección');
    expect(html).toContain('Si no lo pediste, ignora este correo.');
    expect(html).not.toMatch(/<img|<script|<link/);
  });

  it('CP-410 · lo que escribe un tercero se escapa y sus direcciones no se vuelven enlace', () => {
    const html = correoHtml({ asunto: '<b>x</b>', texto: 'Mensaje:\n<img src=x onerror=alert(1)>\nhttps://malo.test/entrar\n\nAviso: javascript:alert(1)', enlaces: [{ texto: 'x', url: 'javascript:alert(1)' }] });
    expect(html).not.toMatch(/<a |<img|<b>/);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('https://malo.test/entrar');
  });

  it('CP-411 · las líneas «etiqueta: valor» forman un cuadro y los enlaces secundarios llevan su nombre', () => {
    const html = correoHtml({
      asunto: 'Your demo', idioma: 'en', marca: 'Otra marca',
      texto: 'Demo (30 minutes)\nWhen: Monday, 10:00\nWith: Ana\nVideo call link: https://meet.test/a\n\nAdd to Google Calendar: https://cal.test/b',
      enlaces: [{ texto: 'Join', url: 'https://meet.test/a' }, { texto: 'Add to Google Calendar', url: 'https://cal.test/b' }],
    });
    expect(html).toMatch(/>When<\/td><td[^>]*>Monday, 10:00<\/td>/);
    expect(html).toContain('>Join</a>');
    expect(html).toContain('>Add to Google Calendar</a>');
    expect(html).toContain('lang="en"');
    expect(html).toContain('Automated email from Otra marca.');
  });

  it('una sola línea «etiqueta: valor» queda en su párrafo y no se pierde texto', () => {
    const html = correoHtml({ asunto: 'a', texto: 'Uno\nDos: tres\nCuatro' });
    expect(html).toContain('Uno<br>Dos: tres<br>Cuatro');
    expect(html).not.toContain('copia esta dirección');
  });
});
