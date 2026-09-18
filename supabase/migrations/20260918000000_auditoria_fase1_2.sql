-- ============================================================================
-- AUDITORÍA FASE 1-2: Correcciones de base de datos
-- Proyecto: Varadero Taxi Dreams (rvixvwzgbbrvtgdoupcg)
-- Fecha: 18 de septiembre de 2026
--
-- INSTRUCCIONES: Copiar TODO y pegar en Lovable → Cloud → SQL Editor → Run
-- Es re-ejecutable. Si falla una línea, Lovable aborta todo (transaccional).
-- ============================================================================


-- ============================================================================
-- BLOQUE 1: TABLA admins + FUNCIÓN es_admin()
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.admins TO service_role;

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


-- ============================================================================
-- BLOQUE 2: REGISTRAR ADMIN EXISTENTE
-- El usuario mi11tpro911@gmail.com ya existe en auth.users.
-- Solo falta vincularlo en la tabla admins.
-- ============================================================================

DO $$
DECLARE
  v_uid uuid;
BEGIN
  SELECT id INTO v_uid FROM auth.users WHERE email = 'mi11tpro911@gmail.com' LIMIT 1;
  IF v_uid IS NOT NULL THEN
    INSERT INTO public.admins (user_id) VALUES (v_uid)
    ON CONFLICT (user_id) DO NOTHING;
    RAISE NOTICE 'Admin registrado: %', v_uid;
  ELSE
    RAISE WARNING 'Usuario mi11tpro911@gmail.com no encontrado en auth.users';
  END IF;
END $$;


-- ============================================================================
-- BLOQUE 3: COLUMNAS FALTANTES (idempotente)
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reservas' AND column_name = 'telefono'
  ) THEN
    ALTER TABLE public.reservas ADD COLUMN telefono text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reservas' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE public.reservas ADD COLUMN deleted_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'modelos_autos' AND column_name = 'imagen_url'
  ) THEN
    ALTER TABLE public.modelos_autos ADD COLUMN imagen_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'modelos_autos' AND column_name = 'unidades_dia'
  ) THEN
    ALTER TABLE public.modelos_autos ADD COLUMN unidades_dia integer NOT NULL DEFAULT 2;
  END IF;
END $$;


-- ============================================================================
-- BLOQUE 4: FUNCIONES AUXILIARES
-- ============================================================================

CREATE OR REPLACE FUNCTION public.slot_capacidad()
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT 2; $$;

CREATE OR REPLACE FUNCTION public.hora_valida(hora text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT hora ~ '^([0-1][0-9]|2[0-3]):(00|30)$' AND hora BETWEEN '05:00' AND '23:30';
$$;


-- ============================================================================
-- BLOQUE 5: LIMPIAR FIRMAS VIEJAS CON PIN Y FUNCIONES QUE CAMBIARON RETORNO
-- PostgreSQL no permite CREATE OR REPLACE si cambia el tipo de retorno,
-- hay que borrar primero.
-- ============================================================================

DROP FUNCTION IF EXISTS public.listar_modelos();
DROP FUNCTION IF EXISTS public.listar_reservas();
DROP FUNCTION IF EXISTS public.actualizar_estado(text, text);
DROP FUNCTION IF EXISTS public.editar_reserva(text, text, date, text, text, text, integer, text, text, text);
DROP FUNCTION IF EXISTS public.eliminar_reserva(text);
DROP FUNCTION IF EXISTS public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, integer);
DROP FUNCTION IF EXISTS public.eliminar_modelo(uuid);
DROP FUNCTION IF EXISTS public.crear_reserva(text, date, text, text, text, integer, text, text);
DROP FUNCTION IF EXISTS public.crear_reserva(text, date, text, text, text, integer, text, text, text);
DROP FUNCTION IF EXISTS public.consultar_reserva(text);
DROP FUNCTION IF EXISTS public.horarios_ocupados(date);
DROP FUNCTION IF EXISTS public.disponibilidad_modelo(date);
DROP FUNCTION IF EXISTS public.listar_reservas(text);
DROP FUNCTION IF EXISTS public.actualizar_estado(text, text, text);
DROP FUNCTION IF EXISTS public.editar_reserva(text, text, text, date, text, text, text, integer, text, text, text);
DROP FUNCTION IF EXISTS public.eliminar_reserva(text, text);
DROP FUNCTION IF EXISTS public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, text, integer);
DROP FUNCTION IF EXISTS public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text);
DROP FUNCTION IF EXISTS public.eliminar_modelo(uuid, text);
DROP FUNCTION IF EXISTS public.verificar_pin(text);
DROP FUNCTION IF EXISTS public.admin_pin();
DROP TABLE IF EXISTS public.pin_intentos;


-- ============================================================================
-- BLOQUE 6: RPCs DE ADMINISTRACIÓN (sin PIN, con es_admin())
-- ============================================================================

CREATE OR REPLACE FUNCTION public.listar_reservas()
RETURNS TABLE (
  codigo text, nombre text, fecha date, hora text, recogida text, destino text,
  pasajeros integer, modelo text, notas text, estado text, created_at timestamptz,
  updated_at timestamptz, telefono text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  RETURN QUERY
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino, r.pasajeros,
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at, r.telefono
  FROM public.reservas r
  WHERE r.deleted_at IS NULL
  ORDER BY r.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.actualizar_estado(p_codigo text, p_estado text)
RETURNS TABLE (codigo text, estado text, updated_at timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_estado NOT IN ('pendiente','confirmada','en_camino','completada','cancelada') THEN
    RAISE EXCEPTION 'Estado invalido';
  END IF;
  RETURN QUERY
  UPDATE public.reservas r SET estado = p_estado
  WHERE r.codigo = upper(trim(p_codigo)) AND r.deleted_at IS NULL
  RETURNING r.codigo, r.estado, r.updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.editar_reserva(
  p_codigo text, p_nombre text, p_fecha date, p_hora text,
  p_recogida text, p_destino text, p_pasajeros integer, p_modelo text,
  p_notas text DEFAULT NULL, p_telefono text DEFAULT NULL
)
RETURNS TABLE (
  codigo text, nombre text, fecha date, hora text, recogida text, destino text,
  pasajeros integer, modelo text, notas text, telefono text, estado text,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_codigo text; v_cap integer; v_ocup integer;
  v_unid integer; v_res_dia integer;
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida,''))) < 3 THEN RAISE EXCEPTION 'Recogida invalida'; END IF;
  IF length(trim(coalesce(p_destino,''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 12 THEN RAISE EXCEPTION 'Pasajeros invalido'; END IF;
  IF NOT public.hora_valida(p_hora) THEN RAISE EXCEPTION 'Hora invalida'; END IF;

  v_codigo := upper(trim(p_codigo));
  PERFORM pg_advisory_xact_lock(hashtext(p_fecha::text || p_hora), 1);
  v_cap := public.slot_capacidad();
  SELECT count(*) INTO v_ocup FROM public.reservas r
  WHERE r.fecha = p_fecha AND r.hora = p_hora AND r.codigo <> v_codigo
    AND r.estado IN ('pendiente','confirmada','en_camino') AND r.deleted_at IS NULL;
  IF v_ocup >= v_cap THEN RAISE EXCEPTION 'Horario no disponible'; END IF;

  SELECT m.unidades_dia INTO v_unid FROM public.modelos_autos m
  WHERE m.nombre = p_modelo AND m.activo = true;
  IF v_unid IS NOT NULL THEN
    SELECT count(*) INTO v_res_dia FROM public.reservas r
    WHERE r.modelo = p_modelo AND r.fecha = p_fecha AND r.codigo <> v_codigo
      AND r.estado IN ('pendiente','confirmada','en_camino') AND r.deleted_at IS NULL;
    IF v_res_dia >= v_unid THEN RAISE EXCEPTION 'Modelo sin disponibilidad ese dia'; END IF;
  END IF;

  UPDATE public.reservas r SET
    nombre = left(trim(p_nombre), 80), fecha = p_fecha, hora = left(trim(p_hora), 5),
    recogida = left(trim(p_recogida), 120), destino = left(trim(p_destino), 120),
    pasajeros = p_pasajeros, modelo = coalesce(nullif(trim(p_modelo),''), 'Cualquiera'),
    notas = nullif(left(trim(coalesce(p_notas,'')), 400), ''),
    telefono = nullif(left(trim(coalesce(p_telefono,'')), 20), '')
  WHERE r.codigo = v_codigo AND r.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reserva no encontrada'; END IF;

  RETURN QUERY SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino,
    r.pasajeros, r.modelo, r.notas, r.telefono, r.estado, r.created_at, r.updated_at
  FROM public.reservas r WHERE r.codigo = v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.eliminar_reserva(p_codigo text)
RETURNS TABLE (codigo text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  RETURN QUERY
  UPDATE public.reservas r SET deleted_at = now(), estado = 'cancelada'
  WHERE r.codigo = upper(trim(p_codigo)) AND r.deleted_at IS NULL
  RETURNING r.codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.consultar_reserva(p_codigo text)
RETURNS TABLE (
  codigo text, nombre text, fecha date, hora text, recogida text, destino text,
  pasajeros integer, modelo text, notas text, estado text,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino, r.pasajeros,
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at
  FROM public.reservas r
  WHERE upper(trim(p_codigo)) = r.codigo AND r.deleted_at IS NULL
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.crear_reserva(
  p_nombre text, p_fecha date, p_hora text, p_recogida text, p_destino text,
  p_pasajeros integer, p_modelo text, p_notas text DEFAULT NULL, p_telefono text DEFAULT NULL
)
RETURNS TABLE (codigo text, estado text, created_at timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_codigo text; v_cap integer; v_ocup integer; v_slot timestamptz; v_hoy date;
BEGIN
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida,''))) < 3 THEN RAISE EXCEPTION 'Recogida invalida'; END IF;
  IF length(trim(coalesce(p_destino,''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 12 THEN RAISE EXCEPTION 'Pasajeros invalido'; END IF;
  IF NOT public.hora_valida(p_hora) THEN RAISE EXCEPTION 'Hora invalida'; END IF;

  v_hoy := (now() AT TIME ZONE 'America/Havana')::date;
  IF p_fecha < v_hoy THEN RAISE EXCEPTION 'Fecha en el pasado'; END IF;
  IF p_fecha > v_hoy + 90 THEN RAISE EXCEPTION 'Reserva maxima con 90 dias de antelacion'; END IF;

  v_slot := (p_fecha::text || ' ' || p_hora)::timestamp AT TIME ZONE 'America/Havana';
  IF v_slot - now() < interval '60 minutes' THEN
    RAISE EXCEPTION 'Debes reservar con al menos 60 minutos de antelacion';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_fecha::text || p_hora), 1);
  v_cap := public.slot_capacidad();
  SELECT count(*) INTO v_ocup FROM public.reservas r
  WHERE r.fecha = p_fecha AND r.hora = p_hora
    AND r.estado IN ('pendiente','confirmada','en_camino') AND r.deleted_at IS NULL;
  IF v_ocup >= v_cap THEN RAISE EXCEPTION 'Horario no disponible'; END IF;

  v_codigo := public.generar_codigo_reserva();
  INSERT INTO public.reservas (codigo, nombre, fecha, hora, recogida, destino, pasajeros, modelo, notas, telefono)
  VALUES (v_codigo, left(trim(p_nombre),80), p_fecha, left(trim(p_hora),5),
          left(trim(p_recogida),120), left(trim(p_destino),120), p_pasajeros,
          coalesce(nullif(trim(p_modelo),''),'Cualquiera'),
          left(nullif(trim(coalesce(p_notas,'')),''), 400),
          left(nullif(trim(coalesce(p_telefono,'')),''), 20));

  RETURN QUERY SELECT r.codigo, r.estado, r.created_at FROM public.reservas r WHERE r.codigo = v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.horarios_ocupados(p_fecha date)
RETURNS TABLE (hora text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT r.hora FROM public.reservas r
  WHERE r.fecha = p_fecha AND r.estado IN ('pendiente','confirmada','en_camino') AND r.deleted_at IS NULL
  GROUP BY r.hora HAVING count(*) >= public.slot_capacidad()
  ORDER BY r.hora;
END;
$$;

CREATE OR REPLACE FUNCTION public.guardar_modelo(
  p_id uuid, p_nombre text, p_pasajeros integer, p_maletas integer,
  p_precio integer, p_anios text, p_descripcion text, p_activo boolean,
  p_imagen_url text DEFAULT NULL, p_unidades_dia integer DEFAULT 2
)
RETURNS TABLE (id uuid)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 12 THEN RAISE EXCEPTION 'Pasajeros invalido'; END IF;
  IF coalesce(p_maletas,0) < 0 OR p_maletas > 20 THEN RAISE EXCEPTION 'Maletas invalido'; END IF;
  IF p_precio IS NOT NULL AND p_precio < 0 THEN RAISE EXCEPTION 'Precio invalido'; END IF;
  IF coalesce(p_unidades_dia,0) < 1 OR p_unidades_dia > 50 THEN RAISE EXCEPTION 'Unidades invalido'; END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.modelos_autos (nombre, pasajeros, maletas, precio, anios, descripcion, activo, imagen_url, unidades_dia)
    VALUES (left(trim(p_nombre),80), p_pasajeros, p_maletas, p_precio,
            left(trim(coalesce(p_anios,'')),40), left(trim(coalesce(p_descripcion,'')),300),
            coalesce(p_activo,true), nullif(trim(coalesce(p_imagen_url,'')),''), coalesce(p_unidades_dia,2))
    ON CONFLICT (nombre) DO UPDATE SET
      pasajeros=EXCLUDED.pasajeros, maletas=EXCLUDED.maletas, precio=EXCLUDED.precio,
      anios=EXCLUDED.anios, descripcion=EXCLUDED.descripcion, activo=EXCLUDED.activo,
      imagen_url=EXCLUDED.imagen_url, unidades_dia=EXCLUDED.unidades_dia, updated_at=now()
    RETURNING modelos_autos.id INTO p_id;
  ELSE
    UPDATE public.modelos_autos SET
      nombre=left(trim(p_nombre),80), pasajeros=p_pasajeros, maletas=p_maletas, precio=p_precio,
      anios=left(trim(coalesce(p_anios,'')),40), descripcion=left(trim(coalesce(p_descripcion,'')),300),
      activo=coalesce(p_activo,true), imagen_url=nullif(trim(coalesce(p_imagen_url,'')),''),
      unidades_dia=coalesce(p_unidades_dia,2), updated_at=now()
    WHERE id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
  END IF;
  RETURN QUERY SELECT p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.eliminar_modelo(p_id uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.modelos_autos SET activo = false, updated_at = now() WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.listar_modelos()
RETURNS TABLE (
  id uuid, nombre text, pasajeros integer, maletas integer, precio integer,
  anios text, descripcion text, activo boolean, imagen_url text, unidades_dia integer,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT m.id, m.nombre, m.pasajeros, m.maletas, m.precio, m.anios,
         m.descripcion, m.activo, m.imagen_url, m.unidades_dia, m.created_at, m.updated_at
  FROM public.modelos_autos m ORDER BY m.nombre ASC;
$$;

CREATE OR REPLACE FUNCTION public.disponibilidad_modelo(p_fecha date)
RETURNS TABLE (modelo text, unidades_dia integer, reservadas bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT m.nombre, m.unidades_dia,
    (SELECT count(*) FROM public.reservas r
     WHERE r.modelo = m.nombre AND r.fecha = p_fecha
       AND r.estado IN ('pendiente','confirmada','en_camino') AND r.deleted_at IS NULL)
  FROM public.modelos_autos m WHERE m.activo = true;
$$;


-- ============================================================================
-- BLOQUE 7: PERMISOS
-- ============================================================================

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

GRANT EXECUTE ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consultar_reserva(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.horarios_ocupados(date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_modelos() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.disponibilidad_modelo(date) TO anon, authenticated;


-- ============================================================================
-- BLOQUE 8: SEED DE MODELOS
-- ============================================================================

INSERT INTO public.modelos_autos (nombre, pasajeros, maletas, precio, anios, descripcion, activo, unidades_dia)
VALUES
  ('Mercedes-Benz C200', 4, 3, 25, '2015 - 2018',
   'Sedan ejecutivo para traslados desde el aeropuerto Juan Gualberto Gomez, negocios y parejas.', true, 2),
  ('Mercedes-Benz B180', 4, 4, 22, '2016 - 2018',
   'Amplio y comodo, ideal para familias con equipaje o compras en la ciudad.', true, 2),
  ('Mercedes-Benz GLA180', 4, 4, 30, '2017 - 2018',
   'SUV con altura extra para excursiones a Matanzas, Cardenas y el Valle de Yumuri.', true, 2)
ON CONFLICT (nombre) DO NOTHING;


-- ============================================================================
-- BLOQUE 9: STORAGE
-- ============================================================================

DROP POLICY IF EXISTS "modelos upload admin" ON storage.objects;
CREATE POLICY "modelos upload admin"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'modelos' AND public.es_admin());


-- ============================================================================
-- VERIFICACIÓN (corre esto DESPUÉS en otra consulta para confirmar):
--   SELECT count(*) FROM public.modelos_autos WHERE activo = true;  → debe dar 3
--   SELECT count(*) FROM public.admins;                             → debe dar 1
-- ============================================================================
