import { describe, expect, it } from "vitest";
import { ESTADOS, PASOS, estadoInfo, normalizarCodigo, type EstadoReserva } from "./reservas";

describe("estadoInfo", () => {
  it("devuelve la info del estado cuando es valido", () => {
    for (const estado of Object.keys(ESTADOS) as EstadoReserva[]) {
      const info = estadoInfo(estado);
      expect(info.label).toBe(ESTADOS[estado].label);
      expect(info.paso).toBe(ESTADOS[estado].paso);
    }
  });

  it("cae a pendiente con estados desconocidos", () => {
    expect(estadoInfo("desconocido").label).toBe("Pendiente");
    expect(estadoInfo("").label).toBe("Pendiente");
  });

  it("cae a pendiente con mayusculas/distintos (la BD solo guarda minusculas)", () => {
    expect(estadoInfo("Confirmada").label).toBe("Pendiente");
  });
});

describe("ESTADOS / PASOS", () => {
  it("los pasos cubren el flujo pendiente -> completada en orden", () => {
    expect(PASOS).toEqual(["pendiente", "confirmada", "en_camino", "completada"]);
  });

  it("cancelada no forma parte del flujo de pasos", () => {
    expect(PASOS).not.toContain("cancelada");
  });

  it("cada estado tiene label y descripcion no vacios", () => {
    for (const info of Object.values(ESTADOS)) {
      expect(info.label.length).toBeGreaterThan(0);
      expect(info.descripcion.length).toBeGreaterThan(0);
      expect(info.clase.length).toBeGreaterThan(0);
    }
  });
});

describe("normalizarCodigo", () => {
  it("recorta espacios y pasa a mayusculas", () => {
    expect(normalizarCodigo("  vrd-abc123  ")).toBe("VRD-ABC123");
  });

  it("no altera codigos ya normalizados", () => {
    expect(normalizarCodigo("VRD-ABC123")).toBe("VRD-ABC123");
  });

  it("cadena vacia queda igual", () => {
    expect(normalizarCodigo("   ")).toBe("");
  });
});
