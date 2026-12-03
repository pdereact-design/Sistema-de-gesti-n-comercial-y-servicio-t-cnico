
-- Migración 010: Desglose de importes por medio de pago.
-- Agrega los importes de tarjeta y transferencia a ventas
-- y órdenes de servicio, conservando los registros existentes.

-- =============================================
-- 1. TABLA VENTAS
-- =============================================

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS monto_tarjeta
NUMERIC(10,2) NOT NULL DEFAULT 0;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS monto_transferencia
NUMERIC(10,2) NOT NULL DEFAULT 0;


-- =============================================
-- 2. TABLA ORDENES DE SERVICIO
-- =============================================

ALTER TABLE ordenes_servicio
ADD COLUMN IF NOT EXISTS monto_tarjeta
NUMERIC(10,2) NOT NULL DEFAULT 0;

ALTER TABLE ordenes_servicio
ADD COLUMN IF NOT EXISTS monto_transferencia
NUMERIC(10,2) NOT NULL DEFAULT 0;


-- =============================================
-- 3. VALIDAR IMPORTES DE VENTAS
-- =============================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ventas_monto_tarjeta_check'
          AND conrelid = 'ventas'::regclass
    ) THEN
        ALTER TABLE ventas
        ADD CONSTRAINT ventas_monto_tarjeta_check
        CHECK (monto_tarjeta >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ventas_monto_transferencia_check'
          AND conrelid = 'ventas'::regclass
    ) THEN
        ALTER TABLE ventas
        ADD CONSTRAINT ventas_monto_transferencia_check
        CHECK (monto_transferencia >= 0);
    END IF;
END $$;


-- =============================================
-- 4. VALIDAR IMPORTES DE SERVICIOS
-- =============================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ordenes_servicio_monto_tarjeta_check'
          AND conrelid = 'ordenes_servicio'::regclass
    ) THEN
        ALTER TABLE ordenes_servicio
        ADD CONSTRAINT ordenes_servicio_monto_tarjeta_check
        CHECK (monto_tarjeta >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ordenes_servicio_monto_transferencia_check'
          AND conrelid = 'ordenes_servicio'::regclass
    ) THEN
        ALTER TABLE ordenes_servicio
        ADD CONSTRAINT ordenes_servicio_monto_transferencia_check
        CHECK (monto_transferencia >= 0);
    END IF;
END $$;


-- =============================================
-- 5. RECUPERAR PAGOS HISTÓRICOS DE VENTAS
-- =============================================

-- Recuperar ventas pagadas exclusivamente con tarjeta.
UPDATE ventas
SET monto_tarjeta = total
WHERE metodo_pago = 'tarjeta'
  AND monto_efectivo = 0
  AND monto_tarjeta = 0
  AND monto_transferencia = 0;


-- Recuperar ventas pagadas exclusivamente por transferencia.
UPDATE ventas
SET monto_transferencia = total
WHERE metodo_pago = 'transferencia'
  AND monto_efectivo = 0
  AND monto_tarjeta = 0
  AND monto_transferencia = 0;


-- Las ventas mixtas históricas no se modifican porque
-- no conocemos la distribución completa de sus pagos.
-- Los registros de servicios existentes se conservan.
