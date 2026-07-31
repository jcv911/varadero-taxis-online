-- ============================================================================
-- Varadero Taxi Dreams — candado anti fuerza bruta sobre el PIN
--
-- NOTA: el contador de intentos se gestiona en el NAVEGADOR (cliente), porque
-- en Supabase cada RPC corre en su propia transaccion y un RAISE EXCEPTION
-- revierte cualquier escritura previa (el contador en BD nunca persiste).
-- La validacion real del PIN sigue ocurriendo AQUI (funciones SECURITY DEFINER),
-- que es la proteccion de fondo.
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

-- 1. verificar_pin: valida el PIN. Simple y estable (sin escritura que se revierta).
CREATE OR REPLACE FUNCTION public.verificar_pin(p_pin text)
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
END;
$$;

-- 2. Reaplicar verificar_pin en las RPC que validan PIN (idempotente).
CREATE OR REPLACE FUNCTION public.listar_reservas(p_pin text)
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

-- 3. Permisos (la tabla pin_intentos ya no se usa; se deja pero vacia).
GRANT EXECUTE ON FUNCTION public.verificar_pin(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_reservas(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.actualizar_estado(text, text, text) TO anon, authenticated;
