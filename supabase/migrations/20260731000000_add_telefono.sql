-- ============================================================================
-- Varadero Taxi Dreams — añadir campo telefono a las reservas
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- 1. Columna telefono (opcional) en la tabla reservas.
ALTER TABLE public.reservas
  ADD COLUMN IF NOT EXISTS telefono text;

-- 2. crear_reserva: acepta p_telefono opcional.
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

-- 3. listar_reservas: devuelve telefono.
-- El tipo de retorno cambia (se agrega telefono), asi que primero se borra la funcion vieja.
DROP FUNCTION IF EXISTS public.listar_reservas(text);
CREATE OR REPLACE FUNCTION public.listar_reservas(p_pin text)
RETURNS TABLE (
  codigo text, nombre text, fecha date, hora text, recogida text, destino text,
  pasajeros integer, modelo text, notas text, estado text, created_at timestamptz,
  updated_at timestamptz, telefono text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_pin <> public.admin_pin() THEN
    RAISE EXCEPTION 'PIN incorrecto';
  END IF;
  RETURN QUERY
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino, r.pasajeros,
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at, r.telefono
  FROM public.reservas r
  ORDER BY r.created_at DESC;
END;
$$;

-- 4. Permisos (la firma de crear_reserva cambió).
REVOKE ALL ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listar_reservas(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_reservas(text) TO anon, authenticated;
