'use client';

import Link from 'next/link';
import { cdnImageUrl } from '@/components/cdn-img';
import { useCart } from '@/lib/cart-context';
import { pesos, stockDe, useTienda, type Precios, type TiendaProduct } from './store';

// Precio "antes" tachado del prototipo: en la demo se inventaba (+25 % sobre
// la lista). Mostrar un precio anterior que nunca existió puede ser publicidad
// engañosa (Ley 24.240 art. 9 y Ley 22.802), así que en la tienda real queda
// APAGADO hasta definirlo con el negocio. El resto del bloque es igual.
const MOSTRAR_TACHADO = false;
const precioTachado = (lista: number) => (lista > 0 ? Math.ceil((lista * 1.25) / 100) * 100 : 0);

export function BloquePrecios({ pr, grande = false }: { pr: Precios; grande?: boolean }) {
  const { rules } = useTienda();
  const pct = Math.round(rules.descuentoContado * 100);
  if (pr.may) {
    return (
      <div className="precios">
        {pr.tachado != null && pr.tachado !== pr.final && <div className="tachado">{pesos(pr.tachado)}</div>}
        <div className={`precio${grande ? ' grande' : ''}`}>{pesos(pr.final)}</div>
        <div className="sub">{grande ? 'Tu precio de revendedor' : 'Precio de revendedor'}</div>
      </div>
    );
  }
  const antes = precioTachado(pr.tarjeta);
  return (
    <div className="precios">
      {MOSTRAR_TACHADO && (
        <div className="antes">
          <span className="tachado">{pesos(antes)}</span>{' '}
          <span className="off rojo">{Math.round((1 - pr.tarjeta / antes) * 100)}% off</span>
        </div>
      )}
      <div className={`precio${grande ? ' grande' : ''}`}>{pesos(pr.tarjeta)}</div>
      <div className="cuotas">
        {rules.cuotasSinInteres} cuotas sin interés de {pesos(pr.cuota)}
      </div>
      {pct > 0 && (
        <div className="contado">
          <b>{pesos(pr.final)}</b> {grande ? 'con transferencia o efectivo' : 'en efectivo o transf.'}{' '}
          <span className="off">{pct}% off</span>
        </div>
      )}
    </div>
  );
}

export function Tarjeta({ p }: { p: TiendaProduct }) {
  const { precios, catDe, toast } = useTienda();
  const { items, addItem } = useCart();
  const c = catDe(p.category_id);
  const pr = precios(p);
  const st = stockDe(p);
  const sin = st <= 0;
  const url = `/producto/${p.id}`;
  const foto = cdnImageUrl(p.images[0]);

  const agregar = () => {
    const enCarro = items.filter((i) => i.product.id === p.id).reduce((s, i) => s + i.quantity, 0);
    if (enCarro >= st) return toast(`Solo hay ${st} disponibles`);
    addItem(p, 1);
    toast('Agregado al pedido');
  };

  return (
    <article className={`card${sin ? ' agotado' : ''}`}>
      <Link className="foto" href={url} style={{ background: 'var(--line)' }} tabIndex={-1} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {foto && <img src={foto} alt="" loading="lazy" width={600} height={450} />}
        {pr.may && <em className="tag may">Revendedor</em>}
        {sin && <em className="sin">Sin stock</em>}
      </Link>
      <div className="info">
        <span className="cod">
          {c?.name ?? ''}
          {!sin && st < 5 && (
            <>
              {c ? ' · ' : ''}
              <b className="pocas">Últimas {st}</b>
            </>
          )}
        </span>
        <h3 className="nom">
          <Link href={url}>{p.name}</Link>
        </h3>
        <BloquePrecios pr={pr} />
        {sin ? (
          <button className="add" type="button" disabled>
            Sin stock
          </button>
        ) : p.has_variants ? (
          <Link className="add elegir" href={url} aria-label={`Elegir talle de ${p.name}`}>
            Elegir talle
          </Link>
        ) : (
          <button className="add" type="button" onClick={agregar} aria-label={`Agregar ${p.name}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Agregar
          </button>
        )}
      </div>
    </article>
  );
}
