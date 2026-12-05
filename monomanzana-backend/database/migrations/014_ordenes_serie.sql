-- Migración 014: número de serie en órdenes de servicio (Fase_02).
-- Permite registrar IMEI o número de serie del equipo recibido y consultarlo
-- en el endpoint público de estado de orden.

ALTER TABLE ordenes_servicio
  ADD COLUMN IF NOT EXISTS serie VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_ordenes_servicio_serie
  ON ordenes_servicio (serie);
