-- ============================================================================
-- Varadero Taxi Dreams — editar y eliminar reservas desde el admin
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- 1. editar_reserva: actualiza los datos de una reserva validando PIN y
--    revalidando la disponibilidad (hora + cupo por modelo/dia) excluyendose a si misma.
CREATE OR REPLACE FUNCTION public.editar_reserva(
  p_pin text,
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
  IF p_pin <> public.admin_pin() THEN RAISE EXCEPTION 'PIN incorrecto'; END IF;
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida,''))) < 3 THEN RAISE EXCEPTION 'Punto de recogida invalido'; END IF;
  IF length(trim(coalesce(p_destino,''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 4 THEN RAISE EXCEPTION 'Numero de pasajeros invalido'; END IF;
  IF NOT public.hora_valida(p_hora) THEN RAISE EXCEPTION 'Hora invalida'; END IF;

  v_codigo := upper(trim(p_codigo));

  -- Revalidar cupo por hora (excluyendo esta reserva).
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

  -- Revalidar cupo por modelo y dia (excluyendo esta reserva).
  SELECT m.unidades_dia INTO v_unidades
  FROM public.modelos_autos m
  WHERE m.nombre = p_modelo AND m.activo = true;
  IF v_unidades IS NOT NULL THEN
    SELECT count(*) INTO v_reservadas_dia
    FROM public.reservas r
    WHERE r.modelo = p_modelo AND r.fecha = p_fecha
      AND r.codigo <> v_codigo
      AND r.estado IN ('pendiente', 'confirmada', 'en_camino');
    IF v_reservadas_dia >= v_unidades THEN
      RAISE EXCEPTION 'Modelo sin disponibilidad ese dia';
    END IF;
  END IF;

  RETURN QUERY
  UPDATE public.reservas r
  SET nombre = left(trim(p_nombre), 80),
      fecha = p_fecha,
      hora = left(trim(p_hora), 5),
      recogida = left(trim(p_recogida), 120),
      destino = left(trim(p_destino), 120),
      pasajeros = p_pasajeros,
      modelo = coalesce(nullif(trim(p_modelo), ''), 'Cualquiera'),
      notas = left(nullif(trim(coalesce(p_notas,'')), ''), 400),
      telefono = left(nullif(trim(coalesce(p_telefono,'')), ''), 20),
      updated_at = now()
  WHERE r.codigo = v_codigo
  RETURNING r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino,
            r.pasajeros, r.modelo, r.notas, r.telefono, r.estado,
            r.created_at, r.updated_at;
END;
$$;

-- 2. eliminar_reserva: borra fisicamente la reserva validando PIN.
CREATE OR REPLACE FUNCTION public.eliminar_reserva(p_pin text, p_codigo text)
RETURNS TABLE (codigo text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_pin <> public.admin_pin() THEN RAISE EXCEPTION 'PIN incorrecto'; END IF;

  RETURN QUERY
  DELETE FROM public.reservas r
  WHERE r.codigo = upper(trim(p_codigo))
  RETURNING r.codigo;
END;
$$;

-- 3. Permisos.
REVOKE ALL ON FUNCTION public.editar_reserva(text, text, text, date, text, text, text, integer, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.eliminar_reserva(text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.editar_reserva(text, text, text, date, text, text, text, integer, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eliminar_reserva(text, text) TO anon, authenticated;
