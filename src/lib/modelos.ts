import { supabase } from "@/integrations/supabase/client";

export type Modelo = {
  id: string;
  nombre: string;
  pasajeros: number;
  maletas: number;
  precio: number | null;
  anios: string;
  descripcion: string;
  activo: boolean;
  created_at: string;
  updated_at: string;
};

/** Devuelve todos los modelos de autos (activos e inactivos). */
export async function listarModelos(): Promise<Modelo[]> {
  const { data, error } = await supabase.rpc("listar_modelos");
  if (error) throw new Error(error.message);
  return (data as Modelo[]) ?? [];
}

/** Crea o actualiza un modelo (p_id null = nuevo). Requiere PIN admin. */
export async function guardarModelo(input: {
  id: string | null;
  nombre: string;
  pasajeros: number;
  maletas: number;
  precio: number | null;
  anios: string;
  descripcion: string;
  activo: boolean;
  pin: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("guardar_modelo", {
    p_id: input.id,
    p_nombre: input.nombre,
    p_pasajeros: input.pasajeros,
    p_maletas: input.maletas,
    p_precio: input.precio,
    p_anios: input.anios,
    p_descripcion: input.descripcion,
    p_activo: input.activo,
    p_pin: input.pin,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return (row?.id as string) ?? "";
}

/** Desactiva un modelo (activo = false). Requiere PIN admin. */
export async function eliminarModelo(id: string, pin: string): Promise<void> {
  const { error } = await supabase.rpc("eliminar_modelo", { p_id: id, p_pin: pin });
  if (error) throw new Error(error.message);
}
