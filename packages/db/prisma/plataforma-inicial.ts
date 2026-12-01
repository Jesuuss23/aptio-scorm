// `pnpm plataforma:inicial`: deja el panel superadmin con contenido de partida en un entorno nuevo. Carga la landing
// inicial y, en cada módulo vacío, las respuestas rápidas y la base de conocimiento del chatbot, los popups, el tipo de
// reunión del agendador y las preguntas objetivo del SEO para IA. Todo queda en borrador, oculto o apagado. Sale con 0
// si cargó o si no hacía falta.
import { PrismaClient } from '@prisma/client';
import { cargarPlataformaInicial } from '../src/plataforma-inicial.js';

const bd = new PrismaClient();
const linea = (nombre: string, r: { cargado: true; cantidad: number } | { cargado: false; motivo: string }, que: string) =>
  console.log(r.cargado ? `- ${nombre}: ${r.cantidad} ${que}.` : `- ${nombre}: ${r.motivo}`);
try {
  const r = await cargarPlataformaInicial(bd);
  console.log('Puesta a punto del panel superadmin:');
  console.log(r.sitio.cargado
    ? `- Sitio: ${r.sitio.paginas} páginas en borrador, ${r.sitio.bloques} bloques, ${r.sitio.elementos} elementos (${r.sitio.ficticios} de ejemplo, marcados como ficticios) y ${r.sitio.enlaces} enlaces.`
    : `- Sitio: ${r.sitio.motivo}`);
  linea('Chatbot', r.chatbot, 'respuestas rápidas y fuentes (el chatbot sigue apagado)');
  linea('Popups', r.popups, 'popups ocultos');
  linea('Agendamiento', r.agenda, 'tipo de reunión oculto (falta su asesor)');
  linea('SEO para IA', r.seoIa, 'preguntas objetivo');
  console.log('Falta: las llaves de los servicios, los datos de la empresa en Sitio › Ajustes, los precios reales de los planes y el asesor de demos.');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await bd.$disconnect();
}
