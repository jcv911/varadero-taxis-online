CREATE TABLE public.reservas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  nombre text NOT NULL,
  fecha date NOT NULL,
  hora text NOT NULL,
  recogida text NOT NULL,
  destino text NOT NULL,
  pasajeros integer NOT NULL DEFAULT 1,
  modelo text NOT NULL DEFAULT 'Cualquiera',
  notas text,
  estado text NOT NULL DEFAULT 'pendiente',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reservas_estado_check CHECK (estado IN ('pendiente','confirmada','en_camino','completada','cancelada')),
  CONSTRAINT reservas_pasajeros_check CHECK (pasajeros BETWEEN 1 AND 4)
);

GRANT ALL ON public.reservas TO service_role;

ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER reservas_set_updated_at
BEFORE UPDATE ON public.reservas
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.generar_codigo_reserva()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  intento text;
  i integer;
BEGIN
  LOOP
    intento := 'VRD-';
    FOR i IN 1..6 LOOP
      intento := intento || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.reservas r WHERE r.codigo = intento);
  END LOOP;
  RETURN intento;
END;
$$;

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
BEGIN
  IF length(trim(coalesce(p_nombre,''))) < 2 THEN RAISE EXCEPTION 'Nombre invalido'; END IF;
  IF length(trim(coalesce(p_recogida,''))) < 3 THEN RAISE EXCEPTION 'Punto de recogida invalido'; END IF;
  IF length(trim(coalesce(p_destino,''))) < 3 THEN RAISE EXCEPTION 'Destino invalido'; END IF;
  IF p_fecha < (now() AT TIME ZONE 'America/Havana')::date - 1 THEN RAISE EXCEPTION 'Fecha invalida'; END IF;
  IF coalesce(p_pasajeros,0) < 1 OR p_pasajeros > 4 THEN RAISE EXCEPTION 'Numero de pasajeros invalido'; END IF;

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
    left(nullif(trim(coalesce(p_notas,'')), ''), 400)
  );

  RETURN QUERY
  SELECT r.codigo, r.estado, r.created_at FROM public.reservas r WHERE r.codigo = v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.consultar_reserva(p_codigo text)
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.codigo, r.nombre, r.fecha, r.hora, r.recogida, r.destino, r.pasajeros,
         r.modelo, r.notas, r.estado, r.created_at, r.updated_at
  FROM public.reservas r
  WHERE upper(trim(p_codigo)) = r.codigo
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consultar_reserva(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generar_codigo_reserva() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.crear_reserva(text, date, text, text, text, integer, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consultar_reserva(text) TO anon, authenticated;