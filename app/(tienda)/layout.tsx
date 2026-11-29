import './tienda.css';
import { TiendaProvider } from '@/components/tienda/store';
import { TiendaShell } from '@/components/tienda/shell';

// Tienda pública: mismo diseño que el prototipo aprobado (prototipo/public).
// El CSS es el del prototipo, encerrado bajo .ml (ver scripts/css-tienda.py).
export default function TiendaLayout({ children }: { children: React.ReactNode }) {
  return (
    <TiendaProvider>
      <TiendaShell>{children}</TiendaShell>
    </TiendaProvider>
  );
}
