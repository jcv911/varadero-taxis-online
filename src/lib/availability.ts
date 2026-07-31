/**
 * Disponibilidad horaria del servicio de taxis.
 * Reglas locales: franja de servicio 05:00 - 23:30 en tramos de 30 min,
 * bloqueo de horarios ya pasados para el dia de hoy y reserva con al menos 60 min
 * de antelacion. Las horas que ya alcanzaron su capacidad en la BD se reciben
 * como lista de "HH:MM" (via horarios_ocupados) y se marcan como ocupadas.
 */

const START_MINUTES = 5 * 60; // 05:00
const END_MINUTES = 23 * 60 + 30; // 23:30
const STEP = 30;
const MIN_LEAD_MINUTES = 60;

export type Slot = { value: string; label: string; available: boolean };

function toLabel(minutes: number) {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function localDateISO(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return localDateISO(new Date());
}

export function maxBookableISO(daysAhead = 90) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return localDateISO(d);
}

/** Devuelve todos los tramos del dia indicado con su estado de disponibilidad. */
export function getSlotsForDate(
  dateISO: string,
  horasOcupadas: string[] = [],
  now: Date = new Date(),
): Slot[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return [];

  const isToday = dateISO === localDateISO(now);
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const ocupadas = new Set(horasOcupadas);
  const slots: Slot[] = [];

  for (let m = START_MINUTES; m <= END_MINUTES; m += STEP) {
    const value = toLabel(m);
    const booked = ocupadas.has(value);
    const tooSoon = isToday && m < minutesNow + MIN_LEAD_MINUTES;
    slots.push({ value, label: value, available: !booked && !tooSoon });
  }

  return slots;
}

export function isSlotAvailable(dateISO: string, time: string, horasOcupadas: string[] = []) {
  return getSlotsForDate(dateISO, horasOcupadas).some((s) => s.value === time && s.available);
}
