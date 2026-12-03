// El worker no arranca con Node anterior a 22 (pdfjs-dist 6 usa Promise.withResolvers) y dice qué hacer.
import { describe, expect, it } from 'vitest';
import { NODE_MINIMO, revisarVersionNode } from '../src/version-node.js';

describe('revisarVersionNode', () => {
  it('acepta Node 22 y posteriores', () => {
    expect(revisarVersionNode('22.0.0')).toBeNull();
    expect(revisarVersionNode('24.11.1')).toBeNull();
    expect(revisarVersionNode()).toBeNull();
  });

  it('rechaza Node 20 con la versión y los pasos para PM2', () => {
    const mensaje = revisarVersionNode('20.18.1');
    expect(mensaje).toContain(`Node ${NODE_MINIMO} o superior`);
    expect(mensaje).toContain('Node 20.18.1');
    expect(mensaje).toContain('pm2 delete');
  });

  it('una versión ilegible se rechaza', () => {
    expect(revisarVersionNode('desconocida')).toContain('desconocida');
  });
});
