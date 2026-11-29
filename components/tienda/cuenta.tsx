'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useTienda } from './store';
import { WHATSAPP_NUMBER } from '@/lib/contact';

// Diálogo "Revendedores" (ingresar / registrarme), igual al del prototipo
// pero con Supabase Auth. Al registrarse, el perfil queda 'pendiente' (lo
// crea el trigger handle_new_reseller de la base) hasta que el dueño lo
// aprueba en el panel; recién ahí ve sus precios.
export function DialogoCuenta() {
  const { dialogo, abrirDialogo, toast, recargarSesion } = useTienda();
  const ref = useRef<HTMLDialogElement>(null);
  const [modo, setModo] = useState<'ingresar' | 'registro'>('ingresar');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const abierto = dialogo === 'cuenta';

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      setError('');
      d.showModal();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  const cerrar = () => abrirDialogo(null);

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const email = (datos.email || '').trim().toLowerCase();
    setError('');
    setEnviando(true);
    try {
      if (modo === 'ingresar') {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email, password: datos.pass });
        if (err || !data.user) {
          setError(
            /confirm/i.test(err?.message ?? '')
              ? 'Todavía no confirmaste tu email. Revisá tu correo (y la carpeta de spam).'
              : 'Email o contraseña incorrectos.'
          );
          return;
        }
        const { data: perfil } = await supabase.from('profiles').select('role, estado').eq('id', data.user.id).maybeSingle();
        if (!perfil || perfil.role !== 'revendedor') {
          await supabase.auth.signOut();
          setError('Esta cuenta no es de revendedor. Si sos del negocio, entrá por "Acceso del negocio".');
          return;
        }
        if (perfil.estado !== 'aprobado') {
          await supabase.auth.signOut();
          setError(
            perfil.estado === 'rechazado'
              ? 'Tu solicitud no fue aprobada. Si creés que es un error, escribinos.'
              : 'Tu cuenta todavía está pendiente de aprobación. Te avisamos cuando esté lista.'
          );
          return;
        }
        await recargarSesion();
        cerrar();
        toast('Ahora ves tus precios de revendedor');
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password: datos.pass,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              tipo: 'revendedor',
              nombre: datos.nombre?.trim(),
              negocio: datos.nombre?.trim(),
              cuit: datos.cuit?.trim(),
              telefono: datos.tel?.trim(),
            },
          },
        });
        if (err) {
          setError(/registered|already/i.test(err.message) ? 'Ya hay una cuenta con ese email. Probá ingresar.' : 'No pudimos registrarte. Probá de nuevo.');
          return;
        }
        // La cuenta queda pendiente: no se deja la sesión abierta.
        if (data.session) await supabase.auth.signOut();
        cerrar();
        toast(
          data.session
            ? '¡Listo! Te avisamos cuando aprobemos tu cuenta'
            : '¡Listo! Confirmá tu email y te avisamos cuando aprobemos tu cuenta'
        );
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <dialog ref={ref} aria-label="Cuenta de revendedor" onClose={cerrar}>
      {abierto && (
        <form className="dlg" onSubmit={enviar}>
          <h2>Revendedores</h2>
          <div className="seg" role="tablist">
            <button type="button" role="tab" aria-selected={modo === 'ingresar'} onClick={() => (setModo('ingresar'), setError(''))}>
              Ingresar
            </button>
            <button type="button" role="tab" aria-selected={modo === 'registro'} onClick={() => (setModo('registro'), setError(''))}>
              Registrarme
            </button>
          </div>
          {modo === 'ingresar' ? (
            <>
              <label className="campo">
                Email
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <label className="campo">
                Contraseña
                <input name="pass" type="password" required autoComplete="current-password" />
              </label>
              {WHATSAPP_NUMBER && (
                <a
                  className="olvide"
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hola, soy revendedor y me olvidé la contraseña de la tienda. Mi email es: ')}`}
                  target="_blank"
                  rel="noopener"
                >
                  ¿Olvidaste tu contraseña? Escribinos por WhatsApp
                </a>
              )}
            </>
          ) : (
            <>
              <p>Completá tus datos. El negocio revisa tu cuenta y, cuando la aprueba, ves tus precios de revendedor.</p>
              <label className="campo">
                Nombre del negocio
                <input name="nombre" required maxLength={120} autoComplete="organization" />
              </label>
              <label className="campo">
                CUIT
                <input name="cuit" required inputMode="numeric" maxLength={20} />
              </label>
              <label className="campo">
                Email
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <label className="campo">
                Teléfono
                <input name="tel" type="tel" required maxLength={30} autoComplete="tel" />
              </label>
              <label className="campo">
                Contraseña
                <input name="pass" type="password" required minLength={6} autoComplete="new-password" />
              </label>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="cta" disabled={enviando}>
            {enviando ? 'Un momento…' : modo === 'ingresar' ? 'Ingresar' : 'Enviar solicitud'}
          </button>
          <button className="btn-g" type="button" onClick={cerrar}>
            Cancelar
          </button>
        </form>
      )}
    </dialog>
  );
}
