-- ============================================================================
-- Varadero Taxi Dreams — funcionalidades pendientes
-- Disponibilidad real, panel admin con PIN y validación de servidor.
--
-- APLICAR en el SQL Editor del dashboard:
--   https://supabase.com/dashboard/project/rvixvwzgbbrvtgdoupcg/sql/new
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Configuración (constantes)
-- ----------------------------------------------------------------------------

-- Capacidad máxima de reservas activas por horario (fecha + hora).
CREATE OR REPLACE FUNCTION public.slot_capacidad()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 2;
$$;

-- PIN de acceso al panel admin. CAMBIAR este valor = cambiar el PIN.
CREATE OR REPLACE FUNCTION public.admin_pin()
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT '246810';
$$;

-- Valida que la hora esté en la franja de servicio (05:00 - 23:30, cada 30 min),
-- mismo rulebook que el frontend.
CREATE OR REPLACE FUNCTION public.hora_valida(hora text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT hora ~ '^([0-1][0-9]|2[0-3]):(00|30)$' AND hora BETWEEN '05:00' AND '23:30';
$$;

-- ----------------------------------------------------------------------------
-- 2. Disponibilidad real
-- ----------------------------------------------------------------------------

-- Horarios del día que ya alcanzaron la capacidad máxima.
CREATE OR REPLACE FUNCTION public.horarios_ocupados(p_fecha date)
RETURNS TABLE (hora text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT r.hora
  FROM public.reservas r
  WHERE r.fecha = p_fecha
    AND r.estado IN ('pendiente', 'confirmada', 'en_camino')
  GROUP BY r.hora
  HAVING count(*) >= public.slot_capacidad()
  ORDER BY r.hora;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Panel admin (PIN)
-- ----------------------------------------------------------------------------

-- Devuelve todas las reservas (más recientes primero) validando el PIN.
CREATE OR REPLACE FUNCTION public.listar_reservas(p_pin text)
RETURNS TABLE (
  codigo text,
  nombre text,
  fecha date,
  hora text,
  recogida text,
  destino text,
  pasajeros integer,
  modelo text,
  notas text,
  estado text,
  created_at timestamptz,
  updated_at timestamptz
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
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at
  FROM public.reservas r
  ORDER BY r.created_at DESC;
END;
$$;

-- Cambia el estado de una reserva validando el PIN y el estado destino.
CREATE OR REPLACE FUNCTION public.actualizar_estado(p_pin text, p_codigo text, p_estado text)
RETURNS TABLE (codigo text, estado text, updated_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_pin <> public.admin_pin() THEN
    RAISE EXCEPTION 'PIN incorrecto';
  END IF;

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

-- ----------------------------------------------------------------------------
-- 4. crear_reserva con validación de servidor (doble reserva, 90 días, lead 60 min)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.crear_reserva(
  p_nombre text,
  p_fecha date,
  p_hora text,
  p_recogida text,
  p_destino text,
  p_pasajeros integer,
  p_modelo text,
  p_notas text DEFAULT NULL
)
RETURNS TABLE (codigo text, estado text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_codigo text;
  v_capacidad integer;
  v_ocupadas integer;
  v_slot timestamptz;
  v_hoy date;
BEGIN
  -- Validaciones de entrada.
  IF length(trim(coalesce(p_nombre, ''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida, ''))) < 3 THEN RAISE EXCEPTION 'Punto de recogida invalido'; END IF;
  IF length(trim(coalesce(p_destino, ''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF coalesce(p_pasajeros, 0) < 1 OR p_pasajeros > 4 THEN RAISE EXCEPTION 'Numero de pasajeros invalido'; END IF;
  IF NOT public.hora_valida(p_hora) THEN RAISE EXCEPTION 'Hora invalida'; END IF;

  v_hoy := (now() AT TIME ZONE 'America/Havana')::date;

  -- No reservar en el pasado y máximo 90 días de antelación.
  IF p_fecha < v_hoy THEN RAISE EXCEPTION 'Fecha en el pasado'; END IF;
  IF p_fecha > v_hoy + 90 THEN RAISE EXCEPTION 'Reserva maxima con 90 dias de antelacion'; END IF;

  -- Lead mínimo de 60 minutos para el día de hoy (y horas ya pasadas).
  v_slot := (p_fecha::text || ' ' || p_hora)::timestamp AT TIME ZONE 'America/Havana';
  IF v_slot - now() < interval '60 minutes' THEN
    RAISE EXCEPTION 'Debes reservar con al menos 60 minutos de antelacion';
  END IF;

  -- Race-safe: bloquea el slot (fecha+hora) mientras contamos e insertamos.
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

  INSERT INTO public.reservas (codigo, nombre, fecha, hora, recogida, destino, pasajeros, modelo, notas)
  VALUES (
    v_codigo,
    left(trim(p_nombre), 80),
    p_fecha,
    left(trim(p_hora), 5),
    left(trim(p_recogida), 120),
    left(trim(p_destino), 120),
    p_pasajeros,
    coalesce(nullif(trim(p_modelo), ''), 'Cualquiera'),
    left(nullif(trim(coalesce(p_notas, '')), ''), 400)
  );

  RETURN QUERY
  SELECT r.codigo, r.estado, r.created_at FROM public.reservas r WHERE r.codigo = v_codigo;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Permisos
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.horarios_ocupados(date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listar_reservas(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.actualizar_estado(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.slot_capacidad() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_pin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hora_valida(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consultar_reserva(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.horarios_ocupados(date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_reservas(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.actualizar_estado(text, text, text) TO anon, authenticated;
