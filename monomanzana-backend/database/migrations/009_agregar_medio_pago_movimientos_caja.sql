-- Migración 009: Agrega medio_pago a movimientos_caja
--
-- Permite distinguir entre efectivo, tarjeta y transferencia en cada movimiento.
-- Los 8 registros existentes quedan con 'efectivo' (valor por defecto).
-- El monto esperado en cierre de caja se recalcula solo con movimientos en efectivo.

ALTER TABLE movimientos_caja
  ADD COLUMN IF NOT EXISTS medio_pago VARCHAR(20) NOT NULL DEFAULT 'efectivo'
    CHECK (medio_pago IN ('efectivo', 'tarjeta', 'transferencia'));
