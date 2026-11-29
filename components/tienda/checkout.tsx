'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useCart } from '@/lib/cart-context';
import { TRANSFER_ALIAS, TRANSFER_HOLDER, WHATSAPP_NUMBER } from '@/lib/contact';
import { envioGratis } from '@/lib/pricing';
import { pesos, useTienda } from './store';

type Cotizacion = { domicilio: number; sucursal: number; weightKg: number };
type Exito = { id: string; total: number; envio: number; pago: 'transf' | 'tarjeta' };

// "Finalizar compra", igual al diálogo del prototipo. Lo que se muestra es
// orientativo: el pedido lo arma y lo cobra el servidor (/api/checkout) con
// los precios de la base, y si hay sesión de revendedor, con sus precios.
export function DialogoCheckout() {
  const { dialogo, abrirDialogo, abrirCarro, precios, productos, revendedor, rules } = useTienda();
  const { items, clearCart } = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const abierto = dialogo === 'checkout';

  const [entrega, setEntrega] = useState<'correo' | 'retiro'>('correo');
  const [servicio, setServicio] = useState<'domicilio' | 'sucursal'>('domicilio');
  const [pago, setPago] = useState<'transf' | 'tarjeta'>('transf');
  const [cp, setCp] = useState('');
  const [cotizacion, setCotizacion] = useState<Cotizacion | null>(null);
  const [envioMsg, setEnvioMsg] = useState('Escribí tu código postal para calcular el envío.');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState<Exito | null>(null);
  const pct = Math.round(rules.descuentoContado * 100);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      setError('');
      setExito(null);
      d.showModal();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  const lineas = useMemo(
    () => items.map((i) => ({ i, pr: precios(productos.find((p) => p.id === i.product.id) ?? i.product) })),
    [items, productos, precios]
  );
  const subtotal = lineas.reduce((s, l) => s + (pago === 'tarjeta' ? l.pr.tarjeta : l.pr.final) * l.i.quantity, 0);
  const gratis = envioGratis(subtotal, rules);
  const cartLines = items.map((i) => ({ product_id: i.product.id, variant_id: i.variant?.id ?? null, quantity: i.quantity }));
  const cartKey = cartLines.map((l) => `${l.product_id}:${l.variant_id ?? ''}:${l.quantity}`).join('|');

  // Cotiza el envío con el peso de los productos de la base (solo Mendoza).
  useEffect(() => {
    const limpio = cp.replace(/\s/g, '');
    setCotizacion(null);
    if (!abierto || entrega !== 'correo') return;
    if (limpio.length < 4) {
      setEnvioMsg('Escribí tu código postal para calcular el envío.');
      return;
    }
    setEnvioMsg('Calculando el envío…');
    let cancelado = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch('/api/shipping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postalCode: limpio, items: cartLines }),
        });
        const data = await res.json();
        if (cancelado) return;
        if (data.success) {
          setCotizacion({ domicilio: data.domicilio, sucursal: data.sucursal, weightKg: data.weightKg });
          setEnvioMsg(
            `Costo estimado para un paquete de unos ${String(data.weightKg).replace('.', ',')} kg, con la tarifa de Correo Argentino.`
          );
        } else setEnvioMsg(data.error || 'No pudimos calcular el envío.');
      } catch {
        if (!cancelado) setEnvioMsg('No pudimos calcular el envío. Revisá tu conexión.');
      }
    }, 350);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cp, entrega, cartKey, abierto]);

  const costoEnvio = entrega !== 'correo' ? 0 : !cotizacion ? null : gratis ? 0 : cotizacion[servicio];

  const cerrar = () => abrirDialogo(null);

  const confirmar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const nombre = (datos.nombre || '').trim();
    const tel = (datos.tel || '').trim();
    const ciudad = (datos.ciudad || '').trim();
    const direccion = (datos.direccion || '').trim();
    const falta = !nombre
      ? 'Escribí tu nombre.'
      : !tel
      ? 'Escribí tu WhatsApp.'
      : entrega === 'correo' && costoEnvio == null
      ? 'Escribí un código postal de Mendoza válido para calcular el envío.'
      : entrega === 'correo' && !ciudad
      ? 'Escribí tu localidad.'
      : entrega === 'correo' && servicio === 'domicilio' && !direccion
      ? 'Escribí la dirección de entrega.'
      : '';
    setError(falta);
    if (falta || items.length === 0) return;

    setEnviando(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          items: cartLines,
          delivery: entrega === 'retiro' ? 'retiro' : servicio,
          postalCode: cp.replace(/\s/g, ''),
          city: ciudad,
          address: direccion,
          notes: (datos.notas || '').trim(),
          paymentMethod: pago === 'tarjeta' ? 'mercadopago_tarjeta' : 'transferencia',
          customer: { name: nombre, email: (datos.email || '').trim(), phone: tel },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'Ocurrió un error al procesar el pedido. Probá de nuevo.');
        return;
      }
      clearCart();
      abrirCarro(false);
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl; // Mercado Pago confirma el pago en su webhook
        return;
      }
      setExito({ id: String(data.orderId).slice(0, 8).toUpperCase(), total: Number(data.total), envio: costoEnvio ?? 0, pago });
    } catch {
      setError('No pudimos enviar el pedido. Revisá tu conexión y probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const wa = (texto: string) => (WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}` : '');

  return (
    <dialog ref={ref} aria-label="Finalizar compra" onClose={cerrar}>
      {abierto && exito && (
        <div className="ok-box">
          <div className="circ">✓</div>
          <h2>¡Pedido {exito.id} recibido!</h2>
          <p>
            Total {pesos(exito.total)}
            {exito.envio ? ` (incluye envío ${pesos(exito.envio)})` : ''}.
          </p>
          {TRANSFER_ALIAS ? (
            <div className="alias">
              <span>Transferí {pesos(exito.total)} al alias</span>
              <b>{TRANSFER_ALIAS}</b>
              {TRANSFER_HOLDER && <span className="sub">A nombre de {TRANSFER_HOLDER}</span>}
            </div>
          ) : (
            <p>Te escribimos por WhatsApp con los datos para transferir.</p>
          )}
          <p>Mandanos el comprobante por WhatsApp y te avisamos cuando el pedido esté listo.</p>
          {wa(`Hola! Hice el pedido ${exito.id} en la web. Te mando el comprobante.`) && (
            <a className="btn-g" href={wa(`Hola! Hice el pedido ${exito.id} en la web. Te mando el comprobante.`)} target="_blank" rel="noopener">
              Enviar comprobante por WhatsApp
            </a>
          )}
          <button className="cta" type="button" onClick={cerrar}>
            Seguir comprando
          </button>
        </div>
      )}
      {abierto && !exito && (
        <form className="dlg" onSubmit={confirmar} noValidate>
          <h2>Finalizar compra</h2>
          <label className="campo">
            Nombre y apellido
            <input name="nombre" required autoComplete="name" maxLength={120} defaultValue={revendedor?.nombre ?? ''} />
          </label>
          <label className="campo">
            WhatsApp
            <input name="tel" type="tel" required autoComplete="tel" maxLength={40} />
          </label>
          <label className="campo">
            Email (opcional)
            <input name="email" type="email" autoComplete="email" maxLength={200} defaultValue={revendedor?.email ?? ''} />
          </label>
          <fieldset className="opciones" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="campo">Entrega</legend>
            <label className="op">
              <input type="radio" name="entrega" checked={entrega === 'correo'} onChange={() => setEntrega('correo')} />
              <span>
                <b>Envío por Correo Argentino</b>
                <small>A toda Mendoza.</small>
              </span>
            </label>
            <label className="op">
              <input type="radio" name="entrega" checked={entrega === 'retiro'} onChange={() => setEntrega('retiro')} />
              <span>
                <b>Retiro en el local</b>
                <small>Junín, Mendoza. Sin costo. Te avisamos cuando esté listo.</small>
              </span>
            </label>
          </fieldset>
          {entrega === 'correo' && (
            <div className="envio-box">
              <label className="campo">
                Código postal
                <input
                  name="cp"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="Ej.: 5577"
                  maxLength={9}
                  value={cp}
                  onChange={(e) => setCp(e.target.value)}
                />
              </label>
              <p className="envio-msg" aria-live="polite">
                {envioMsg}
              </p>
              {cotizacion && (
                <div className="opciones">
                  <label className="op">
                    <input type="radio" name="servicio" checked={servicio === 'domicilio'} onChange={() => setServicio('domicilio')} />
                    <span>
                      <b>A domicilio · {gratis ? 'Gratis' : pesos(cotizacion.domicilio)}</b>
                      <small>Te lo lleva el correo a tu casa.</small>
                    </span>
                  </label>
                  <label className="op">
                    <input type="radio" name="servicio" checked={servicio === 'sucursal'} onChange={() => setServicio('sucursal')} />
                    <span>
                      <b>A sucursal · {gratis ? 'Gratis' : pesos(cotizacion.sucursal)}</b>
                      <small>Lo retirás en la sucursal de Correo más cercana.</small>
                    </span>
                  </label>
                </div>
              )}
              <label className="campo">
                Localidad
                <input name="ciudad" autoComplete="address-level2" maxLength={120} placeholder="Ej.: Junín" />
              </label>
              {servicio === 'domicilio' && (
                <label className="campo">
                  Dirección
                  <input name="direccion" autoComplete="street-address" maxLength={200} placeholder="Calle, número, piso/depto" />
                </label>
              )}
            </div>
          )}
          <fieldset className="opciones" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="campo">Pago</legend>
            <label className="op">
              <input type="radio" name="pago" checked={pago === 'transf'} onChange={() => setPago('transf')} />
              <span>
                <b>
                  Transferencia o efectivo{!revendedor && pct > 0 ? ` · ${pct}% off` : ''}
                </b>
                <small>Te mostramos el alias al confirmar. En efectivo, si retirás en el local.</small>
              </span>
            </label>
            <label className="op">
              <input type="radio" name="pago" checked={pago === 'tarjeta'} onChange={() => setPago('tarjeta')} />
              <span>
                <b>Tarjeta de crédito o débito</b>
                <small>En Mercado Pago, hasta {rules.cuotasSinInteres} cuotas sin interés.</small>
              </span>
            </label>
          </fieldset>
          <label className="campo">
            Aclaraciones (opcional)
            <input name="notas" maxLength={500} placeholder="Ej.: horario para recibir, talle alternativo" />
          </label>
          <div className="resumen">
            <div className="fila">
              <span>Productos</span>
              <span>{pesos(subtotal)}</span>
            </div>
            <div className="fila">
              <span>Envío</span>
              <span>
                {entrega !== 'correo'
                  ? 'Sin costo (retiro)'
                  : costoEnvio == null
                  ? '—'
                  : costoEnvio === 0
                  ? `Gratis (compra desde ${pesos(rules.envioGratisDesde ?? 0)})`
                  : pesos(costoEnvio)}
              </span>
            </div>
            <div className="fila total">
              <span>Total</span>
              <span>{pesos(subtotal + (costoEnvio || 0))}</span>
            </div>
          </div>
          <p className="legal-ok">
            Al confirmar aceptás los{' '}
            <Link href="/legales/terminos" target="_blank">
              términos y condiciones
            </Link>{' '}
            y la{' '}
            <Link href="/legales/privacidad" target="_blank">
              política de privacidad
            </Link>
            .
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="cta" disabled={enviando || items.length === 0}>
            {enviando ? (pago === 'tarjeta' ? 'Abriendo Mercado Pago…' : 'Enviando…') : pago === 'tarjeta' ? 'Pagar con Mercado Pago' : 'Confirmar pedido'}
          </button>
          <button className="btn-g" type="button" onClick={cerrar}>
            Volver
          </button>
        </form>
      )}
    </dialog>
  );
}
