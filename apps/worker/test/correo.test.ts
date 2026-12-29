// HU-2022 · CP-412: el correo sale por SMTP con las dos versiones, el texto plano de siempre y el HTML con botón.
import { createServer } from 'node:net';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { correoDesdeEntorno } from '../src/correo.js';

let recibido = '';
let url = '';
/** Un SMTP mínimo: acepta todo y guarda el mensaje. */
const servidor = createServer((s) => {
  let enDatos = false;
  s.write('220 prueba\r\n');
  s.on('data', (d) => {
    const t = d.toString();
    if (enDatos) {
      recibido += t;
      if (recibido.endsWith('\r\n.\r\n')) { enDatos = false; s.write('250 ok\r\n'); }
    } else if (t.startsWith('DATA')) { enDatos = true; s.write('354 sigue\r\n'); }
    else if (t.startsWith('QUIT')) s.end('221 adios\r\n');
    else s.write('250 ok\r\n');
  });
  s.on('error', () => undefined);
});

beforeAll(async () => {
  await new Promise<void>((r) => servidor.listen(0, '127.0.0.1', r));
  url = `smtp://127.0.0.1:${(servidor.address() as { port: number }).port}?ignoreTLS=true`;
});
afterAll(() => { servidor.close(); });

it('CP-412 · envía el texto plano y el HTML con el botón', async () => {
  const enlace = 'https://app.test/clave';
  await correoDesdeEntorno({ SMTP_URL: url })({ para: 'ana@b.pe', asunto: 'Crea tu clave', texto: `Hola Ana:\n\nAbre:\n${enlace}`, enlaces: [{ texto: 'Crear mi clave', url: enlace }] });
  expect(recibido).toContain('multipart/alternative');
  expect(recibido).toMatch(/text\/plain[\s\S]*Abre:\r\nhttps:\/\/app\.test\/clave[\s\S]*text\/html/);
  expect(recibido.replace(/=\r\n/g, '')).toContain('Crear mi clave</a>');
});
