// Lee el CSV que exporta el programa del local para cargarlo con la RPC
// upsert_products. Columnas (en cualquier orden, sin importar mayúsculas):
// codigo, nombre, precio (de contado) y opcionales stock, categoria,
// precio_revendedor, stock_visible.
export type FilaImport = {
  code: string;
  name: string;
  price: number;
  stock?: number;
  stock_visible?: number;
  price_revendedor?: number;
  categoria?: string;
};

// "14.900" -> 14900, "1.234,50" -> 1234.5, "$ 9800" -> 9800, "99.5" -> 99.5
export function numero(s: string | undefined): number {
  if (s == null || s.trim() === '') return NaN;
  const t = s.replace(/[$\s]/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
  return Number(t);
}

function partir(linea: string, sep: string): string[] {
  const out: string[] = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"') {
      if (comillas && linea[i + 1] === '"') (campo += '"'), i++;
      else comillas = !comillas;
    } else if (c === sep && !comillas) out.push(campo.trim()), (campo = '');
    else campo += c;
  }
  out.push(campo.trim());
  return out;
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function leerCSV(texto: string): FilaImport[] {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lineas.length < 2) throw new Error('El archivo está vacío.');
  const sep = lineas[0].includes(';') ? ';' : lineas[0].includes('\t') ? '\t' : ',';
  const cab = partir(lineas[0], sep).map(sinTildes);
  const idx = (...n: string[]) => cab.findIndex((c) => n.includes(c));
  const iCod = idx('codigo', 'cod', 'code');
  const iNom = idx('nombre', 'descripcion', 'producto');
  const iPre = idx('precio', 'precio contado', 'contado');
  if (iCod < 0 || iNom < 0 || iPre < 0) throw new Error('Faltan columnas: codigo, nombre y precio son obligatorias.');
  const iSt = idx('stock');
  const iVis = idx('stock_visible', 'stock visible');
  const iRev = idx('precio_revendedor', 'precio revendedor', 'revendedor');
  const iCat = idx('categoria', 'rubro');

  const filas: FilaImport[] = [];
  for (const l of lineas.slice(1)) {
    const f = partir(l, sep);
    const code = f[iCod];
    const name = f[iNom];
    const price = numero(f[iPre]);
    if (!code || !name || !(price > 0)) continue;
    const fila: FilaImport = { code, name, price };
    const st = numero(f[iSt]);
    if (iSt >= 0 && Number.isFinite(st)) fila.stock = Math.max(0, Math.floor(st));
    const vis = numero(f[iVis]);
    if (iVis >= 0 && Number.isFinite(vis)) fila.stock_visible = Math.max(0, Math.floor(vis));
    const rev = numero(f[iRev]);
    if (iRev >= 0 && rev > 0) fila.price_revendedor = rev;
    if (iCat >= 0 && f[iCat]) fila.categoria = f[iCat];
    filas.push(fila);
  }
  if (!filas.length) throw new Error('No encontramos productos válidos en el archivo.');
  return filas;
}
