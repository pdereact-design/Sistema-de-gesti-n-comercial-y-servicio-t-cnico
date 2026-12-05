const pool = require('../config/db');

// Registra un cambio relevante en la tabla auditoria (migración 012).
// Es de mejor esfuerzo: nunca interrumpe la operación principal si falla.
//
//   registrarAuditoria(req.user, 'productos', id, 'editar', antes, despues)
const registrarAuditoria = (usuario, tabla, registroId, accion, datosAntes, datosDespues) => {
  pool
    .query(
      `INSERT INTO auditoria (usuario_id, tabla, registro_id, accion, datos_antes, datos_despues)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        usuario?.id ?? null,
        tabla,
        registroId ?? null,
        accion,
        datosAntes ? JSON.stringify(datosAntes) : null,
        datosDespues ? JSON.stringify(datosDespues) : null,
      ]
    )
    .catch(() => {
      // La auditoría no debe romper la operación de negocio.
    });
};

module.exports = { registrarAuditoria };
