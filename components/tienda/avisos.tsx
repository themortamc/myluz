'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';

type Status = 'loading' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function Avisos() {
  const { session, profile } = useAuth();
  const [status, setStatus] = useState<Status>('loading');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const token = session?.access_token;

  const detect = useCallback(async () => {
    const ua = navigator.userAgent;
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    const hasPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

    if (!hasPush) {
      setStatus(isIOS && !standalone ? 'ios-install' : 'unsupported');
      return;
    }
    if (Notification.permission === 'denied') {
      setStatus('denied');
      return;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setStatus(sub && Notification.permission === 'granted' ? 'on' : 'off');
    } catch {
      setStatus('off');
    }
  }, []);

  useEffect(() => {
    detect();
  }, [detect]);

  const authHeaders = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token ?? ''}`,
  });

  async function sendTest(endpoint: string) {
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ endpoint }),
      });
      if (!res.ok) throw new Error();
      setMessage('Listo. Te mandamos un aviso de prueba: si no lo ves en unos segundos, avisanos.');
    } catch {
      setMessage('Se activó, pero no pudimos mandar el aviso de prueba.');
    }
  }

  async function enable() {
    if (!token) return;
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus(permission === 'denied' ? 'denied' : 'off');
        return;
      }
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;

      const keyRes = await fetch('/api/push/public-key');
      const keyData = await keyRes.json().catch(() => ({}));
      if (!keyRes.ok || !keyData.key) {
        throw new Error(keyData.error || 'El servidor todavía no tiene configuradas las notificaciones.');
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.key) as unknown as BufferSource,
        });
      }

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'No se pudo guardar este dispositivo.');
      }

      setStatus('on');
      await sendTest(sub.endpoint);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'No se pudieron activar los avisos.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: authHeaders(),
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setStatus('off');
    } catch {
      setMessage('No se pudieron desactivar los avisos.');
    } finally {
      setBusy(false);
    }
  }

  // Solo el dueño recibe los avisos de compras.
  if (profile?.role !== 'admin') return null;

  return (
    <div className="dlg tarjeta">
      <h2>Avisos de compras en este dispositivo</h2>
      <p className="nota">
        {status === 'on' && 'Activados: te llega una notificación cada vez que alguien compra en la tienda.'}
        {status === 'off' && 'Activalos para que este celular o compu te avise apenas alguien compre.'}
        {status === 'loading' && 'Revisando…'}
        {status === 'denied' &&
          'Bloqueaste las notificaciones de este sitio. Habilitalas desde los permisos del navegador (el candado junto a la dirección) y volvé a intentar.'}
        {status === 'unsupported' && 'Este navegador no permite notificaciones. Probá con Chrome.'}
        {status === 'ios-install' &&
          'En iPhone: abrí este sitio en Safari, tocá Compartir → "Agregar a inicio", abrí la tienda desde el ícono nuevo y activá los avisos desde acá.'}
      </p>
      {message && <p className="nota">{message}</p>}
      {status === 'off' && (
        <button className="cta" type="button" onClick={enable} disabled={busy || !token}>
          {busy ? 'Activando…' : 'Activar avisos'}
        </button>
      )}
      {status === 'on' && (
        <button className="btn-g" type="button" onClick={disable} disabled={busy}>
          Desactivar
        </button>
      )}
    </div>
  );
}
