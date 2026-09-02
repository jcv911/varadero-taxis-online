import { supabase } from "@/integrations/supabase/client";

export type AdminUser = {
  email: string;
};

/** Sesion actual (null si no ha iniciado sesion). */
export async function sesionActual(): Promise<AdminUser | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;
  return { email: user.email };
}

/**
 * Inicia sesion con email y contrasena (Supabase Auth).
 * Lanza Error con mensaje de usuario si falla.
 */
export async function iniciarSesion(email: string, password: string): Promise<AdminUser> {
  const limpio = email.trim();
  if (!limpio || !password) {
    throw new Error("Escribe el correo y la contrasena");
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: limpio,
    password,
  });
  if (error) {
    throw new Error(
      error.message === "Invalid login credentials"
        ? "Correo o contrasena incorrectos"
        : error.message,
    );
  }
  if (!data.user?.email) throw new Error("No se pudo iniciar sesion");
  return { email: data.user.email };
}

/** Cierra la sesion del admin. */
export async function cerrarSesion(): Promise<void> {
  await supabase.auth.signOut();
}
