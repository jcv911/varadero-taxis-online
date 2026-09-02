import { describe, expect, it, vi } from "vitest";
import { iniciarSesion, sesionActual, type AdminUser } from "./auth";
import { supabase } from "@/integrations/supabase/client";

// El cliente real solo se crea con env vars; en tests simulamos el modulo.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
    },
  },
}));

const mocked = supabase as unknown as {
  auth: {
    getUser: ReturnType<typeof vi.fn>;
    signInWithPassword: ReturnType<typeof vi.fn>;
    signOut: ReturnType<typeof vi.fn>;
  };
};

describe("sesionActual", () => {
  it("devuelve null cuando no hay usuario", async () => {
    mocked.auth.getUser.mockResolvedValue({ data: { user: null } });
    expect(await sesionActual()).toBeNull();
  });

  it("devuelve el email del usuario logueado", async () => {
    mocked.auth.getUser.mockResolvedValue({
      data: { user: { email: "admin@taxisvaradero.cu" } },
    });
    expect(await sesionActual()).toEqual({ email: "admin@taxisvaradero.cu" } satisfies AdminUser);
  });
});

describe("iniciarSesion", () => {
  it("rechaza campos vacios sin llamar a Supabase", async () => {
    mocked.auth.signInWithPassword.mockClear();
    await expect(iniciarSesion("  ", "")).rejects.toThrow("correo y la contrasena");
    expect(mocked.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("traduce 'Invalid login credentials' a mensaje en espanol", async () => {
    mocked.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });
    await expect(iniciarSesion("x@y.cu", "mala")).rejects.toThrow(
      "Correo o contrasena incorrectos",
    );
  });

  it("propaga otros errores de Supabase", async () => {
    mocked.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Email not confirmed" },
    });
    await expect(iniciarSesion("x@y.cu", "ok")).rejects.toThrow("Email not confirmed");
  });

  it("devuelve el usuario cuando el login es correcto", async () => {
    mocked.auth.signInWithPassword.mockResolvedValue({
      data: { user: { email: "admin@taxisvaradero.cu" } },
      error: null,
    });
    const user = await iniciarSesion("admin@taxisvaradero.cu", "secreta");
    expect(user).toEqual({ email: "admin@taxisvaradero.cu" });
  });
});
