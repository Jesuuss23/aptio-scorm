// HU-1801 (ADR-013) · El catálogo de Configuración › Llaves y la validación de lo que pega el superadmin.
import { describe, expect, it } from 'vitest';
import { SECCIONES_LLAVES, servicioDeVariable, servicioPorCodigo, textoOrigen, validarLlave, VARIABLES_LLAVES } from '../src/llaves.js';

describe('catálogo de llaves', () => {
  it('tiene las seis secciones y cada variable una sola vez', () => {
    expect(SECCIONES_LLAVES.map((s) => s.nombre)).toEqual(['IA', 'Pasarelas', 'Facturación', 'CRM', 'Correo', 'Ingreso con Google']);
    expect(new Set(VARIABLES_LLAVES).size).toBe(VARIABLES_LLAVES.length);
    expect(VARIABLES_LLAVES).toEqual(expect.arrayContaining(['ANTHROPIC_API_KEY', 'STRIPE_LLAVE_SECRETA_PRODUCCION', 'CULQI_SECRETO_WEBHOOK_PRUEBAS', 'MIFACT_TOKEN', 'ZOHO_REFRESH_TOKEN', 'SMTP_URL', 'GOOGLE_CLIENT_SECRET']));
  });

  it('no incluye los secretos de arranque, que siguen en el entorno', () => {
    for (const v of ['DATABASE_URL', 'REDIS_URL', 'SESION_SECRETO', 'TOTP_CLAVE_CIFRADO', 'BOVEDA_CLAVE_MAESTRA', 'BOVEDA_KMS_ID']) expect(VARIABLES_LLAVES).not.toContain(v);
  });

  it('cada servicio enlaza a una página https donde se consigue la llave', () => {
    for (const x of SECCIONES_LLAVES.flatMap((s) => s.servicios)) expect(x.enlace).toMatch(/^https:\/\//);
  });

  it('encuentra el servicio de una variable y por su código', () => {
    expect(servicioDeVariable('PIPEDRIVE_TOKEN')).toMatchObject({ codigo: 'pipedrive', seccion: 'crm' });
    expect(servicioDeVariable('NO_EXISTE')).toBeUndefined();
    expect(servicioPorCodigo('stripe')?.llaves).toHaveLength(4);
  });

  it('nombra el origen como lo ve el superadmin', () => {
    expect([textoOrigen('boveda'), textoOrigen('entorno'), textoOrigen(null)]).toEqual(['Guardada', 'Desde el servidor (.env)', 'Sin configurar']);
  });
});

describe('validarLlave', () => {
  it('quita los espacios de los lados y acepta la llave', () => {
    expect(validarLlave('ANTHROPIC_API_KEY', { valor: '  sk-ant-abc  ' })).toEqual({ ok: true, valor: 'sk-ant-abc' });
  });

  it('rechaza lo vacío, lo largo, los espacios internos y los caracteres de control', () => {
    const errores = (valor: unknown) => { const r = validarLlave('HUBSPOT_TOKEN', { valor }); return r.ok ? [] : r.errores.map((e) => e.mensaje); };
    expect(errores('')).toEqual(['Pega la llave']);
    expect(errores(42)).toEqual(['Pega la llave']);
    expect(errores('x'.repeat(4097))[0]).toContain('4096');
    expect(errores('pat na1')[0]).toContain('espacios');
    expect(errores('pat\u0000na1')[0]).toContain('invisibles');
    expect(errores('pat\nna1')[0]).toContain('saltos de línea');
  });

  it('el SMTP debe ser una URL smtp:// o smtps:// y la variable debe estar en el catálogo', () => {
    expect(validarLlave('SMTP_URL', { valor: 'mailpit:1025' }).ok).toBe(false);
    expect(validarLlave('SMTP_URL', { valor: 'smtps://usuario:clave@email-smtp.us-east-1.amazonaws.com:465' }).ok).toBe(true);
    expect(validarLlave('DATABASE_URL', { valor: 'postgres://x' })).toEqual({ ok: false, errores: [{ campo: 'variable', mensaje: 'Esa llave no está en el catálogo' }] });
  });
});
