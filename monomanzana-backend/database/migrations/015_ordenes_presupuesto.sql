-- Migración 015: monto de presupuesto en órdenes de servicio (Fase_02).
-- Registra la cotización formal presentada al cliente. Se captura durante el
-- diagnóstico y puede congelarse automáticamente al pasar al estado
-- 'presupuesto'. El 'total' sigue representando el costo final real.

ALTER TABLE ordenes_servicio
  ADD COLUMN IF NOT EXISTS monto_presupuesto NUMERIC(10,2);
