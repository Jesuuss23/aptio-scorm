/**
 * HU-2022 · Diseño de los correos del sistema. Arma la versión HTML de un correo a partir de su texto plano, que se
 * sigue enviando tal cual como alternativa. HTML para clientes de correo: tablas, estilos en línea, sin imágenes
 * (muchos las bloquean) y sin nada externo.
 *
 * Seguridad: el texto puede llevar datos escritos por terceros (un comentario, un lead). Todo se escapa y solo los
 * enlaces declarados en `enlaces` se vuelven botón o enlace: una dirección escrita por un tercero queda como texto.
 */
export interface EnlaceCorreo { texto: string; url: string }
export interface ContenidoCorreo {
  asunto: string;
  texto: string;
  /** Los enlaces del sistema que aparecen en el texto. El primero es el botón; los demás, enlaces con su nombre. */
  enlaces?: readonly EnlaceCorreo[];
  idioma?: 'es' | 'en';
  /** Nombre de la cabecera y del pie. */
  marca?: string;
}

const T = {
  es: { copiar: 'Si el botón no funciona, copia esta dirección en tu navegador:', pie: (m: string) => `Correo automático de ${m}.` },
  en: { copiar: "If the button doesn't work, copy this address into your browser:", pie: (m: string) => `Automated email from ${m}.` },
} as const;

const LETRA = "font-family:'Plus Jakarta Sans','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const PARRAFO = 'margin:0 0 16px;font-size:16px;line-height:1.6;color:#0B1C30';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escaparHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);
const esWeb = (url: string) => /^https?:\/\//i.test(url);

const boton = (e: EnlaceCorreo) =>
  '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>'
  + `<td bgcolor="#004ECC" style="border-radius:8px"><a href="${escaparHtml(e.url)}" style="display:inline-block;padding:14px 28px;${LETRA};font-size:16px;font-weight:700;line-height:1.2;color:#FFFFFF;text-decoration:none">${escaparHtml(e.texto)}</a></td>`
  + '</tr></table>';
const enlace = (e: EnlaceCorreo) => `<p style="${PARRAFO}"><a href="${escaparHtml(e.url)}" style="color:#004ECC;font-weight:600">${escaparHtml(e.texto)}</a></p>`;

const datos = (filas: readonly [string, string][]) =>
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:#F4F6F9;border-radius:8px">'
  + filas.map(([k, v], i) => `<tr><td valign="top" style="padding:${i ? 6 : 16}px 12px ${i === filas.length - 1 ? 16 : 6}px 16px;${LETRA};font-size:14px;line-height:1.5;color:#4B5B72;width:32%">${escaparHtml(k)}</td>`
    + `<td valign="top" style="padding:${i ? 6 : 16}px 16px ${i === filas.length - 1 ? 16 : 6}px 0;${LETRA};font-size:14px;line-height:1.5;font-weight:600;color:#0B1C30;word-break:break-word">${escaparHtml(v)}</td></tr>`).join('')
  + '</table>';

/** «Etiqueta: valor» con una etiqueta corta; dos o más seguidas forman el cuadro de datos. */
function dato(linea: string): [string, string] | null {
  const m = /^([^:]{1,40}): (\S.*)$/.exec(linea);
  return m && !esWeb(m[2]!) ? [m[1]!, m[2]!] : null;
}

function cuerpo(texto: string, enlaces: readonly EnlaceCorreo[]): string {
  const salida: string[] = [];
  let parrafo: string[] = [];
  let filas: [string, string][] = [];
  const cerrar = () => {
    const cuadro = filas.length > 1 ? datos(filas) : '';
    if (!cuadro) parrafo.push(...filas.map(([k, v]) => `${k}: ${v}`));
    filas = [];
    if (parrafo.length) salida.push(`<p style="${PARRAFO};word-break:break-word">${parrafo.map(escaparHtml).join('<br>')}</p>`);
    parrafo = [];
    if (cuadro) salida.push(cuadro);
  };
  for (const cruda of texto.split('\n')) {
    const linea = cruda.trim();
    const n = linea ? enlaces.findIndex((e) => linea === e.url || linea.endsWith(`: ${e.url}`)) : -1;
    const d = n < 0 ? dato(linea) : null;
    if (!linea) cerrar();
    else if (n >= 0) {
      cerrar();
      salida.push(n === 0 ? boton(enlaces[0]!) : enlace(enlaces[n]!));
    } else if (d) filas.push(d);
    else {
      if (filas.length > 1) cerrar();
      else { parrafo.push(...filas.map(([k, v]) => `${k}: ${v}`)); filas = []; }
      parrafo.push(linea);
    }
  }
  cerrar();
  return salida.join('\n');
}

/** El documento HTML completo del correo. */
export function correoHtml(c: ContenidoCorreo): string {
  const t = T[c.idioma ?? 'es'];
  const marca = c.marca ?? 'Aptio SCORM';
  const enlaces = (c.enlaces ?? []).filter((e) => esWeb(e.url));
  const principal = enlaces[0] && c.texto.includes(enlaces[0].url) ? enlaces[0] : null;
  const titulo = c.asunto.replace(/^Aptio SCORM · /, '');
  const cabecera = marca === 'Aptio SCORM' ? 'Aptio <span style="color:#FFD3C2">SCORM</span>' : escaparHtml(marca);
  return `<!DOCTYPE html>
<html lang="${c.idioma ?? 'es'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escaparHtml(c.asunto)}</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F6F9"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden">
<tr><td bgcolor="#004ECC" style="padding:20px 32px;border-bottom:4px solid #FF6B35;${LETRA};font-size:20px;font-weight:800;color:#FFFFFF">${cabecera}</td></tr>
<tr><td style="padding:32px 32px 16px;${LETRA}">
<h1 style="margin:0 0 20px;font-size:24px;line-height:1.3;font-weight:800;color:#0B1C30">${escaparHtml(titulo)}</h1>
${cuerpo(c.texto, enlaces)}
</td></tr>
${principal ? `<tr><td style="padding:0 32px 24px;${LETRA};font-size:13px;line-height:1.5;color:#4B5B72">${t.copiar}<br><span style="word-break:break-all">${escaparHtml(principal.url)}</span></td></tr>
` : ''}</table>
<p style="margin:20px 0 0;${LETRA};font-size:13px;line-height:1.5;color:#4B5B72">${escaparHtml(t.pie(marca))}</p>
</td></tr></table>
</body>
</html>`;
}
