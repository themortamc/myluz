'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LEGALES } from '@/lib/legales';
import { WHATSAPP_NUMBER } from '@/lib/contact';

type Datos = { razon_social: string | null; cuit: string | null; domicilio: string | null; email_contacto: string | null; politica_cambios: string | null };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Reemplaza los [COMPLETAR: ...] del texto con los datos del negocio
// (store_settings). Lo que todavía no está cargado queda resaltado.
function completar(html: string, d: Datos | null) {
  const tel = WHATSAPP_NUMBER ? `WhatsApp +${WHATSAPP_NUMBER}` : '';
  const valores: Record<string, string> = {
    'razón social o nombre del titular': d?.razon_social ?? '',
    CUIT: d?.cuit ?? '',
    'domicilio comercial': d?.domicilio ?? '',
    'WhatsApp y mail de atención': [tel, d?.email_contacto ?? ''].filter(Boolean).join(' · '),
  };
  return html.replace(/\[COMPLETAR: ([^\]]+)\]/g, (todo, clave: string) => {
    const v = (valores[clave] ?? '').trim();
    return v ? esc(v) : `<span class="completar">${esc(todo)}</span>`;
  });
}

function Arrepentimiento({ email }: { email: string | null }) {
  const [enviado, setEnviado] = useState(false);
  const enviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const texto = `Solicito la revocación de mi compra (botón de arrepentimiento).\nNombre: ${f.nombre}\nPedido: ${f.pedido}\nContacto: ${f.contacto}`;
    const url = WHATSAPP_NUMBER
      ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}`
      : email
      ? `mailto:${email}?subject=${encodeURIComponent('Botón de arrepentimiento')}&body=${encodeURIComponent(texto)}`
      : '';
    if (url) window.open(url, '_blank', 'noopener');
    setEnviado(true);
  };
  return (
    <form className="dlg tarjeta legal-form" onSubmit={enviar}>
      <label className="campo">
        Nombre y apellido
        <input name="nombre" required autoComplete="name" maxLength={120} />
      </label>
      <label className="campo">
        Número de pedido
        <input name="pedido" required maxLength={40} placeholder="Ej.: 1A2B3C4D" />
      </label>
      <label className="campo">
        Mail o WhatsApp de contacto
        <input name="contacto" required maxLength={120} />
      </label>
      <button className="cta" type="submit">
        Solicitar la revocación
      </button>
      {enviado && <p className="nota">Se abrió tu WhatsApp o tu correo con la solicitud: envíala para que la recibamos.</p>}
    </form>
  );
}

export default function LegalPage() {
  const { slug } = useParams<{ slug: string }>();
  const doc = LEGALES[slug];
  const [datos, setDatos] = useState<Datos | null>(null);

  useEffect(() => {
    supabase
      .from('store_settings')
      .select('razon_social, cuit, domicilio, email_contacto, politica_cambios')
      .maybeSingle()
      .then(({ data }) => setDatos(data as Datos | null));
  }, []);

  useEffect(() => {
    if (doc) document.title = `${doc.titulo} · Myluz`;
  }, [doc]);

  if (!doc) {
    return (
      <main className="w legal">
        <h1>Página no encontrada</h1>
        <Link className="btn-p" href="/">
          Volver a la tienda
        </Link>
      </main>
    );
  }

  const [antes, despues] = completar(doc.html, datos).split('<!--FORM-->');
  return (
    <main className="w legal">
      <nav className="migas" aria-label="Ruta">
        <Link href="/">Inicio</Link>
        <span>/</span>
        <span aria-current="page">{doc.titulo}</span>
      </nav>
      <h1>{doc.titulo}</h1>
      <div dangerouslySetInnerHTML={{ __html: antes }} />
      {despues !== undefined && (
        <>
          <Arrepentimiento email={datos?.email_contacto ?? null} />
          <div dangerouslySetInnerHTML={{ __html: despues }} />
        </>
      )}
      <nav className="legal-nav" aria-label="Otros textos legales">
        {Object.entries(LEGALES).map(([s, d]) => (
          <Link key={s} href={`/legales/${s}`}>
            {d.titulo}
          </Link>
        ))}
      </nav>
    </main>
  );
}
