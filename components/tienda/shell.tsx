'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useCart } from '@/lib/cart-context';
import { pesos, stockDe, useTienda } from './store';
import { DialogoCuenta } from './cuenta';
import { DialogoCheckout } from './checkout';

const LEGALES = [
  ['terminos', 'Términos y condiciones'],
  ['privacidad', 'Privacidad'],
  ['cambios-y-devoluciones', 'Cambios y devoluciones'],
  ['revendedores', 'Condiciones para revendedores'],
] as const;

function Marca({ blanca = false }: { blanca?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="marca-img" src={blanca ? '/marca-blanca.webp' : '/marca.webp'} alt="Myluz" width={330} height={120} />
  );
}

function Encabezado() {
  const { categorias, filtro, setFiltro, revendedor, salirRevendedor, abrirDialogo, abrirCarro, toast } = useTienda();
  const { itemCount } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  const raices = categorias.filter((c) => !c.parent_id);
  const enInicio = pathname === '/';

  const elegirCat = (id: string) => {
    setFiltro({ cat: id });
    if (!enInicio) router.push('/');
  };

  const cuenta = async () => {
    if (revendedor) {
      await salirRevendedor();
      toast('Saliste de tu cuenta de revendedor');
    } else abrirDialogo('cuenta');
  };

  const nombre = revendedor ? (revendedor.negocio || revendedor.nombre || revendedor.email).split(' ')[0] : '';

  return (
    <header className="top">
      <div className="w top-in">
        <Link className="logo" href="/" aria-label="Myluz, inicio" onClick={() => setFiltro({ cat: 'todas', q: '' })}>
          <Marca />
        </Link>
        <label className="buscar">
          <span className="sr">Buscar productos</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M20 20l-4.2-4.2" />
          </svg>
          <input
            type="search"
            placeholder="Buscar por nombre o código"
            autoComplete="off"
            value={filtro.q}
            onChange={(e) => {
              setFiltro({ q: e.target.value });
              if (!enInicio) router.push('/');
            }}
          />
        </label>
        <div className="acc">
          <button className={`btn-g${revendedor ? ' may' : ''}`} type="button" onClick={cuenta}>
            {revendedor ? `${nombre} · salir` : 'Soy revendedor'}
          </button>
          <button className="btn-carro" type="button" aria-label="Abrir carrito" onClick={() => abrirCarro(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" />
              <circle cx="10" cy="20" r="1.4" />
              <circle cx="17" cy="20" r="1.4" />
            </svg>
            <span className="badge">{itemCount}</span>
          </button>
        </div>
      </div>
      {raices.length > 0 && (
        <nav className="w cats" aria-label="Categorías">
          {[{ id: 'todas', name: 'Todo' }, ...raices].map((c) => (
            <button key={c.id} type="button" aria-pressed={enInicio && filtro.cat === c.id} onClick={() => elegirCat(c.id)}>
              {c.name}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}

function Pie() {
  const { rules, abrirDialogo } = useTienda();
  const pct = Math.round(rules.descuentoContado * 100);
  return (
    <footer className="pie">
      <div className="w pie-in">
        <div>
          <Link className="logo" href="/">
            <Marca blanca />
          </Link>
          <p>Multirubro en Junín, Mendoza. Envíos a toda la provincia.</p>
        </div>
        <div>
          <h3>Comprar</h3>
          <p>
            Envío por Correo Argentino
            <br />
            Retiro en el local
            <br />
            {rules.cuotasSinInteres} cuotas sin interés{pct > 0 ? ` o ${pct}% off con transferencia` : ''}
          </p>
        </div>
        <div>
          <h3>Revendedores</h3>
          <p>Registrate y, cuando aprobemos tu cuenta, vas a ver tus precios.</p>
          <button className="btn-l" type="button" onClick={() => abrirDialogo('cuenta')}>
            Soy revendedor
          </button>
        </div>
        <div>
          <h3>Legales</h3>
          <p>
            {LEGALES.map(([slug, nombre], i) => (
              <span key={slug}>
                {i > 0 && <br />}
                <Link href={`/legales/${slug}`}>{nombre}</Link>
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="w pie-legal">
        <Link className="btn-arrep" href="/legales/arrepentimiento">
          Botón de arrepentimiento
        </Link>
        <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" rel="noopener">
          Defensa de las y los consumidores. Para reclamos ingrese aquí.
        </a>
        {/* Cuando Marcelo pase el QR de ARCA (formulario 960), va acá como link a Data Fiscal. */}
        <span className="datafiscal" title="Acá va el QR de Data Fiscal (formulario 960 de ARCA)">
          Data Fiscal (QR de ARCA)
        </span>
        <Link className="pie-acceso" href="/admin">
          Acceso del negocio
        </Link>
      </div>
    </footer>
  );
}

function Cajon() {
  const { carroAbierto, abrirCarro, precios, productos, revendedor, rules, abrirDialogo, toast } = useTienda();
  const { items, updateQuantity } = useCart();
  const pct = Math.round(rules.descuentoContado * 100);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && abrirCarro(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [abrirCarro]);

  // Se usa el producto del catálogo actual (precio y stock al día); el del
  // carrito guardado es solo respaldo si todavía no cargó el catálogo.
  const lineas = items.map((i) => {
    const actual = productos.find((p) => p.id === i.product.id);
    return { i, p: actual ?? { ...i.product, stock: Infinity, stock_visible: null }, pr: precios(actual ?? i.product) };
  });
  const contado = lineas.reduce((s, l) => s + l.p.price * l.i.quantity, 0);
  const final = lineas.reduce((s, l) => s + l.pr.final * l.i.quantity, 0);
  const tarjeta = lineas.reduce((s, l) => s + l.pr.tarjeta * l.i.quantity, 0);

  if (!carroAbierto) return null;
  return (
    <aside className="cajon" aria-label="Carrito" onClick={(e) => e.target === e.currentTarget && abrirCarro(false)}>
      <div className="cajon-in">
        <div className="cajon-head">
          <h2>Tu pedido</h2>
          <button className="x" type="button" aria-label="Cerrar" onClick={() => abrirCarro(false)}>
            ×
          </button>
        </div>
        <div className="carro-items">
          {lineas.length === 0 ? (
            <p className="nota">Todavía no agregaste productos.</p>
          ) : (
            lineas.map(({ i, p, pr }) => {
              const tope = stockDe(p);
              return (
                <div className="item" key={`${i.product.id}:${i.variant?.id ?? ''}`}>
                  <b>
                    {i.product.name}
                    {i.variant ? ` · ${i.variant.group_name} ${i.variant.label}` : ''}
                  </b>
                  <div className="qty">
                    <button type="button" aria-label="Quitar uno" onClick={() => updateQuantity(i.product.id, i.quantity - 1, i.variant?.id)}>
                      −
                    </button>
                    <span>{i.quantity}</span>
                    <button
                      type="button"
                      aria-label="Sumar uno"
                      onClick={() =>
                        i.quantity >= tope ? toast(`Solo hay ${tope} disponibles`) : updateQuantity(i.product.id, i.quantity + 1, i.variant?.id)
                      }
                    >
                      +
                    </button>
                  </div>
                  <span className="sub">{pesos(pr.final)} c/u</span>
                </div>
              );
            })
          )}
        </div>
        {lineas.length > 0 && (
          <div className="carro-pie">
            {revendedor ? (
              <>
                <div className="fila">
                  <span>Precio de contado</span>
                  <span className="tachado">{pesos(contado)}</span>
                </div>
                <div className="fila total">
                  <span>Total revendedor</span>
                  <span>{pesos(final)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="fila total">
                  <span>Total con tarjeta</span>
                  <span>{pesos(tarjeta)}</span>
                </div>
                <div className="fila">
                  <span>{rules.cuotasSinInteres} cuotas sin interés de</span>
                  <span>{pesos(Math.ceil(tarjeta / rules.cuotasSinInteres))}</span>
                </div>
                {pct > 0 && (
                  <div className="fila contado">
                    <span>Con transferencia o efectivo ({pct}% off)</span>
                    <b>{pesos(final)}</b>
                  </div>
                )}
              </>
            )}
            <button className="cta" type="button" onClick={() => abrirDialogo('checkout')}>
              Finalizar compra
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

export function TiendaShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ml">
      <Encabezado />
      {children}
      <Pie />
      <Cajon />
      <DialogoCuenta />
      <DialogoCheckout />
    </div>
  );
}
