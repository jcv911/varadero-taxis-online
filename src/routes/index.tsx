import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import heroTaxi from "@/assets/hero-taxi.jpg";
import c200 from "@/assets/c200.jpg";
import b180 from "@/assets/b180.jpg";
import gla180 from "@/assets/gla180.jpg";
import { BookingForm } from "@/components/BookingForm";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { listarModelos, type Modelo } from "@/lib/modelos";
import { useLang } from "@/lib/i18n";
import { WHATSAPP_URL, RESERVAS_EMAIL } from "@/lib/constants";

// Imagen por nombre de modelo (los que vienen con la app). Un modelo sin imagen
// asociada muestra un placeholder generico.
const IMAGENES: Record<string, string> = {
  "Mercedes-Benz C200": c200,
  "Mercedes-Benz B180": b180,
  "Mercedes-Benz GLA180": gla180,
};

const SCHEMA = {
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "TaxiService"],
  name: "Taxi Varadero Cuba",
  description: "Taxi Varadero Cuba - traslados y tours privados en Varadero",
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

// Lee el idioma guardado para el SEO (en head no se puede usar el hook).
function langDelStorage(): "es" | "en" {
  if (typeof window === "undefined") return "es";
  return window.localStorage.getItem("vt_lang") === "en" ? "en" : "es";
}

export const Route = createFileRoute("/")({
  head: () => {
    const es = langDelStorage() === "es";
    const TITLE = es
      ? "Taxi Varadero Cuba | Mercedes-Benz privados | Aeropuerto y traslados"
      : "Taxi Varadero Cuba | Private Mercedes-Benz | Airport & transfers";
    const DESCRIPTION = es
      ? "Taxi Varadero Cuba: traslados desde el aeropuerto Juan Gualberto Gomez y tours privados en Varadero con Mercedes-Benz C200, B180 y GLA180. Taxi privado en Cuba, precio cerrado y chofer local."
      : "Taxi Varadero Cuba: transfers from Juan Gualberto Gomez airport and private tours in Varadero with Mercedes-Benz C200, B180 and GLA180. Private taxi in Cuba, fixed price and local driver.";
    return {
      meta: [
        { title: TITLE },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: TITLE },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: es ? "es_ES" : "en_US" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(SCHEMA),
        },
      ],
    };
  },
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
  { t: "perks.1.t", d: "perks.1.d" },
  { t: "perks.2.t", d: "perks.2.d" },
  { t: "perks.3.t", d: "perks.3.d" },
  { t: "perks.4.t", d: "perks.4.d" },
];

const stats: Array<[string, string]> = [
  ["24/7", "stats.servicio"],
  ["3", "stats.modelos"],
  ["2015-18", "stats.flota"],
  ["+9k", "stats.traslados"],
];

function Index() {
  const { t } = useLang();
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
            <LanguageSwitcher />
            <Link
              to="/seguimiento"
              className="rounded-full border border-ink-foreground/40 px-5 py-2 text-sm font-semibold text-ink-foreground backdrop-blur-sm"
            >
              {t("nav.seguimiento")}
            </Link>
            <a
              href="#reservar"
              className="sun-gradient rounded-full px-5 py-2 text-sm font-semibold text-primary-foreground shadow-lift"
            >
              {t("nav.reservar")}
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
            {t("hero.tagline")}
          </p>
          <h1 className="max-w-3xl text-5xl leading-[0.95] text-ink-foreground sm:text-7xl md:text-8xl">
            {t("hero.title")}
          </h1>
          <p className="mt-5 max-w-xl text-base text-ink-foreground/85 sm:text-lg">
            {t("hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#reservar"
              className="sun-gradient rounded-full px-7 py-3 font-semibold text-primary-foreground shadow-lift"
            >
              {t("hero.cta.pedir")}
            </a>
            <a
              href="#flota"
              className="rounded-full border border-ink-foreground/40 px-7 py-3 font-semibold text-ink-foreground backdrop-blur-sm"
            >
              {t("hero.cta.flota")}
            </a>
          </div>
          <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-ink-foreground/20 pt-6 sm:grid-cols-4">
            {stats.map(([k, v]) => (
              <div key={v}>
                <dt className="font-display text-3xl text-primary">{k}</dt>
                <dd className="text-xs uppercase tracking-widest text-ink-foreground/70">{t(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section id="flota" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-4xl sm:text-5xl">{t("flota.title")}</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{t("flota.subtitle")}</p>
        {flota.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-border bg-muted p-5 text-sm">
            {t("flota.vacio")}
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
                    <span className="font-display text-3xl text-muted-foreground">
                      {car.nombre}
                    </span>
                  </div>
                )}
                <div className="p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
                    {car.anios || t("flota.flotaMercedes")}
                  </p>
                  <h3 className="mt-2 text-2xl">{car.nombre}</h3>
                  <p className="mt-1 text-sm font-semibold text-muted-foreground">
                    {car.pasajeros} {t("flota.pasajeros")} / {car.maletas} {t("flota.maletas")}
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {car.descripcion || t("flota.traslados")}
                  </p>
                  <p className="mt-5 font-display text-2xl text-secondary">
                    {car.precio != null
                      ? t("flota.desde", { precio: car.precio })
                      : t("flota.consultar")}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-4xl sm:text-5xl">{t("perks.title")}</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {perks.map((p, i) => (
              <div key={p.t} className="border-t border-ink-foreground/20 pt-5">
                <span className="font-display text-3xl text-primary">0{i + 1}</span>
                <h3 className="mt-2 text-xl">{t(p.t)}</h3>
                <p className="mt-2 text-sm text-ink-foreground/70">{t(p.d)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-4xl sm:text-5xl">{t("rutas.title")}</h2>
        <p className="mt-3 text-muted-foreground">{t("rutas.subtitle")}</p>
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
          <h2 className="text-4xl text-primary-foreground sm:text-5xl">{t("reservar.title")}</h2>
          <p className="mt-3 max-w-xl text-primary-foreground/80">{t("reservar.subtitle")}</p>
          <div className="mt-8 rounded-2xl bg-card p-6 shadow-lift sm:p-8">
            <BookingForm />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={WHATSAPP_URL}
              className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
            >
              WhatsApp +53 5 811 7692
            </a>
            <a
              href={`mailto:${RESERVAS_EMAIL}`}
              className="rounded-full border border-primary-foreground/40 px-7 py-3 font-semibold text-primary-foreground"
            >
              reservas@taxivaradero.cu
            </a>
          </div>
        </div>
      </section>
      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        <p>
          (c) {new Date().getFullYear()} {t("footer.copyright")}
        </p>
        <div className="mt-3 flex justify-center gap-4 text-xs uppercase tracking-widest text-muted-foreground/60">
          <Link to="/aeropuerto" className="transition hover:text-foreground">
            {t("nav.aeropuerto")}
          </Link>
          <Link to="/seguimiento" className="transition hover:text-foreground">
            {t("nav.seguimiento")}
          </Link>
        </div>
      </footer>
    </main>
  );
}
