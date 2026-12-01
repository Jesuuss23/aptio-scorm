// SUP-365 · El medidor de la prueba gratuita, en todas las vistas desde el primer día: los días y las cápsulas que
// quedan, con «Ver los planes». Al usar las cápsulas recuerda que lo hecho no se pierde al suscribirse; al vencer, la
// cuenta queda en solo lectura con el trabajo guardado. La API valida igual (402 PRUEBA_AGOTADA, 403 PRUEBA_VENCIDA).
import { useId } from 'react';
import type { PruebaOrg } from '../api';

export function AvisoPrueba({ prueba }: { prueba: PruebaOrg['prueba'] }) {
  const id = useId();
  if (!prueba) return null;
  const tono = prueba.vencida ? 'error' : prueba.disponibles === 0 || prueba.diasRestantes <= 3 ? 'aviso' : '';
  return (
    <section className={`nota${tono ? ` ${tono}` : ''} aviso-prueba`} aria-labelledby={`${id}-titulo`}>
      <p><b id={`${id}-titulo`}>{prueba.vencida ? 'Tu prueba terminó' : 'Prueba gratuita'}</b></p>
      <p>{prueba.mensaje}</p>
      {!prueba.vencida ? (
        <p>
          {prueba.usadas} de {prueba.capsulas} {prueba.capsulas === 1 ? 'cápsula usada' : 'cápsulas usadas'}
          {prueba.permiteDescarga ? '' : ' · en la prueba ves la cápsula en la vista previa; la descarga del paquete llega con tu plan'}
        </p>
      ) : null}
      <div className="acciones-form">
        <a className={`boton${prueba.vencida || prueba.disponibles === 0 ? ' primario' : ''}`} href={prueba.planes}>Ver los planes</a>
      </div>
    </section>
  );
}
