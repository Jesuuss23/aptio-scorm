// Piloto LOTO · La respuesta del proveedor se cortó por el límite de tokens de salida. Con más esfuerzo de razonamiento
// el modelo gasta parte del límite en pensar; `ejecutarTarea` lo reintenta una vez con un esfuerzo menor.
export class CorteTokens extends Error {
  constructor() {
    super('La respuesta se cortó por el límite de tokens');
    this.name = 'CorteTokens';
  }
}
