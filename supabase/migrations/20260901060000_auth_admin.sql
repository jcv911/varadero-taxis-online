-- ============================================================================
-- Varadero Taxi Dreams — Auth real para el panel admin (adios PIN)
--
-- El panel /gestion deja de usar el PIN 246810 (rotables por fuerza bruta
-- contra PostgREST con la anon key publica) y pasa a Supabase Auth
-- (email + password). Las RPCs de administracion validan con auth.uid()
-- contra la tabla admins.
--
-- PASOS EN EL DASHBOARD DE SUPABASE (obligatorios, no se pueden hacer por SQL):
--   1. Authentication -> Providers -> Email: verificar que este habilitado.
--      "Confirm email" puede quedar OFF para simplificar (admin unico).
--   2. Authentication -> Users -> "Add user" -> crear el admin:
--         Email:    el correo del dueno (ej. admin@taxisvaradero.cu)
--         Password: una contrasena fuerte (guardarla en un gestor)
--   3. Luego correr ESTA migracion en el SQL Editor.
--   4. Finalmente insertar el admin en la tabla (seccion 1 de abajo).
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tabla admins: un usuario de auth.uid() puede ser admin.
--    Tras crear el usuario en Authentication -> Users, copiar su UID aqui:
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- Nadie lee/escribe admins directamente desde el cliente; solo via RPCs
-- SECURITY DEFINER que revisan membership. Sin policies para anon.
GRANT ALL ON public.admins TO service_role;

-- >>> PONER AQUI EL UID DEL USUARIO CREADO EN AUTHENTICATION -> USERS <<<
-- INSERT INTO public.admins (user_id) VALUES ('00000000-0000-0000-0000-000000000000');

-- Helper interno: es el usuario logueado un admin?
CREATE OR REPLACE FUNCTION public.es_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.es_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.es_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. RPCs de administracion: reemplazan la validacion de PIN por es_admin().
--    OJO PostgreSQL (error 42P13): si cambia el tipo de retorno hay que
--    hacer DROP FUNCTION primero. listar_reservas/actualizar_estado/editar_
--    reserva/eliminar_reserva mantienen sus columnas, pero como cambia la
--    firma (fuera los p_pin) se recrean completas.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.listar_reservas()
RETURNS TABLE (
  codigo text, nombre text, fecha date, hora text, recogida text, destino text,
  pasajeros integer, modelo text, notas text, estado text, created_at timestamptz,
  updated_at timestamptz, telefono text
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  RETURN QUERY
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino, r.pasajeros,
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at, r.telefono
  FROM public.reservas r
  ORDER BY r.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.actualizar_estado(p_codigo text, p_estado text)
RETURNS TABLE (codigo text, estado text, updated_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_estado NOT IN ('pendiente', 'confirmada', 'en_camino', 'completada', 'cancelada') THEN
    RAISE EXCEPTION 'Estado invalido';
  END IF;
  RETURN QUERY
  UPDATE public.reservas r
  SET estado = p_estado
  WHERE r.codigo = upper(trim(p_codigo))
  RETURNING r.codigo, r.estado, r.updated_at;
END;
$$;

-- editar_reserva: misma logica que la version con PIN, validando es_admin().
CREATE OR REPLACE FUNCTION public.editar_reserva(
  p_codigo text,
  p_nombre text,
  p_fecha date,
  p_hora text,
  p_recogida text,
  p_destino text,
  p_pasajeros integer,
  p_modelo text,
  p_notas text DEFAULT NULL,
  p_telefono text DEFAULT NULL
)
RETURNS TABLE (
  codigo text, nombre text, fecha date, hora text, recogida text, destino text,
  pasajeros integer, modelo text, notas text, telefono text, estado text,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_codigo text; v_capacidad integer; v_ocupadas integer;
  v_unidades integer; v_reservadas_dia integer;
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida,''))) < 3 THEN RAISE EXCEPTION 'Punto de recogida invalido'; END IF;
  IF length(trim(coalesce(p_destino,''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 4 THEN RAISE EXCEPTION 'Numero de pasajeros invalido'; END IF;
  IF NOT public.hora_valida(p_hora) THEN RAISE EXCEPTION 'Hora invalida'; END IF;

  v_codigo := upper(trim(p_codigo));

  PERFORM pg_advisory_xact_lock(hashtext(p_fecha::text || p_hora), 1);
  v_capacidad := public.slot_capacidad();
  SELECT count(*) INTO v_ocupadas
  FROM public.reservas r
  WHERE r.fecha = p_fecha AND r.hora = p_hora
    AND r.codigo <> v_codigo
    AND r.estado IN ('pendiente', 'confirmada', 'en_camino');
  IF v_ocupadas >= v_capacidad THEN
    RAISE EXCEPTION 'Horario no disponible';
  END IF;

  SELECT m.unidades_dia INTO v_unidades
  FROM public.modelos_autos m
  WHERE m.nombre = p_modelo AND m.activo = true;

  IF v_unidades IS NOT NULL THEN
    SELECT count(*) INTO v_reservadas_dia
    FROM public.reservas r
    WHERE r.modelo = p_modelo AND r.fecha = p_fecha
      AND r.estado IN ('pendiente', 'confirmada', 'en_camino')
      AND r.codigo <> v_codigo;
    IF v_reservadas_dia >= v_unidades THEN
      RAISE EXCEPTION 'Modelo sin disponibilidad ese dia';
    END IF;
  END IF;

  UPDATE public.reservas r
  SET nombre = left(trim(p_nombre), 80),
      fecha = p_fecha,
      hora = left(trim(p_hora), 5),
      recogida = left(trim(p_recogida), 120),
      destino = left(trim(p_destino), 120),
      pasajeros = p_pasajeros,
      modelo = coalesce(nullif(trim(p_modelo), ''), 'Cualquiera'),
      notas = nullif(left(trim(coalesce(p_notas, '')), 400), ''),
      telefono = nullif(left(trim(coalesce(p_telefono, '')), 20), '')
  WHERE r.codigo = v_codigo
  RETURNING r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino,
            r.pasajeros, r.modelo, r.notas, r.telefono, r.estado,
            r.created_at, r.updated_at
  INTO v_codigo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reserva no encontrada'; END IF;

  RETURN QUERY
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino,
         r.pasajeros, r.modelo, r.notas, r.telefono, r.estado,
         r.created_at, r.updated_at
  FROM public.reservas r WHERE r.codigo = v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.eliminar_reserva(p_codigo text)
RETURNS TABLE (codigo text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  RETURN QUERY
  DELETE FROM public.reservas r
  WHERE r.codigo = upper(trim(p_codigo))
  RETURNING r.codigo;
END;
$$;

-- guardar_modelo / eliminar_modelo: sin PIN, validando es_admin().
CREATE OR REPLACE FUNCTION public.guardar_modelo(
  p_id uuid,
  p_nombre text,
  p_pasajeros integer,
  p_maletas integer,
  p_precio integer,
  p_anios text,
  p_descripcion text,
  p_activo boolean,
  p_imagen_url text DEFAULT NULL,
  p_unidades_dia integer DEFAULT 2
)
RETURNS TABLE (id uuid)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;

  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 12 THEN RAISE EXCEPTION 'Pasajeros invalido'; END IF;
  IF coalesce(p_maletas,0) < 0 OR p_maletas > 20 THEN RAISE EXCEPTION 'Maletas invalido'; END IF;
  IF p_precio IS NOT NULL AND p_precio < 0 THEN RAISE EXCEPTION 'Precio invalido'; END IF;
  IF coalesce(p_unidades_dia,0) < 1 OR p_unidades_dia > 50 THEN RAISE EXCEPTION 'Unidades por dia invalido'; END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.modelos_autos (nombre, pasajeros, maletas, precio, anios, descripcion, activo, imagen_url, unidades_dia)
    VALUES (
      left(trim(p_nombre), 80),
      p_pasajeros,
      p_maletas,
      p_precio,
      left(trim(coalesce(p_anios,'')), 40),
      left(trim(coalesce(p_descripcion,'')), 300),
      coalesce(p_activo, true),
      nullif(trim(coalesce(p_imagen_url,'')), ''),
      coalesce(p_unidades_dia, 2)
    )
    ON CONFLICT (nombre) DO UPDATE
    SET pasajeros = EXCLUDED.pasajeros,
        maletas = EXCLUDED.maletas,
        precio = EXCLUDED.precio,
        anios = EXCLUDED.anios,
        descripcion = EXCLUDED.descripcion,
        activo = EXCLUDED.activo,
        imagen_url = EXCLUDED.imagen_url,
        unidades_dia = EXCLUDED.unidades_dia,
        updated_at = now()
    RETURNING modelos_autos.id INTO p_id;
  ELSE
    UPDATE public.modelos_autos
    SET nombre = left(trim(p_nombre), 80),
        pasajeros = p_pasajeros,
        maletas = p_maletas,
        precio = p_precio,
        anios = left(trim(coalesce(p_anios,'')), 40),
        descripcion = left(trim(coalesce(p_descripcion,'')), 300),
        activo = coalesce(p_activo, true),
        imagen_url = nullif(trim(coalesce(p_imagen_url,'')), ''),
        unidades_dia = coalesce(p_unidades_dia, 2),
        updated_at = now()
    WHERE id = p_id
    RETURNING modelos_autos.id INTO p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
  END IF;

  RETURN QUERY SELECT p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.eliminar_modelo(p_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.modelos_autos
  SET activo = false, updated_at = now()
  WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Borrar las versiones viejas con PIN (necesario: firmas distintas).
--    FIRMAS EXACTAS — Postgres no borra por nombre solo.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.listar_reservas(text);
DROP FUNCTION IF EXISTS public.actualizar_estado(text, text, text);
DROP FUNCTION IF EXISTS public.editar_reserva(text, text, date, text, text, text, integer, text, text, text);
DROP FUNCTION IF EXISTS public.eliminar_reserva(text, text);
DROP FUNCTION IF EXISTS public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, text, integer);
DROP FUNCTION IF EXISTS public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text);
DROP FUNCTION IF EXISTS public.eliminar_modelo(uuid, text);
DROP FUNCTION IF EXISTS public.verificar_pin(text);
DROP FUNCTION IF EXISTS public.admin_pin();
DROP TABLE IF EXISTS public.pin_intentos;

-- ----------------------------------------------------------------------------
-- 4. Permisos: RPCs admin solo para authenticated (anon ya no puede listar
--    reservas con telefono ni editar nada). Las publicas se mantienen.
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.listar_reservas() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.actualizar_estado(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.editar_reserva(text, text, date, text, text, text, integer, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.eliminar_reserva(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.eliminar_modelo(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.listar_reservas() TO authenticated;
GRANT EXECUTE ON FUNCTION public.actualizar_estado(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.editar_reserva(text, text, date, text, text, text, integer, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eliminar_reserva(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eliminar_modelo(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Storage: subir fotos de modelos solo admins; lectura publica (la web
--    muestra las fotos). ANTES cualquiera con la anon key podia subir.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "modelos upload admin" ON storage.objects;
CREATE POLICY "modelos upload admin"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'modelos' AND public.es_admin());

-- ----------------------------------------------------------------------------
-- 6. Borrar datos de sesion PIN obsoletos (informativo; el frontend dejo de
--    usarlos en cuanto se despliegue esta version).
-- ----------------------------------------------------------------------------
-- sessionStorage keys vt_admin_pin / vt_pin_fallidos / vt_pin_bloqueado
-- quedan huerfanas en navegadores viejos; no requieren accion en BD.
