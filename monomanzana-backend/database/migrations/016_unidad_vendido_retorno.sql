-- Migración 016: permitir la transición vendido -> disponible
--
-- La anulación de una venta de iPhone (devolverUnidad en
-- inventario.service.js) devuelve la unidad a 'disponible', pero el
-- trigger de la migración 006 trataba 'vendido' como estado terminal
-- y bloqueaba la operación. Se permite únicamente el retorno a
-- 'disponible' (anulación/devolución); 'dado_de_baja' sigue siendo
-- terminal y 'vendido' no puede saltar a otro estado distinto.

CREATE OR REPLACE FUNCTION fn_transicion_estado_unidad()
RETURNS TRIGGER AS $$
BEGIN
  -- Si el estado no cambia, permitir la actualización sin validar transición
  IF NEW.estado = OLD.estado THEN
    RETURN NEW;
  END IF;

  -- dado_de_baja es terminal: no admite ningún cambio de estado
  IF OLD.estado = 'dado_de_baja' THEN
    RAISE EXCEPTION
      'La unidad % está en estado terminal (%) y no puede cambiar de estado.',
      OLD.id, OLD.estado;
  END IF;

  -- Transiciones permitidas:
  --   disponible  → vendido, en_servicio, dado_de_baja
  --   en_servicio → disponible, dado_de_baja
  --   vendido     → disponible (anulación de venta o devolución)
  IF NOT (
    (OLD.estado = 'disponible'  AND NEW.estado IN ('vendido', 'en_servicio', 'dado_de_baja')) OR
    (OLD.estado = 'en_servicio' AND NEW.estado IN ('disponible', 'dado_de_baja'))    OR
    (OLD.estado = 'vendido'     AND NEW.estado = 'disponible')
  ) THEN
    RAISE EXCEPTION 'Transicion no permitida: % → %', OLD.estado, NEW.estado;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
