-- ============================================================================
-- Varadero Taxi Dreams — limpiar la version vieja de crear_reserva (sin telefono)
--
-- Queda una version con 8 parametros (sin p_telefono) que ya no se usa y genera
-- ambiguedad con la nueva (9 params). La eliminamos para dejar solo la nueva.
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- ============================================================================

DROP FUNCTION IF EXISTS public.crear_reserva(text, date, text, text, text, integer, text, text);
