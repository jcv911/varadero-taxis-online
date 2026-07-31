import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { getSlotsForDate, isSlotAvailable, maxBookableISO, todayISO } from "@/lib/availability";
import { crearReserva, horariosOcupados } from "@/lib/reservas";
import { FLEET } from "@/lib/fleet";
import { disponibilidadModelo, listarModelos, type Modelo } from "@/lib/modelos";
import { descargarPdfReserva } from "@/lib/pdf";

const WHATSAPP_NUMBER = "5358117692";

type BookingValues = {
  nombre: string;
  fecha: string;
  hora: string;
  recogida: string;
  destino: string;
  pasajeros: string;
  maletas: string;
  modelo: string;
  telefono: string;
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
  maletas: "1",
  modelo: "Cualquiera",
  telefono: "",
  notas: "",
};

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-widest text-secondary";

function buildResumen(d: BookingValues, codigo: string) {
  return [
    "Nueva reserva de taxi en Varadero",
    `Numero de reserva: ${codigo}`,
    `Nombre: ${d.nombre}`,
    `Fecha: ${d.fecha}`,
    `Hora: ${d.hora}`,
    `Recogida: ${d.recogida}`,
    `Destino: ${d.destino}`,
    `Pasajeros: ${d.pasajeros}`,
    `Maletas: ${d.maletas}`,
    `Modelo preferido: ${d.modelo}`,
    d.telefono ? `Telefono: ${d.telefono}` : null,
    d.notas ? `Notas: ${d.notas}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export function BookingForm() {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [enviando, setEnviando] = useState(false);
  const [confirmacion, setConfirmacion] = useState<{ codigo: string; d: BookingValues } | null>(
    null,
  );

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

  // Modelos de autos gestionados desde el admin (BD). Si aun no cargan
  // (ej. migracion no aplicada), se usa FLEET estatico como respaldo.
  const { data: modelos = [], isLoading: cargandoModelos } = useQuery({
    queryKey: ["modelos"],
    queryFn: () => listarModelos(),
  });

  // Disponibilidad por modelo para la fecha elegida (cupos por dia).
  const { data: disponibilidad = [] } = useQuery({
    queryKey: ["disponibilidad-modelo", values.fecha],
    queryFn: () => disponibilidadModelo(values.fecha),
    enabled: !!values.fecha,
  });

  const modelosActivos = useMemo(
    () => (modelos.length > 0 ? modelos.filter((m) => m.activo) : []),
    [modelos],
  );

  // El modelo elegido alcanzo su cupo diario.
  const sinDisponibilidadDia = useMemo(() => {
    if (!values.fecha || values.modelo === "Cualquiera") return false;
    const disp = disponibilidad.find((d) => d.modelo === values.modelo);
    return disp ? disp.reservadas >= disp.unidades_dia : false;
  }, [disponibilidad, values.fecha, values.modelo]);

  // Mapa nombre -> capacidades/precio, desde la BD (con respaldo FLEET).
  const infoModelo = useMemo(() => {
    const mapa: Record<string, { pax: number; maletas: number; precio: number | null }> = {};
    for (const m of modelos) {
      mapa[m.nombre] = { pax: m.pasajeros, maletas: m.maletas, precio: m.precio };
    }
    for (const [nombre, info] of Object.entries(FLEET)) {
      if (!mapa[nombre]) mapa[nombre] = { pax: info.pax, maletas: info.maletas, precio: info.precio };
    }
    return mapa;
  }, [modelos]);

  const nombresModelos = useMemo(
    () =>
      modelosActivos.length > 0
        ? ["Cualquiera", ...modelosActivos.map((m) => m.nombre)]
        : ["Cualquiera", ...Object.keys(FLEET).filter((n) => n !== "Cualquiera")],
    [modelosActivos],
  );

  const slots = useMemo(() => getSlotsForDate(values.fecha, horasOcupadas), [values.fecha, horasOcupadas]);
  const availableSlots = useMemo(() => slots.filter((s) => s.available), [slots]);

  // Aviso no bloqueante: maletas superan la capacidad del modelo elegido.
  const modeloInfo = infoModelo[values.modelo];
  const avisoMaletas =
    values.modelo !== "Cualquiera" && Number(values.maletas) > (modeloInfo?.maletas ?? 0);

  // Error en vivo: los pasajeros superan la capacidad del modelo elegido.
  // Ademas de bloquearse al enviar (superRefine en el schema), se muestra al escribir.
  const errorPasajeros =
    values.modelo !== "Cualquiera" && Number(values.pasajeros) > (modeloInfo?.pax ?? 4)
      ? `Este modelo admite maximo ${modeloInfo?.pax} pasajeros`
      : null;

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
          maletas: z.coerce
            .number()
            .int({ message: "Numero de maletas invalido" })
            .min(0, { message: "Minimo 0 maletas" })
            .max(20, { message: "Maximo 20 maletas" }),
          modelo: z.enum(nombresModelos as [string, ...string[]]),
          telefono: z
            .string()
            .trim()
            .optional()
            .refine((v) => !v || v.replace(/\D/g, "").length >= 6, {
              message: "Telefono invalido (minimo 6 digitos)",
            }),
          notas: z.string().trim().max(400, { message: "Maximo 400 caracteres" }).optional(),
        })
        .refine((data) => isSlotAvailable(data.fecha, data.hora, horasOcupadas), {
          path: ["hora"],
          message: "Ese horario ya no esta disponible, elige otro",
        })
        // Sin disponibilidad del modelo para esa fecha (cupo diario).
        .refine(() => !sinDisponibilidadDia, {
          path: ["modelo"],
          message: "Este modelo no tiene disponibilidad ese dia",
        })
        // Los pasajeros no pueden superar la capacidad del modelo elegido (bloquea).
        .superRefine((data, ctx) => {
          if (data.modelo === "Cualquiera") return;
          const paxMax = infoModelo[data.modelo]?.pax ?? 4;
          if (data.pasajeros > paxMax) {
            ctx.addIssue({
              code: "custom",
              path: ["pasajeros"],
              message: `Este modelo admite maximo ${paxMax} pasajeros`,
            });
          }
        }),
    [horasOcupadas, infoModelo, nombresModelos, sinDisponibilidadDia],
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
        telefono: d.telefono,
      });
      nuevoCodigo = reserva.codigo;
      // Guardamos los valores crudos (ya validados) para el resumen de confirmacion.
      setConfirmacion({ codigo: nuevoCodigo, d: values });
    } catch {
      setEnviando(false);
      toast.error("No pudimos registrar la reserva, intenta de nuevo");
      return;
    }
    setEnviando(false);

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildResumen(values, nuevoCodigo))}`,
      "_blank",
      "noopener,noreferrer",
    );
    toast.success(`Reserva ${nuevoCodigo} registrada`);
  };

  const copiarCodigo = async () => {
    if (!confirmacion) return;
    try {
      await navigator.clipboard.writeText(confirmacion.codigo);
      toast.success("Codigo copiado");
    } catch {
      toast.error("No se pudo copiar el codigo");
    }
  };

  if (confirmacion) {
    const { codigo, d } = confirmacion;
    return (
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-secondary">
          Tu numero de reserva
        </p>
        <div className="mt-3 flex items-center justify-center gap-3">
          <span className="font-display text-4xl tracking-widest sm:text-5xl">{codigo}</span>
          <button
            type="button"
            onClick={copiarCodigo}
            title="Copiar codigo"
            className="rounded-full border border-border bg-muted px-4 py-2 text-xs font-semibold transition hover:border-ring"
          >
            Copiar
          </button>
        </div>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Guarda este numero: con el puedes consultar el estado de tu traslado en cualquier momento.
        </p>

        <dl className="mx-auto mt-8 grid max-w-lg gap-x-6 gap-y-3 rounded-2xl border border-border bg-muted p-5 text-left sm:grid-cols-2">
          <Dato label="Recogida" value={d.recogida} />
          <Dato label="Destino" value={d.destino} />
          <Dato label="Fecha" value={d.fecha} />
          <Dato label="Hora" value={d.hora} />
          <Dato label="Modelo" value={d.modelo} />
          <Dato label="Pasajeros" value={String(d.pasajeros)} />
          <Dato label="Maletas" value={String(d.maletas)} />
          {d.telefono && <Dato label="Telefono" value={d.telefono} />}
          {d.notas && <Dato label="Notas" value={d.notas} />}
        </dl>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/seguimiento"
            search={{ codigo }}
            className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
          >
            Ver estado de la reserva
          </Link>
          <button
            type="button"
            onClick={() =>
              descargarPdfReserva({
                codigo,
                nombre: d.nombre,
                fecha: d.fecha,
                hora: d.hora,
                recogida: d.recogida,
                destino: d.destino,
                pasajeros: Number(d.pasajeros),
                modelo: d.modelo,
                notas: d.notas || null,
                telefono: d.telefono || null,
                estado: "pendiente",
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              })
            }
            className="rounded-full border border-border bg-muted px-7 py-3 font-semibold"
          >
            Descargar PDF
          </button>
          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildResumen(d, codigo))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-border bg-muted px-7 py-3 font-semibold"
          >
            Enviar por WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              setConfirmacion(null);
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
        {errorPasajeros && <p className="mt-1 text-xs text-destructive">{errorPasajeros}</p>}
        {errors.pasajeros && <p className="mt-1 text-xs text-destructive">{errors.pasajeros}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="maletas">
          Maletas
        </label>
        <input
          id="maletas"
          type="number"
          min={0}
          max={20}
          className={fieldClass}
          value={values.maletas}
          onChange={(e) => update("maletas", e.target.value)}
        />
        {avisoMaletas && (
          <p className="mt-1 text-xs font-semibold text-amber-600">
            Este modelo admite maximo {modeloInfo?.maletas} maletas
          </p>
        )}
        {errors.maletas && <p className="mt-1 text-xs text-destructive">{errors.maletas}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="telefono">
          Telefono (opcional)
        </label>
        <input
          id="telefono"
          type="tel"
          maxLength={20}
          placeholder="+53 5 811 7692"
          className={fieldClass}
          value={values.telefono}
          onChange={(e) => update("telefono", e.target.value)}
        />
        {errors.telefono && <p className="mt-1 text-xs text-destructive">{errors.telefono}</p>}
      </div>

      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="modelo">
          Modelo preferido
        </label>
        <select
          id="modelo"
          className={fieldClass}
          disabled={cargandoModelos}
          value={values.modelo}
          onChange={(e) => update("modelo", e.target.value)}
        >
          {nombresModelos.map((nombre) => (
            <option key={nombre} value={nombre}>
              {nombre}
            </option>
          ))}
        </select>
        {modeloInfo && values.modelo !== "Cualquiera" && (
          <p className="mt-1 text-xs text-muted-foreground">
            Capacidad: {modeloInfo.pax} pasajeros · {modeloInfo.maletas} maletas
            {modeloInfo.precio != null ? ` · desde ${modeloInfo.precio} USD` : ""}
          </p>
        )}
        {sinDisponibilidadDia && (
          <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
            Este modelo no tiene disponibilidad para ese dia. Elige otro modelo o escribenos
            por{" "}
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline"
            >
              WhatsApp
            </a>{" "}
            para buscar una alternativa.
          </p>
        )}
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

function Dato({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-widest text-secondary">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  );
}
