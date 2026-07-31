import { jsPDF } from "jspdf";
import { estadoInfo } from "@/lib/reservas";
import type { Reserva } from "@/lib/reservas";
import { FLEET } from "@/lib/fleet";

const AMARILLO: [number, number, number] = [242, 185, 15]; // color marca (amarillo)
const NEGRO: [number, number, number] = [24, 24, 27];
const GRIS: [number, number, number] = [100, 100, 105];

function precioTexto(modelo: string) {
  const p = FLEET[modelo]?.precio;
  return p != null ? `desde ${p} USD` : "Consultar precio";
}

/** Genera y descarga un PDF con los datos de la reserva. */
export function descargarPdfReserva(reserva: Reserva) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 0;

  // Cabecera amarilla (marca)
  doc.setFillColor(...AMARILLO);
  doc.rect(0, 0, pageW, 34, "F");
  doc.setTextColor(...NEGRO);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Varadero Taxi Dreams", margin, 14);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Traslados y tours en Varadero, Cuba", margin, 21);
  doc.setTextColor(...GRIS);
  doc.text("Mercedes-Benz amarillos con techo blanco", margin, 27);

  y = 44;

  // Codigo de reserva
  doc.setTextColor(...AMARILLO);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("CODIGO DE RESERVA", margin, y);
  y += 6;
  doc.setTextColor(...NEGRO);
  doc.setFontSize(20);
  doc.text(reserva.codigo, margin, y);

  y += 12;

  // Datos
  const filas: Array<[string, string]> = [
    ["Cliente", reserva.nombre + (reserva.telefono ? ` (${reserva.telefono})` : "")],
    ["Ruta", `${reserva.recogida} → ${reserva.destino}`],
    ["Fecha y hora", `${reserva.fecha} · ${reserva.hora}`],
    ["Modelo", reserva.modelo],
    [
      "Pasajeros / maletas",
      `${reserva.pasajeros} pasajeros · hasta ${FLEET[reserva.modelo]?.maletas ?? 4} maletas`,
    ],
    ["Precio estimado", precioTexto(reserva.modelo)],
    ["Estado", estadoInfo(reserva.estado).label],
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  for (const [label, valor] of filas) {
    doc.setTextColor(...GRIS);
    doc.text(label.toUpperCase(), margin, y);
    y += 5;
    doc.setTextColor(...NEGRO);
    doc.text(valor, margin, y);
    y += 7;
  }

  // Pie
  doc.setFillColor(...AMARILLO);
  doc.rect(0, doc.internal.pageSize.getHeight() - 20, pageW, 20, "F");
  doc.setTextColor(...NEGRO);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Presenta este codigo al chofer", pageW / 2, doc.internal.pageSize.getHeight() - 10, {
    align: "center",
  });

  doc.save(`reserva-${reserva.codigo}.pdf`);
}
