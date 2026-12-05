// Seed de datos de demostración para MonoManzana.
// Puebla usuarios por rol, clientes, órdenes de servicio en distintos
// estados, ventas con sus movimientos de caja e inventario, de forma
// coherente con lo que registraría la aplicación.
//
// Es idempotente: se puede ejecutar varias veces sin duplicar registros
// (usuarios por email, clientes por cédula, órdenes por numero_orden,
// ventas por numero_factura, sesión de caja por estado abierta).
//
// Uso:  node database/seed_demo.js
// Requiere: migraciones aplicadas y catálogo sembrado (db:seed:catalogo).

'use strict';

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

const DEMO_PASSWORDS = {
  ventas:   'ventas2026',
  almacen:  'almacen2026',
  tecnico:  'tecnico2026',
};

const USUARIOS_DEMO = [
  { nombre: 'Rosa',    apellido: 'Quispe Mamani',  email: 'ventas@demo.com',
    clave: DEMO_PASSWORDS.ventas,   rol: 'ventas' },
  { nombre: 'Bruno',   apellido: 'Vargas Ríos',    email: 'almacen@demo.com',
    clave: DEMO_PASSWORDS.almacen,  rol: 'almacen' },
  { nombre: 'Andrés',  apellido: 'Cuba Flores',    email: 'tecnico@demo.com',
    clave: DEMO_PASSWORDS.tecnico,  rol: 'tecnico' },
];

const CLIENTES = [
  { nombre: 'María Fernanda', apellido: 'Rojas Vega',      cedula: '456789123',
    email: 'mafer.rojas@mail.com',  telefono: '987654321',
    direccion: 'Av. Arequipa 1234, Lima' },
  { nombre: 'Carlos Alberto', apellido: 'Mendoza Ruiz',    cedula: '412356789',
    email: 'carlos.mendoza@mail.com', telefono: '912345678',
    direccion: 'Jr. de la Unión 456, Lima' },
  { nombre: 'Lucía Patricia',  apellido: 'Quispe Torres',   cedula: '467812359',
    email: 'lucia.quispe@mail.com', telefono: '945678123',
    direccion: 'Calle Los Pinos 789, San Isidro' },
  { nombre: 'Jorge Luis',      apellido: 'Castillo Paredes', cedula: '435698721',
    email: null,                     telefono: '976543210',
    direccion: 'Av. Brasil 321, Jesús María' },
];

// Órdenes de servicio con distintos estados para que la demo muestre
// todo el flujo. numero_orden con prefijo ST-DEMO para fácil consulta.
const ORDENES = [
  {
    numero: 'ST-DEMO-001', clienteIdx: 0, modelo: 'iPhone 13',
    imei: '359123450000001', serie: 'F17XQ2MDLK',
    capacidad: '128GB', color: 'Negro',
    condicion: 'El equipo no enciende desde ayer. Presenta humedad.',
    problema: 'El equipo no enciende',
    diagnostico: 'Se evidencia corrosión leve en placa. Se requiere limpieza con ultrasonido y cambio de batería.',
    estado: 'presupuesto', monto_presupuesto: 320, prioridad: 'alta',
    tecnicoIdx: 2, diasEstimados: 4,
  },
  {
    numero: 'ST-DEMO-002', clienteIdx: 1, modelo: 'iPhone 11',
    imei: '353987120000002', serie: 'C02XH7PQRT',
    capacidad: '64GB', color: 'Blanco',
    condicion: 'Pantalla rota por golpe. El touch no responde.',
    problema: 'Pantalla rota',
    diagnostico: 'Cambio de pantalla completo con touch. Batería al 82%.',
    estado: 'en_reparacion', prioridad: 'normal',
    tecnicoIdx: 2, diasEstimados: 2,
    trabajo: 'Pantalla retirada, instalando repuesto nuevo.',
  },
  {
    numero: 'ST-DEMO-003', clienteIdx: 2, modelo: 'iPhone 12',
    imei: '358741230000003', serie: 'D33YJ9WESU',
    capacidad: '128GB', color: 'Azul',
    condicion: 'Se apaga solo con 30% de batería.',
    problema: 'Se apaga solo',
    diagnostico: 'Batería degradada (78% salud). Se reemplaza batería original.',
    estado: 'entregado', prioridad: 'baja',
    tecnicoIdx: 2, diasEstimados: null,
    trabajo: 'Cambio de batería completado. Pruebas de carga OK.',
    cobrado: true, metodo_pago: 'efectivo',
    repuestos: [{ sku: 'REP-BAT-12', cantidad: 1 }],
    costo_mano_obra: 80,
  },
  {
    numero: 'ST-DEMO-004', clienteIdx: 3, modelo: 'iPhone 14 Pro',
    imei: '355612340000004', serie: 'G44ZK2NFVX',
    capacidad: '256GB', color: 'Morado',
    condicion: 'Cámara trasera con manchas. Falla de enfoque.',
    problema: 'Cámara no enfoca',
    estado: 'recibido', prioridad: 'normal',
    tecnicoIdx: null, diasEstimados: null,
  },
];

// Ventas de demostración. items referencian SKU de variantes del catálogo.
// iPhone: se vende una unidad física disponible (se marca 'vendido').
const VENTAS = [
  {
    numero: 'MM-DEMO-001', clienteIdx: 0, metodo: 'efectivo',
    items: [
      { sku: 'CABLE-USBC-1M', cantidad: 2 },
      { sku: 'TEMP-GEN-9H',  cantidad: 1 },
    ],
  },
  {
    numero: 'MM-DEMO-002', clienteIdx: 1, metodo: 'tarjeta',
    items: [
      { sku: 'AIRPODS4-STD', cantidad: 1 },
    ],
  },
  {
    numero: 'MM-DEMO-003', clienteIdx: 2, metodo: 'transferencia',
    items: [
      { sku: 'IPH15-128-NEG-NV', cantidad: 1, esIphone: true },
    ],
  },
];

async function obtenerOCrearUsuario(client, def, adminId) {
  const existe = await client.query('SELECT id FROM usuarios WHERE email = $1', [def.email]);
  if (existe.rows.length) return existe.rows[0].id;

  const rol = await client.query('SELECT id FROM roles WHERE nombre = $1', [def.rol]);
  if (!rol.rows.length) throw new Error(`Rol no encontrado: ${def.rol}`);

  const hash = await bcrypt.hash(def.clave, 12);
  const ins = await client.query(
    `INSERT INTO usuarios (nombre, apellido, email, password, rol_id)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [def.nombre, def.apellido, def.email, hash, rol.rows[0].id]
  );
  return ins.rows[0].id;
}

async function obtenerOCrearCliente(client, def) {
  const existe = await client.query('SELECT id FROM clientes WHERE cedula = $1', [def.cedula]);
  if (existe.rows.length) return existe.rows[0].id;

  const ins = await client.query(
    `INSERT INTO clientes (nombre, apellido, cedula, email, telefono, direccion)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [def.nombre, def.apellido, def.cedula, def.email, def.telefono, def.direccion]
  );
  return ins.rows[0].id;
}

async function variantePorSku(client, sku) {
  const r = await client.query(
    `SELECT v.id AS variante_id, v.precio_venta, v.producto_id, p.tipo
     FROM variantes_producto v JOIN productos p ON p.id = v.producto_id
     WHERE v.sku = $1`, [sku]);
  if (!r.rows.length) throw new Error(`Variante no encontrada: ${sku}`);
  return r.rows[0];
}

async function descontarInventario(client, { varianteId, productoId, cantidad, motivo, usuarioId }) {
  await client.query(
    'UPDATE inventario SET cantidad = cantidad - $1, updated_at = NOW() WHERE variante_id = $2',
    [cantidad, varianteId]);
  await client.query(
    `INSERT INTO movimientos_inventario
       (variante_id, producto_id, tipo, cantidad, motivo, usuario_id)
     VALUES ($1,$2,'salida',$3,$4,$5)`,
    [varianteId, productoId, cantidad, motivo, usuarioId]);
}

async function registrarAuditoria(client, { usuarioId, tabla, registroId, accion, datosDespues }) {
  await client.query(
    `INSERT INTO auditoria (usuario_id, tabla, registro_id, accion, datos_despues)
     VALUES ($1,$2,$3,$4,$5)`,
    [usuarioId, tabla, registroId, accion, JSON.stringify(datosDespues || {})]);
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const admin = await client.query(
      "SELECT id FROM usuarios WHERE email = 'admin@monomanzana.com'");
    if (!admin.rows.length) throw new Error('Ejecuta primero npm run db:seed (admin).');
    const adminId = admin.rows[0].id;

    // ---- Usuarios demo ----
    const userIds = {};
    for (const u of USUARIOS_DEMO) {
      userIds[u.rol] = await obtenerOCrearUsuario(client, u, adminId);
      console.log(`✔ usuario ${u.email} (${u.rol})`);
    }
    const tecnicoId = userIds.tecnico;

    // ---- Clientes ----
    const clienteIds = [];
    for (const c of CLIENTES) {
      clienteIds.push(await obtenerOCrearCliente(client, c));
      console.log(`✔ cliente ${c.nombre} ${c.apellido}`);
    }

    // ---- Órdenes de servicio ----
    const modeloIds = {};
    for (const nombre of ['iPhone 11', 'iPhone 12', 'iPhone 13', 'iPhone 14 Pro']) {
      const m = await client.query('SELECT id FROM modelos_iphone WHERE nombre = $1', [nombre]);
      modeloIds[nombre] = m.rows[0]?.id || null;
    }

    let repuestoBateriaId = null;
    for (const o of ORDENES) {
      const yaExiste = await client.query(
        'SELECT id FROM ordenes_servicio WHERE numero_orden = $1', [o.numero]);
      if (yaExiste.rows.length) { console.log(`· orden ${o.numero} ya existe, omitida`); continue; }

      const fechaEstimada = o.diasEstimados != null
        ? new Date(Date.now() + o.diasEstimados * 86400000).toISOString().slice(0, 10)
        : null;

      let total = 0;
      if (o.repuestos) {
        for (const rep of o.repuestos) {
          const v = await variantePorSku(client, rep.sku);
          total += Number(v.precio_venta) * rep.cantidad;
          if (rep.sku === 'REP-BAT-12') repuestoBateriaId = v.variante_id;
        }
      }
      total += Number(o.costo_mano_obra || 0);

      const ins = await client.query(
        `INSERT INTO ordenes_servicio
           (numero_orden, cliente_id, tecnico_id, recibido_por,
            modelo_iphone_id, imei, serie, capacidad, color,
            condicion_entrada, problema_reportado, diagnostico,
            trabajo_realizado, estado, prioridad, fecha_estimada,
            monto_presupuesto, costo_mano_obra, total, cobrado, metodo_pago, monto_efectivo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
         RETURNING id`,
        [
          o.numero, clienteIds[o.clienteIdx], o.tecnicoIdx != null ? tecnicoId : null, adminId,
          modeloIds[o.modelo], o.imei, o.serie, o.capacidad, o.color,
          o.condicion, o.problema, o.diagnostico || null, o.trabajo || null,
          o.estado, o.prioridad, fechaEstimada,
          o.monto_presupuesto || null, o.costo_mano_obra || 0, total,
          o.cobrado || false, o.metodo_pago || null,
          o.metodo_pago === 'efectivo' ? total : 0,
        ]);
      const ordenId = ins.rows[0].id;

      // Repuestos de la orden: insertar detalle y descontar inventario
      // (igual que hace agregarRepuestoOrden en la app).
      if (o.repuestos) {
        for (const rep of o.repuestos) {
          const v = await variantePorSku(client, rep.sku);
          const precio = Number(v.precio_venta);
          const subtotal = Number((precio * rep.cantidad).toFixed(2));
          await client.query(
            `INSERT INTO repuestos_orden
               (orden_id, producto_id, variante_id, descripcion, cantidad, precio_unitario, subtotal)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [ordenId, v.producto_id, v.variante_id,
             `Repuesto orden ${o.numero}`, rep.cantidad, precio, subtotal]);
          await descontarInventario(client, {
            varianteId: v.variante_id, productoId: v.producto_id,
            cantidad: rep.cantidad, motivo: `Orden servicio #${ordenId}`,
            usuarioId: tecnicoId,
          });
        }
      }

      await registrarAuditoria(client, {
        usuarioId: adminId, tabla: 'ordenes_servicio', registroId: ordenId,
        accion: 'crear', datosDespues: { numero_orden: o.numero, estado: o.estado },
      });
      console.log(`✔ orden ${o.numero} (${o.estado})`);
    }

    // ---- Sesión de caja abierta para el admin ----
    const sesionAbierta = await client.query(
      "SELECT id FROM sesiones_caja WHERE usuario_id = $1 AND estado = 'abierta'",
      [adminId]);
    let sesionId = sesionAbierta.rows[0]?.id;
    if (!sesionId) {
      const s = await client.query(
        `INSERT INTO sesiones_caja (usuario_id, monto_apertura, estado, observaciones)
         VALUES ($1, 200, 'abierta', 'Sesión de demostración') RETURNING id`,
        [adminId]);
      sesionId = s.rows[0].id;
      console.log('✔ sesión de caja abierta (admin)');
    } else {
      console.log('· sesión de caja abierta ya existe, se reutiliza');
    }

    // ---- Ventas ----
    for (const v of VENTAS) {
      const yaExiste = await client.query(
        'SELECT id FROM ventas WHERE numero_factura = $1', [v.numero]);
      if (yaExiste.rows.length) { console.log(`· venta ${v.numero} ya existe, omitida`); continue; }

      let subtotal = 0;
      const lineas = [];

      for (const item of v.items) {
        const variante = await variantePorSku(client, item.sku);
        const precio = Number(variante.precio_venta);
        const sub = Number((precio * item.cantidad).toFixed(2));
        subtotal += sub;
        lineas.push({ ...item, ...variante, precio, sub });
      }
      const total = Number(subtotal.toFixed(2));

      const venta = await client.query(
        `INSERT INTO ventas
           (numero_factura, cliente_id, usuario_id, subtotal, descuento, impuesto,
            total, metodo_pago, estado,
            monto_efectivo, monto_tarjeta, monto_transferencia)
         VALUES ($1,$2,$3,$4,0,0,$5,$6,'completada',
                 $7,$8,$9) RETURNING id`,
        [
          v.numero, clienteIds[v.clienteIdx] ?? null, adminId, subtotal, total, v.metodo,
          v.metodo === 'efectivo' ? total : 0,
          v.metodo === 'tarjeta' ? total : 0,
          v.metodo === 'transferencia' ? total : 0,
        ]);
      const ventaId = venta.rows[0].id;

      for (const l of lineas) {
        let unidadFisicaId = null;

        if (l.esIphone) {
          // Tomar una unidad disponible de esta variante y marcarla vendida.
          const unidad = await client.query(
            `SELECT id FROM unidades_fisicas
             WHERE variante_id = $1 AND estado = 'disponible' LIMIT 1 FOR UPDATE`,
            [l.variante_id]);
          if (!unidad.rows.length) throw new Error(`Sin unidades disponibles para ${l.sku}`);
          unidadFisicaId = unidad.rows[0].id;
          await client.query(
            `UPDATE unidades_fisicas SET estado = 'vendido', updated_at = NOW() WHERE id = $1`,
            [unidadFisicaId]);
          await client.query(
            `INSERT INTO movimientos_inventario
               (variante_id, producto_id, tipo, cantidad, motivo, usuario_id, unidad_fisica_id)
             VALUES ($1,$2,'salida',1,$3,$4,$5)`,
            [l.variante_id, l.producto_id, `Venta #${ventaId}`, adminId, unidadFisicaId]);
        } else {
          await descontarInventario(client, {
            varianteId: l.variante_id, productoId: l.producto_id,
            cantidad: l.cantidad, motivo: `Venta #${ventaId}`, usuarioId: adminId,
          });
        }

        await client.query(
          `INSERT INTO detalle_ventas
             (venta_id, producto_id, variante_id, unidad_fisica_id,
              cantidad, precio_unitario, descuento, subtotal)
           VALUES ($1,$2,$3,$4,$5,$6,0,$7)`,
          [ventaId, l.producto_id, l.variante_id, unidadFisicaId,
           l.cantidad, l.precio, l.sub]);
      }

      // Movimiento de caja según el medio de pago.
      const medioPago = v.metodo === 'mixto' ? 'efectivo' : v.metodo;
      await client.query(
        `INSERT INTO movimientos_caja
           (sesion_id, tipo, monto, concepto, referencia_venta_id, medio_pago)
         VALUES ($1,'ingreso',$2,$3,$4,$5)`,
        [sesionId, total, `Venta #${ventaId} - ${v.metodo}`, ventaId, medioPago]);

      await registrarAuditoria(client, {
        usuarioId: adminId, tabla: 'ventas', registroId: ventaId,
        accion: 'crear', datosDespues: { numero_factura: v.numero, total },
      });
      console.log(`✔ venta ${v.numero} (${v.metodo}, S/ ${total})`);
    }

    await client.query('COMMIT');
    console.log('\nDatos de demostración cargados correctamente.');
    console.log('Usuarios demo: ventas@demo.com / ventas2026 · almacen@demo.com / almacen2026 · tecnico@demo.com / tecnico2026');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error al cargar datos demo:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
