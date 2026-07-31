-- ============================================================================
-- Varadero Taxi Dreams — imagenes de modelos + disponibilidad por modelo y dia
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- 1. Columnas nuevas en modelos_autos.
ALTER TABLE public.modelos_autos
  ADD COLUMN IF NOT EXISTS imagen_url text,
  ADD COLUMN IF NOT EXISTS unidades_dia integer NOT NULL DEFAULT 2;

-- 2. Bucket publico para fotos de modelos.
INSERT INTO storage.buckets (id, name, public)
VALUES ('modelos', 'modelos', true)
ON CONFLICT (id) DO NOTHING;

-- 3. guardar_modelo: acepta imagen_url y unidades_dia.
CREATE OR REPLACE FUNCTION public.guardar_modelo(
  p_id uuid,
  p_nombre text,
  p_pasajeros integer,
  p_maletas integer,
  p_precio integer,
  p_anios text,
  p_descripcion text,
  p_activo boolean,
  p_pin text,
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
  IF p_pin <> public.admin_pin() THEN
    RAISE EXCEPTION 'PIN incorrecto';
  END IF;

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
        imagen_url = nullif(trim(coalesce(p_imagen_url,'')), ''),
        unidades_dia = coalesce(p_unidades_dia, 2),
        updated_at = now()
    WHERE id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
  END IF;

  RETURN QUERY SELECT p_id;
END;
$$;

-- 4. listar_modelos: devuelve las columnas nuevas.
DROP FUNCTION IF EXISTS public.listar_modelos();
CREATE OR REPLACE FUNCTION public.listar_modelos()
RETURNS TABLE (
  id uuid, nombre text, pasajeros integer, maletas integer, precio integer,
  anios text, descripcion text, activo boolean, created_at timestamptz,
  updated_at timestamptz, imagen_url text, unidades_dia integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.nombre, m.pasajeros, m.maletas, m.precio, m.anios,
         m.descripcion, m.activo, m.created_at, m.updated_at,
         m.imagen_url, m.unidades_dia
  FROM public.modelos_autos m
  ORDER BY m.nombre ASC;
$$;

-- 5. Disponibilidad por modelo y dia: para una fecha, cuantas reservas activas
--    hay por modelo y cual es el limite (unidades_dia).
CREATE OR REPLACE FUNCTION public.disponibilidad_modelo(p_fecha date)
RETURNS TABLE (modelo text, unidades_dia integer, reservadas integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT m.nombre, m.unidades_dia,
         count(r.id)::integer AS reservadas
  FROM public.modelos_autos m
  LEFT JOIN public.reservas r
    ON r.modelo = m.nombre
   AND r.fecha = p_fecha
   AND r.estado IN ('pendiente', 'confirmada', 'en_camino')
  GROUP BY m.nombre, m.unidades_dia
  ORDER BY m.nombre;
END;
$$;

-- 6. crear_reserva: valida tambien el limite de unidades por modelo y dia.
CREATE OR REPLACE FUNCTION public.crear_reserva(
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
RETURNS TABLE (codigo text, estado text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_codigo text; v_capacidad integer; v_ocupadas integer; v_slot timestamptz; v_hoy date;
  v_unidades integer; v_reservadas_dia integer;
BEGIN
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida,''))) < 3 THEN RAISE EXCEPTION 'Punto de recogida invalido'; END IF;
  IF length(trim(coalesce(p_destino,''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 4 THEN RAISE EXCEPTION 'Numero de pasajeros invalido'; END IF;
  IF NOT public.hora_valida(p_hora) THEN RAISE EXCEPTION 'Hora invalida'; END IF;

  v_hoy := (now() AT TIME ZONE 'America/Havana')::date;
  IF p_fecha < v_hoy THEN RAISE EXCEPTION 'Fecha en el pasado'; END IF;
  IF p_fecha > v_hoy + 90 THEN RAISE EXCEPTION 'Reserva maxima con 90 dias de antelacion'; END IF;

  v_slot := (p_fecha::text || ' ' || p_hora)::timestamp AT TIME ZONE 'America/Havana';
  IF v_slot - now() < interval '60 minutes' THEN
    RAISE EXCEPTION 'Debes reservar con al menos 60 minutos de antelacion';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_fecha::text || p_hora), 1);
  v_capacidad := public.slot_capacidad();
  SELECT count(*) INTO v_ocupadas
  FROM public.reservas r
  WHERE r.fecha = p_fecha AND r.hora = p_hora
    AND r.estado IN ('pendiente', 'confirmada', 'en_camino');
  IF v_ocupadas >= v_capacidad THEN
    RAISE EXCEPTION 'Horario no disponible';
  END IF;

  -- Limite por modelo y dia (solo si el modelo existe en la flota).
  SELECT m.unidades_dia INTO v_unidades
  FROM public.modelos_autos m
  WHERE m.nombre = p_modelo AND m.activo = true;

  IF v_unidades IS NOT NULL THEN
    SELECT count(*) INTO v_reservadas_dia
    FROM public.reservas r
    WHERE r.modelo = p_modelo AND r.fecha = p_fecha
      AND r.estado IN ('pendiente', 'confirmada', 'en_camino');
    IF v_reservadas_dia >= v_unidades THEN
      RAISE EXCEPTION 'Modelo sin disponibilidad ese dia';
    END IF;
  END IF;

  v_codigo := public.generar_codigo_reserva();
  INSERT INTO public.reservas (codigo, nombre, fecha, hora, recogida, destino, pasajeros, modelo, notas, telefono)
  VALUES (
    v_codigo, left(trim(p_nombre),80), p_fecha, left(trim(p_hora),5),
    left(trim(p_recogida),120), left(trim(p_destino),120), p_pasajeros,
    coalesce(nullif(trim(p_modelo),''),'Cualquiera'),
    left(nullif(trim(coalesce(p_notas,'')),''),400),
    left(nullif(trim(coalesce(p_telefono,'')),''),20)
  );
  RETURN QUERY
  SELECT r.codigo, r.estado, r.created_at FROM public.reservas r WHERE r.codigo = v_codigo;
END;
$$;

-- 7. Permisos (firmas cambiadas / nuevas).
REVOKE ALL ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listar_modelos() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.disponibilidad_modelo(date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_modelos() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.disponibilidad_modelo(date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text, text) TO anon, authenticated;
