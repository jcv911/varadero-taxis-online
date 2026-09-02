import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "es" | "en";

type Dict = Record<string, string>;

const ES: Dict = {
  // SEO
  "seo.home.title": "Taxi Varadero Cuba | Mercedes-Benz privados | Aeropuerto y traslados",
  "seo.home.description":
    "Taxi Varadero Cuba: traslados desde el aeropuerto Juan Gualberto Gomez y tours privados en Varadero con Mercedes-Benz C200, B180 y GLA180. Taxi privado en Cuba, precio cerrado y chofer local.",
  // Global / nav
  "nav.seguimiento": "Seguimiento",
  "nav.reservar": "Reservar",
  "nav.inicio": "Inicio",
  "nav.aeropuerto": "Taxi Aeropuerto Varadero",
  // Hero
  "hero.tagline": "Varadero / Matanzas / Cuba",
  "hero.title": "Taxi privado en Varadero, Cuba: Mercedes-Benz amarillos con techo blanco",
  "hero.subtitle":
    "Traslados, excursiones y renta por horas en una flota Mercedes-Benz C200, B180 y GLA180 de 2015 a 2018. Precio cerrado, aire acondicionado y chofer que conoce cada calle de la peninsula.",
  "hero.cta.pedir": "Pedir un taxi ahora",
  "hero.cta.flota": "Ver la flota",
  // Stats
  "stats.servicio": "Servicio continuo",
  "stats.modelos": "Modelos Mercedes",
  "stats.flota": "Anos de flota",
  "stats.traslados": "Traslados al ano",
  // Flota
  "flota.title": "Nuestra flota de taxis Mercedes-Benz en Varadero",
  "flota.subtitle":
    "Todos los autos llevan la librea del taxi cubano: carroceria amarilla y techo blanco. Revision mecanica mensual y limpieza entre cada servicio.",
  "flota.vacio": "Pronto actualizamos nuestra flota.",
  "flota.pasajeros": "pasajeros",
  "flota.maletas": "maletas",
  "flota.desde": "desde {precio} USD",
  "flota.consultar": "Consultar precio",
  "flota.traslados": "Traslados y excursiones por la peninsula.",
  "flota.flotaMercedes": "Flota Mercedes",
  // Perks
  "perks.title": "Por que elegir nuestro taxi privado en Varadero",
  "perks.1.t": "Aire acondicionado real",
  "perks.1.d": "Flota Mercedes-Benz 2015-2018 con climatizacion que aguanta el calor del Caribe.",
  "perks.2.t": "Precio cerrado",
  "perks.2.d": "Tarifa acordada antes de subir. Sin taximetro sorpresa ni desvios.",
  "perks.3.t": "Chofer local",
  "perks.3.d": "Conductores de Varadero y Cardenas, con espanol, ingles e italiano basico.",
  "perks.4.t": "Puntualidad de vuelo",
  "perks.4.d": "Seguimos tu vuelo y esperamos hasta 60 minutos sin coste extra.",
  // Rutas
  "rutas.title": "Rutas y tarifas de traslados en Varadero",
  "rutas.subtitle": "Precios orientativos por auto (no por persona), ida sencilla.",
  // Reservar
  "reservar.title": "Reserva tu Mercedes en 2 minutos",
  "reservar.subtitle":
    "Completa el formulario y recibes al instante tu numero de reserva (VRD-XXXXXX) para seguir el estado del viaje desde la web. Ademas te abrimos WhatsApp con el resumen.",
  // Footer
  "footer.copyright": "Taxi Varadero - Autopista Sur, Varadero, Matanzas, Cuba",
  // Formulario
  "form.nombre": "Nombre",
  "form.nombre.ph": "Tu nombre y apellidos",
  "form.fecha": "Fecha",
  "form.hora": "Hora disponible",
  "form.hora.ph": "Elige un horario",
  "form.hora.fechaPrimero": "Selecciona primero la fecha",
  "form.hora.consultando": "Consultando horarios...",
  "form.hora.libres": "Horarios libres",
  "form.hora.sinLibres": "Sin horarios libres ese dia, prueba otra fecha",
  "form.hora.contador": "{libres} horarios libres de {total}",
  "form.recogida": "Punto de recogida",
  "form.recogida.ph": "Aeropuerto VRA, Hotel Melia...",
  "form.destino": "Destino",
  "form.destino.ph": "Varadero centro, La Habana...",
  "form.pasajeros": "Pasajeros",
  "form.maletas": "Maletas",
  "form.modelo": "Modelo preferido",
  "form.telefono": "Telefono (opcional)",
  "form.notas": "Notas (opcional)",
  "form.notas.ph": "Numero de vuelo, sillita para nino, equipaje extra...",
  "form.capacidad": "Capacidad: {pax} pasajeros · {maletas} maletas · desde {precio} USD",
  "form.avisoMaletas": "Este modelo admite maximo {max} maletas",
  "form.errorPasajeros": "Este modelo admite maximo {max} pasajeros",
  "form.sinDispDia":
    "Este modelo no tiene disponibilidad para ese dia. Elige otro modelo o escribenos por WhatsApp para buscar una alternativa.",
  "form.submit": "Reservar y enviar por WhatsApp",
  "form.submit.registrando": "Registrando reserva...",
  "form.error.generico": "No pudimos registrar la reserva, intenta de nuevo",
  "form.error.revisa": "Revisa los datos de la reserva",
  // Confirmacion
  "conf.titulo": "Tu numero de reserva",
  "conf.copiar": "Copiar",
  "conf.copiado": "Codigo copiado",
  "conf.guardar":
    "Guarda este numero: con el puedes consultar el estado de tu traslado en cualquier momento.",
  "conf.verEstado": "Ver estado de la reserva",
  "conf.descargarPDF": "Descargar PDF",
  "conf.whatsapp": "Enviar por WhatsApp",
  "conf.otra": "Hacer otra reserva",
  "conf.registrada": "Reserva {codigo} registrada",
  // Seguimiento
  "seg.title": "Seguimiento de tu reserva",
  "seg.subtitle":
    "Escribe el numero que recibiste al reservar (formato VRD-XXXXXX) y verifica en que estado esta tu traslado.",
  "seg.ph": "VRD-XXXXXX",
  "seg.consultar": "Consultar",
  "seg.buscando": "Buscando tu reserva...",
  "seg.noEncontrada":
    "No encontramos ninguna reserva con ese numero. Revisa que este completo, incluido el prefijo VRD-.",
  "seg.error": "Hubo un problema al consultar. Intenta de nuevo en unos segundos.",
  "seg.numero": "Numero de reserva",
  "seg.dato.pasajero": "Pasajero",
  "seg.dato.fechaHora": "Fecha y hora",
  "seg.dato.recogida": "Recogida",
  "seg.dato.destino": "Destino",
  "seg.dato.pasajeros": "Pasajeros",
  "seg.dato.modelo": "Modelo",
  "seg.dato.notas": "Notas",
  "seg.whatsapp": "Escribir por WhatsApp",
  "seg.descargarPDF": "Descargar PDF de la reserva",
  "seg.nueva": "Nueva reserva",
  "estado.pendiente": "Pendiente",
  "estado.confirmada": "Confirmada",
  "estado.en_camino": "En camino",
  "estado.completada": "Completada",
  "estado.cancelada": "Cancelada",
  // Aeropuerto
  "aero.tagline": "Aeropuerto Juan Gualberto Gomez (VRA)",
  "aero.title": "Taxi desde el aeropuerto de Varadero a tu hotel",
  "aero.subtitle":
    "Te esperamos a la salida de llegadas con tu nombre en un cartel y te llevamos a tu hotel en Varadero o a donde necesites. Flota Mercedes-Benz con aire acondicionado, precio cerrado y seguimiento de tu vuelo: si se retrasa, te esperamos sin coste extra hasta 60 minutos.",
  "aero.c1.title": "Traslados desde el aeropuerto Varadero",
  "aero.c1.text":
    "Recogida en la terminal del Aeropuerto Internacional Juan Gualberto Gomez, a 20 minutos de la peninsula de Varadero. Viajas en un Mercedes-Benz privado, sin paradas, con chofer local que habla espanol e ingles.",
  "aero.c2.title": "Taxi privado en Cuba",
  "aero.c2.text":
    "A diferencia del taxi estatal, reservas tu coche con antelacion y el precio queda cerrado antes de subir. Ideal para llegar tranquilo tras el vuelo.",
  "aero.tarifas.title": "Tarifas desde el aeropuerto",
  "aero.cta.title": "Reserva tu taxi al aeropuerto Varadero",
  "aero.cta.subtitle":
    "Cuentanos tu vuelo y te confirmamos al instante. Precio cerrado, sin sorpresas.",
  "aero.reservar": "Reservar ahora",
  "aero.whatsapp": "WhatsApp +53 5 811 7692",
};

const EN: Dict = {
  // SEO
  "seo.home.title": "Taxi Varadero Cuba | Private Mercedes-Benz | Airport & transfers",
  "seo.home.description":
    "Taxi Varadero Cuba: transfers from Juan Gualberto Gomez airport and private tours in Varadero with Mercedes-Benz C200, B180 and GLA180. Private taxi in Cuba, fixed price and local driver.",
  // Global / nav
  "nav.seguimiento": "Track booking",
  "nav.reservar": "Book now",
  "nav.inicio": "Home",
  "nav.aeropuerto": "Varadero Airport Taxi",
  // Hero
  "hero.tagline": "Varadero / Matanzas / Cuba",
  "hero.title": "Private taxi in Varadero, Cuba: yellow Mercedes-Benz with white roof",
  "hero.subtitle":
    "Transfers, tours and hourly rental in a Mercedes-Benz C200, B180 and GLA180 fleet from 2015 to 2018. Fixed price, air conditioning and a driver who knows every street of the peninsula.",
  "hero.cta.pedir": "Book a taxi now",
  "hero.cta.flota": "See the fleet",
  // Stats
  "stats.servicio": "24/7 service",
  "stats.modelos": "Mercedes models",
  "stats.flota": "Fleet years",
  "stats.traslados": "Transfers per year",
  // Flota
  "flota.title": "Our Mercedes-Benz taxi fleet in Varadero",
  "flota.subtitle":
    "All cars wear the Cuban taxi livery: yellow body and white roof. Monthly mechanical check and cleaning between each service.",
  "flota.vacio": "We will update our fleet soon.",
  "flota.pasajeros": "passengers",
  "flota.maletas": "suitcases",
  "flota.desde": "from {precio} USD",
  "flota.consultar": "Check price",
  "flota.traslados": "Transfers and tours around the peninsula.",
  "flota.flotaMercedes": "Mercedes fleet",
  // Perks
  "perks.title": "Why choose our private taxi in Varadero",
  "perks.1.t": "Real air conditioning",
  "perks.1.d":
    "Mercedes-Benz 2015-2018 fleet with climate control that handles the Caribbean heat.",
  "perks.2.t": "Fixed price",
  "perks.2.d": "Agreed fare before you get in. No meter surprises or detours.",
  "perks.3.t": "Local driver",
  "perks.3.d": "Drivers from Varadero and Cardenas, with basic Spanish, English and Italian.",
  "perks.4.t": "Flight punctuality",
  "perks.4.d": "We track your flight and wait up to 60 minutes at no extra cost.",
  // Rutas
  "rutas.title": "Routes and fares for Varadero transfers",
  "rutas.subtitle": "Indicative prices per car (not per person), one way.",
  // Reservar
  "reservar.title": "Book your Mercedes in 2 minutes",
  "reservar.subtitle":
    "Fill in the form and instantly get your booking number (VRD-XXXXXX) to track your trip status from the web. We also open WhatsApp with the summary.",
  // Footer
  "footer.copyright": "Taxi Varadero - Autopista Sur, Varadero, Matanzas, Cuba",
  // Formulario
  "form.nombre": "Name",
  "form.nombre.ph": "Your full name",
  "form.fecha": "Date",
  "form.hora": "Available time",
  "form.hora.ph": "Choose a time",
  "form.hora.fechaPrimero": "Select a date first",
  "form.hora.consultando": "Checking availability...",
  "form.hora.libres": "Available times",
  "form.hora.sinLibres": "No times available that day, try another date",
  "form.hora.contador": "{libres} times available out of {total}",
  "form.recogida": "Pick-up point",
  "form.recogida.ph": "VRA Airport, Hotel Melia...",
  "form.destino": "Destination",
  "form.destino.ph": "Varadero center, Havana...",
  "form.pasajeros": "Passengers",
  "form.maletas": "Suitcases",
  "form.modelo": "Preferred model",
  "form.telefono": "Phone (optional)",
  "form.notas": "Notes (optional)",
  "form.notas.ph": "Flight number, child seat, extra luggage...",
  "form.capacidad": "Capacity: {pax} passengers · {maletas} suitcases · from {precio} USD",
  "form.avisoMaletas": "This model holds up to {max} suitcases",
  "form.errorPasajeros": "This model holds up to {max} passengers",
  "form.sinDispDia":
    "This model is not available that day. Choose another model or message us on WhatsApp for an alternative.",
  "form.submit": "Book and send via WhatsApp",
  "form.submit.registrando": "Registering booking...",
  "form.error.generico": "We could not register the booking, try again",
  "form.error.revisa": "Check the booking details",
  // Confirmacion
  "conf.titulo": "Your booking number",
  "conf.copiar": "Copy",
  "conf.copiado": "Code copied",
  "conf.guardar": "Save this number: you can check the status of your transfer anytime.",
  "conf.verEstado": "See booking status",
  "conf.descargarPDF": "Download PDF",
  "conf.whatsapp": "Send via WhatsApp",
  "conf.otra": "Make another booking",
  "conf.registrada": "Booking {codigo} registered",
  // Seguimiento
  "seg.title": "Track your booking",
  "seg.subtitle":
    "Enter the number you received when booking (format VRD-XXXXXX) to check your transfer status.",
  "seg.ph": "VRD-XXXXXX",
  "seg.consultar": "Check",
  "seg.buscando": "Searching your booking...",
  "seg.noEncontrada":
    "We could not find a booking with that number. Check that it is complete, including the VRD- prefix.",
  "seg.error": "There was a problem checking. Try again in a few seconds.",
  "seg.numero": "Booking number",
  "seg.dato.pasajero": "Passenger",
  "seg.dato.fechaHora": "Date and time",
  "seg.dato.recogida": "Pick-up",
  "seg.dato.destino": "Destination",
  "seg.dato.pasajeros": "Passengers",
  "seg.dato.modelo": "Model",
  "seg.dato.notas": "Notes",
  "seg.whatsapp": "Message on WhatsApp",
  "seg.descargarPDF": "Download booking PDF",
  "seg.nueva": "New booking",
  "estado.pendiente": "Pending",
  "estado.confirmada": "Confirmed",
  "estado.en_camino": "On the way",
  "estado.completada": "Completed",
  "estado.cancelada": "Cancelled",
  // Aeropuerto
  "aero.tagline": "Juan Gualberto Gomez Airport (VRA)",
  "aero.title": "Taxi from Varadero airport to your hotel",
  "aero.subtitle":
    "We wait for you at arrivals with your name on a sign and take you to your hotel in Varadero or wherever you need. Mercedes-Benz fleet with air conditioning, fixed price and flight tracking: if delayed, we wait at no extra cost up to 60 minutes.",
  "aero.c1.title": "Transfers from Varadero airport",
  "aero.c1.text":
    "Pick-up at the Juan Gualberto Gomez International Airport terminal, 20 minutes from the Varadero peninsula. You ride in a private Mercedes-Benz, no stops, with a local driver who speaks Spanish and English.",
  "aero.c2.title": "Private taxi in Cuba",
  "aero.c2.text":
    "Unlike the state taxi, you book your car in advance and the price is fixed before you get in. Ideal to arrive relaxed after your flight.",
  "aero.tarifas.title": "Fares from the airport",
  "aero.cta.title": "Book your Varadero airport taxi",
  "aero.cta.subtitle": "Tell us your flight and we confirm instantly. Fixed price, no surprises.",
  "aero.reservar": "Book now",
  "aero.whatsapp": "WhatsApp +53 5 811 7692",
};

const DICTS: Record<Language, Dict> = { es: ES, en: EN };

type LangContextValue = {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LangContext = createContext<LangContextValue | null>(null);

const STORAGE_KEY = "vt_lang";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window === "undefined") return "es";
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "en" || saved === "es" ? saved : "es";
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignorar */
    }
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Language) => setLangState(l), []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let text = DICTS[lang][key] ?? DICTS.es[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        }
      }
      return text;
    },
    [lang],
  );

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang debe usarse dentro de LanguageProvider");
  return ctx;
}
