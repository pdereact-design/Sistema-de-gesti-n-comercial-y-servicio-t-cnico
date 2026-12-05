const { consumirRepuesto } = require('./inventario.service');

// Genera número de orden único.
function generarNumeroOrden() {
  const fecha = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const sufijo = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `ST-${fecha}-${sufijo}`;
}

// Transiciones de estado permitidas.
const TRANSICIONES = {
  recibido: ['diagnostico', 'cancelado'],
  diagnostico: ['presupuesto', 'en_reparacion', 'esperando_repuesto', 'cancelado'],
  presupuesto: ['aprobado', 'diagnostico', 'cancelado'],
  aprobado: ['en_reparacion', 'cancelado'],
  en_reparacion: ['esperando_repuesto', 'revision_final', 'listo'],
  esperando_repuesto: ['en_reparacion', 'revision_final'],
  revision_final: ['listo', 'en_reparacion'],
  listo: ['entregado'],
  entregado: [],
  cancelado: [],
};

function transicionValida(estadoActual, estadoNuevo) {
  return (TRANSICIONES[estadoActual] || []).includes(estadoNuevo);
}

// Agrega un repuesto y descuenta stock dentro de la transacción externa.
async function agregarRepuestoOrden(client, { ordenId, varianteId, cantidad, usuarioId }) {
  const v = await client.query(
    `SELECT v.id, v.precio_venta, v.activo,
            p.id AS producto_id, p.tipo, p.activo AS producto_activo
     FROM variantes_producto v
     JOIN productos p ON v.producto_id = p.id
     WHERE v.id = $1`,
    [varianteId]
  );

  if (v.rows.length === 0) throw new Error('Variante no encontrada.');
  if (!v.rows[0].activo || !v.rows[0].producto_activo) {
    throw new Error('Variante o producto desactivado.');
  }
  if (v.rows[0].tipo === 'iphone') {
    throw new Error('No se pueden usar iPhones como repuesto en una orden.');
  }

  const precio = Number(v.rows[0].precio_venta);
  const productoId = v.rows[0].producto_id;
  const subtotal = Number((precio * cantidad).toFixed(2));

  await consumirRepuesto(client, {
    variante_id: varianteId,
    cantidad,
    motivo: `Orden servicio #${ordenId}`,
    usuario_id: usuarioId,
  });

  const result = await client.query(
    `INSERT INTO repuestos_orden
       (orden_id, producto_id, variante_id, cantidad, precio_unitario, subtotal)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [ordenId, productoId, varianteId, cantidad, precio, subtotal]
  );

  return result.rows[0];
}

// Devuelve al inventario los repuestos de una orden cancelada.
async function devolverRepuestosOrden(client, { ordenId, usuarioId }) {
  const repuestos = await client.query(
    'SELECT variante_id, cantidad FROM repuestos_orden WHERE orden_id = $1',
    [ordenId]
  );

  for (const repuesto of repuestos.rows) {
    if (!repuesto.variante_id) continue;

    const variante = await client.query(
      `SELECT p.id AS producto_id
       FROM variantes_producto vp
       JOIN productos p ON vp.producto_id = p.id
       WHERE vp.id = $1`,
      [repuesto.variante_id]
    );

    if (!variante.rows[0]) continue;

    const inventario = await client.query(
      'SELECT id FROM inventario WHERE variante_id = $1 FOR UPDATE',
      [repuesto.variante_id]
    );

    if (inventario.rows.length === 0) {
      throw new Error(`No existe inventario para la variante ${repuesto.variante_id}.`);
    }

    await client.query(
      `UPDATE inventario
       SET cantidad = cantidad + $1, updated_at = NOW()
       WHERE variante_id = $2`,
      [repuesto.cantidad, repuesto.variante_id]
    );

    await client.query(
      `INSERT INTO movimientos_inventario
         (variante_id, producto_id, tipo, cantidad, motivo, usuario_id)
       VALUES ($1, $2, 'entrada', $3, $4, $5)`,
      [
        repuesto.variante_id,
        variante.rows[0].producto_id,
        repuesto.cantidad,
        `Cancelación orden #${ordenId}`,
        usuarioId,
      ]
    );
  }
}

// Registra un movimiento en caja por cada medio de pago utilizado.
// La transacción debe ser iniciada y confirmada por el controlador.
async function registrarCobroEnCaja(client, {
  sesionId,
  montoEfectivo = 0,
  montoTarjeta = 0,
  montoTransferencia = 0,
  ordenId,
}) {
  const pagos = [
    { medio: 'efectivo', monto: Number(montoEfectivo) },
    { medio: 'tarjeta', monto: Number(montoTarjeta) },
    { medio: 'transferencia', monto: Number(montoTransferencia) },
  ];

  for (const pago of pagos) {
    if (!Number.isFinite(pago.monto) || pago.monto < 0) {
      throw new Error(`Importe inválido para ${pago.medio}.`);
    }
  }

  const hayImportes = pagos.some(pago => pago.monto > 0);
  if (hayImportes && !sesionId) {
    throw new Error('Se necesita una sesión de caja abierta para registrar el cobro.');
  }

  for (const pago of pagos) {
    if (pago.monto === 0) continue;

    await client.query(
      `INSERT INTO movimientos_caja
         (sesion_id, tipo, monto, concepto, medio_pago)
       VALUES ($1, 'ingreso', $2, $3, $4)`,
      [
        sesionId,
        pago.monto,
        `Orden servicio #${ordenId} - ${pago.medio}`,
        pago.medio,
      ]
    );
  }
}

module.exports = {
  generarNumeroOrden,
  transicionValida,
  agregarRepuestoOrden,
  devolverRepuestosOrden,
  registrarCobroEnCaja,
};
