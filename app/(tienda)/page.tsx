'use client';

import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { cdnImageUrl } from '@/components/cdn-img';
import { Tarjeta } from '@/components/tienda/tarjeta';
import { pesos, useTienda, visible, type Filtro } from '@/components/tienda/store';

function Intro() {
  const { revendedor, rules, categorias, productos, setFiltro, abrirDialogo } = useTienda();
  const pct = Math.round(rules.descuentoContado * 100);
  if (revendedor) {
    return (
      <div className="hero may">
        <div className="hero-txt">
          <span className="eyebrow">Cuenta de revendedor</span>
          <h1>Hola, {revendedor.negocio || revendedor.nombre || 'revendedor'}</h1>
          <p>Estás viendo tus precios de revendedor en toda la tienda.</p>
          <div className="chips">
            <span className="chip may">Precios fijos de revendedor</span>
            <span className="chip">Envíos a toda Mendoza</span>
          </div>
        </div>
      </div>
    );
  }
  const raices = categorias.filter((c) => !c.parent_id);
  const fotoDe = (catId: string) => productos.find((p) => visible(p) && p.images[0] && (p.category_id === catId || p.subcategory_id === catId))?.images[0];
  const irA = (catId: string) => {
    setFiltro({ cat: catId });
    document.getElementById('barra')?.scrollIntoView({ behavior: 'smooth' });
  };
  return (
    <>
      <div className="hero">
        <div className="hero-txt">
          <span className="eyebrow">Multirubro en Junín, Mendoza</span>
          <h1>
            Todo para tu casa,
            <br />
            en un solo lugar
          </h1>
          <p>Calzado, bazar y cocina, blanquería, perfumería, marroquinería y mucho más. Pedí online y recibilo en toda Mendoza o retiralo en el local.</p>
          <div className="hero-cta">
            <a className="btn-p" href="#grilla">
              Ver productos
            </a>
            <button className="btn-l" type="button" onClick={() => abrirDialogo('cuenta')}>
              Soy revendedor
            </button>
          </div>
        </div>
        <ul className="beneficios">
          {rules.envioGratisDesde != null && (
            <li>
              <b>Envío gratis desde {pesos(rules.envioGratisDesde)}</b>
              <span>A toda Mendoza por Correo Argentino</span>
            </li>
          )}
          <li>
            <b>Retiro en el local</b>
            <span>Junín, Mendoza</span>
          </li>
          <li>
            <b>{rules.cuotasSinInteres} cuotas sin interés</b>
            <span>{pct > 0 ? `o ${pct}% off con transferencia o efectivo` : 'con tarjeta de crédito'}</span>
          </li>
          <li>
            <b>Precios para revendedores</b>
            <span>Con cuenta aprobada</span>
          </li>
        </ul>
      </div>
      {raices.length > 0 && (
        <>
          <h2 className="titulo">Comprá por categoría</h2>
          <div className="cat-tiles">
            {raices.map((c) => {
              const foto = cdnImageUrl(fotoDe(c.id));
              return (
                <button key={c.id} type="button" className="tile" onClick={() => irA(c.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {foto && <img src={foto} alt="" loading="lazy" width={600} height={450} />}
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function Inicio() {
  const { productos, cargando, filtro, setFiltro, catDe, precios } = useTienda();
  const params = useSearchParams();

  // /?cat=<id> (por ejemplo desde las migas de un producto).
  useEffect(() => {
    const cat = params.get('cat');
    if (cat) setFiltro({ cat });
  }, [params, setFiltro]);

  const lista = useMemo(() => {
    const q = filtro.q.trim().toLowerCase();
    const enCat = (p: (typeof productos)[number]) => {
      if (filtro.cat === 'todas') return true;
      if (p.category_id === filtro.cat || p.subcategory_id === filtro.cat) return true;
      // Subcategoría elegida cuyo padre es la categoría del producto: no; categoría padre: incluye hijas.
      return catDe(p.subcategory_id)?.parent_id === filtro.cat;
    };
    const l = productos.filter(
      (p) => visible(p) && enCat(p) && (!q || p.name.toLowerCase().includes(q) || (p.code ?? '').toLowerCase().includes(q))
    );
    const conPrecio = (p: (typeof productos)[number]) => precios(p).final;
    if (filtro.orden === 'asc') l.sort((a, b) => conPrecio(a) - conPrecio(b));
    if (filtro.orden === 'desc') l.sort((a, b) => conPrecio(b) - conPrecio(a));
    if (filtro.orden === 'az') l.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (filtro.orden === 'rel') l.sort((a, b) => Number(b.featured) - Number(a.featured));
    return l;
  }, [productos, filtro, catDe, precios]);

  return (
    <main>
      <section className="w intro">
        <Intro />
      </section>
      <section className="w barra" id="barra">
        <p aria-live="polite">{cargando ? '' : `${lista.length} producto${lista.length === 1 ? '' : 's'}`}</p>
        <label className="orden">
          Ordenar
          <select value={filtro.orden} onChange={(e) => setFiltro({ orden: e.target.value as Filtro['orden'] })}>
            <option value="rel">Relevancia</option>
            <option value="asc">Menor precio</option>
            <option value="desc">Mayor precio</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      </section>
      <section className="w grilla" id="grilla" aria-label="Productos">
        {cargando ? (
          <p className="cargando">Cargando productos…</p>
        ) : lista.length ? (
          lista.map((p) => <Tarjeta key={p.id} p={p} />)
        ) : (
          <p className="vacio">{productos.length ? 'No encontramos productos con esa búsqueda.' : 'Estamos cargando el catálogo. Volvé en un rato.'}</p>
        )}
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Inicio />
    </Suspense>
  );
}
