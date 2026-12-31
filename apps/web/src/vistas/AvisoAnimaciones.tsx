// SUP-491 · El equipo tiene apagadas las animaciones: las ilustraciones con movimiento se ven quietas. Se dice la causa y
// cómo verlas, para que no parezca que el clip falló.
import { useSyncExternalStore } from 'react';

const CONSULTA = '(prefers-reduced-motion: reduce)';
const suscribir = (avisar: () => void) => {
  const m = matchMedia(CONSULTA);
  m.addEventListener('change', avisar);
  return () => m.removeEventListener('change', avisar);
};

export function AvisoAnimaciones() {
  const apagadas = useSyncExternalStore(suscribir, () => matchMedia(CONSULTA).matches);
  if (!apagadas) return null;
  return (
    <p className="nota aviso" role="note">
      Este equipo tiene apagadas las animaciones, por eso la ilustración se ve quieta. Pulsa ▶ sobre la imagen para verla moverse, o enciéndelas en Windows: Configuración › Accesibilidad › Mostrar animaciones en Windows (en Windows 11, Efectos visuales).
    </p>
  );
}
