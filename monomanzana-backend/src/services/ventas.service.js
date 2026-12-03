const { descontarStock, devolverUnidad } = require('./inventario.service');

// Genera un número de factura único: MM-YYYYMMDD-XXXXXX
function generarNumeroFactura() {
  const fecha = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const sufijo = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `MM-${fecha}-${sufijo}`;
}

// Descontar stock de todos los items dentro de la transacción externa.
async function descontarStockVenta(client, items, usuarioId, ventaId) {
  for (const item of items) {
    await descontarStock(client, {
      variante_id:   item.variante_id,
      cantidad:      item.cantidad,
      identificador: item.identificador || null,
      motivo:        `Venta #${ventaId}`,
      usuario_id:    usuarioId,
    });
  }
}

// Devolver el stock de una venta anulada.
// iPhones: usa devolverUnidad (verifica estado 'vendido' antes de revertir).
// Repuestos/accesorios: bloquea la fila de inventario antes de sumar.
async function devolverStockVenta(client, detalles, usuarioId, ventaId) {
  for (const d of detalles) {
    if (d.unidad_fisica_id) {
      await devolverUnidad(client, {
        unidad_fisica_id: d.unidad_fisica_id,
        motivo:           `Anulación venta #${ventaId}`,
        usuario_id:       usuarioId,
      });
    } else {
      const v = await client.query(
        `SELECT p.id AS producto_id
         FROM variantes_producto v
         JOIN productos p ON v.producto_id = p.id
         WHERE v.id = $1`,
        [d.variante_id]
      );
      if (!v.rows[0]) throw new Error(`Variante ${d.variante_id} no encontrada al devolver stock.`);

      await client.query(
        'SELECT id FROM inventario WHERE variante_id = $1 FOR UPDATE',
        [d.variante_id]
      );

      await client.query(
        'UPDATE inventario SET cantidad = cantidad + $1, updated_at = NOW() WHERE variante_id = $2',
        [d.cantidad, d.variante_id]
      );

      await client.query(
        `INSERT INTO movimientos_inventario
           (variante_id, producto_id, tipo, cantidad, motivo, usuario_id)
         VALUES ($1, $2, 'entrada', $3, $4, $5)`,
        [d.variante_id, v.rows[0].producto_id, d.cantidad, `Anulación venta #${ventaId}`, usuarioId]
      );
    }
  }
}

// Registrar un movimiento de ingreso en caja por cada medio de pago con importe > 0.
// Parámetros:
//   sesionId       — id de la sesión de caja abierta
//   montoEfectivo  — importe cobrado en efectivo (puede ser 0)
//   montoTarjeta   — importe cobrado con tarjeta (puede ser 0)
//   montoTransf    — importe cobrado por transferencia (puede ser 0)
//   ventaId        — id de la venta para vincular con referencia_venta_id
//   metodoPago     — descripción del método para el concepto
async function registrarMovimientosCajaVenta(client, {
  sesionId, montoEfectivo, montoTarjeta, montoTransf, ventaId, metodoPago,
}) {
  const concepto = `Venta #${ventaId} - ${metodoPago}`;

  if (montoEfectivo > 0) {
    await client.query(
      `INSERT INTO movimientos_caja (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
       VALUES ($1, 'ingreso', $2, $3, $4, 'efectivo')`,
      [sesionId, montoEfectivo, concepto, ventaId]
    );
  }
  if (montoTarjeta > 0) {
    await client.query(
      `INSERT INTO movimientos_caja (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
       VALUES ($1, 'ingreso', $2, $3, $4, 'tarjeta')`,
      [sesionId, montoTarjeta, concepto, ventaId]
    );
  }
  if (montoTransf > 0) {
    await client.query(
      `INSERT INTO movimientos_caja (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
       VALUES ($1, 'ingreso', $2, $3, $4, 'transferencia')`,
      [sesionId, montoTransf, concepto, ventaId]
    );
  }
}

// Revertir en caja los importes de una venta anulada.
// Lee los montos almacenados en la venta para registrar el egreso con el medio correcto.
// Solo el efectivo afecta el saldo físico de caja, pero todos los medios quedan en el historial.
async function revertirMovimientosCajaVenta(client, {
  sesionId, montoEfectivo, montoTarjeta, montoTransf, ventaId,
}) {
  const concepto = `Anulación venta #${ventaId}`;

  if (montoEfectivo > 0) {
    await client.query(
      `INSERT INTO movimientos_caja (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
       VALUES ($1, 'egreso', $2, $3, $4, 'efectivo')`,
      [sesionId, montoEfectivo, concepto, ventaId]
    );
  }
  if (montoTarjeta > 0) {
    await client.query(
      `INSERT INTO movimientos_caja (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
       VALUES ($1, 'egreso', $2, $3, $4, 'tarjeta')`,
      [sesionId, montoTarjeta, concepto, ventaId]
    );
  }
  if (montoTransf > 0) {
    await client.query(
      `INSERT INTO movimientos_caja (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
       VALUES ($1, 'egreso', $2, $3, $4, 'transferencia')`,
      [sesionId, montoTransf, concepto, ventaId]
    );
  }
}

// Alias de compatibilidad: usado por código existente que solo maneja efectivo.
// Mantiene el comportamiento anterior sin romper integraciones actuales.
async function registrarMovimientoCaja(client, { sesionId, monto, ventaId, metodoPago }) {
  return registrarMovimientosCajaVenta(client, {
    sesionId,
    montoEfectivo:  metodoPago === 'tarjeta' || metodoPago === 'transferencia' ? 0 : monto,
    montoTarjeta:   metodoPago === 'tarjeta'        ? monto : 0,
    montoTransf:    metodoPago === 'transferencia'  ? monto : 0,
    ventaId,
    metodoPago,
  });
}

async function revertirMovimientoCaja(client, { sesionId, monto, ventaId }) {
  return revertirMovimientosCajaVenta(client, {
    sesionId,
    montoEfectivo: monto,
    montoTarjeta:  0,
    montoTransf:   0,
    ventaId,
  });
}

module.exports = {
  generarNumeroFactura,
  descontarStockVenta,
  devolverStockVenta,
  registrarMovimientosCajaVenta,
  revertirMovimientosCajaVenta,
  // Alias de compatibilidad
  registrarMovimientoCaja,
  revertirMovimientoCaja,
};
