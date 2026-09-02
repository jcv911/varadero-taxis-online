import { useLang, type Language } from "@/lib/i18n";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();

  const opciones: Array<{ id: Language; label: string }> = [
    { id: "es", label: "ES" },
    { id: "en", label: "EN" },
  ];

  return (
    <div
      className={`flex items-center gap-1 ${className}`}
      role="group"
      aria-label="Idioma / Language"
    >
      {opciones.map((o) => {
        const activo = lang === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => setLang(o.id)}
            aria-pressed={activo}
            className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
              activo
                ? "bg-ink text-ink-foreground"
                : "text-ink-foreground/70 hover:text-ink-foreground"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
