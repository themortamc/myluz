'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase, type ProductVariant } from '@/lib/supabase';
import { useCart } from '@/lib/cart-context';
import { cdnImageUrl } from '@/components/cdn-img';
import { BloquePrecios, Tarjeta } from '@/components/tienda/tarjeta';
import { pesos, stockDe, useTienda, visible } from '@/components/tienda/store';
import { WHATSAPP_NUMBER } from '@/lib/contact';

export default function FichaPage() {
  const { id } = useParams<{ id: string }>();
  const { productos, cargando, catDe, precios, rules, toast, setFiltro } = useTienda();
  const { items, addItem } = useCart();
  const [variantes, setVariantes] = useState<ProductVariant[]>([]);
  const [talle, setTalle] = useState<string | null>(null);
  const [cant, setCant] = useState(1);
  const [foto, setFoto] = useState(0);

  const p = productos.find((x) => x.id === id && visible(x));

  useEffect(() => {
    if (!p?.has_variants) {
      setVariantes([]);
      return;
    }
    supabase
      .from('product_variants')
      .select('*')
      .eq('product_id', p.id)
      .order('sort_order')
      .order('label')
      .then(({ data }) => setVariantes((data as ProductVariant[]) ?? []));
  }, [p?.id, p?.has_variants]);

  useEffect(() => {
    if (p) document.title = `${p.name} · Myluz`;
    setCant(1);
    setTalle(null);
    setFoto(0);
  }, [p]);

  if (cargando) return <main className="w ficha"><p className="cargando">Cargando…</p></main>;
  if (!p) {
    return (
      <main className="w ficha">
        <div className="ficha-vacia">
          <h1>Este producto no está disponible</h1>
          <p className="nota">Puede que se haya agotado o que el negocio lo haya sacado de la tienda.</p>
          <Link className="btn-p" href="/">
            Ver todos los productos
          </Link>
        </div>
      </main>
    );
  }

  const c = catDe(p.category_id);
  const pr = precios(p);
  const v = variantes.find((x) => x.id === talle) ?? null;
  // Con talles, el tope es el stock del talle elegido (y nunca más que el visible).
  const st = p.has_variants ? (v ? Math.min(v.stock, stockDe(p)) : stockDe(p)) : stockDe(p);
  const sin = stockDe(p) <= 0 || (p.has_variants && variantes.length > 0 && variantes.every((x) => x.stock <= 0));
  const pct = Math.round(rules.descuentoContado * 100);
  const rel = productos.filter((x) => x.category_id === p.category_id && x.id !== p.id && visible(x)).slice(0, 4);
  const fotos = p.images.length ? p.images : [];
  const grupo = variantes[0]?.group_name || 'Talle';

  const agregar = () => {
    if (p.has_variants && !v) return toast(`Elegí el ${grupo.toLowerCase()}`);
    const enCarro = items
      .filter((i) => i.product.id === p.id && (i.variant?.id ?? null) === (v?.id ?? null))
      .reduce((s, i) => s + i.quantity, 0);
    const puede = Math.max(0, Math.min(cant, st - enCarro));
    if (puede <= 0) return toast(`Solo hay ${st} disponibles`);
    addItem(p, puede, v ? { id: v.id, group_name: v.group_name, label: v.label, color_hex: v.color_hex, image_url: v.image_url } : undefined);
    toast(puede < cant ? `Solo hay ${st} disponibles` : `Agregaste ${puede} al pedido`);
  };

  return (
    <main className="w ficha">
      <nav className="migas" aria-label="Ruta">
        <Link href="/">Inicio</Link>
        {c && (
          <>
            <span>/</span>
            <Link href="/" onClick={() => setFiltro({ cat: c.id })}>
              {c.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span aria-current="page">{p.name}</span>
      </nav>
      <div className="ficha-grid">
        <div>
          <div className="ficha-foto" style={{ background: 'var(--line)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {fotos[foto] && <img src={cdnImageUrl(v?.image_url || fotos[foto])} alt={p.name} width={600} height={450} />}
            {pr.may && <em className="tag may">Revendedor</em>}
          </div>
          {fotos.length > 1 && (
            <div className="talles" style={{ marginTop: 10 }}>
              {fotos.map((_, i) => (
                <button key={i} type="button" aria-pressed={i === foto} onClick={() => setFoto(i)} aria-label={`Foto ${i + 1}`}>
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="ficha-info">
          <span className="cod">
            {c?.name ?? 'Producto'}
            {p.code ? ` · Cód. ${p.code}` : ''}
          </span>
          <h1>{p.name}</h1>
          <BloquePrecios pr={pr} grande />
          {p.has_variants && variantes.length > 0 && (
            <div className="talles" role="group" aria-label={grupo}>
              {variantes.map((x) => (
                <button key={x.id} type="button" aria-pressed={talle === x.id} disabled={x.stock <= 0} onClick={() => (setTalle(x.id), setCant(1))}>
                  {x.label}
                </button>
              ))}
            </div>
          )}
          <p className={`disp ${sin ? 'no' : st < 5 ? 'pocas' : 'si'}`}>
            {sin ? 'Sin stock por ahora' : st < 5 ? `Quedan ${st} unidades` : 'Disponible'}
          </p>
          {!sin && (
            <div className="comprar">
              <div className="qty grande" role="group" aria-label="Cantidad">
                <button type="button" aria-label="Restar uno" onClick={() => setCant((n) => Math.max(1, n - 1))}>
                  −
                </button>
                <output>{cant}</output>
                <button type="button" aria-label="Sumar uno" onClick={() => setCant((n) => Math.max(1, Math.min(Number.isFinite(st) ? st : 99, 99, n + 1)))}>
                  +
                </button>
              </div>
              <button className="cta" type="button" onClick={agregar}>
                {p.has_variants && !v ? `Elegí el ${grupo.toLowerCase()}` : 'Agregar al pedido'}
              </button>
            </div>
          )}
          {WHATSAPP_NUMBER && (p.has_variants || c?.slug === 'calzado') && (
            <a
              className="btn-g ficha-wa"
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                `Hola! Quiero consultar talles y colores de ${p.name}${p.code ? ` (Cód. ${p.code})` : ''}: ${window.location.href}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Consultar talle y color por WhatsApp
            </a>
          )}
          <div className="desc">
            <h2>Descripción</h2>
            <p>{p.description || 'Sin descripción por ahora.'}</p>
          </div>
          <ul className="ficha-extra">
            <li>
              <b>Envío a toda Mendoza</b>
              <span>
                {rules.envioGratisDesde != null ? `Gratis en compras desde ${pesos(rules.envioGratisDesde)}. ` : ''}Por Correo Argentino, a
                domicilio o a sucursal. El costo se calcula con tu código postal al finalizar la compra.
              </span>
            </li>
            <li>
              <b>Retiro en el local</b>
              <span>Junín, Mendoza. Te avisamos cuando esté listo.</span>
            </li>
            <li>
              <b>Pagás como quieras</b>
              <span>
                Tarjeta en hasta {rules.cuotasSinInteres} cuotas sin interés{pct > 0 ? `, o ${pct}% off con transferencia o efectivo` : ''}.
              </span>
            </li>
          </ul>
        </div>
      </div>
      {rel.length > 0 && c && (
        <>
          <h2 className="titulo">También en {c.name}</h2>
          <div className="grilla rel">
            {rel.map((x) => (
              <Tarjeta key={x.id} p={x} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
