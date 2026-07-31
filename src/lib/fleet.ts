/**
 * Flota de vehiculos: capacidades y precios por modelo.
 * Fuente unica para el selector del formulario y los precios de la landing.
 * Editar aqui cambia capacidades y precios en todo el sitio.
 * Los precios son orientativos ("desde") y pueden variar segun la ruta.
 */

export type ModeloInfo = {
  pax: number;
  maletas: number;
  /** Precio "desde" en USD; null cuando no aplica (ej. "Cualquiera"). */
  precio: number | null;
};

export const FLEET: Record<string, ModeloInfo> = {
  "Cualquiera": { pax: 4, maletas: 4, precio: null },
  "Mercedes-Benz C200": { pax: 4, maletas: 3, precio: 25 },
  "Mercedes-Benz B180": { pax: 4, maletas: 4, precio: 22 },
  "Mercedes-Benz GLA180": { pax: 4, maletas: 4, precio: 30 },
};

export function precioDesde(modelo: string): string | null {
  const precio = FLEET[modelo]?.precio;
  return precio != null ? `desde ${precio} USD` : null;
}
