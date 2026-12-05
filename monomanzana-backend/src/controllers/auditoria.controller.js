const pool = require('../config/db');

// GET /api/auditoria
// Historial de acciones importantes. Solo administradores.
// Filtros opcionales: tabla, registro_id, accion, fecha_desde, fecha_hasta, limite.
const getAuditoria = async (req, res, next) => {
  try {
    const { tabla, registro_id, accion, fecha_desde, fecha_hasta } = req.query;

    const condiciones = [];
    const params = [];

    if (tabla !== undefined) {
      const valor = String(tabla).trim();
      if (!/^[a-z_]{1,60}$/.test(valor)) {
        return res.status(400).json({
          success: false,
          message: 'El filtro tabla no es válido.',
        });
      }
      params.push(valor);
      condiciones.push(`a.tabla = $${params.length}`);
    }

    if (registro_id !== undefined) {
      const id = Number(registro_id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: 'registro_id debe ser un número entero positivo.',
        });
      }
      params.push(id);
      condiciones.push(`a.registro_id = $${params.length}`);
    }

    if (accion !== undefined) {
      const valor = String(accion).trim();
      if (!/^[a-z_]{1,20}$/.test(valor)) {
        return res.status(400).json({
          success: false,
          message: 'El filtro accion no es válido.',
        });
      }
      params.push(valor);
      condiciones.push(`a.accion = $${params.length}`);
    }

    if (fecha_desde !== undefined) {
      const fecha = new Date(fecha_desde);
      if (Number.isNaN(fecha.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'fecha_desde debe ser una fecha válida.',
        });
      }
      params.push(fecha);
      condiciones.push(`a.created_at >= $${params.length}`);
    }

    if (fecha_hasta !== undefined) {
      const fecha = new Date(fecha_hasta);
      if (Number.isNaN(fecha.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'fecha_hasta debe ser una fecha válida.',
        });
      }
      params.push(fecha);
      // fecha_hasta es inclusiva: se toma como fin del día indicado
      condiciones.push(`a.created_at < ($${params.length}::date + INTERVAL '1 day')`);
    }

    let limite = 100;
    if (req.query.limite !== undefined) {
      const valor = Number(req.query.limite);
      if (!Number.isInteger(valor) || valor < 1 || valor > 500) {
        return res.status(400).json({
          success: false,
          message: 'limite debe ser un entero entre 1 y 500.',
        });
      }
      limite = valor;
    }
    params.push(limite);

    const result = await pool.query(
      `SELECT
         a.id,
         a.tabla,
         a.registro_id,
         a.accion,
         a.datos_antes,
         a.datos_despues,
         a.created_at,
         u.id    AS usuario_id,
         u.nombre,
         u.apellido,
         u.email AS usuario_email
       FROM auditoria a
       LEFT JOIN usuarios u ON u.id = a.usuario_id
       ${condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT $${params.length}`,
      params
    );

    res.json({
      success: true,
      total: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAuditoria };
