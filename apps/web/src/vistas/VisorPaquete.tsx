// HU-2023 · El paquete corriendo: un iframe aislado (`sandbox` sin `allow-same-origin`) que no ve la sesión ni la API. La
// vista le pasa los archivos y lo que el LMS simulado tenía guardado; el paquete le responde con cada llamada de SCORM.
import type { LlamadaLms } from '@aptio/schema/probar-scorm';
import { useEffect, useEffectEvent, useImperativeHandle, useRef, type Ref } from 'react';
import { type PaqueteAbierto, URL_VISOR } from './probar-scorm';

/** Si la página del visor no responde en este tiempo, el servidor no la está dejando abrir. */
const ESPERA_MS = 12_000;
/** Lo que se espera a que el paquete se despida del LMS (LMSFinish) antes de cerrarlo. */
const DESPEDIDA_MS = 1000;

export interface ManejoVisor { cerrar: () => Promise<void>; pantallaCompleta: () => void }
type Mensaje = { origen?: string; tipo?: string; mensaje?: string } & Partial<LlamadaLms>;

export function VisorPaquete({ paquete, valores, dispositivo, manejo, alLlamar, alAbrir, alFallar }: {
  paquete: PaqueteAbierto; valores: Record<string, string>; dispositivo: string; manejo: Ref<ManejoVisor>;
  alLlamar: (l: LlamadaLms) => void; alAbrir: () => void; alFallar: (mensaje: string, grave: boolean) => void;
}) {
  const marco = useRef<HTMLIFrameElement>(null);
  const despedida = useRef<(() => void) | null>(null);
  const recibir = useEffectEvent((m: Mensaje, espera: number) => {
    if (m.tipo === 'listo') {
      clearTimeout(espera);
      marco.current?.contentWindow?.postMessage({ tipo: 'abrir', archivos: paquete.archivos, valores: paquete.revision.tipo === 'scorm12' ? { ...valores } : null }, '*');
    } else if (m.tipo === 'abierto') alAbrir();
    else if (m.tipo === 'lms') alLlamar({ metodo: String(m.metodo), elemento: String(m.elemento ?? ''), valor: String(m.valor ?? '') });
    else if (m.tipo === 'fallo') alFallar(`El paquete no se pudo abrir: ${String(m.mensaje)}.`, true);
    else if (m.tipo === 'error') alFallar(String(m.mensaje), false);
    else if (m.tipo === 'cerrado') despedida.current?.();
  });
  const sinRespuesta = useEffectEvent(() => alFallar('El visor no respondió. Recarga la página; si sigue igual, el servidor no está dejando abrir /api/v1/visor-scorm.', true));

  useEffect(() => {
    const espera = window.setTimeout(() => sinRespuesta(), ESPERA_MS);
    const oir = (e: MessageEvent<Mensaje>) => {
      // Solo cuenta lo que dice este iframe: su origen es opaco («null»), así que se comprueba la ventana.
      if (e.source !== marco.current?.contentWindow || e.data?.origen !== 'visor-scorm') return;
      recibir(e.data, espera);
    };
    window.addEventListener('message', oir);
    // La dirección se pone cuando ya se escucha: así no se pierde el «listo».
    if (marco.current) marco.current.src = URL_VISOR;
    return () => { clearTimeout(espera); window.removeEventListener('message', oir); };
  }, []);

  useImperativeHandle(manejo, () => ({
    cerrar: () => new Promise<void>((listo) => {
      const fin = () => { despedida.current = null; clearTimeout(limite); listo(); };
      const limite = window.setTimeout(fin, DESPEDIDA_MS);
      despedida.current = fin;
      marco.current?.contentWindow?.postMessage({ tipo: 'cerrar' }, '*');
    }),
    pantallaCompleta: () => { void marco.current?.requestFullscreen?.().catch(() => undefined); },
  }), []);

  return (
    <iframe ref={marco} className="vista-previa-reproductor probar-visor" data-dispositivo={dispositivo} title={`Paquete ${paquete.revision.titulo}`}
      sandbox="allow-scripts allow-downloads" allow="autoplay *; fullscreen *; focus-without-user-activation *" referrerPolicy="no-referrer" />
  );
}
