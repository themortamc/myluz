"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import { precioLista, rulesFromSettings, valorCuota } from "@/lib/pricing";
import { pesos, useTienda } from "./store";
import { Avisos } from "./avisos";

// Pestaña "Ajustes" del panel (no estaba en el prototipo; usa sus mismos
// estilos de formulario): Mercado Pago, precios/envío, datos legales y avisos.

const MP_ERRORES: Record<string, string> = {
  cancelado: "Cancelaste la conexión con Mercado Pago.",
  faltan_datos: "Mercado Pago no envió los datos esperados. Probá de nuevo.",
  estado_invalido: "El enlace de conexión expiró o ya se usó. Probá de nuevo.",
  no_configurado:
    "Falta configuración del lado del servidor para conectar Mercado Pago.",
  token_fallo: "Mercado Pago rechazó la conexión. Probá de nuevo.",
  inesperado: "Ocurrió un error inesperado al conectar. Probá de nuevo.",
};

export function PanelMercadoPago() {
  const { profile } = useAuth();
  const { session } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const token = session?.access_token;
  const [estado, setEstado] = useState<"cargando" | "si" | "no">("cargando");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const auth = { Authorization: `Bearer ${token ?? ""}` };

  useEffect(() => {
    if (!token) return;
    fetch("/api/mercadopago/oauth/status", { headers: auth })
      .then((r) => r.json())
      .then((d) => setEstado(d.success && d.connected ? "si" : "no"))
      .catch(() => setEstado("no"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const ok = params.get("mp_connected");
    const err = params.get("mp_error");
    if (!ok && !err) return;
    setMsg(
      ok
        ? "¡Cuenta de Mercado Pago conectada!"
        : (MP_ERRORES[err!] ?? "No pudimos conectar Mercado Pago."),
    );
    router.replace("/admin?tab=mp");
  }, [params, router]);

  const conectar = async () => {
    setOcupado(true);
    const r = await fetch("/api/mercadopago/oauth/start", {
      method: "POST",
      headers: auth,
    })
      .then((x) => x.json())
      .catch(() => ({}));
    if (r.success && r.url) return void (window.location.href = r.url);
    setMsg(r.error || "No pudimos iniciar la conexión.");
    setOcupado(false);
  };
  const desconectar = async () => {
    if (
      !confirm(
        "¿Desconectar Mercado Pago? Los clientes no van a poder pagar con tarjeta hasta que lo vuelvas a conectar.",
      )
    )
      return;
    setOcupado(true);
    const r = await fetch("/api/mercadopago/oauth/disconnect", {
      method: "POST",
      headers: auth,
    })
      .then((x) => x.json())
      .catch(() => ({}));
    setOcupado(false);
    if (r.success) setEstado("no");
    setMsg(
      r.success
        ? "Mercado Pago desconectado."
        : r.error || "No pudimos desconectar.",
    );
  };

  if (profile?.role !== "admin")
    return <p className="nota">Solo el dueño puede conectar Mercado Pago.</p>;
  return (
    <div className="ajustes">
      <div className="dlg tarjeta">
        <h2>Cobrar con tarjeta</h2>
        <p className="nota">
          Conectá la cuenta de Mercado Pago del negocio para que los clientes
          paguen con tarjeta de crédito o débito. La plata entra directo a tu
          cuenta.
        </p>
        <p>
          {estado === "cargando" ? (
            "Revisando…"
          ) : estado === "si" ? (
            <span className="estado apr">Conectado</span>
          ) : (
            <span className="estado pend">Sin conectar</span>
          )}
        </p>
        {msg && <p className="nota">{msg}</p>}
        {estado === "no" && (
          <button
            className="cta"
            type="button"
            disabled={ocupado}
            onClick={conectar}
          >
            Conectar Mercado Pago
          </button>
        )}
        {estado === "si" && (
          <button
            className="btn-g"
            type="button"
            disabled={ocupado}
            onClick={desconectar}
          >
            Desconectar
          </button>
        )}
      </div>
      <div className="dlg tarjeta">
        <h2>Cómo se hace</h2>
        <ol className="pasos">
          <li>
            Tocá <b>Conectar Mercado Pago</b>.
          </li>
          <li>
            Se abre Mercado Pago: iniciá sesión con la cuenta del negocio (la
            contraseña la escribís solo en Mercado Pago, nunca acá).
          </li>
          <li>
            Tocá <b>Autorizar</b>. Volvés solo a este panel y tiene que decir{" "}
            <b>Conectado</b>.
          </li>
          <li>
            Para las <b>3 cuotas sin interés</b>: en la app de Mercado Pago
            entrá a <b>Tu negocio → Costos → Cuotas sin interés</b> y activá 3
            cuotas. Ahí te muestra cuánto te cobra Mercado Pago por ofrecerlas.
          </li>
        </ol>
        <p className="nota">
          Si algo falla, el panel te muestra el motivo arriba. Podés desconectar
          y volver a conectar cuando quieras.
        </p>
      </div>
    </div>
  );
}

type Ajustes = {
  descuento: string;
  cuotas: string;
  envio: string;
  razon_social: string;
  cuit: string;
  domicilio: string;
  email_contacto: string;
};

function Negocio() {
  const { toast, recargarCatalogo } = useTienda();
  const [a, setA] = useState<Ajustes | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("store_settings")
      .select(
        "descuento_contado, cuotas_sin_interes, envio_gratis_desde, razon_social, cuit, domicilio, email_contacto",
      )
      .maybeSingle()
      .then(({ data }) => {
        const r = rulesFromSettings(data);
        setA({
          descuento: String(Math.round(r.descuentoContado * 1000) / 10),
          cuotas: String(r.cuotasSinInteres),
          envio: r.envioGratisDesde == null ? "" : String(r.envioGratisDesde),
          razon_social: data?.razon_social ?? "",
          cuit: data?.cuit ?? "",
          domicilio: data?.domicilio ?? "",
          email_contacto: data?.email_contacto ?? "",
        });
      });
  }, []);

  const guardar = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!a) return;
      const d = Number(a.descuento.replace(",", "."));
      const c = Number(a.cuotas);
      const g =
        a.envio.trim() === "" ? null : Number(a.envio.replace(/\D/g, ""));
      if (!(d >= 0 && d <= 50))
        return setError("El descuento tiene que estar entre 0 y 50.");
      if (!(Number.isInteger(c) && c >= 1 && c <= 24))
        return setError(
          "Las cuotas tienen que ser un número entero entre 1 y 24.",
        );
      setError("");
      const t = (s: string) => s.trim() || null;
      const { error: err } = await supabase
        .from("store_settings")
        .update({
          descuento_contado: d / 100,
          cuotas_sin_interes: c,
          envio_gratis_desde: g,
          razon_social: t(a.razon_social),
          cuit: t(a.cuit),
          domicilio: t(a.domicilio),
          email_contacto: t(a.email_contacto),
        })
        .eq("id", true);
      if (err) return setError("No se pudo guardar. Probá de nuevo.");
      toast("Guardado. La tienda ya usa los valores nuevos");
      recargarCatalogo();
    },
    [a, toast, recargarCatalogo],
  );

  if (!a) return <p className="nota">Cargando…</p>;
  const campo = (
    k: keyof Ajustes,
    nombre: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="campo">
      {nombre}
      <input
        value={a[k]}
        onChange={(e) => setA({ ...a, [k]: e.target.value })}
        {...extra}
      />
    </label>
  );
  const d = Number(a.descuento.replace(",", "."));
  const c = Number(a.cuotas);
  const lista = d >= 0 && d < 100 ? precioLista(10000, d / 100) : null;

  return (
    <>
      <form className="dlg tarjeta" onSubmit={guardar}>
        <h2>Precios y envío</h2>
        {campo("descuento", "Descuento con transferencia o efectivo (%)", {
          inputMode: "decimal",
        })}
        {campo("cuotas", "Cuotas sin interés con tarjeta", {
          inputMode: "numeric",
        })}
        {campo("envio", "Envío gratis desde ($, vacío = nunca)", {
          inputMode: "numeric",
        })}
        {lista != null && c >= 1 && (
          <p className="nota">
            Ejemplo: un producto de {pesos(10000)} de contado se muestra a{" "}
            {pesos(lista)} con tarjeta ({c} cuotas de{" "}
            {pesos(valorCuota(lista, c))}).
          </p>
        )}
        <h2>Datos legales</h2>
        <p className="nota">
          Se muestran en los términos y condiciones (lo exige la Ley de Defensa
          del Consumidor).
        </p>
        {campo("razon_social", "Razón social o nombre del titular")}
        {campo("cuit", "CUIT", { inputMode: "numeric" })}
        {campo("domicilio", "Domicilio comercial")}
        {campo("email_contacto", "Mail de atención", { type: "email" })}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="cta">Guardar</button>
      </form>
    </>
  );
}

export function PanelAjustes() {
  const { profile } = useAuth();
  if (profile?.role !== "admin")
    return <p className="nota">Solo el dueño puede cambiar los ajustes.</p>;
  return (
    <div className="ajustes">
      <Avisos />
      <Negocio />
    </div>
  );
}
