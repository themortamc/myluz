'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { useTienda } from '@/components/tienda/store';
import { PanelImportar, PanelPedidos, PanelProductos, PanelRevendedores } from '@/components/tienda/panel';
import { PanelAjustes, PanelMercadoPago } from '@/components/tienda/ajustes';

const TABS = [
  ['prod', 'Productos'],
  ['may', 'Revendedores'],
  ['imp', 'Importar productos'],
  ['ped', 'Pedidos'],
  ['mp', 'Mercado Pago'],
  ['ajustes', 'Ajustes'],
] as const;
type Tab = (typeof TABS)[number][0];

function Ingreso({ sinPermiso }: { sinPermiso: boolean }) {
  const { signIn } = useAuth();
  const [error, setError] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setEnviando(true);
    const { error: err } = await signIn(d.usuario.trim(), d.pass);
    setEnviando(false);
    setError(!!err);
  };
  return (
    <section className="login-panel">
      <form className="dlg tarjeta" onSubmit={enviar}>
        <span className="eyebrow">Acceso del negocio</span>
        <h1>Ingresá al panel</h1>
        <p>Desde acá manejás productos, revendedores y pedidos.</p>
        <label className="campo">
          Usuario
          <input name="usuario" required autoComplete="username" />
        </label>
        <label className="campo">
          Contraseña
          <input name="pass" type="password" required autoComplete="current-password" />
        </label>
        {error ? (
          <p className="error" role="alert">
            Usuario o contraseña incorrectos.
          </p>
        ) : (
          sinPermiso && (
            <p className="error" role="alert">
              Esta cuenta no tiene permiso para entrar al panel. Pedile al dueño que te habilite.
            </p>
          )
        )}
        <button className="cta" disabled={enviando}>
          {enviando ? 'Un momento…' : 'Ingresar'}
        </button>
        <Link className="btn-g" href="/" style={{ textAlign: 'center' }}>
          Volver a la tienda
        </Link>
      </form>
    </section>
  );
}

function Panel() {
  const { session, profile, loading, signOut } = useAuth();
  const { toast } = useTienda();
  const params = useSearchParams();
  const router = useRouter();
  const inicial = params.get('tab');
  const [tab, setTab] = useState<Tab>(TABS.some(([t]) => t === inicial) ? (inicial as Tab) : 'prod');

  useEffect(() => {
    document.title = 'Panel del negocio · Myluz';
  }, []);

  if (loading) return <p className="nota">Cargando…</p>;
  // Un revendedor también tiene cuenta, pero el panel es solo del personal.
  const esPersonal = profile?.role === 'admin' || profile?.role === 'empleado';
  if (!session || !esPersonal) return <Ingreso sinPermiso={!!session && !esPersonal} />;

  const elegir = (t: Tab) => {
    setTab(t);
    router.replace(t === 'prod' ? '/admin' : `/admin?tab=${t}`, { scroll: false });
  };

  return (
    <div>
      <div className="panel-head">
        <h1>Panel del negocio</h1>
        <div className="acc">
          <Link className="btn-g" href="/">
            Ver la tienda
          </Link>
          <button
            className="btn-g"
            type="button"
            onClick={async () => {
              await signOut();
              toast('Saliste del panel');
            }}
          >
            Salir
          </button>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([t, nombre]) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => elegir(t)}>
            {nombre}
          </button>
        ))}
      </div>
      <section>
        {tab === 'prod' && <PanelProductos />}
        {tab === 'may' && <PanelRevendedores />}
        {tab === 'imp' && <PanelImportar />}
        {tab === 'ped' && <PanelPedidos />}
        {tab === 'mp' && <PanelMercadoPago />}
        {tab === 'ajustes' && <PanelAjustes />}
      </section>
    </div>
  );
}

export default function AdminPage() {
  return (
    <main className="w panel">
      <Suspense fallback={null}>
        <Panel />
      </Suspense>
    </main>
  );
}
