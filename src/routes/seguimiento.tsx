import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { consultarReserva, estadoInfo, normalizarCodigo, PASOS, type Reserva } from "@/lib/reservas";
import { descargarPdfReserva } from "@/lib/pdf";

const TITLE = "Seguimiento de reserva | Taxi Varadero Mercedes-Benz";
const DESCRIPTION =
  "Consulta el estado de tu traslado en Varadero con tu numero de reserva: pendiente, confirmada, chofer en camino o viaje completado.";

type Search = { codigo?: string };

export const Route = createFileRoute("/seguimiento")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    codigo: typeof search.codigo === "string" ? search.codigo : undefined,
  }),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Seguimiento,
});

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm uppercase tracking-widest text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";

function Seguimiento() {
  const { codigo } = Route.useSearch();
  const navigate = useNavigate({ from: "/seguimiento" });
  const [input, setInput] = useState(codigo ?? "");
  const [reserva, setReserva] = useState<Reserva | null>(null);
  const [estado, setEstado] = useState<"idle" | "loading" | "notfound" | "error" | "ok">("idle");

  useEffect(() => {
    if (!codigo) {
      setReserva(null);
      setEstado("idle");
      return;
    }
    let cancelado = false;
    setEstado("loading");
    consultarReserva(codigo)
      .then((data) => {
        if (cancelado) return;
        setReserva(data);
        setEstado(data ? "ok" : "notfound");
      })
      .catch(() => {
        if (!cancelado) setEstado("error");
      });
    return () => {
      cancelado = true;
    };
  }, [codigo]);

  const buscar = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const limpio = normalizarCodigo(input);
    if (limpio.length < 4) return;
    navigate({ search: { codigo: limpio } });
  };

  const info = reserva ? estadoInfo(reserva.estado) : null;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <nav className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
          <Link to="/" className="font-display text-2xl tracking-widest">
            TAXI<span className="text-primary">VARADERO</span>
          </Link>
          <Link
            to="/"
            hash="reservar"
            className="sun-gradient rounded-full px-5 py-2 text-sm font-semibold text-primary-foreground shadow-lift"
          >
            Nueva reserva
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-14">
        <h1 className="text-4xl sm:text-5xl">Seguimiento de tu reserva</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Escribe el numero que recibiste al reservar (formato VRD-XXXXXX) y verifica en que
          estado esta tu traslado.
        </p>

        <form onSubmit={buscar} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <input
            aria-label="Numero de reserva"
            className={fieldClass}
            placeholder="VRD-XXXXXX"
            maxLength={12}
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
          />
          <button
            type="submit"
            className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground transition hover:opacity-90"
          >
            Consultar
          </button>
        </form>

        {estado === "loading" && (
          <p className="mt-8 text-sm text-muted-foreground">Buscando tu reserva...</p>
        )}
        {estado === "notfound" && (
          <p className="mt-8 rounded-2xl border border-border bg-muted p-5 text-sm">
            No encontramos ninguna reserva con ese numero. Revisa que este completo, incluido el
            prefijo VRD-.
          </p>
        )}
        {estado === "error" && (
          <p className="mt-8 rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
            Hubo un problema al consultar. Intenta de nuevo en unos segundos.
          </p>
        )}

        {estado === "ok" && reserva && info && (
          <article className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-lift sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-secondary">
                  Numero de reserva
                </p>
                <p className="font-display text-3xl tracking-widest">{reserva.codigo}</p>
              </div>
              <span className={`rounded-full px-4 py-2 text-sm font-semibold ${info.clase}`}>
                {info.label}
              </span>
            </div>

            <p className="mt-4 text-sm text-muted-foreground">{info.descripcion}</p>

            {reserva.estado !== "cancelada" && (
              <ol className="mt-6 grid gap-3 sm:grid-cols-4">
                {PASOS.map((paso, i) => {
                  const activo = info.paso >= i + 1;
                  return (
                    <li key={paso} className="rounded-2xl border border-border p-3">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                          activo ? "bg-ink text-ink-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <p className="mt-2 text-sm font-semibold">{estadoInfo(paso).label}</p>
                    </li>
                  );
                })}
              </ol>
            )}

            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              <Dato label="Pasajero" value={reserva.nombre} />
              <Dato label="Fecha y hora" value={`${reserva.fecha} - ${reserva.hora}`} />
              <Dato label="Recogida" value={reserva.recogida} />
              <Dato label="Destino" value={reserva.destino} />
              <Dato label="Pasajeros" value={String(reserva.pasajeros)} />
              <Dato label="Modelo" value={reserva.modelo} />
              {reserva.notas && <Dato label="Notas" value={reserva.notas} />}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => descargarPdfReserva(reserva)}
                className="rounded-full border border-border bg-muted px-7 py-3 font-semibold text-foreground transition hover:border-ring"
              >
                Descargar PDF de la reserva
              </button>
              <a
                href={`https://wa.me/5358117692?text=${encodeURIComponent(
                  `Hola, consulto por mi reserva ${reserva.codigo}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
              >
                Escribir por WhatsApp
              </a>
            </div>
          </article>
        )}
      </section>
    </main>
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
