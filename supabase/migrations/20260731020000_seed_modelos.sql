-- ============================================================================
-- Varadero Taxi Dreams — seed de modelos iniciales (los 3 de la flota actual)
--
-- APLICAR en el SQL Editor del proyecto en Lovable.
-- Re-ejecutable: usa ON CONFLICT, no duplica.
-- ============================================================================

INSERT INTO public.modelos_autos (nombre, pasajeros, maletas, precio, anios, descripcion, activo)
VALUES
  (
    'Mercedes-Benz C200',
    4,
    3,
    25,
    '2015 - 2018',
    'Sedan ejecutivo para traslados desde el aeropuerto Juan Gualberto Gomez, negocios y parejas.',
    true
  ),
  (
    'Mercedes-Benz B180',
    4,
    4,
    22,
    '2016 - 2018',
    'Amplio y comodo, ideal para familias con equipaje o compras en la ciudad.',
    true
  ),
  (
    'Mercedes-Benz GLA180',
    4,
    4,
    30,
    '2017 - 2018',
    'SUV con altura extra para excursiones a Matanzas, Cardenas y el Valle de Yumuri.',
    true
  )
ON CONFLICT (nombre) DO NOTHING;
