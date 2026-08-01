import { createFileRoute, Link } from "@tanstack/react-router";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLang } from "@/lib/i18n";

const SCHEMA = {
  "@context": "https://schema.org",
  "@type": "TaxiService",
  name: "Taxi Aeropuerto Varadero",
  description: "Taxi privado desde el aeropuerto Juan Gualberto Gomez (VRA)",
  telephone: "+5358117692",
  areaServed: "Varadero, Matanzas, Cuba",
  provider: { "@type": "LocalBusiness", name: "Taxi Varadero Cuba" },
};

function aeroLangStorage(): "es" | "en" {
  if (typeof window === "undefined") return "es";
  return window.localStorage.getItem("vt_lang") === "en" ? "en" : "es";
}

export const Route = createFileRoute("/aeropuerto")({
  head: () => {
    const es = aeroLangStorage() === "es";
    const TITLE = es
      ? "Taxi desde el Aeropuerto Varadero (VRA) | Taxi Varadero Cuba"
      : "Taxi from Varadero Airport (VRA) | Taxi Varadero Cuba";
    const DESCRIPTION = es
      ? "Taxi privado desde el Aeropuerto Internacional Juan Gualberto Gomez (VRA) a tu hotel en Varadero. Mercedes-Benz con aire acondicionado, precio cerrado y chofer esperandote."
      : "Private taxi from Juan Gualberto Gomez International Airport (VRA) to your hotel in Varadero. Mercedes-Benz with air conditioning, fixed price and a driver waiting for you.";
    return {
      meta: [
        { title: TITLE },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: TITLE },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:type", content: "website" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(SCHEMA),
        },
      ],
    };
  },
  component: Aeropuerto,
});

const tarifas = [
  { ruta: "Aeropuerto VRA → Varadero (hoteles)", tiempo: "25 min", precio: "desde 25 USD" },
  { ruta: "Aeropuerto VRA → La Habana", tiempo: "2 h 15 min", precio: "desde 110 USD" },
  { ruta: "Aeropuerto VRA → Matanzas", tiempo: "45 min", precio: "desde 45 USD" },
  { ruta: "Aeropuerto VRA → Cardenas", tiempo: "20 min", precio: "desde 20 USD" },
];

function Aeropuerto() {
  const { t } = useLang();
  return (
    <main className="bg-background text-foreground">
      <header className="border-b border-border">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link to="/" className="font-display text-2xl tracking-widest">
            TAXI<span className="text-primary">VARADERO</span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <Link
              to="/"
              className="rounded-full border border-border px-5 py-2 text-sm font-semibold"
            >
              {t("nav.inicio")}
            </Link>
            <a
              href="https://wa.me/5358117692"
              target="_blank"
              rel="noopener noreferrer"
              className="sun-gradient rounded-full px-5 py-2 text-sm font-semibold text-primary-foreground shadow-lift"
            >
              WhatsApp
            </a>
          </div>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-14">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-primary">
          {t("aero.tagline")}
        </p>
        <h1 className="mt-2 text-4xl leading-tight sm:text-6xl">
          {t("aero.title")}
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          {t("aero.subtitle")}
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-lift">
            <h2 className="text-2xl">{t("aero.c1.title")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("aero.c1.text")}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 shadow-lift">
            <h2 className="text-2xl">{t("aero.c2.title")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("aero.c2.text")}
            </p>
          </div>
        </div>

        <h2 className="mt-10 text-3xl sm:text-4xl">{t("aero.tarifas.title")}</h2>
        <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-card">
          {tarifas.map((t, i) => (
            <div
              key={t.ruta}
              className={`flex flex-wrap items-center justify-between gap-3 px-6 py-5 ${
                i % 2 ? "bg-muted" : ""
              }`}
            >
              <div>
                <p className="font-semibold">{t.ruta}</p>
                <p className="text-xs uppercase tracking-widest text-muted-foreground">
                  {t.tiempo}
                </p>
              </div>
              <span className="font-display text-2xl text-secondary">{t.precio}</span>
            </div>
          ))}
        </div>

        <div className="sun-gradient mt-10 rounded-3xl p-8 shadow-lift sm:p-12">
          <h2 className="text-3xl text-primary-foreground sm:text-4xl">
            {t("aero.cta.title")}
          </h2>
          <p className="mt-3 max-w-xl text-primary-foreground/80">
            {t("aero.cta.subtitle")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/"
              hash="reservar"
              className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground"
            >
              {t("aero.reservar")}
            </Link>
            <a
              href="https://wa.me/5358117692"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-primary-foreground/40 px-7 py-3 font-semibold text-primary-foreground"
            >
              {t("aero.whatsapp")}
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        <p>Taxi Varadero - Autopista Sur, Varadero, Matanzas, Cuba</p>
      </footer>
    </main>
  );
}
