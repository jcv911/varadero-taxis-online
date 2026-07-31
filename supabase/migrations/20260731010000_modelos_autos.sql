-- ============================================================================
-- Varadero Taxi Dreams — tabla de modelos de autos + CRUD desde el admin
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- 1. Tabla de modelos de autos (gestionados desde el panel admin).
CREATE TABLE IF NOT EXISTS public.modelos_autos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL UNIQUE,
  pasajeros integer NOT NULL DEFAULT 4 CHECK (pasajeros BETWEEN 1 AND 12),
  maletas integer NOT NULL DEFAULT 4 CHECK (maletas BETWEEN 0 AND 20),
  precio integer CHECK (precio IS NULL OR precio >= 0),
  anios text NOT NULL DEFAULT '',
  descripcion text NOT NULL DEFAULT '',
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.modelos_autos ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.modelos_autos TO service_role;

-- 2. listar_modelos: devuelve todos (activos e inactivos) ordenados por nombre.
CREATE OR REPLACE FUNCTION public.listar_modelos()
RETURNS TABLE (
  id uuid,
  nombre text,
  pasajeros integer,
  maletas integer,
  precio integer,
  anios text,
  descripcion text,
  activo boolean,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.nombre, m.pasajeros, m.maletas, m.precio, m.anios,
         m.descripcion, m.activo, m.created_at, m.updated_at
  FROM public.modelos_autos m
  ORDER BY m.nombre ASC;
$$;

-- 3. guardar_modelo: inserta (si p_id es null) o actualiza. Valida PIN.
CREATE OR REPLACE FUNCTION public.guardar_modelo(
  p_id uuid,
  p_nombre text,
  p_pasajeros integer,
  p_maletas integer,
  p_precio integer,
  p_anios text,
  p_descripcion text,
  p_activo boolean,
  p_pin text
)
RETURNS TABLE (id uuid)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_pin <> public.admin_pin() THEN
    RAISE EXCEPTION 'PIN incorrecto';
  END IF;

  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 12 THEN RAISE EXCEPTION 'Pasajeros invalido'; END IF;
  IF coalesce(p_maletas,0) < 0 OR p_maletas > 20 THEN RAISE EXCEPTION 'Maletas invalido'; END IF;
  IF p_precio IS NOT NULL AND p_precio < 0 THEN RAISE EXCEPTION 'Precio invalido'; END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.modelos_autos (nombre, pasajeros, maletas, precio, anios, descripcion, activo)
    VALUES (
      left(trim(p_nombre), 80),
      p_pasajeros,
      p_maletas,
      p_precio,
      left(trim(coalesce(p_anios,'')), 40),
      left(trim(coalesce(p_descripcion,'')), 300),
      coalesce(p_activo, true)
    )
    ON CONFLICT (nombre) DO UPDATE
    SET pasajeros = EXCLUDED.pasajeros,
        maletas = EXCLUDED.maletas,
        precio = EXCLUDED.precio,
        anios = EXCLUDED.anios,
        descripcion = EXCLUDED.descripcion,
        activo = EXCLUDED.activo,
        updated_at = now()
    RETURNING id INTO p_id;
  ELSE
    UPDATE public.modelos_autos
    SET nombre = left(trim(p_nombre), 80),
        pasajeros = p_pasajeros,
        maletas = p_maletas,
        precio = p_precio,
        anios = left(trim(coalesce(p_anios,'')), 40),
        descripcion = left(trim(coalesce(p_descripcion,'')), 300),
        activo = coalesce(p_activo, true),
        updated_at = now()
    WHERE id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
  END IF;

  RETURN QUERY SELECT p_id;
END;
$$;

-- 4. eliminar_modelo: desactiva (activo = false). Valida PIN.
CREATE OR REPLACE FUNCTION public.eliminar_modelo(p_id uuid, p_pin text)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_pin <> public.admin_pin() THEN
    RAISE EXCEPTION 'PIN incorrecto';
  END IF;

  UPDATE public.modelos_autos
  SET activo = false, updated_at = now()
  WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
END;
$$;

-- 5. Permisos.
REVOKE ALL ON FUNCTION public.listar_modelos() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.eliminar_modelo(uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.listar_modelos() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eliminar_modelo(uuid, text) TO anon, authenticated;
