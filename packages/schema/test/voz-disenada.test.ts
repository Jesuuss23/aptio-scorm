// HU-2016 (ADR-025) · CP-265 · La voz diseñada: el pedido se valida con los límites de ElevenLabs, la entrada del
// diseñador lleva la descripción, la muestra (sin texto automático) y el nombre, el costo suma el diseño y la prueba en
// Eleven v4, y de la salida se toma la voz guardada.
import { describe, expect, it } from 'vitest';
import {
  costoVozDisenadaUsd, DESCRIPCION_VOZ_PERUANA, ENDPOINT_DISENO_VOZ, entradaDisenoVoz, erroresVozDisenada, FRASE_PRUEBA_V4, resultadoDisenoVoz, TEXTO_MUESTRA_VOZ,
} from '../src/voz-disenada.js';

const pedido = { nombre: 'Lucía', descripcion: DESCRIPCION_VOZ_PERUANA, texto: TEXTO_MUESTRA_VOZ };

describe('voz diseñada (CP-265)', () => {
  it('valida nombre, descripción y muestra con los límites de ElevenLabs; los valores sugeridos son válidos', () => {
    expect(erroresVozDisenada(pedido)).toEqual([]);
    expect(erroresVozDisenada({ nombre: 'L', descripcion: 'corta', texto: 'Hola' })).toEqual([
      'El nombre de la voz debe tener de 2 a 60 caracteres',
      'La descripción debe tener de 20 a 1000 caracteres',
      'La frase de muestra debe tener de 100 a 1000 caracteres',
    ]);
    expect(erroresVozDisenada({ ...pedido, texto: 'x'.repeat(1001) })).toHaveLength(1);
  });

  it('arma la entrada del diseñador y el costo (diseño más prueba en Eleven v4)', () => {
    expect(ENDPOINT_DISENO_VOZ).toBe('fal-ai/elevenlabs/text-to-voice/design/eleven-v3');
    expect(entradaDisenoVoz({ ...pedido, nombre: '  Lucía ' }, 7)).toEqual({
      prompt: DESCRIPCION_VOZ_PERUANA, text: TEXTO_MUESTRA_VOZ, auto_generate_text: false, voice_name: 'Lucía',
      output_format: 'mp3_44100_128', enable_safety_checker: true, seed: 7,
    });
    expect(entradaDisenoVoz(pedido)).not.toHaveProperty('seed');
    const esperado = Math.round(((TEXTO_MUESTRA_VOZ.length / 1000) * 0.1 + (FRASE_PRUEBA_V4.length / 1000) * 0.08) * 10_000) / 10_000;
    expect(costoVozDisenadaUsd(TEXTO_MUESTRA_VOZ)).toBe(esperado);
    expect(costoVozDisenadaUsd(TEXTO_MUESTRA_VOZ)).toBeLessThan(0.03);
  });

  it('lee la voz guardada, la semilla y la primera vista previa; sin voz guardada, null', () => {
    expect(resultadoDisenoVoz({ voice_id: 'abc123', seed: 9, previews: [{ generated_voice_id: 'gv1' }, { generated_voice_id: 'gv2' }] })).toEqual({ voiceId: 'abc123', semilla: 9, vistaPreviaId: 'gv1' });
    expect(resultadoDisenoVoz({ previews: [] })).toEqual({ voiceId: null, semilla: null, vistaPreviaId: null });
    expect(resultadoDisenoVoz(null)).toEqual({ voiceId: null, semilla: null, vistaPreviaId: null });
  });
});
