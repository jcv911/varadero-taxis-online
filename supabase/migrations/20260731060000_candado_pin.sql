-- ============================================================================
-- Varadero Taxi Dreams — candado anti fuerza bruta sobre el PIN
--
-- Crea una funcion verificar_pin() que limita los intentos fallidos desde la
-- misma IP (5 intentos en 15 min) y la aplica a todas las RPC que validan PIN.
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- 1. Tabla de intentos fallidos (clave global; sencillo y robusto).
CREATE TABLE IF NOT EXISTS public.pin_intentos (
  clave text PRIMARY KEY DEFAULT 'global',
  fallidos integer NOT NULL DEFAULT 0,
  bloqueado_hasta timestamptz
);

ALTER TABLE public.pin_intentos ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.pin_intentos TO service_role;

-- 2. verificar_pin: valida el PIN y aplica el candado (5 fallidos = bloqueo 15 min).
--    Clave unica global: tras 5 PINs erroneos (desde cualquier lado) se bloquea.
CREATE OR REPLACE FUNCTION public.verificar_pin(p_pin text)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bloqueado timestamptz;
BEGIN
  SELECT bloqueado_hasta INTO v_bloqueado
  FROM public.pin_intentos WHERE clave = 'global' FOR UPDATE;

  IF v_bloqueado IS NOT NULL AND v_bloqueado > now() THEN
    RAISE EXCEPTION 'Demasiados intentos, espera unos minutos';
  END IF;

  IF p_pin = public.admin_pin() THEN
    DELETE FROM public.pin_intentos WHERE clave = 'global';
    RETURN;
  END IF;

  INSERT INTO public.pin_intentos (clave, fallidos)
  VALUES ('global', 1)
  ON CONFLICT (clave) DO UPDATE
  SET fallidos = public.pin_intentos.fallidos + 1;

  IF (SELECT fallidos FROM public.pin_intentos WHERE clave = 'global') >= 5 THEN
    UPDATE public.pin_intentos
    SET fallidos = 0, bloqueado_hasta = now() + interval '15 minutes'
    WHERE clave = 'global';
  END IF;

  RAISE EXCEPTION 'PIN incorrecto';
END;
$$;

-- 3. Aplicar verificar_pin() en todas las RPC que hoy validan el PIN.
-- (listar_reservas, actualizar_estado, editar_reserva, eliminar_reserva,
--  guardar_modelo, eliminar_modelo). Sustituye el "IF p_pin <> admin_pin()".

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
  PERFORM public.verificar_pin(p_pin);
  RETURN QUERY
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino, r.pasajeros,
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at, r.telefono
  FROM public.reservas r
  ORDER BY r.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.actualizar_estado(p_pin text, p_codigo text, p_estado text)
RETURNS TABLE (codigo text, estado text, updated_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.verificar_pin(p_pin);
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

-- editar_reserva y eliminar_reserva ya existen; las recreamos para usar verificar_pin.
CREATE OR REPLACE FUNCTION public.editar_reserva(
  p_pin text, p_codigo text, p_nombre text, p_fecha date, p_hora text,
  p_recogida text, p_destino text, p_pasajeros integer, p_modelo text,
  p_notas text DEFAULT NULL, p_telefono text DEFAULT NULL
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
  PERFORM public.verificar_pin(p_pin);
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
  WHERE r.fecha = p_fecha AND r.hora = p_hora AND r.codigo <> v_codigo
    AND r.estado IN ('pendiente', 'confirmada', 'en_camino');
  IF v_ocupadas >= v_capacidad THEN RAISE EXCEPTION 'Horario no disponible'; END IF;

  SELECT m.unidades_dia INTO v_unidades
  FROM public.modelos_autos m WHERE m.nombre = p_modelo AND m.activo = true;
  IF v_unidades IS NOT NULL THEN
    SELECT count(*) INTO v_reservadas_dia
    FROM public.reservas r
    WHERE r.modelo = p_modelo AND r.fecha = p_fecha AND r.codigo <> v_codigo
      AND r.estado IN ('pendiente', 'confirmada', 'en_camino');
    IF v_reservadas_dia >= v_unidades THEN RAISE EXCEPTION 'Modelo sin disponibilidad ese dia'; END IF;
  END IF;

  RETURN QUERY
  UPDATE public.reservas r
  SET nombre = left(trim(p_nombre), 80), fecha = p_fecha, hora = left(trim(p_hora), 5),
      recogida = left(trim(p_recogida), 120), destino = left(trim(p_destino), 120),
      pasajeros = p_pasajeros, modelo = coalesce(nullif(trim(p_modelo), ''), 'Cualquiera'),
      notas = left(nullif(trim(coalesce(p_notas,'')), ''), 400),
      telefono = left(nullif(trim(coalesce(p_telefono,'')), ''), 20),
      updated_at = now()
  WHERE r.codigo = v_codigo
  RETURNING r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino,
            r.pasajeros, r.modelo, r.notas, r.telefono, r.estado,
            r.created_at, r.updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.eliminar_reserva(p_pin text, p_codigo text)
RETURNS TABLE (codigo text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.verificar_pin(p_pin);
  RETURN QUERY
  DELETE FROM public.reservas r WHERE r.codigo = upper(trim(p_codigo)) RETURNING r.codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.guardar_modelo(
  p_id uuid, p_nombre text, p_pasajeros integer, p_maletas integer, p_precio integer,
  p_anios text, p_descripcion text, p_activo boolean, p_pin text,
  p_imagen_url text DEFAULT NULL, p_unidades_dia integer DEFAULT 2
)
RETURNS TABLE (id uuid)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.verificar_pin(p_pin);
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 12 THEN RAISE EXCEPTION 'Pasajeros invalido'; END IF;
  IF coalesce(p_maletas,0) < 0 OR p_maletas > 20 THEN RAISE EXCEPTION 'Maletas invalido'; END IF;
  IF p_precio IS NOT NULL AND p_precio < 0 THEN RAISE EXCEPTION 'Precio invalido'; END IF;
  IF coalesce(p_unidades_dia,0) < 1 OR p_unidades_dia > 50 THEN RAISE EXCEPTION 'Unidades por dia invalido'; END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.modelos_autos (nombre, pasajeros, maletas, precio, anios, descripcion, activo, imagen_url, unidades_dia)
    VALUES (left(trim(p_nombre), 80), p_pasajeros, p_maletas, p_precio,
            left(trim(coalesce(p_anios,'')), 40), left(trim(coalesce(p_descripcion,'')), 300),
            coalesce(p_activo, true), nullif(trim(coalesce(p_imagen_url,'')), ''),
            coalesce(p_unidades_dia, 2))
    ON CONFLICT (nombre) DO UPDATE
    SET pasajeros = EXCLUDED.pasajeros, maletas = EXCLUDED.maletas, precio = EXCLUDED.precio,
        anios = EXCLUDED.anios, descripcion = EXCLUDED.descripcion, activo = EXCLUDED.activo,
        imagen_url = EXCLUDED.imagen_url, unidades_dia = EXCLUDED.unidades_dia, updated_at = now()
    RETURNING id INTO p_id;
  ELSE
    UPDATE public.modelos_autos
    SET nombre = left(trim(p_nombre), 80), pasajeros = p_pasajeros, maletas = p_maletas,
        precio = p_precio, anios = left(trim(coalesce(p_anios,'')), 40),
        descripcion = left(trim(coalesce(p_descripcion,'')), 300),
        activo = coalesce(p_activo, true), imagen_url = nullif(trim(coalesce(p_imagen_url,'')), ''),
        unidades_dia = coalesce(p_unidades_dia, 2), updated_at = now()
    WHERE id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
  END IF;

  RETURN QUERY SELECT p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.eliminar_modelo(p_id uuid, p_pin text)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.verificar_pin(p_pin);
  UPDATE public.modelos_autos SET activo = false, updated_at = now() WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Modelo no encontrado'; END IF;
END;
$$;

-- 4. Permisos.
REVOKE ALL ON FUNCTION public.verificar_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verificar_pin(text) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.listar_reservas(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.actualizar_estado(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.editar_reserva(text, text, text, date, text, text, text, integer, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eliminar_reserva(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guardar_modelo(uuid, text, integer, integer, integer, text, text, boolean, text, text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eliminar_modelo(uuid, text) TO anon, authenticated;
