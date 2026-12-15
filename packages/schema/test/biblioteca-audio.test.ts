// HU-2010 · CP-242 · Pedidos de la biblioteca de música y efectos: tono o uso según el tipo, duración, modelo y costo.
import { describe, expect, it } from 'vitest';
import { costoPrevistoPieza, entradaPieza, erroresPedidoPieza, nombrePieza, promptPieza } from '../src/biblioteca-audio.js';

describe('biblioteca de audio (HU-2010)', () => {
  it('CP-242 · la música pide un tono y un modelo de música; el efecto, un uso y Sound Effects', () => {
    expect(erroresPedidoPieza({ tipo: 'MUSICA', modelo: 'minimax-music', tono: 'corporativo' })).toEqual([]);
    expect(erroresPedidoPieza({ tipo: 'EFECTO', modelo: 'sound-effects', uso: 'pop', duracionSeg: 1 })).toEqual([]);
    expect(erroresPedidoPieza({ tipo: 'MUSICA', modelo: 'sound-effects', tono: 'alegre' })).toEqual(['ElevenLabs Sound Effects V2 no genera música']);
    expect(erroresPedidoPieza({ tipo: 'MUSICA', modelo: 'stable-audio' })).toEqual(['La música necesita un tono']);
    expect(erroresPedidoPieza({ tipo: 'EFECTO', modelo: 'sound-effects', uso: 'pop', tono: 'alegre' })).toEqual(['El efecto no lleva tono']);
    expect(erroresPedidoPieza({ tipo: 'MUSICA', modelo: 'stable-audio', tono: 'alegre', duracionSeg: 30 })).toEqual(['La duración va de 60 a 120 s']);
    expect(erroresPedidoPieza({ tipo: 'EFECTO', modelo: 'sound-effects', uso: 'clic', detalle: 'x'.repeat(301) })).toEqual(['El detalle tiene hasta 300 caracteres']);
    expect(erroresPedidoPieza({ tipo: 'MUSICA', modelo: 'otro' as never, tono: 'alegre' })).toEqual(['El modelo no está en la lista']);
  });

  it('CP-242 · la entrada de fal es siempre instrumental y el costo previsto sale de la tarifa', () => {
    const musica = { tipo: 'MUSICA', modelo: 'minimax-music', tono: 'tension', detalle: 'industrial plant ambience' } as const;
    expect(promptPieza(musica)).toMatch(/no vocals.*\. industrial plant ambience$/);
    expect(nombrePieza(musica)).toBe('Tensión · MiniMax Music 2.0');
    expect(entradaPieza(musica)).toMatchObject({ endpoint: 'fal-ai/minimax-music/v2', duracionSeg: 90, entrada: { lyrics_prompt: '[instrumental]' } });
    expect(entradaPieza({ tipo: 'MUSICA', modelo: 'stable-audio', tono: 'tranquilo', duracionSeg: 120 }).entrada).toMatchObject({ seconds_total: 120 });
    expect(entradaPieza({ tipo: 'EFECTO', modelo: 'sound-effects', uso: 'whoosh', duracionSeg: 2 })).toMatchObject({ endpoint: 'fal-ai/elevenlabs/sound-effects/v2', entrada: { duration_seconds: 2 } });
    expect(costoPrevistoPieza(musica)).toBe(0.03);
    expect(costoPrevistoPieza({ tipo: 'MUSICA', modelo: 'stable-audio', tono: 'alegre' })).toBe(0.2);
    expect(costoPrevistoPieza({ tipo: 'EFECTO', modelo: 'sound-effects', uso: 'pop', duracionSeg: 2 })).toBe(0.004);
  });
});
