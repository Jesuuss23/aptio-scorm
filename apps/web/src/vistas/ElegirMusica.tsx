// HU-2011 · La música de fondo del video (del curso y corto): el tono (el que propone la IA del guion, o «Corporativo» en
// el video del curso) y la pista aprobada de Música y efectos con ese tono. Mientras se habla, la música baja 12 dB.
import { useEffect, useState } from 'react';
import { NOMBRE_TONO, TONOS_MUSICA, type TonoMusica } from '@aptio/schema/biblioteca-audio';
import { api, type PiezaAudio } from '../api';

export interface Props {
  /** El tono elegido. */
  tono: TonoMusica;
  /** El que propuso la IA (se muestra como sugerencia). */
  propuesto?: TonoMusica | undefined;
  alCambiarTono: (t: TonoMusica) => void;
  /** La pista elegida; null: sin música. */
  alCambiarPieza: (piezaId: string | null) => void;
}

const segundos = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function ElegirMusica({ tono, propuesto, alCambiarTono, alCambiarPieza }: Props) {
  const [piezas, setPiezas] = useState<PiezaAudio[] | null>(null);
  // undefined: se toma la primera pista del tono; null: sin música.
  const [elegida, setElegida] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let vivo = true;
    api.bibliotecaAudio('MUSICA').then((r) => vivo && setPiezas(r.piezas.filter((p) => p.estado === 'APROBADA')), () => vivo && setPiezas([]));
    return () => { vivo = false; };
  }, []);

  const delTono = (piezas ?? []).filter((p) => p.tono === tono);
  const valor = elegida === undefined ? (delTono[0]?.id ?? null) : elegida !== null && !delTono.some((p) => p.id === elegida) ? (delTono[0]?.id ?? null) : elegida;
  useEffect(() => { if (piezas) alCambiarPieza(valor); }, [piezas, valor, alCambiarPieza]);

  return (
    <fieldset className="elegir-musica" aria-label="Música de fondo">
      <legend>Música de fondo</legend>
      <label className="campo">
        <span>Tono</span>
        <select value={tono} onChange={(e) => { alCambiarTono(e.target.value as TonoMusica); setElegida(undefined); }}>
          {TONOS_MUSICA.map((t) => <option key={t} value={t}>{NOMBRE_TONO[t]}{t === propuesto ? ' (propuesto por la IA)' : ''}</option>)}
        </select>
      </label>
      <label className="campo">
        <span>Pista</span>
        <select value={valor ?? ''} disabled={piezas === null} onChange={(e) => setElegida(e.target.value || null)}>
          <option value="">Sin música</option>
          {delTono.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {segundos(p.duracionSeg)}{p.buclePerfecto ? ' · en bucle' : ''}</option>)}
        </select>
      </label>
      <p className="sec">
        {piezas === null ? 'Cargando la música aprobada…'
          : delTono.length ? 'La música baja mientras se habla y todo el video queda al volumen de las redes (-14 LUFS).'
            : `No hay música aprobada con el tono «${NOMBRE_TONO[tono]}»: el video va sin música. La administración la genera y aprueba en Empresa › Música y efectos.`}
      </p>
    </fieldset>
  );
}
