import { describe, expect, it } from 'vitest';
import { leerCSV, numero } from '@/lib/importar';

describe('importar CSV', () => {
  it('lee números en formato argentino', () => {
    expect(numero('14.900')).toBe(14900);
    expect(numero('1.234,50')).toBe(1234.5);
    expect(numero('$ 9800')).toBe(9800);
    expect(numero('99.5')).toBe(99.5);
    expect(numero('')).toBeNaN();
  });

  it('acepta ; con comas decimales, comillas y columnas opcionales', () => {
    const csv = '﻿Código;Nombre;Categoría;Precio;Stock;Precio_revendedor\r\nBZ-1;"Vasos; x6";Bazar;14.900;24;11.000\r\nBZ-2;Sartén;Bazar;31900,5;;\r\n;Sin código;Bazar;100;1;\r\nBZ-3;Gratis;Bazar;0;1;';
    expect(leerCSV(csv)).toEqual([
      { code: 'BZ-1', name: 'Vasos; x6', price: 14900, stock: 24, price_revendedor: 11000, categoria: 'Bazar' },
      { code: 'BZ-2', name: 'Sartén', price: 31900.5, categoria: 'Bazar' },
    ]);
  });

  it('acepta comas y avisa si faltan columnas', () => {
    expect(leerCSV('codigo,nombre,precio\nA,Uno,100')).toEqual([{ code: 'A', name: 'Uno', price: 100 }]);
    expect(() => leerCSV('codigo,precio\nA,100')).toThrow(/Faltan columnas/);
  });
});
