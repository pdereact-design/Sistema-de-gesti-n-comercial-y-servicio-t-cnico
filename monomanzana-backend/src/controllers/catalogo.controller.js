const pool = require('../config/db');

const TIPOS_PUBLICOS = ['iphone', 'accesorio', 'repuesto'];

// GET /api/catalogo/publico
// Devuelve solo información comercial de iPhones y accesorios activos.
// Nunca expone precios de compra, SKU, IMEI, cantidades exactas ni datos internos.
const getCatalogoPublico = async (req, res, next) => {
  try {
    const { tipo, categoria_id, buscar } = req.query;
    const condiciones = [
      'p.activo = TRUE',
      'c.activo = TRUE',
      'v.activo = TRUE',
      "p.tipo IN ('iphone', 'accesorio', 'repuesto')",
      "(p.tipo <> 'iphone' OR m.id IS NOT NULL)",
    ];
    const params = [];

    if (tipo !== undefined) {
      if (!TIPOS_PUBLICOS.includes(tipo)) {
        return res.status(400).json({
          success: false,
          message: 'El tipo solicitado no está disponible en el catálogo público.',
        });
      }
      params.push(tipo);
      condiciones.push(`p.tipo = $${params.length}`);
    }

    if (categoria_id !== undefined) {
      const categoriaId = Number(categoria_id);
      if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
        return res.status(400).json({
          success: false,
          message: 'categoria_id debe ser un número entero positivo.',
        });
      }
      params.push(categoriaId);
      condiciones.push(`p.categoria_id = $${params.length}`);
    }

    if (buscar !== undefined) {
      const termino = String(buscar).trim();
      if (termino.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'La búsqueda no puede superar los 100 caracteres.',
        });
      }

      if (termino) {
        params.push(`%${termino}%`);
        const indice = params.length;
        condiciones.push(`(
          p.nombre ILIKE $${indice}
          OR p.descripcion ILIKE $${indice}
          OR p.marca ILIKE $${indice}
          OR p.codigo ILIKE $${indice}
          OR p.modelos_compatibles ILIKE $${indice}
          OR c.nombre ILIKE $${indice}
          OR m.nombre ILIKE $${indice}
          OR EXISTS (
            SELECT 1 FROM variantes_producto vp
            WHERE vp.producto_id = p.id AND vp.sku ILIKE $${indice}
          )
        )`);
      }
    }

    const result = await pool.query(
      `SELECT
         p.id,
         p.slug,
         p.nombre,
         p.tipo,
         p.marca,
         p.descripcion,
         c.nombre AS categoria,
         m.nombre AS modelo_iphone,
         p.modelos_compatibles,
         json_agg(
           json_build_object(
             'id', v.id,
             'color', v.color,
             'almacenamiento', v.almacenamiento,
             'condicion', v.condicion,
             'precio_venta', v.precio_venta,
             'disponibilidad', CASE
               WHEN COALESCE(stock.disponibles, 0) > 0 THEN 'disponible'
               ELSE 'agotado'
             END
           ) ORDER BY v.id
         ) AS variantes
       FROM productos p
       JOIN categorias c
         ON c.id = p.categoria_id
        AND c.activo = TRUE
       LEFT JOIN modelos_iphone m
         ON m.id = p.modelo_iphone_id
        AND m.activo = TRUE
       JOIN variantes_producto v
         ON v.producto_id = p.id
        AND v.activo = TRUE
       LEFT JOIN LATERAL (
         SELECT CASE
           WHEN p.tipo = 'iphone' THEN (
             SELECT COUNT(*)::INTEGER
             FROM unidades_fisicas uf
             WHERE uf.variante_id = v.id
               AND uf.estado = 'disponible'
           )
           ELSE COALESCE((
             SELECT i.cantidad
             FROM inventario i
             WHERE i.variante_id = v.id
           ), 0)
         END AS disponibles
       ) stock ON TRUE
       WHERE ${condiciones.join('\n         AND ')}
       GROUP BY p.id, c.nombre, m.nombre
       ORDER BY p.tipo ASC, p.nombre ASC`,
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

// GET /api/catalogo/servicio/estado
// Consulta pública del estado de una orden de servicio.
// Requiere al menos uno de: numero_orden, imei, serie o cliente (nombre completo).
// Devuelve solo datos no sensibles del seguimiento.
const getEstadoServicioPublico = async (req, res, next) => {
  try {
    const { numero_orden, imei, serie, cliente } = req.query;

    const condiciones = [];
    const params = [];
    let filtros = 0;

    if (numero_orden !== undefined) {
      const valor = String(numero_orden).trim();
      if (!valor || valor.length > 50) {
        return res.status(400).json({
          success: false,
          message: 'numero_orden debe tener entre 1 y 50 caracteres.',
        });
      }
      filtros += 1;
      params.push(valor);
      condiciones.push(`LOWER(o.numero_orden) = LOWER($${params.length})`);
    }

    if (imei !== undefined) {
      const valor = String(imei).trim();
      if (!valor || valor.length > 20) {
        return res.status(400).json({
          success: false,
          message: 'imei debe tener entre 1 y 20 caracteres.',
        });
      }
      filtros += 1;
      params.push(valor);
      condiciones.push(`o.imei = $${params.length}`);
    }

    if (serie !== undefined) {
      const valor = String(serie).trim();
      if (!valor || valor.length > 50) {
        return res.status(400).json({
          success: false,
          message: 'serie debe tener entre 1 y 50 caracteres.',
        });
      }
      filtros += 1;
      params.push(valor);
      condiciones.push(`o.serie = $${params.length}`);
    }

    if (cliente !== undefined) {
      const valor = String(cliente).trim();
      if (!valor || valor.length > 120) {
        return res.status(400).json({
          success: false,
          message: 'cliente debe tener entre 1 y 120 caracteres.',
        });
      }
      filtros += 1;
      params.push(valor);
      // Comparación insensible a mayúsculas y tildes: el cliente puede
      // escribir "Maria" aunque el nombre registrado sea "María".
      condiciones.push(
        `LOWER(translate(TRIM(c.nombre || ' ' || c.apellido),
           'áéíóúÁÉÍÓÚüÜñÑ', 'aeiouAEIOUuunN'))
         = LOWER(translate($${params.length}, 'áéíóúÁÉÍÓÚüÜñÑ', 'aeiouAEIOUuunN'))`
      );
    }

    if (filtros === 0) {
      return res.status(400).json({
        success: false,
        message: 'Indica al menos uno de: numero_orden, imei, serie o cliente.',
      });
    }

    const result = await pool.query(
      `SELECT
         o.numero_orden,
         o.estado,
         o.prioridad,
         o.fecha_estimada,
         o.problema_reportado,
         o.created_at,
         m.nombre AS modelo_iphone,
         o.capacidad,
         o.color,
         o.monto_presupuesto
       FROM ordenes_servicio o
       LEFT JOIN clientes c ON c.id = o.cliente_id
       LEFT JOIN modelos_iphone m ON m.id = o.modelo_iphone_id
       WHERE ${condiciones.join(' AND ')}
       ORDER BY o.created_at DESC
       LIMIT 10`,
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

module.exports = { getCatalogoPublico, getEstadoServicioPublico };
