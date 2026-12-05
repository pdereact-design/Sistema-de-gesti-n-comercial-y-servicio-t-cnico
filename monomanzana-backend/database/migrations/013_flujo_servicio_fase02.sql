-- Migración 013: flujo Fase_02 de servicio técnico y auditoría ampliada
--
-- Amplía los estados válidos de ordenes_servicio para el flujo
-- presupuesto -> aprobado -> reparación -> revisión final -> listo -> entregado
-- y amplía las acciones registrables en auditoria.

ALTER TABLE ordenes_servicio
  DROP CONSTRAINT IF EXISTS ordenes_servicio_estado_check;

ALTER TABLE ordenes_servicio
  ADD CONSTRAINT ordenes_servicio_estado_check
  CHECK (estado IN (
    'recibido', 'diagnostico', 'presupuesto', 'aprobado',
    'en_reparacion', 'esperando_repuesto', 'revision_final',
    'listo', 'entregado', 'cancelado'
  ));

ALTER TABLE auditoria
  DROP CONSTRAINT IF EXISTS auditoria_accion_check;

ALTER TABLE auditoria
  ADD CONSTRAINT auditoria_accion_check
  CHECK (accion IN (
    'crear', 'editar', 'estado', 'diagnostico', 'asignar_tecnico',
    'repuesto', 'cobro', 'cancelar', 'presupuesto', 'aprobado', 'revision'
  ));
