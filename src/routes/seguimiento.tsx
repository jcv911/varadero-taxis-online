import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  consultarReserva,
  estadoInfo,
  normalizarCodigo,
  PASOS,
  type Reserva,
} from "@/lib/reservas";
import { descargarPdfReserva } from "@/lib/pdf";
import { useLang } from "@/lib/i18n";
import { todayISO } from "@/lib/availability";
import { WHATSAPP_URL } from "@/lib/constants";

type Search = { codigo?: string };

function segLangStorage(): "es" | "en" {
  if (typeof window === "undefined") return "es";
  return window.localStorage.getItem("vt_lang") === "en" ? "en" : "es";
}

export const Route = createFileRoute("/seguimiento")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    codigo: typeof search.codigo === "string" ? search.codigo : undefined,
  }),
  head: () => {
    const es = segLangStorage() === "es";
    const TITLE = es
      ? "Seguimiento de reserva | Taxi Varadero Mercedes-Benz"
      : "Track your booking | Taxi Varadero Mercedes-Benz";
    const DESCRIPTION = es
      ? "Consulta el estado de tu traslado en Varadero con tu numero de reserva: pendiente, confirmada, chofer en camino o viaje completado."
      : "Check the status of your transfer in Varadero with your booking number: pending, confirmed, driver on the way or completed.";
    return {
      meta: [
        { title: TITLE },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: TITLE },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Seguimiento,
});

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm uppercase tracking-widest text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";

function Seguimiento() {
  const { t, lang } = useLang();
  const es = lang === "es";
  const hoy = todayISO();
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
            {t("seg.nueva")}
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-14">
        <h1 className="text-4xl sm:text-5xl">{t("seg.title")}</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">{t("seg.subtitle")}</p>

        <form onSubmit={buscar} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <input
            aria-label={t("seg.ph")}
            className={fieldClass}
            placeholder={t("seg.ph")}
            maxLength={12}
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
          />
          <button
            type="submit"
            className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground transition hover:opacity-90"
          >
            {t("seg.consultar")}
          </button>
        </form>

        {estado === "loading" && (
          <p className="mt-8 text-sm text-muted-foreground">{t("seg.buscando")}</p>
        )}
        {estado === "notfound" && (
          <p className="mt-8 rounded-2xl border border-border bg-muted p-5 text-sm">
            {t("seg.noEncontrada")}
          </p>
        )}
        {estado === "error" && (
          <p className="mt-8 rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
            {t("seg.error")}
          </p>
        )}

        {estado === "ok" && reserva && info && (
          <article className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-lift sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-secondary">
                  {t("seg.numero")}
                </p>
                <p className="font-display text-3xl tracking-widest">{reserva.codigo}</p>
              </div>
              <span className={`rounded-full px-4 py-2 text-sm font-semibold ${info.clase}`}>
                {t(`estado.${reserva.estado}`)}
              </span>
            </div>

            <p className="mt-4 text-sm text-muted-foreground">{info.descripcion}</p>

            {reserva.fecha === hoy &&
              reserva.estado !== "cancelada" &&
              reserva.estado !== "completada" && (
                <div className="mt-5 rounded-2xl border border-primary/40 bg-primary/5 p-4">
                  <p className="text-sm font-semibold">
                    {es
                      ? `Tu taxi te espera hoy a las ${reserva.hora}. Puedes confirmar por WhatsApp.`
                      : `Your taxi is waiting today at ${reserva.hora}. You can confirm on WhatsApp.`}
                  </p>
                  <a
                    href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                      es
                        ? `Hola, confirmo mi reserva ${reserva.codigo} de hoy a las ${reserva.hora}.`
                        : `Hi, I confirm my booking ${reserva.codigo} today at ${reserva.hora}.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block rounded-full bg-ink px-5 py-2 text-sm font-semibold text-ink-foreground"
                  >
                    {es ? "Confirmar por WhatsApp" : "Confirm on WhatsApp"}
                  </a>
                </div>
              )}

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
                      <p className="mt-2 text-sm font-semibold">{t(`estado.${paso}`)}</p>
                    </li>
                  );
                })}
              </ol>
            )}

            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              <Dato label={t("seg.dato.pasajero")} value={reserva.nombre} />
              <Dato label={t("seg.dato.fechaHora")} value={`${reserva.fecha} - ${reserva.hora}`} />
              <Dato label={t("seg.dato.recogida")} value={reserva.recogida} />
              <Dato label={t("seg.dato.destino")} value={reserva.destino} />
              <Dato label={t("seg.dato.pasajeros")} value={String(reserva.pasajeros)} />
              <Dato label={t("seg.dato.modelo")} value={reserva.modelo} />
              {reserva.notas && <Dato label={t("seg.dato.notas")} value={reserva.notas} />}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => descargarPdfReserva(reserva)}
                className="rounded-full border border-border bg-muted px-7 py-3 font-semibold text-foreground transition hover:border-ring"
              >
                {t("seg.descargarPDF")}
              </button>
              <a
                href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                  `Hola, consulto por mi reserva ${reserva.codigo}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
              >
                {t("seg.whatsapp")}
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
