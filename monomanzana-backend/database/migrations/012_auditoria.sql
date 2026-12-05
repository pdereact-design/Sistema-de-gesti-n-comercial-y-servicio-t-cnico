-- Migración 012: Historial de auditoría
--
-- Registra quién realizó cada cambio importante (crear, editar, activar o
-- desactivar) sobre usuarios, productos, variantes, categorías, modelos y
-- clientes. Permite conservar la trazabilidad exigida por el backlog
-- (PB-07 · Registro de acciones importantes).

CREATE TABLE IF NOT EXISTS auditoria (
  id           SERIAL PRIMARY KEY,
  usuario_id   INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  tabla        VARCHAR(60)  NOT NULL,
  registro_id  INTEGER,
  accion       VARCHAR(20)  NOT NULL CHECK (accion IN ('crear', 'editar', 'estado')),
  datos_antes  JSONB,
  datos_despues JSONB,
  created_at   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_tabla_registro
  ON auditoria (tabla, registro_id);

CREATE INDEX IF NOT EXISTS idx_auditoria_fecha
  ON auditoria (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_usuario
  ON auditoria (usuario_id);
