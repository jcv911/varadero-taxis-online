// Genera un PDF de resumen del sistema de reservas (para presentar a un empresario).
// Uso: node scripts/generar-informe.js
import { jsPDF } from "jspdf";
import { writeFileSync } from "fs";

const doc = new jsPDF({ unit: "mm", format: "a4" });
const W = doc.internal.pageSize.getWidth(); // 210
const H = doc.internal.pageSize.getHeight(); // 297
const M = 18; // margen

// Colores de marca
const AMARILLO = [242, 185, 15];
const AMARILLO_SUAVE = [255, 244, 214];
const NEGRO = [24, 24, 27];
const GRIS = [95, 95, 100];

let y = 0;

function saltarPaginaSiFalta(necesario) {
  if (y + necesario > H - 20) {
    doc.addPage();
    y = M;
  }
}

function tituloSeccion(texto) {
  saltarPaginaSiFalta(24);
  y += 8;
  doc.setFillColor(...AMARILLO);
  doc.rect(M, y, 4, 8, "F");
  doc.setTextColor(...NEGRO);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(texto, M + 8, y + 6.5);
  y += 12;
}

function parrafo(texto, size = 10.5) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(size);
  doc.setTextColor(...GRIS);
  const lineas = doc.splitTextToSize(texto, W - M * 2);
  for (const l of lineas) {
    saltarPaginaSiFalta(6);
    doc.text(l, M, y);
    y += 5.5;
  }
  y += 2;
}

function viñeta(texto, negrita = false) {
  saltarPaginaSiFalta(8);
  doc.setFillColor(...AMARILLO);
  doc.circle(M + 1.5, y - 1.2, 1, "F");
  doc.setFont("helvetica", negrita ? "bold" : "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...(negrita ? NEGRO : GRIS));
  const lineas = doc.splitTextToSize(texto, W - M * 2 - 7);
  doc.text(lineas, M + 6, y);
  y += 5.5 * lineas.length + 1.5;
}

function bloqueResaltado(texto) {
  saltarPaginaSiFalta(20);
  y += 2;
  doc.setFillColor(...AMARILLO_SUAVE);
  const lineas = doc.splitTextToSize(texto, W - M * 2 - 12);
  const alto = 5.5 * lineas.length + 8;
  doc.roundedRect(M, y, W - M * 2, alto, 3, 3, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...NEGRO);
  doc.text(lineas, M + 6, y + 7);
  y += alto + 6;
}

// ============================ PORTADA ============================
doc.setFillColor(...AMARILLO);
doc.rect(0, 0, W, H, "F");
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(13);
doc.text("TAXI VARADERO CUBA", W / 2, 60, { align: "center" });
doc.setFontSize(8);
doc.setFont("helvetica", "normal");
doc.text("Mercedes-Benz privados con techo blanco", W / 2, 68, { align: "center" });

doc.setDrawColor(...NEGRO);
doc.setLineWidth(0.4);
doc.line(M, 78, W - M, 78);

doc.setFont("helvetica", "bold");
doc.setFontSize(30);
doc.text("SISTEMA DE RESERVAS", W / 2, 110, { align: "center" });
doc.setFontSize(16);
doc.text("En linea · Automatizado · Todo en uno", W / 2, 124, { align: "center" });

doc.setFontSize(11);
doc.setFont("helvetica", "normal");
doc.text("Resumen ejecutivo de funcionalidades y ventajas", W / 2, 150, { align: "center" });

doc.setFillColor(...NEGRO);
doc.roundedRect(W / 2 - 40, 175, 80, 12, 6, 6, "F");
doc.setTextColor(...AMARILLO);
doc.setFont("helvetica", "bold");
doc.setFontSize(11);
doc.text("PROYECTO VARADERO", W / 2, 183, { align: "center" });

doc.setTextColor(...NEGRO);
doc.setFontSize(9);
doc.setFont("helvetica", "normal");
doc.text("Documento confidencial - para inversion", W / 2, 270, { align: "center" });
doc.text("Taxi Varadero · Varadero, Matanzas, Cuba", W / 2, 276, { align: "center" });

// ============================ RESUMEN EJECUTIVO ============================
doc.addPage();
y = M;
tituloSeccion("1. Resumen ejecutivo");
parrafo(
  "Varadero Taxi Dreams es una plataforma web integral para gestionar un servicio de taxis privados Mercedes-Benz en Varadero, Cuba. Permite al cliente reservar un traslado en linea en 2 minutos, y al empresario controlar toda la operacion desde un panel privado: flota, disponibilidad, reservas y estado de cada viaje, sin depender de tecnicos para el dia a dia.",
);
bloqueResaltado(
  "Objetivo: convertir cada consulta de un cliente en una reserva confirmada con numero de referencia, seguimiento en tiempo real y comunicacion directa por WhatsApp, reduciendo llamadas y errores manuales.",
);

// ============================ FUNCIONALIDADES ============================
tituloSeccion("2. Funcionalidades del sistema");

tituloSeccion("2.1 Pagina web de venta (landing)");
viñeta("Diseno profesional con la identidad de la marca (amarillo/negro), tipografia propia y fotografia de la flota.", true);
viñeta("Hero con llamada a la accion clara: 'Pedir un taxi ahora'.");
viñeta("Seccion de flota dinamica: los autos (C200, B180, GLA180) se muestran con foto, capacidad, anios y precio desde.");
viñeta("Rutas y tarifas orientativas para que el cliente vea precios antes de reservar.");
viñeta("Preguntas frecuentes, confianza y datos de contacto (WhatsApp y email).");

tituloSeccion("2.2 Formulario de reserva inteligente");
viñeta("El cliente elige fecha, hora y modelo en 2 minutos.", true);
viñeta("Disponibilidad REAL: se marcan los horarios ocupados y se bloquea la sobreventa.");
viñeta("Cada modelo muestra su capacidad (pasajeros y maletas) y valida al instante si el cliente la supera.");
viñeta("Aviso amable si un modelo ya no tiene cupo ese dia, ofreciendo alternativas o contacto por WhatsApp.");
viñeta("Genera un numero de reserva unico (ej. VRD-A7K2PX) al confirmar.");

tituloSeccion("2.3 Confirmacion y seguimiento del cliente");
viñeta("Pantalla de confirmacion con el codigo en grande, boton para copiarlo y resumen completo.", true);
viñeta("Descarga de PDF de la reserva listo para presentar al chofer.");
viñeta("Apertura directa de WhatsApp con el resumen de la reserva.");
viñeta("Pagina de seguimiento: el cliente escribe su codigo y ve el estado del viaje (pendiente, confirmada, en camino, completada).");

tituloSeccion("2.4 Panel de administracion privado");
viñeta("Acceso protegido con PIN, ruta oculta y candado anti fuerza bruta.", true);
viñeta("Tablero con contadores: reservas de hoy, del mes y total.");
viñeta("Lista completa de reservas con buscador por codigo o nombre y filtros por estado.");
viñeta("Cambiar el estado de cada reserva con un clic (avanzar / cancelar).");
viñeta("Editar reservas (ajustes que pida el cliente: hora, ruta, telefono...).");
viñeta("Eliminar reservas de prueba o duplicadas.");
viñeta("Detalle expandible con todos los datos de cada reserva.");

tituloSeccion("2.5 Gestion de la flota (sin tocar codigo)");
viñeta("El empresario crea, edita y desactiva modelos desde el panel.", true);
viñeta("Cada modelo define: nombre, pasajeros, maletas, precio, anios, descripcion y unidades disponibles por dia.");
viñeta("Fotos de los autos: se cargan desde el panel (archivo local o URL).");
viñeta("Los cambios se reflejan al instante en la web y en el formulario.");

tituloSeccion("2.6 Comunicacion y marketing");
viñeta("WhatsApp integrado en todo el flujo (numero real configurable).", true);
viñeta("PDF de reserva descargable con los colores de la marca.");
viñeta("Optimizacion SEO: aparece en Google al buscar 'taxi varadero', 'traslado aeropuerto varadero', etc.");
viñeta("Pagina especifica para traslados desde el aeropuerto Juan Gualberto Gomez (VRA).");
viñeta("Esquema schema.org para que Google muestre el negocio con datos enriquecidos.");

// ============================ VENTAJAS ============================
doc.addPage();
y = M;
tituloSeccion("3. Ventajas para el empresario");

bloqueResaltado(
  "Autoservicio total: el negocio se gestiona desde el panel, sin depender de un programador para el dia a dia.",
);

viñeta("Reduce llamadas y errores: el cliente reserva solo y recibe confirmacion automatica.", true);
viñeta("Evita la sobreventa: el sistema controla horarios y unidades por dia de cada auto.");
viñeta("Mas reservas: web optimizada para Google y diseno que transmite confianza.");
viñeta("Seguimiento profesional: el cliente ve el estado de su viaje y eso genera seguridad.");
viñeta("Control operativo: contadores del dia, filtros y gestion de estados en un solo lugar.");
viñeta("Datos seguros en la nube: la informacion se guarda en Supabase y no se pierde.");
viñeta("Escalable: se pueden anadir mas autos, modelos y rutas sin tocar codigo.");
viñeta("Portable: el proyecto se respalda en otro disco y se puede mover de equipo.");
viñeta("PDF de reserva con la marca: imagen profesional ante el cliente final.");

// ============================ FICHA TECNICA ============================
tituloSeccion("4. Ficha tecnica");
const ficha = [
  ["Tipo", "Web app (React + TanStack Start)"],
  ["Base de datos", "Supabase / PostgreSQL (nube)"],
  ["Acceso admin", "Panel privado con PIN (ruta oculta)"],
  ["Idioma", "Espanol"],
  ["Movil", "Diseno responsive (funciona en celular y tablet)"],
  ["Fotos de autos", "Carga desde el panel (local o URL)"],
  ["Disponibilidad", "Por horario y por unidades de modelo por dia"],
  ["Backup", "Script automatico a disco externo"],
  ["Integraciones", "WhatsApp y PDF (sin coste extra)"],
];
for (const [k, v] of ficha) {
  viñeta(`${k}: ${v}`, false);
}

// ============================ MEJORAS FUTURAS ============================
doc.addPage();
y = M;
tituloSeccion("4. Mejoras futuras (plan de crecimiento)");

parrafo(
  "El sistema actual ya cubre la operacion completa. Este plan de mejoras esta organizado en tres niveles segun el impacto para el negocio y el esfuerzo de implementacion, tomando como referencia los estandares del mercado mundial de sistemas de reservas.",
);

tituloSeccion("Nivel 1 - Alto impacto (lo que el cliente nota)");
viñeta("Multi-idioma (ingles primero, luego frances/italiano/aleman): el turista en Cuba es mayoritariamente internacional. Un selector de idioma (ES/EN) duplica el mercado alcanzable y es de los cambios mas rentables.", true);
viñeta("Precio calculado por ruta, no solo 'desde': hoy el precio es orientativo por modelo. Un sistema real calcula la tarifa segun origen-destino, distancia, modelo y pasajeros. El cliente ve el precio cerrado antes de reservar, lo que aumenta la conversion. Requiere una tabla de rutas y tarifas gestionable desde el panel.");
viñeta("Recordatorios automaticos: al cliente un mensaje el dia antes del viaje ('Tu taxi te espera manana a las 15:00'), lo que reduce los no-show. Al administrador, una notificacion al instante cuando entra una reserva nueva, sin tener que entrar al panel.");
viñeta("Confirmacion por email: ademas de WhatsApp, un email con el detalle y el PDF adjunto es el estandar mundial y transmite mas profesionalidad al turista.");

tituloSeccion("Nivel 2 - Diferenciador (pone al servicio por delante)");
viñeta("Pago de senal o deposito online (PayPal o cripto, comun en Cuba): un pequeno adelanto al reservar reduce las reservas fantasma y convierte la consulta en negocio real. Es la mejora mas sensible de implementar, pero la de mayor retorno.", true);
viñeta("Reserva de ida y vuelta / traslado de regreso: muchos turistas quieren aeropuerto-hotel-aeropuerto en una sola reserva. Hoy el sistema maneja una sola via.");
viñeta("Autoservicio del cliente (cancelar o editar su reserva con su codigo, sin llamar): reduce el trabajo administrativo.");
viñeta("Resenas y testimonios (Google Reviews y testimonios en la web): deciden al cliente indeciso y mejoran el posicionamiento.");
viñeta("Autocompletar direcciones con mapas (Google Places): escribe el destino con sugerencias, mas comodo y con menos errores.");

tituloSeccion("Nivel 3 - Ampliacion (cuando el negocio crezca)");
viñeta("Analitica (Google Analytics): saber de donde vienen las reservas (Google, WhatsApp, directo) para invertir donde mas rinde.", true);
viñeta("Politica de cancelacion clara y FAQ publica.");
viñeta("Multi-moneda (USD / EUR / MLC) segun el cliente.");
viñeta("Panel para choferes: cada conductor ve sus viajes del dia.");
viñeta("GPS en tiempo real en la pagina de seguimiento (muy atractivo, pero requiere hardware o integracion de ubicacion).");
viñeta("Programa de referidos: el cliente que trae a otro cliente recibe un beneficio.");

bloqueResaltado(
  "Recomendacion: empezar por el Nivel 1 (multi-idioma, tarifas por ruta y notificaciones), que es donde esta el retorno inmediato, dejando los pagos online para una segunda etapa por ser la integracion mas delicada.",
);

// ============================ PROXIMOS PASOS ============================
tituloSeccion("5. Proximos pasos (hoja de ruta)");
viñeta("Despliegue en produccion (dominio propio o plataforma actual).", true);
viñeta("Panel para gestionar tarifas y rutas desde el admin.");
viñeta("Notificaciones automaticas por WhatsApp o email al confirmar el viaje.");
viñeta("Historial de clientes y estadisticas de reservas por periodo.");
viñeta("Multi-idioma (ingles) para ampliar el mercado turistico.");

y += 8;
bloqueResaltado(
  "Varadero Taxi Dreams convierte una operacion de taxis en un negocio moderno, controlado y preparado para crecer. Todo desde una web, un panel y un movil.",
);

// ============================ MOCKUPS ============================
doc.addPage();
y = M;
tituloSeccion("6. Vista previa del sistema");

// --- Mockup 1: Landing ---
saltarPaginaSiFalta(90);
y += 2;
doc.setDrawColor(...NEGRO);
doc.setLineWidth(0.3);
doc.roundedRect(M, y, W - M * 2, 78, 4, 4, "S");
// Barra superior (nav)
doc.setFillColor(...NEGRO);
doc.roundedRect(M + 1, y + 1, W - M * 2 - 2, 8, 2, 2, "F");
doc.setTextColor(...AMARILLO);
doc.setFont("helvetica", "bold");
doc.setFontSize(8);
doc.text("TAXIVARADERO", M + 5, y + 6.5);
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "normal");
doc.setFontSize(7);
doc.text("Seguimiento      [ Reservar ]", W - M - 5, y + 6.5, { align: "right" });
// Hero
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(13);
doc.text("Taxi privado en Varadero, Cuba", M + 6, y + 26);
doc.setFont("helvetica", "normal");
doc.setFontSize(8);
doc.setTextColor(...GRIS);
doc.text("Mercedes-Benz C200, B180 y GLA180. Precio cerrado, aire acondicionado.", M + 6, y + 34);
doc.setFillColor(...AMARILLO);
doc.roundedRect(M + 6, y + 40, 52, 8, 4, 4, "F");
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(8);
doc.text("Pedir un taxi ahora", M + 9, y + 46);
// Flota (3 tarjetas)
doc.setFontSize(7);
const tarjetasX = [M + 6, M + 6 + (W - M * 2 - 12) / 3 + 1, M + 6 + 2 * ((W - M * 2 - 12) / 3 + 1)];
for (const tx of tarjetasX) {
  doc.setFillColor(...AMARILLO_SUAVE);
  doc.roundedRect(tx, y + 52, (W - M * 2 - 12) / 3, 21, 2, 2, "F");
  doc.setTextColor(...NEGRO);
  doc.setFont("helvetica", "bold");
  doc.text("C200", tx + 3, y + 59);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...GRIS);
  doc.text("4 pax", tx + 3, y + 64);
  doc.text("desde 25 USD", tx + 3, y + 69);
}
y += 84;

// --- Mockup 2: Panel admin ---
saltarPaginaSiFalta(90);
y += 4;
doc.roundedRect(M, y, W - M * 2, 74, 4, 4, "S");
doc.setFillColor(...NEGRO);
doc.roundedRect(M + 1, y + 1, W - M * 2 - 2, 8, 2, 2, "F");
doc.setTextColor(...AMARILLO);
doc.setFont("helvetica", "bold");
doc.setFontSize(8);
doc.text("Panel de administracion - /gestion", M + 5, y + 6.5);
// Contadores
doc.setFillColor(...AMARILLO_SUAVE);
doc.roundedRect(M + 4, y + 12, 40, 14, 2, 2, "F");
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(10);
doc.text("Hoy 2", M + 7, y + 18);
doc.setFont("helvetica", "normal");
doc.setFontSize(7);
doc.text("Reservas del dia", M + 7, y + 23);
doc.roundedRect(M + 47, y + 12, 40, 14, 2, 2, "F");
doc.setFont("helvetica", "bold");
doc.setFontSize(10);
doc.text("Mes 15", M + 50, y + 18);
doc.setFont("helvetica", "normal");
doc.setFontSize(7);
doc.text("Este mes", M + 50, y + 23);
doc.roundedRect(M + 90, y + 12, 40, 14, 2, 2, "F");
doc.setFont("helvetica", "bold");
doc.setFontSize(10);
doc.text("Total 40", M + 93, y + 18);
doc.setFont("helvetica", "normal");
doc.setFontSize(7);
doc.text("Todas", M + 93, y + 23);
// Tabla de reservas (simplificada)
const filasY = [y + 33, y + 41, y + 49, y + 57];
const filasX = M + 4;
doc.setFont("helvetica", "bold");
doc.setFontSize(7);
doc.setTextColor(...GRIS);
doc.text("CODIGO   PASAJERO      RUTA                  ESTADO", filasX, y + 31);
const data = [
  ["VRD-A7K2PX", "Ana", "Aeropuerto-Hotel", "Confirmada"],
  ["VRD-67YPPR", "Jonny", "Aeropuerto-Hotel", "Pendiente"],
  ["VRD-H8KFRM", "Carla", "Varadero-Habana", "En camino"],
  ["VRD-9MXNBF", "Luis", "Hotel-Varadero", "Completada"],
];
for (let i = 0; i < data.length; i++) {
  doc.setFont("helvetica", i === 0 ? "bold" : "normal");
  doc.setFontSize(7);
  doc.setTextColor(...NEGRO);
  doc.text(data[i][0], filasX, filasY[i]);
  doc.text(data[i][1], filasX + 30, filasY[i]);
  doc.text(data[i][2], filasX + 60, filasY[i]);
  // Badge de estado
  doc.setFillColor(...(i % 2 === 0 ? AMARILLO : [230, 230, 230]));
  doc.roundedRect(filasX + 110, filasY[i] - 4, 30, 7, 3, 3, "F");
  doc.setTextColor(...NEGRO);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.text(data[i][3], filasX + 113, filasY[i]);
}
y += 80;

// --- Mockup 3: Seguimiento ---
saltarPaginaSiFalta(70);
y += 4;
doc.roundedRect(M, y, W - M * 2, 62, 4, 4, "S");
doc.setFillColor(...AMARILLO);
doc.roundedRect(M + 1, y + 1, W - M * 2 - 2, 8, 2, 2, "F");
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(8);
doc.text("Seguimiento de reserva - /seguimiento", M + 5, y + 6.5);
doc.setFont("helvetica", "normal");
doc.setFontSize(7);
doc.text("Ingresa tu codigo VRD-...", M + 5, y + 14);
// Input
doc.setFillColor(...AMARILLO_SUAVE);
doc.roundedRect(M + 5, y + 18, 60, 9, 2, 2, "F");
doc.setTextColor(...GRIS);
doc.text("VRD-A7K2PX", M + 8, y + 24);
doc.setFillColor(...NEGRO);
doc.roundedRect(M + 68, y + 18, 28, 9, 2, 2, "F");
doc.setTextColor(...AMARILLO);
doc.setFont("helvetica", "bold");
doc.text("Consultar", M + 72, y + 24);
// Datos de la reserva
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(9);
doc.text("VRD-A7K2PX", M + 5, y + 37);
doc.setFont("helvetica", "normal");
doc.setFontSize(7);
doc.setTextColor(...GRIS);
doc.text("Ana - Aeropuerto Varadero -> Hotel Varadero", M + 5, y + 43);
doc.text("Fecha 2026-08-01 15:00 | Modelo C200 | 2 pasajeros", M + 5, y + 48);
// Stepper
const pasos = ["Pendiente", "Confirmada", "En camino", "Completada"];
const pasoActivo = 2; // "En camino"
const pX0 = M + 5;
const pasoW = (W - M * 2 - 10) / 4;
for (let i = 0; i < 4; i++) {
  const activo = i <= pasoActivo;
  doc.setFillColor(...(activo ? [242, 185, 15] : [220, 220, 220]));
  doc.circle(pX0 + i * pasoW + 4, y + 55, 3, "F");
  doc.setTextColor(...(activo ? NEGRO : GRIS));
  doc.setFont("helvetica", i === pasoActivo ? "bold" : "normal");
  doc.setFontSize(6.5);
  doc.text(pasos[i], pX0 + i * pasoW + 10, y + 55.5);
}
y += 68;

parrafo(
  "El sistema es totalmente responsive: se ve y funciona igual de bien en movil, tablet y escritorio.",
);

// ============================ CIERRE ============================
doc.addPage();
doc.setFillColor(...AMARILLO);
doc.rect(0, 0, W, 40, "F");
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(18);
doc.text("Gracias por su atencion", W / 2, 26, { align: "center" });

y = 70;
doc.setTextColor(...NEGRO);
doc.setFont("helvetica", "bold");
doc.setFontSize(12);
doc.text("Contacto", M, y);
y += 7;
doc.setFont("helvetica", "normal");
doc.setFontSize(10.5);
doc.setTextColor(...GRIS);
doc.text("Taxi Varadero - Autopista Sur, Varadero, Matanzas, Cuba", M, y);
y += 6;
doc.text("WhatsApp / Telefono: +53 5 811 7692", M, y);

// Guardar (jspdf en Node: output("arraybuffer") -> Buffer)
try {
  const salida = "informe-sistema-reservas.pdf";
  const buf = Buffer.from(doc.output("arraybuffer"));
  writeFileSync(salida, buf);
  console.log("PDF generado: " + salida + " (" + buf.length + " bytes)");
} catch (e) {
  console.error("ERROR al generar PDF:", e && e.message);
  process.exit(1);
}
