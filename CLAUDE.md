# myluz (tienda real)
Tienda online real de **Myluz** (calzado y multirubro, Junín, Mendoza), cliente de mortups. Base copiada de `~/todoymas` (Next.js 14 + Supabase + Cloudflare Workers/OpenNext). El prototipo aprobado está en la carpeta `prototipo/` (referencia de diseño; worker `myluz`, ya sin dominio). **myluz.com.ar = tienda real** (worker `myluz-tienda`, desde 2026-11-28).
- Deploy: `npm run deploy` (OpenNext). Las `NEXT_PUBLIC_*` se toman de `.env.production.local` (no se sube; tiene la URL del sitio, WhatsApp y alias). Secretos del worker con `npx wrangler secret put` (SUPABASE_SERVICE_ROLE_KEY, MERCADOPAGO_CLIENT_ID/SECRET, VAPID_PRIVATE_KEY).
- Verificar: `npm run typecheck`, `npm run lint`, `npm test` (vitest), `npm run build`. Hook Stop corre typecheck+lint; pre-push en `.git/hooks` (nunca `--no-verify`).
- **Repo PÚBLICO:** nada de datos del cliente (CUIT, alias, nombre, teléfonos, dirección) ni claves. Datos del negocio por variables de entorno / tabla `store_settings`.
- Plan y decisiones: `~/.claude/plans/planifica-mejoras-y-prospeccio-kind-snowglobe-of-*.md` y `~/brain/Proyectos/myluz.md`.
- Precios: `products.price` = contado; lista = contado ÷ 0,9 redondeado a $10 (3 cuotas sin interés con tarjeta); revendedores aprobados ven su precio (tabla `product_reseller_prices`, protegida por RLS; nunca en `products`). Carga masiva por código: RPC `upsert_products`. Config del negocio: `store_settings`.
- Envío: solo Mendoza por Correo Argentino, gratis desde $100.000; retiro en el local.
- Preguntar antes de tocar la DB de producción, pagos o el dominio myluz.com.ar.
- **ESTÉTICA (pedido del usuario): la tienda real se tiene que ver igual que el prototipo** (rojo #a8252f, palabra Myluz recortada del logo, tarjetas, bloque de precios tachado/lista/cuotas/contado, panel). Copiar diseño y textos de `prototipo/public/` (`index.html`, `styles.css`, `app.js`), NO el diseño de Todo y Más.
- Worker de la tienda: `myluz-tienda` (también en myluz-tienda.lautaby12.workers.dev). No cambiar el dominio sin avisar.
- **Supabase está conectado a este repo por GitHub:** lo que haya en `supabase/migrations` se aplica solo al subir a main. Subir solo migraciones revisadas y probadas (dry-run antes).
