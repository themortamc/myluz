'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, type Order, type Profile } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';
import { precioLista } from '@/lib/pricing';
import { leerCSV } from '@/lib/importar';
import { fetchAllRows } from '@/lib/fetch-all';
import { pesos, useTienda, PRODUCT_COLUMNS, type TiendaProduct } from './store';

// Panel del negocio con el diseño del prototipo (prototipo/public, vista-panel):
// pestañas Productos / Revendedores / Importar / Pedidos, más Ajustes.

const esVisible = (p: TiendaProduct) => p.stock_visible !== 0;
const BuscarIcono = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </svg>
);

export function PanelProductos() {
  const { toast, rules, catDe } = useTienda();
  const { profile } = useAuth();
  const esAdmin = profile?.role === 'admin';
  const [productos, setProductos] = useState<TiendaProduct[] | null>(null);
  const [rev, setRev] = useState<Record<string, number>>({});
  const [q, setQ] = useState('');

  const cargar = useCallback(async () => {
    // El panel ve también los ocultos (stock visible 0), a diferencia de la tienda.
    const [ps, rs] = await Promise.all([
      fetchAllRows<TiendaProduct>(() => supabase.from('products').select(PRODUCT_COLUMNS).order('name').order('id')),
      fetchAllRows<{ product_id: string; price: number }>(() => supabase.from('product_reseller_prices').select('product_id, price').order('product_id')),
    ]);
    setProductos(ps.map((p) => ({ ...p, price: Number(p.price) })));
    setRev(Object.fromEntries(rs.map((r) => [r.product_id, Number(r.price)])));
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const guardarRev = async (p: TiendaProduct, raw: string) => {
    const v = Math.round(Number(raw));
    const { error } =
      v > 0
        ? await supabase.from('product_reseller_prices').upsert({ product_id: p.id, price: v })
        : await supabase.from('product_reseller_prices').delete().eq('product_id', p.id);
    if (error) return toast('No se pudo guardar el precio de revendedor');
    setRev((r) => {
      const n = { ...r };
      if (v > 0) n[p.id] = v;
      else delete n[p.id];
      return n;
    });
    toast(v > 0 ? `${p.name}: precio de revendedor ${pesos(v)}` : `${p.name}: sin precio de revendedor`);
  };

  const guardarVisible = async (p: TiendaProduct, raw: string) => {
    const v = raw.trim() === '' ? null : Math.max(0, Math.floor(Number(raw)) || 0);
    const { error } = await supabase.from('products').update({ stock_visible: v }).eq('id', p.id);
    if (error) return toast('No se pudo guardar el stock visible');
    setProductos((l) => l?.map((x) => (x.id === p.id ? { ...x, stock_visible: v } : x)) ?? null);
    toast(
      v == null
        ? `${p.name}: se muestra como "Disponible"`
        : v === 0
        ? 'Producto oculto en la tienda'
        : `${p.name}: se muestran ${Math.min(v, p.stock)} unidades${v > p.stock ? ' (no puede superar el stock real)' : ''}`
    );
  };

  if (!productos) return <p className="nota">Cargando productos…</p>;
  const ql = q.trim().toLowerCase();
  const filtrados = productos.filter((p) => !ql || p.name.toLowerCase().includes(ql) || (p.code ?? '').toLowerCase().includes(ql));
  const ocultos = productos.filter((p) => !esVisible(p)).length;
  // shortcut: se dibujan 300 filas como máximo; con catálogos más grandes se usa el buscador.
  const mostrados = filtrados.slice(0, 300);

  return (
    <>
      <p className="nota">Ocultá o mostrá productos en la tienda. Los ocultos no aparecen para nadie, pero no se borran.</p>
      <label className="buscar panel-buscar">
        <span className="sr">Buscar en productos</span>
        <BuscarIcono />
        <input type="search" placeholder="Buscar por nombre o código" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="tabla">
        <p className="nota">
          {productos.length - ocultos} visibles · {ocultos} ocultos. <b>Stock visible</b>: lo que ve el cliente. Vacío = &quot;Disponible&quot; sin número; 0 = el
          producto no aparece en la tienda.
          {filtrados.length > mostrados.length && ` Mostrando ${mostrados.length} de ${filtrados.length}: usá el buscador.`}
        </p>
        {productos.length === 0 && <p className="nota">Todavía no hay productos. Cargalos desde la pestaña Importar productos.</p>}
        {mostrados.map((p) => (
          <div className={`reg prod${esVisible(p) ? '' : ' oculto'}`} key={p.id}>
            <b>{p.name}</b>
            <div className="der">
              <span className="sub">
                Contado {pesos(p.price)} · lista {pesos(precioLista(p.price, rules.descuentoContado))} · stock real {p.stock}
              </span>
              <label className="stock-vis">
                Revendedor $
                <input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  disabled={!esAdmin}
                  defaultValue={rev[p.id] ?? ''}
                  key={`r${rev[p.id] ?? ''}`}
                  aria-label={`Precio de revendedor de ${p.name}`}
                  onBlur={(e) => e.target.value !== String(rev[p.id] ?? '') && guardarRev(p, e.target.value)}
                />
              </label>
              <label className="stock-vis">
                Stock visible
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  disabled={!esAdmin}
                  placeholder="Disponible"
                  defaultValue={p.stock_visible ?? ''}
                  key={`v${p.stock_visible ?? ''}`}
                  aria-label={`Stock visible de ${p.name}`}
                  onBlur={(e) => e.target.value !== String(p.stock_visible ?? '') && guardarVisible(p, e.target.value)}
                />
              </label>
            </div>
            <span className="sub">
              {p.code ?? 'Sin código'} · {catDe(p.category_id)?.name ?? 'Sin categoría'}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

export function PanelRevendedores() {
  const { toast } = useTienda();
  const { profile, session } = useAuth();
  const esDueno = profile?.role === 'admin';
  const [lista, setLista] = useState<Profile[] | null>(null);

  const cargar = useCallback(
    () =>
      supabase
        .from('profiles')
        .select('*')
        .eq('role', 'revendedor')
        .order('created_at', { ascending: false })
        .then(({ data }) => setLista((data as Profile[]) ?? [])),
    []
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  const cambiar = async (m: Profile, estado: Profile['estado']) => {
    const { error } = await supabase.from('profiles').update({ estado }).eq('id', m.id);
    if (error) return toast('No se pudo guardar');
    toast(estado === 'aprobado' ? `${m.negocio || m.nombre || m.email} ya ve sus precios de revendedor` : 'Cuenta sin acceso a precios de revendedor');
    cargar();
  };

  // El revendedor que se olvidó la contraseña le escribe al negocio; el dueño
  // le pone una nueva desde acá (los mails de Supabase no llegan a clientes).
  const nuevaClave = async (m: Profile) => {
    const clave = window.prompt(`Nueva contraseña para ${m.negocio || m.nombre || m.email} (mínimo 8 caracteres):`)?.trim();
    if (!clave) return;
    if (clave.length < 8) return toast('La contraseña tiene que tener al menos 8 caracteres');
    const r = await fetch(`/api/admin/users/${m.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ password: clave }),
    })
      .then((x) => x.json())
      .catch(() => null);
    toast(r?.success ? 'Listo. Pasale la contraseña nueva por WhatsApp' : r?.error || 'No se pudo cambiar la contraseña');
  };

  const wa = (tel: string) => `https://wa.me/${tel.replace(/\D/g, '').replace(/^0/, '549')}`;

  return (
    <>
      <p className="nota">
        Cada revendedor se registra en la tienda. Desde acá lo aprobás. Al entrar ve el precio fijo de revendedor de cada producto, que cargás en la pestaña
        Productos.
      </p>
      <div className="tabla">
        {lista === null && <p className="nota">Cargando…</p>}
        {lista?.length === 0 && <p className="nota">Todavía no se registró ningún revendedor.</p>}
        {lista?.map((m) => (
          <div className="reg" key={m.id}>
            <b>{m.negocio || m.nombre || 'Sin nombre'}</b>
            <div className="der">
              <span className={`estado ${m.estado === 'aprobado' ? 'apr' : 'pend'}`}>
                {m.estado === 'aprobado' ? 'Aprobado' : m.estado === 'rechazado' ? 'Rechazado' : 'Pendiente'}
              </span>
              {m.estado !== 'aprobado' && (
                <button className="mini" type="button" onClick={() => cambiar(m, 'aprobado')}>
                  Aprobar
                </button>
              )}
              {m.estado !== 'rechazado' && (
                <button className="btn-g" type="button" onClick={() => cambiar(m, 'rechazado')}>
                  {m.estado === 'aprobado' ? 'Quitar acceso' : 'Rechazar'}
                </button>
              )}
              {esDueno && (
                <button className="btn-g" type="button" onClick={() => nuevaClave(m)}>
                  Nueva contraseña
                </button>
              )}
            </div>
            <span className="sub">
              {m.email}
              {m.cuit ? ` · CUIT ${m.cuit}` : ''}
              {m.telefono && (
                <>
                  {' · '}
                  <a href={wa(m.telefono)} target="_blank" rel="noopener">
                    WhatsApp {m.telefono}
                  </a>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function PanelImportar() {
  const { recargarCatalogo } = useTienda();
  const [res, setRes] = useState('');
  const [cargando, setCargando] = useState(false);

  const importar = async (archivo: File) => {
    setCargando(true);
    setRes('Leyendo el archivo…');
    try {
      const filas = leerCSV(await archivo.text());
      let nuevos = 0;
      let actualizados = 0;
      for (let i = 0; i < filas.length; i += 1000) {
        setRes(`Cargando ${Math.min(i + 1000, filas.length)} de ${filas.length}…`);
        const lote = filas.slice(i, i + 1000).map(({ categoria: _c, ...f }) => f);
        const { data, error } = await supabase.rpc('upsert_products', { p_rows: lote });
        if (error) throw new Error(`No se pudo cargar: ${error.message}`);
        nuevos += data?.nuevos ?? 0;
        actualizados += data?.actualizados ?? 0;
      }

      // Categorías por nombre: se crean las que falten y se asignan por código.
      const porCat = new Map<string, string[]>();
      for (const f of filas) if (f.categoria) porCat.set(f.categoria.trim(), [...(porCat.get(f.categoria.trim()) ?? []), f.code]);
      if (porCat.size) {
        const { data: cats } = await supabase.from('categories').select('id, name');
        const idDe = new Map((cats ?? []).map((c) => [c.name.trim().toLowerCase(), c.id as string]));
        for (const [nombre, codigos] of Array.from(porCat)) {
          let id = idDe.get(nombre.toLowerCase());
          if (!id) {
            const { data: nueva, error } = await supabase.from('categories').insert({ name: nombre, slug: slug(nombre) }).select('id').single();
            if (error || !nueva) throw new Error(`No se pudo crear la categoría ${nombre}`);
            id = nueva.id as string;
            idDe.set(nombre.toLowerCase(), id);
          }
          for (let i = 0; i < codigos.length; i += 200) {
            const { error } = await supabase.from('products').update({ category_id: id }).in('code', codigos.slice(i, i + 200));
            if (error) throw new Error(`No se pudo asignar la categoría ${nombre}`);
          }
        }
      }
      setRes(`Listo: ${nuevos} productos nuevos y ${actualizados} actualizados. Volvé a la tienda para verlos.`);
      await recargarCatalogo();
    } catch (err) {
      setRes(err instanceof Error ? err.message : 'No se pudo importar el archivo.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <p className="nota">
        Subís el archivo que exporta el programa y se actualizan productos, precios y stock. El precio es el de contado: la tienda calcula sola el de lista
        (tarjeta, 3 cuotas sin interés) y el 10% off con transferencia. El CSV lleva las columnas: <code>codigo,nombre,categoria,precio,stock</code> (y opcional{' '}
        <code>precio_revendedor</code>).
      </p>
      <label className="subir">
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={cargando}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importar(f);
            e.target.value = '';
          }}
        />
        <span>{cargando ? 'Cargando…' : 'Elegir archivo CSV'}</span>
      </label>
      <p className="nota" aria-live="polite">
        {res}
      </p>
    </>
  );
}

const ESTADOS_PEDIDO = [
  ['pendiente', 'Pendiente'],
  ['confirmado', 'Confirmado'],
  ['enviado', 'Enviado'],
  ['entregado', 'Entregado'],
  ['cancelado', 'Cancelado'],
] as const;

const PAGO: Record<string, string> = { transferencia: 'Transferencia', efectivo: 'Efectivo', mercadopago_tarjeta: 'Tarjeta (Mercado Pago)' };
const ESTADO_PAGO: Record<string, string> = { aprobado: 'pago aprobado', pendiente: 'pago pendiente', rechazado: 'pago rechazado', en_proceso: 'pago en proceso' };

export function PanelPedidos() {
  const { toast } = useTienda();
  const [pedidos, setPedidos] = useState<Order[] | null>(null);

  const cargar = useCallback(
    () =>
      supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200)
        .then(({ data }) => setPedidos((data as Order[]) ?? [])),
    []
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  const cambiar = async (o: Order, status: string) => {
    if (status === 'cancelado' && !confirm('¿Cancelar este pedido? El stock vuelve a la tienda.')) return cargar();
    const { error } = await supabase.from('orders').update({ status }).eq('id', o.id);
    if (error) return toast('No se pudo cambiar el estado');
    toast(`Pedido ${o.id.slice(0, 8).toUpperCase()}: ${status}`);
    cargar();
  };

  if (!pedidos) return <p className="nota">Cargando pedidos…</p>;
  if (!pedidos.length) return <p className="nota">Todavía no hay pedidos.</p>;
  return (
    <div className="tabla">
      {pedidos.map((o) => {
        const entrega =
          o.shipping_method === 'retiro'
            ? 'Retiro en local'
            : `Correo Argentino ${o.shipping_method === 'sucursal' ? 'a sucursal' : 'a domicilio'} ${pesos(o.shipping_cost || 0)}`;
        const wa = o.customer_phone ? `https://wa.me/${o.customer_phone.replace(/\D/g, '').replace(/^0/, '549')}` : null;
        return (
          <div className="reg" key={o.id}>
            <b>
              {o.id.slice(0, 8).toUpperCase()} · {o.customer_name}
            </b>
            <div className="der">
              <b>{pesos(o.total)}</b>
              <label className="orden">
                <span className="sr">Estado del pedido</span>
                <select value={o.status} onChange={(e) => cambiar(o, e.target.value)}>
                  {ESTADOS_PEDIDO.map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <span className="sub">
              {o.price_tier === 'revendedor' ? 'Revendedor' : 'Minorista'} · {PAGO[o.payment_method ?? ''] ?? o.payment_method}
              {o.payment_method === 'mercadopago_tarjeta' && ` (${ESTADO_PAGO[o.payment_status] ?? o.payment_status})`} · {entrega} ·{' '}
              {new Date(o.created_at).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}
            </span>
            <span className="sub">
              {o.items.map((i) => `${i.quantity} × ${i.name}${i.variant ? ` (${i.variant})` : ''}`).join(' · ')}
              {o.address ? ` · ${o.address}, ${o.city ?? ''}` : ''}
              {o.notes ? ` · Nota: ${o.notes}` : ''}
              {wa && (
                <>
                  {' · '}
                  <a href={wa} target="_blank" rel="noopener">
                    WhatsApp {o.customer_phone}
                  </a>
                </>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
