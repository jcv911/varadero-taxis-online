import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import heroTaxi from "@/assets/hero-taxi.jpg";
import c200 from "@/assets/c200.jpg";
import b180 from "@/assets/b180.jpg";
import gla180 from "@/assets/gla180.jpg";
import { BookingForm } from "@/components/BookingForm";
import { listarModelos, type Modelo } from "@/lib/modelos";

// Imagen por nombre de modelo (los que vienen con la app). Un modelo sin imagen
// asociada muestra un placeholder generico.
const IMAGENES: Record<string, string> = {
  "Mercedes-Benz C200": c200,
  "Mercedes-Benz B180": b180,
  "Mercedes-Benz GLA180": gla180,
};

const TITLE = "Taxi Varadero Cuba | Mercedes-Benz privados | Aeropuerto y traslados";
const DESCRIPTION =
  "Taxi Varadero Cuba: traslados desde el aeropuerto Juan Gualberto Gomez y tours privados en Varadero con Mercedes-Benz C200, B180 y GLA180. Taxi privado en Cuba, precio cerrado y chofer local.";

const SCHEMA = {
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "TaxiService"],
  name: "Taxi Varadero Cuba",
  description: DESCRIPTION,
  telephone: "+5358117692",
  url: "https://varadero-taxis-online.lovable.app",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Varadero",
    addressRegion: "Matanzas",
    addressCountry: "CU",
  },
  areaServed: "Varadero, Matanzas, Cuba",
  openingHours: "Mo-Su 00:00-24:00",
  priceRange: "$$",
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "es_ES" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(SCHEMA),
      },
    ],
  }),
  component: Index,
});

const routes = [
  { from: "Aeropuerto VRA", to: "Hotel en Varadero", time: "25 min", price: "25 USD" },
  { from: "Varadero", to: "La Habana", time: "2 h 15 min", price: "110 USD" },
  { from: "Varadero", to: "Matanzas / Cuevas de Bellamar", time: "45 min", price: "45 USD" },
  { from: "Varadero", to: "Cardenas", time: "20 min", price: "20 USD" },
  { from: "Varadero", to: "Playa Larga / Cienaga", time: "2 h", price: "120 USD" },
  { from: "City tour", to: "Varadero completo", time: "3 h", price: "60 USD" },
];

const perks = [
  {
    t: "Aire acondicionado real",
    d: "Flota Mercedes-Benz 2015-2018 con climatizacion que aguanta el calor del Caribe.",
  },
  {
    t: "Precio cerrado",
    d: "Tarifa acordada antes de subir. Sin taximetro sorpresa ni desvios.",
  },
  {
    t: "Chofer local",
    d: "Conductores de Varadero y Cardenas, con espanol, ingles e italiano basico.",
  },
  {
    t: "Puntualidad de vuelo",
    d: "Seguimos tu vuelo y esperamos hasta 60 minutos sin coste extra.",
  },
];

const stats: Array<[string, string]> = [
  ["24/7", "Servicio continuo"],
  ["3", "Modelos Mercedes"],
  ["2015-18", "Anos de flota"],
  ["+9k", "Traslados al ano"],
];

function Index() {
  const { data: modelos = [] } = useQuery({
    queryKey: ["modelos"],
    queryFn: () => listarModelos(),
  });
  const flota = modelos.filter((m) => m.activo);

  return (
    <main className="bg-background text-foreground">
      <header className="absolute inset-x-0 top-0 z-20">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <span className="font-display text-2xl tracking-widest text-ink-foreground">
            TAXI<span className="text-primary">VARADERO</span>
          </span>
          <div className="flex items-center gap-3">
          <Link
            to="/seguimiento"
            className="rounded-full border border-ink-foreground/40 px-5 py-2 text-sm font-semibold text-ink-foreground backdrop-blur-sm"
          >
            Seguimiento
          </Link>
          <a
            href="#reservar"
            className="sun-gradient rounded-full px-5 py-2 text-sm font-semibold text-primary-foreground shadow-lift"
          >
            Reservar
          </a>
          </div>
        </nav>
      </header>
      <section className="relative min-h-[92vh] overflow-hidden">
        <img
          src={heroTaxi}
          alt="Taxi Mercedes-Benz C200 amarillo con techo blanco frente al mar de Varadero, Cuba"
          width={1920}
          height={1088}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="hero-overlay absolute inset-0" />
        <div className="relative mx-auto flex min-h-[92vh] max-w-6xl flex-col justify-end px-5 pb-16 pt-32">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.35em] text-primary sm:text-sm">
            Varadero / Matanzas / Cuba
          </p>
          <h1 className="max-w-3xl text-5xl leading-[0.95] text-ink-foreground sm:text-7xl md:text-8xl">
            Taxi privado en Varadero, Cuba: Mercedes-Benz amarillos con techo blanco
          </h1>
          <p className="mt-5 max-w-xl text-base text-ink-foreground/85 sm:text-lg">
            Traslados, excursiones y renta por horas en una flota Mercedes-Benz C200, B180 y
            GLA180 de 2015 a 2018. Precio cerrado, aire acondicionado y chofer que conoce cada
            calle de la peninsula.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#reservar"
              className="sun-gradient rounded-full px-7 py-3 font-semibold text-primary-foreground shadow-lift"
            >
              Pedir un taxi ahora
            </a>
            <a
              href="#flota"
              className="rounded-full border border-ink-foreground/40 px-7 py-3 font-semibold text-ink-foreground backdrop-blur-sm"
            >
              Ver la flota
            </a>
          </div>
          <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-ink-foreground/20 pt-6 sm:grid-cols-4">
            {stats.map(([k, v]) => (
              <div key={v}>
                <dt className="font-display text-3xl text-primary">{k}</dt>
                <dd className="text-xs uppercase tracking-widest text-ink-foreground/70">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section id="flota" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-4xl sm:text-5xl">Nuestra flota de taxis Mercedes-Benz en Varadero</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Todos los autos llevan la librea del taxi cubano: carroceria amarilla y techo blanco.
          Revision mecanica mensual y limpieza entre cada servicio.
        </p>
        {flota.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-border bg-muted p-5 text-sm">
            Pronto actualizamos nuestra flota.
          </p>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {flota.map((car) => (
              <article
                key={car.id}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-lift"
              >
                {car.imagen_url ? (
                  <img
                    src={car.imagen_url}
                    alt={`${car.nombre} - taxi privado Mercedes-Benz amarillo con techo blanco en Varadero, Cuba`}
                    loading="lazy"
                    className="h-52 w-full object-cover"
                  />
                ) : IMAGENES[car.nombre] ? (
                  <img
                    src={IMAGENES[car.nombre]}
                    alt={`${car.nombre} - taxi privado Mercedes-Benz amarillo con techo blanco en Varadero, Cuba`}
                    loading="lazy"
                    width={1200}
                    height={912}
                    className="h-52 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-52 w-full items-center justify-center bg-muted">
                    <span className="font-display text-3xl text-muted-foreground">{car.nombre}</span>
                  </div>
                )}
                <div className="p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
                    {car.anios || "Flota Mercedes"}
                  </p>
                  <h3 className="mt-2 text-2xl">{car.nombre}</h3>
                  <p className="mt-1 text-sm font-semibold text-muted-foreground">
                    {car.pasajeros} pasajeros / {car.maletas} maletas
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {car.descripcion || "Traslados y excursiones por la peninsula."}
                  </p>
                  <p className="mt-5 font-display text-2xl text-secondary">
                    {car.precio != null ? `desde ${car.precio} USD` : "Consultar precio"}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-4xl sm:text-5xl">Por que elegir nuestro taxi privado en Varadero</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {perks.map((p, i) => (
              <div key={p.t} className="border-t border-ink-foreground/20 pt-5">
                <span className="font-display text-3xl text-primary">0{i + 1}</span>
                <h3 className="mt-2 text-xl">{p.t}</h3>
                <p className="mt-2 text-sm text-ink-foreground/70">{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-4xl sm:text-5xl">Rutas y tarifas de traslados en Varadero</h2>
        <p className="mt-3 text-muted-foreground">
          Precios orientativos por auto (no por persona), ida sencilla.
        </p>
        <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
          {routes.map((r, i) => (
            <div
              key={r.to}
              className={`flex flex-wrap items-center justify-between gap-3 px-6 py-5 ${
                i % 2 ? "bg-muted" : ""
              }`}
            >
              <div>
                <p className="text-base font-semibold">
                  {r.from} <span className="text-accent">-&gt;</span> {r.to}
                </p>
                <p className="text-xs uppercase tracking-widest text-muted-foreground">{r.time}</p>
              </div>
              <span className="font-display text-2xl text-secondary">{r.price}</span>
            </div>
          ))}
        </div>
      </section>
      <section id="reservar" className="mx-auto max-w-6xl px-5 pb-24">
        <div className="sun-gradient rounded-3xl p-8 shadow-lift sm:p-12">
          <h2 className="text-4xl text-primary-foreground sm:text-5xl">
            Reserva tu Mercedes en 2 minutos
          </h2>
          <p className="mt-3 max-w-xl text-primary-foreground/80">
            Completa el formulario y recibes al instante tu numero de reserva (VRD-XXXXXX) para
            seguir el estado del viaje desde la web. Ademas te abrimos WhatsApp con el resumen.
          </p>
          <div className="mt-8 rounded-2xl bg-card p-6 shadow-lift sm:p-8">
            <BookingForm />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="https://wa.me/5358117692"
              className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
            >
              WhatsApp +53 5 811 7692
            </a>
            <a
              href="mailto:reservas@taxivaradero.cu"
              className="rounded-full border border-primary-foreground/40 px-7 py-3 font-semibold text-primary-foreground"
            >
              reservas@taxivaradero.cu
            </a>
          </div>
        </div>
      </section>
      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        <p>
          (c) {new Date().getFullYear()} Taxi Varadero - Autopista Sur, Varadero, Matanzas, Cuba
        </p>
        <div className="mt-3 flex justify-center gap-4 text-xs uppercase tracking-widest text-muted-foreground/60">
          <Link to="/aeropuerto" className="transition hover:text-foreground">
            Taxi Aeropuerto Varadero
          </Link>
          <Link to="/seguimiento" className="transition hover:text-foreground">
            Seguimiento
          </Link>
          <Link to="/admin" className="transition hover:text-foreground">
            Acceso admin
          </Link>
        </div>
      </footer>
    </main>
  );
}
