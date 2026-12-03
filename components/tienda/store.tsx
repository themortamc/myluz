'use client';

// Estado de la tienda pública (catálogo, categorías, reglas de precio, sesión
// de revendedor, carrito abierto, diálogos y avisos). Es la versión real de
// lo que hacía prototipo/public/app.js con datos de ejemplo: mismas reglas de
// precio, de stock visible y de revendedores, pero con datos de Supabase.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, type Category } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/fetch-all';
import { DEFAULT_RULES, precioLista, rulesFromSettings, valorCuota, type StoreRules } from '@/lib/pricing';

export type TiendaProduct = {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  stock_visible: number | null;
  images: string[];
  category_id: string | null;
  subcategory_id: string | null;
  has_variants: boolean;
  featured: boolean;
  created_at: string;
};

export type Revendedor = { id: string; nombre: string | null; negocio: string | null; email: string };

export type Precios = {
  /** Revendedor: el precio de contado tachado. Público: null. */
  tachado: number | null;
  /** Lo que paga con transferencia o efectivo. */
  final: number;
  /** Lo que paga con tarjeta (precio de lista). */
  tarjeta: number;
  /** Valor de cada cuota sin interés con tarjeta. */
  cuota: number;
  may: boolean;
};

export const PRODUCT_COLUMNS =
  'id, code, name, description, price, stock, stock_visible, images, category_id, subcategory_id, has_variants, featured, created_at';

// Sin stock visible cargado se muestra "Disponible" sin número (pedido del
// dueño); con número, nunca más que el real. 0 = el producto no aparece.
export const stockDe = (p: Pick<TiendaProduct, 'stock' | 'stock_visible'>) =>
  p.stock_visible == null ? (p.stock > 0 ? Infinity : 0) : Math.min(p.stock_visible, p.stock);
export const visible = (p: Pick<TiendaProduct, 'stock_visible'>) => p.stock_visible !== 0;

export type Filtro = { cat: string; q: string; orden: 'rel' | 'asc' | 'desc' | 'az' };

type Ctx = {
  filtro: Filtro;
  setFiltro: (f: Partial<Filtro>) => void;
  productos: TiendaProduct[];
  categorias: Category[];
  cargando: boolean;
  rules: StoreRules;
  revendedor: Revendedor | null;
  session: Session | null;
  precios: (p: Pick<TiendaProduct, 'id' | 'price'>) => Precios;
  catDe: (id: string | null) => Category | undefined;
  toast: (texto: string) => void;
  carroAbierto: boolean;
  abrirCarro: (v: boolean) => void;
  dialogo: null | 'cuenta' | 'checkout';
  abrirDialogo: (d: null | 'cuenta' | 'checkout') => void;
  salirRevendedor: () => Promise<void>;
  recargarSesion: () => Promise<void>;
  recargarCatalogo: () => Promise<void>;
};

const TiendaContext = createContext<Ctx | null>(null);

export function TiendaProvider({ children }: { children: React.ReactNode }) {
  const [filtro, setFiltroState] = useState<Filtro>({ cat: 'todas', q: '', orden: 'rel' });
  const setFiltro = useCallback((f: Partial<Filtro>) => setFiltroState((prev) => ({ ...prev, ...f })), []);
  const [productos, setProductos] = useState<TiendaProduct[]>([]);
  const [categorias, setCategorias] = useState<Category[]>([]);
  const [cargando, setCargando] = useState(true);
  const [rules, setRules] = useState<StoreRules>(DEFAULT_RULES);
  const [session, setSession] = useState<Session | null>(null);
  const [revendedor, setRevendedor] = useState<Revendedor | null>(null);
  const [preciosRev, setPreciosRev] = useState<Map<string, number>>(new Map());
  const [carroAbierto, abrirCarro] = useState(false);
  const [dialogo, abrirDialogo] = useState<null | 'cuenta' | 'checkout'>(null);
  const [toastTxt, setToastTxt] = useState('');
  const [toastOn, setToastOn] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const toast = useCallback((texto: string) => {
    setToastTxt(texto);
    setToastOn(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastOn(false), 2200);
  }, []);

  // Catálogo, categorías y reglas (descuento, cuotas, envío gratis).
  const recargarCatalogo = useCallback(async () => {
    {
      const [prods, cats, settings] = await Promise.all([
        fetchAllRows<TiendaProduct>(() => supabase.from('products').select(PRODUCT_COLUMNS).order('name').order('id')),
        supabase.from('categories').select('*').order('name'),
        supabase.from('store_settings').select('descuento_contado, cuotas_sin_interes, envio_gratis_desde').maybeSingle(),
      ]);
      setProductos(prods.map((p) => ({ ...p, price: Number(p.price), images: p.images ?? [] })));
      setCategorias((cats.data as Category[]) ?? []);
      setRules(rulesFromSettings(settings.data));
      setCargando(false);
    }
  }, []);
  useEffect(() => {
    recargarCatalogo();
  }, [recargarCatalogo]);

  // Sesión: solo un revendedor APROBADO cambia los precios que se ven.
  const cargarRevendedor = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setRevendedor(null);
      setPreciosRev(new Map());
      return;
    }
    const { data: perfil } = await supabase
      .from('profiles')
      .select('id, email, role, estado, nombre, negocio')
      .eq('id', s.user.id)
      .maybeSingle();
    if (!perfil || perfil.role !== 'revendedor' || perfil.estado !== 'aprobado') {
      setRevendedor(null);
      setPreciosRev(new Map());
      return;
    }
    setRevendedor({ id: perfil.id, email: perfil.email, nombre: perfil.nombre, negocio: perfil.negocio });
    const filas = await fetchAllRows<{ product_id: string; price: number }>(() =>
      supabase.from('product_reseller_prices').select('product_id, price').order('product_id')
    );
    setPreciosRev(new Map(filas.map((f) => [f.product_id, Number(f.price)])));
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => cargarRevendedor(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      cargarRevendedor(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [cargarRevendedor]);

  const recargarSesion = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await cargarRevendedor(data.session);
  }, [cargarRevendedor]);

  const salirRevendedor = useCallback(async () => {
    await supabase.auth.signOut();
    await cargarRevendedor(null);
  }, [cargarRevendedor]);

  // Mismo cálculo que el servidor (lib/server/checkout.ts → lib/pricing.ts):
  // público = lista con tarjeta / contado con transferencia; revendedor = su
  // precio fijo (y con tarjeta, la lista sobre su precio).
  const precios = useCallback(
    (p: Pick<TiendaProduct, 'id' | 'price'>): Precios => {
      const rev = revendedor ? preciosRev.get(p.id) : undefined;
      if (revendedor) {
        const final = rev && rev > 0 ? rev : p.price;
        const tarjeta = precioLista(final, rules.descuentoContado);
        return { tachado: p.price, final, tarjeta, cuota: valorCuota(tarjeta, rules.cuotasSinInteres), may: true };
      }
      const tarjeta = precioLista(p.price, rules.descuentoContado);
      return { tachado: null, final: p.price, tarjeta, cuota: valorCuota(tarjeta, rules.cuotasSinInteres), may: false };
    },
    [revendedor, preciosRev, rules]
  );

  const catMap = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);
  const catDe = useCallback((id: string | null) => (id ? catMap.get(id) : undefined), [catMap]);
  // El menú muestra solo categorías con productos a la venta (las vacías se crean antes de cargar el catálogo).
  const categoriasConProductos = useMemo(
    () => categorias.filter((c) => productos.some((p) => visible(p) && (p.category_id === c.id || p.subcategory_id === c.id))),
    [categorias, productos]
  );

  const value: Ctx = {
    filtro,
    setFiltro,
    productos,
    categorias: categoriasConProductos,
    cargando,
    rules,
    revendedor,
    session,
    precios,
    catDe,
    toast,
    carroAbierto,
    abrirCarro,
    dialogo,
    abrirDialogo,
    salirRevendedor,
    recargarSesion,
    recargarCatalogo,
  };

  return (
    <TiendaContext.Provider value={value}>
      {children}
      <div className={`toast${toastOn ? ' on' : ''}`} role="status" aria-live="polite">
        {toastTxt}
      </div>
    </TiendaContext.Provider>
  );
}

export function useTienda() {
  const ctx = useContext(TiendaContext);
  if (!ctx) throw new Error('useTienda va dentro de TiendaProvider');
  return ctx;
}

export const pesos = (n: number) => '$' + Math.round(n).toLocaleString('es-AR');
