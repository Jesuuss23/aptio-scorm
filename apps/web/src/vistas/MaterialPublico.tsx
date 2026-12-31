// HU-2024 · La página de un enlace público (/ver/{token}): el material a ventana completa, sin sesión ni menú. Usa el
// mismo visor aislado de «Probar SCORM». La nota y el avance quedan solo en esta página y se pierden al cerrarla.
import { anotarLlamada, lmsNuevo } from '@aptio/schema/probar-scorm';
import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi } from '../api';
import { abrirZip, type PaqueteAbierto } from './probar-scorm';
import { type ManejoVisor, VisorPaquete } from './VisorPaquete';

/** Lee el paquete avisando cuánto va, para que un material pesado no parezca colgado. */
async function leerConAvance(url: string, total: number, avisar: (porcentaje: number) => void): Promise<Blob> {
  const r = await fetch(url).catch(() => null);
  if (!r?.ok || !r.body) throw new Error('No se pudo cargar el material. Revisa tu conexión y vuelve a intentar.');
  const lector = r.body.getReader();
  const partes: BlobPart[] = [];
  let leidos = 0;
  for (let p = await lector.read(); !p.done; p = await lector.read()) {
    partes.push(p.value as BlobPart);
    leidos += p.value.byteLength;
    if (total > 0) avisar(Math.min(100, Math.round((leidos / total) * 100)));
  }
  return new Blob(partes);
}

export function MaterialPublico({ token }: { token: string }) {
  const [paquete, setPaquete] = useState<PaqueteAbierto | null>(null);
  const [valores, setValores] = useState(lmsNuevo);
  const [porcentaje, setPorcentaje] = useState(0);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const manejo = useRef<ManejoVisor>(null);

  useEffect(() => {
    // El enlace es para quien lo recibe: que los buscadores no lo publiquen.
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.append(meta);
    return () => meta.remove();
  }, []);
  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        const m = await api.materialPublico(token);
        if (!vigente) return;
        document.title = m.titulo;
        const p = await abrirZip(await leerConAvance(m.paqueteUrl, m.bytes, (n) => { if (vigente) setPorcentaje(n); }), m.titulo);
        if (!vigente) return;
        if (p.revision.motivo) setError('Este material no se pudo abrir. Pide a quien te lo compartió que lo exporte de nuevo.');
        else setPaquete(p);
      } catch (e) {
        if (vigente) setError(e instanceof ErrorApi && e.estado === 404 ? 'Este enlace no existe o ya no está disponible. Pide uno nuevo a quien te lo compartió.' : e instanceof Error ? e.message : 'No se pudo abrir el material');
      }
    })();
    return () => { vigente = false; };
  }, [token, intento]);

  if (error) {
    return (
      <main className="ver-material ver-material-aviso">
        <h1>No se pudo abrir el material</h1>
        <p role="alert">{error}</p>
        <button type="button" className="boton" onClick={() => { setError(''); setPaquete(null); setPorcentaje(0); setValores(lmsNuevo()); setIntento((n) => n + 1); }}>Volver a intentar</button>
      </main>
    );
  }
  return (
    <main className={paquete ? 'ver-material' : 'ver-material ver-material-aviso'}>
      {paquete ? (
        <VisorPaquete key={intento} paquete={paquete} valores={valores.valores} dispositivo="publico" manejo={manejo}
          alLlamar={(l) => setValores((x) => anotarLlamada(x, l))} alAbrir={() => undefined} alFallar={(m, grave) => { if (grave) setError(m); }} />
      ) : (
        <>
          <h1>Cargando el material…</h1>
          <progress max={100} value={porcentaje} aria-label="Avance de la carga" />
        </>
      )}
    </main>
  );
}
