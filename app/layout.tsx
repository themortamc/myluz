import './globals.css';
import type { Metadata } from 'next';
import { CartProvider } from '@/lib/cart-context';
import { AuthProvider } from '@/lib/auth-context';
import { Toaster } from '@/components/ui/toaster';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://myluz.com.ar'),
  title: 'Myluz · Multirubro en Junín, Mendoza',
  description:
    'Calzado, bazar y cocina, blanquería, perfumería, marroquinería y mucho más. Comprá online con envío a toda Mendoza o retiro en el local en Junín. 3 cuotas sin interés.',
  openGraph: { siteName: 'Myluz', locale: 'es_AR', type: 'website' },
};

export const viewport = { themeColor: '#a8252f' };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-AR" suppressHydrationWarning>
      <body className="font-sans">
        <AuthProvider>
          <CartProvider>
            {children}
            <Toaster />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
