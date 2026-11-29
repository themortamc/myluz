'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { WHATSAPP_NUMBER } from '@/lib/contact';

// Vuelta desde Mercado Pago. El estado real del pago lo confirma el webhook;
// esto solo informa lo que Mercado Pago manda en la URL.
const ESTADOS = {
  approved: { circ: '✓', titulo: '¡Pago aprobado!', texto: 'Tu pago se acreditó. Ya estamos preparando tu pedido.' },
  pending: { circ: '…', titulo: 'Pago en proceso', texto: 'Tu pago se está procesando. Te avisamos por WhatsApp cuando se confirme.' },
  in_process: { circ: '…', titulo: 'Pago en proceso', texto: 'Tu pago se está procesando. Te avisamos por WhatsApp cuando se confirme.' },
  rejected: {
    circ: '!',
    titulo: 'El pago no pudo procesarse',
    texto: 'Tu pedido quedó registrado, pero el pago fue rechazado. Podés coordinar otro medio de pago por WhatsApp.',
  },
} as const;

function Retorno() {
  const params = useSearchParams();
  const status = params.get('collection_status') || params.get('status') || 'pending';
  const pedido = (params.get('order') || params.get('external_reference') || '').slice(0, 8).toUpperCase();
  const e = ESTADOS[status as keyof typeof ESTADOS] ?? ESTADOS.pending;
  const wa = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola! Tuve un problema pagando el pedido ${pedido} con Mercado Pago. ¿Me ayudan?`)}`
    : '';
  return (
    <main className="w ficha">
      <div className="ok-box">
        <div className="circ">{e.circ}</div>
        <h2>{e.titulo}</h2>
        <p>{e.texto}</p>
        {pedido && <p>Número de pedido: <b>{pedido}</b></p>}
        {status === 'rejected' && wa && (
          <a className="btn-g" href={wa} target="_blank" rel="noopener">
            Coordinar por WhatsApp
          </a>
        )}
        <Link className="btn-p" href="/" style={{ justifySelf: 'center' }}>
          Seguir comprando
        </Link>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Retorno />
    </Suspense>
  );
}
