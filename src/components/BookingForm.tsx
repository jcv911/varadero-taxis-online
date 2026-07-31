import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { getSlotsForDate, isSlotAvailable, maxBookableISO, todayISO } from "@/lib/availability";
import { crearReserva, horariosOcupados } from "@/lib/reservas";

const WHATSAPP_NUMBER = "5358117692";

type BookingValues = {
  nombre: string;
  fecha: string;
  hora: string;
  recogida: string;
  destino: string;
  pasajeros: string;
  modelo: string;
  notas: string;
};
type FieldName = keyof BookingValues;

const initialValues = {
  nombre: "",
  fecha: "",
  hora: "",
  recogida: "",
  destino: "",
  pasajeros: "2",
  modelo: "Cualquiera",
  notas: "",
};

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-widest text-secondary";

export function BookingForm() {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState<string | null>(null);

  const update = (field: keyof typeof initialValues, value: string) => {
    setValues((prev) => ({
      ...prev,
      [field]: value,
      // Al cambiar de dia la hora elegida deja de ser valida.
      ...(field === "fecha" ? { hora: "" } : null),
    }));
    setErrors((prev) => ({ ...prev, [field]: undefined, ...(field === "fecha" ? { hora: undefined } : null) }));
  };

  // Horas que ya alcanzaron su capacidad en la BD para la fecha elegida.
  const { data: horasOcupadas = [], isFetching: consultandoHoras } = useQuery({
    queryKey: ["horarios-ocupados", values.fecha],
    queryFn: () => horariosOcupados(values.fecha),
    enabled: !!values.fecha,
  });

  const slots = useMemo(() => getSlotsForDate(values.fecha, horasOcupadas), [values.fecha, horasOcupadas]);
  const availableSlots = useMemo(() => slots.filter((s) => s.available), [slots]);

  // El schema se construye con las horas ocupadas actuales para validar en firme
  // al enviar (defensa contra una reserva concurrente entre render y submit).
  const bookingSchema = useMemo(
    () =>
      z
        .object({
          nombre: z
            .string()
            .trim()
            .min(2, { message: "Escribe tu nombre (minimo 2 caracteres)" })
            .max(80, { message: "El nombre debe tener menos de 80 caracteres" }),
          fecha: z
            .string()
            .trim()
            .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Selecciona una fecha valida" }),
          hora: z
            .string()
            .trim()
            .regex(/^\d{2}:\d{2}$/, { message: "Selecciona una hora valida" }),
          recogida: z
            .string()
            .trim()
            .min(3, { message: "Indica el punto de recogida" })
            .max(120, { message: "Maximo 120 caracteres" }),
          destino: z
            .string()
            .trim()
            .min(3, { message: "Indica el destino" })
            .max(120, { message: "Maximo 120 caracteres" }),
          pasajeros: z.coerce
            .number()
            .int({ message: "Numero de pasajeros invalido" })
            .min(1, { message: "Minimo 1 pasajero" })
            .max(4, { message: "Maximo 4 pasajeros por auto" }),
          modelo: z.enum([
            "Cualquiera",
            "Mercedes-Benz C200",
            "Mercedes-Benz B180",
            "Mercedes-Benz GLA180",
          ]),
          notas: z.string().trim().max(400, { message: "Maximo 400 caracteres" }).optional(),
        })
        .refine((data) => isSlotAvailable(data.fecha, data.hora, horasOcupadas), {
          path: ["hora"],
          message: "Ese horario ya no esta disponible, elige otro",
        }),
    [horasOcupadas],
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (enviando) return;
    const parsed = bookingSchema.safeParse(values);

    if (!parsed.success) {
      const nextErrors: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as FieldName;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      toast.error("Revisa los datos de la reserva");
      return;
    }

    const d = parsed.data;
    setEnviando(true);

    let nuevoCodigo: string;
    try {
      const reserva = await crearReserva({
        nombre: d.nombre,
        fecha: d.fecha,
        hora: d.hora,
        recogida: d.recogida,
        destino: d.destino,
        pasajeros: d.pasajeros,
        modelo: d.modelo,
        notas: d.notas,
      });
      nuevoCodigo = reserva.codigo;
      setCodigo(nuevoCodigo);
    } catch {
      setEnviando(false);
      toast.error("No pudimos registrar la reserva, intenta de nuevo");
      return;
    }
    setEnviando(false);

    const resumen = [
      "Nueva reserva de taxi en Varadero",
      `Numero de reserva: ${nuevoCodigo}`,
      `Nombre: ${d.nombre}`,
      `Fecha: ${d.fecha}`,
      `Hora: ${d.hora}`,
      `Recogida: ${d.recogida}`,
      `Destino: ${d.destino}`,
      `Pasajeros: ${d.pasajeros}`,
      `Modelo preferido: ${d.modelo}`,
      d.notas ? `Notas: ${d.notas}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(resumen)}`,
      "_blank",
      "noopener,noreferrer",
    );
    toast.success(`Reserva ${nuevoCodigo} registrada`);
  };

  if (codigo) {
    return (
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-secondary">
          Tu numero de reserva
        </p>
        <p className="mt-2 font-display text-4xl tracking-widest sm:text-5xl">{codigo}</p>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Guarda este numero: con el puedes consultar el estado de tu traslado en cualquier
          momento. Tambien te abrimos WhatsApp con el resumen para confirmar mas rapido.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/seguimiento"
            search={{ codigo }}
            className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
          >
            Ver estado de la reserva
          </Link>
          <button
            type="button"
            onClick={() => {
              setCodigo(null);
              setValues(initialValues);
            }}
            className="rounded-full border border-border px-7 py-3 font-semibold"
          >
            Hacer otra reserva
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="nombre">
          Nombre
        </label>
        <input
          id="nombre"
          className={fieldClass}
          maxLength={80}
          placeholder="Tu nombre y apellidos"
          value={values.nombre}
          onChange={(e) => update("nombre", e.target.value)}
        />
        {errors.nombre && <p className="mt-1 text-xs text-destructive">{errors.nombre}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="fecha">
          Fecha
        </label>
        <input
          id="fecha"
          type="date"
          min={todayISO()}
          max={maxBookableISO()}
          className={fieldClass}
          value={values.fecha}
          onChange={(e) => update("fecha", e.target.value)}
        />
        {errors.fecha && <p className="mt-1 text-xs text-destructive">{errors.fecha}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="hora">
          Hora disponible
        </label>
        <select
          id="hora"
          className={fieldClass}
          disabled={availableSlots.length === 0 || consultandoHoras}
          value={values.hora}
          onChange={(e) => update("hora", e.target.value)}
        >
          <option value="">
            {consultandoHoras
              ? "Consultando horarios..."
              : values.fecha
                ? "Elige un horario"
                : "Selecciona primero la fecha"}
          </option>
          {availableSlots.map((slot) => (
            <option key={slot.value} value={slot.value}>
              {slot.label}
            </option>
          ))}
        </select>
        {values.fecha && !consultandoHoras && (
          <p className="mt-1 text-xs text-muted-foreground">
            {availableSlots.length > 0
              ? `${availableSlots.length} horarios libres de ${slots.length}`
              : "Sin horarios libres ese dia, prueba otra fecha"}
          </p>
        )}
        {errors.hora && <p className="mt-1 text-xs text-destructive">{errors.hora}</p>}
      </div>

      {values.fecha && !consultandoHoras && availableSlots.length > 0 && (
        <div className="sm:col-span-2">
          <p className={labelClass}>Horarios libres</p>
          <div className="flex flex-wrap gap-2">
            {availableSlots.map((slot) => (
              <button
                key={slot.value}
                type="button"
                onClick={() => update("hora", slot.value)}
                aria-pressed={values.hora === slot.value}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  values.hora === slot.value
                    ? "border-transparent bg-ink text-ink-foreground"
                    : "border-border bg-muted text-foreground hover:border-ring"
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="recogida">
          Punto de recogida
        </label>
        <input
          id="recogida"
          className={fieldClass}
          maxLength={120}
          placeholder="Aeropuerto VRA, Hotel Melia..."
          value={values.recogida}
          onChange={(e) => update("recogida", e.target.value)}
        />
        {errors.recogida && <p className="mt-1 text-xs text-destructive">{errors.recogida}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="destino">
          Destino
        </label>
        <input
          id="destino"
          className={fieldClass}
          maxLength={120}
          placeholder="Varadero centro, La Habana..."
          value={values.destino}
          onChange={(e) => update("destino", e.target.value)}
        />
        {errors.destino && <p className="mt-1 text-xs text-destructive">{errors.destino}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="pasajeros">
          Pasajeros
        </label>
        <input
          id="pasajeros"
          type="number"
          min={1}
          max={4}
          className={fieldClass}
          value={values.pasajeros}
          onChange={(e) => update("pasajeros", e.target.value)}
        />
        {errors.pasajeros && <p className="mt-1 text-xs text-destructive">{errors.pasajeros}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="modelo">
          Modelo preferido
        </label>
        <select
          id="modelo"
          className={fieldClass}
          value={values.modelo}
          onChange={(e) => update("modelo", e.target.value)}
        >
          <option>Cualquiera</option>
          <option>Mercedes-Benz C200</option>
          <option>Mercedes-Benz B180</option>
          <option>Mercedes-Benz GLA180</option>
        </select>
        {errors.modelo && <p className="mt-1 text-xs text-destructive">{errors.modelo}</p>}
      </div>

      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="notas">
          Notas (opcional)
        </label>
        <textarea
          id="notas"
          rows={3}
          maxLength={400}
          className={fieldClass}
          placeholder="Numero de vuelo, sillita para nino, equipaje extra..."
          value={values.notas}
          onChange={(e) => update("notas", e.target.value)}
        />
        {errors.notas && <p className="mt-1 text-xs text-destructive">{errors.notas}</p>}
      </div>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={enviando}
          className="w-full rounded-full bg-ink px-7 py-3.5 font-semibold text-ink-foreground transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
        >
          {enviando ? "Registrando reserva..." : "Reservar y enviar por WhatsApp"}
        </button>
      </div>
    </form>
  );
}
