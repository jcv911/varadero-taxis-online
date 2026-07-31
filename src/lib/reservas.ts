import { supabase } from "@/integrations/supabase/client";

export type EstadoReserva =
  | "pendiente"
  | "confirmada"
  | "en_camino"
  | "completada"
  | "cancelada";

export type Reserva = {
  codigo: string;
  nombre: string;
  fecha: string;
  hora: string;
  recogida: string;
  destino: string;
  pasajeros: number;
  modelo: string;
  notas: string | null;
  telefono: string | null;
  estado: string;
  created_at: string;
  updated_at: string;
};

export const ESTADOS: Record<
  EstadoReserva,
  { label: string; descripcion: string; clase: string; paso: number }
> = {
  pendiente: {
    label: "Pendiente",
    descripcion: "Recibimos tu solicitud y estamos asignando el auto.",
    clase: "bg-muted text-foreground",
    paso: 1,
  },
  confirmada: {
    label: "Confirmada",
    descripcion: "Tu Mercedes esta reservado para la fecha y hora indicadas.",
    clase: "bg-primary text-primary-foreground",
    paso: 2,
  },
  en_camino: {
    label: "En camino",
    descripcion: "El chofer va rumbo al punto de recogida.",
    clase: "bg-secondary text-secondary-foreground",
    paso: 3,
  },
  completada: {
    label: "Completada",
    descripcion: "Viaje finalizado. Gracias por viajar con nosotros.",
    clase: "bg-ink text-ink-foreground",
    paso: 4,
  },
  cancelada: {
    label: "Cancelada",
    descripcion: "Esta reserva fue cancelada. Puedes crear una nueva cuando quieras.",
    clase: "bg-destructive text-destructive-foreground",
    paso: 0,
  },
};

export const PASOS: EstadoReserva[] = ["pendiente", "confirmada", "en_camino", "completada"];

export function estadoInfo(estado: string) {
  return ESTADOS[(estado as EstadoReserva) in ESTADOS ? (estado as EstadoReserva) : "pendiente"];
}

export function normalizarCodigo(codigo: string) {
  return codigo.trim().toUpperCase();
}

export async function crearReserva(input: {
  nombre: string;
  fecha: string;
  hora: string;
  recogida: string;
  destino: string;
  pasajeros: number;
  modelo: string;
  notas?: string;
  telefono?: string;
}) {
  const { data, error } = await supabase.rpc("crear_reserva", {
    p_nombre: input.nombre,
    p_fecha: input.fecha,
    p_hora: input.hora,
    p_recogida: input.recogida,
    p_destino: input.destino,
    p_pasajeros: input.pasajeros,
    p_modelo: input.modelo,
    p_notas: input.notas || undefined,
    p_telefono: input.telefono || undefined,
  });

  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.codigo) throw new Error("No se pudo generar el numero de reserva");
  return row as { codigo: string; estado: string; created_at: string };
}

export async function consultarReserva(codigo: string): Promise<Reserva | null> {
  const { data, error } = await supabase.rpc("consultar_reserva", {
    p_codigo: normalizarCodigo(codigo),
  });

  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return (row as Reserva) ?? null;
}

/** Horas (HH:MM) del día que ya alcanzaron su capacidad en la BD. */
export async function horariosOcupados(fecha: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("horarios_ocupados", { p_fecha: fecha });
  if (error) throw new Error(error.message);
  return (data as Array<{ hora: string }>).map((r) => r.hora);
}

/**
 * Lista todas las reservas validando el PIN de admin.
 * Devuelve la lista completa; lanza un Error si el PIN es incorrecto.
 */
export async function listarReservas(pin: string): Promise<Reserva[]> {
  const { data, error } = await supabase.rpc("listar_reservas", { p_pin: pin });
  if (error) throw new Error(error.message);
  return (data as Reserva[]) ?? [];
}

/** Cambia el estado de una reserva validando el PIN de admin. */
export async function actualizarEstado(pin: string, codigo: string, estado: string) {
  const { data, error } = await supabase.rpc("actualizar_estado", {
    p_pin: pin,
    p_codigo: normalizarCodigo(codigo),
    p_estado: estado,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("No se encontro la reserva");
  return row as { codigo: string; estado: string; updated_at: string };
}

/** Edita los datos de una reserva validando el PIN de admin (revalida disponibilidad). */
export async function editarReserva(
  pin: string,
  codigo: string,
  input: {
    nombre: string;
    fecha: string;
    hora: string;
    recogida: string;
    destino: string;
    pasajeros: number;
    modelo: string;
    notas?: string;
    telefono?: string;
  },
): Promise<Reserva> {
  const { data, error } = await supabase.rpc("editar_reserva", {
    p_pin: pin,
    p_codigo: normalizarCodigo(codigo),
    p_nombre: input.nombre,
    p_fecha: input.fecha,
    p_hora: input.hora,
    p_recogida: input.recogida,
    p_destino: input.destino,
    p_pasajeros: input.pasajeros,
    p_modelo: input.modelo,
    p_notas: input.notas || undefined,
    p_telefono: input.telefono || undefined,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("No se encontro la reserva");
  return row as Reserva;
}

/** Elimina fisicamente una reserva validando el PIN de admin. */
export async function eliminarReserva(pin: string, codigo: string): Promise<void> {
  const { data, error } = await supabase.rpc("eliminar_reserva", {
    p_pin: pin,
    p_codigo: normalizarCodigo(codigo),
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("No se encontro la reserva");
}
