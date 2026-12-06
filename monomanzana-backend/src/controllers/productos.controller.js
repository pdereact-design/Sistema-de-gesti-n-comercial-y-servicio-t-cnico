const pool = require('../config/db');
const { parsePrecioConDefault, parseStockMinimo, trimSafe, generarSlug } = require('../utils/validators');
const { registrarAuditoria } = require('../services/auditoria.service');

// Tipos válidos de producto y sus reglas de validación
const TIPOS_VALIDOS = ['iphone', 'repuesto', 'accesorio'];

// Validar campos obligatorios según tipo de producto.
//   iphone   → marca y modelo obligatorios
//   repuesto → marca y modelos compatibles opcionales
//   accesorio→ marca obligatoria
// Retorna un array de mensajes de error; vacío si todo es válido.
const validarCampos = (body) => {
  const { nombre, codigo, categoria_id, tipo, marca, modelo_iphone_id } = body;
  const errores = [];

  if (!trimSafe(nombre))    errores.push('El nombre es obligatorio.');
  if (!trimSafe(codigo))    errores.push('El código SKU es obligatorio.');
  if (!categoria_id)        errores.push('La categoría es obligatoria.');

  if (!tipo || !TIPOS_VALIDOS.includes(tipo)) {
    errores.push(`El tipo es obligatorio y debe ser: ${TIPOS_VALIDOS.join(', ')}.`);
  }

  // Marca obligatoria para iphone y accesorio; opcional para repuesto
  if (tipo !== 'repuesto' && !trimSafe(marca)) {
    errores.push('La marca es obligatoria.');
  }

  // El tipo iphone identifica equipos Apple; no aceptar otras marcas.
  if (tipo === 'iphone' && String(marca ?? '').trim().toLowerCase() !== 'apple') {
    errores.push('Los teléfonos iPhone deben tener Apple como marca.');
  }

  // Solo los iPhones requieren modelo
  if (tipo === 'iphone' && !modelo_iphone_id) {
    errores.push('El modelo de iPhone es obligatorio para productos de tipo iphone.');
  }

  // IDs foráneos deben ser enteros positivos para evitar errores de la DB
  if (categoria_id && (!Number.isInteger(Number(categoria_id)) || Number(categoria_id) <= 0)) {
    errores.push('categoria_id debe ser un entero positivo.');
  }
  if (modelo_iphone_id && (!Number.isInteger(Number(modelo_iphone_id)) || Number(modelo_iphone_id) <= 0)) {
    errores.push('modelo_iphone_id debe ser un entero positivo.');
  }

  return errores;
};

// Verifica que la categoría y el modelo referenciados existan.
// Retorna un mensaje de error o null si todo está bien.
const validarReferencias = async (categoria_id, modelo_iphone_id, tipo) => {
  const cat = await pool.query('SELECT id FROM categorias WHERE id = $1', [Number(categoria_id)]);
  if (cat.rows.length === 0) return 'La categoría no existe.';
  if (tipo === 'iphone' && modelo_iphone_id) {
    const mod = await pool.query('SELECT id FROM modelos_iphone WHERE id = $1', [Number(modelo_iphone_id)]);
    if (mod.rows.length === 0) return 'El modelo de iPhone no existe.';
  }
  return null;
};

// Genera un slug único para el catálogo público. Si la base ya existe,
// agrega un sufijo numérico hasta encontrar uno libre.
const slugUnicoProducto = async (nombre, excluirId = null) => {
  const base = generarSlug(nombre) || 'producto';
  let slug = base;
  let intento = 2;

  for (;;) {
    const params = excluirId ? [slug, excluirId] : [slug];
    const where = excluirId
      ? 'SELECT id FROM productos WHERE slug = $1 AND id <> $2'
      : 'SELECT id FROM productos WHERE slug = $1';
    const dup = await pool.query(where, params);
    if (dup.rows.length === 0) return slug;
    slug = `${base}-${intento++}`;
  }
};

// GET /api/productos?buscar=&categoria_id=&tipo=&activo=
const getProductos = async (req, res, next) => {
  try {
    const { buscar, categoria_id, tipo, activo } = req.query;
    const params = [];
    const condiciones = [];
    let idx = 1;

    if (trimSafe(buscar)) {
      params.push(`%${buscar.trim()}%`);
      condiciones.push(`(p.nombre ILIKE $${idx} OR p.codigo ILIKE $${idx} OR p.marca ILIKE $${idx} OR p.modelos_compatibles ILIKE $${idx})`);
      idx++;
    }

    if (categoria_id) {
      const catId = parseInt(categoria_id, 10);
      if (!Number.isInteger(catId) || catId <= 0) {
        return res.status(400).json({ success: false, message: 'categoria_id debe ser un entero positivo.' });
      }
      params.push(catId);
      condiciones.push(`p.categoria_id = $${idx}`);
      idx++;
    }

    if (tipo && TIPOS_VALIDOS.includes(tipo)) {
      params.push(tipo);
      condiciones.push(`p.tipo = $${idx}`);
      idx++;
    }

    if (activo !== undefined) {
      params.push(activo === 'true');
      condiciones.push(`p.activo = $${idx}`);
      idx++;
    }

    const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT p.id, p.codigo, p.nombre, p.tipo, p.marca, p.descripcion,
              p.activo, p.categoria_id, c.nombre AS categoria,
              p.modelo_iphone_id, m.nombre AS modelo_iphone,
              p.created_at
       FROM productos p
       LEFT JOIN categorias c     ON p.categoria_id     = c.id
       LEFT JOIN modelos_iphone m ON p.modelo_iphone_id = m.id
       ${where}
       ORDER BY p.tipo ASC, p.nombre ASC`,
      params
    );

    res.json({ success: true, total: result.rows.length, data: result.rows });
  } catch (err) {
    next(err);
  }
};

// GET /api/productos/:id — incluye variantes
const getProductoById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'El ID debe ser un número.' });
    }

    const prod = await pool.query(
      `SELECT p.id, p.codigo, p.nombre, p.tipo, p.marca, p.descripcion,
              p.activo, p.stock_minimo,
              p.categoria_id,     c.nombre AS categoria,
              p.modelo_iphone_id, m.nombre AS modelo_iphone,
              p.modelos_compatibles, p.created_at, p.updated_at
       FROM productos p
       LEFT JOIN categorias c     ON p.categoria_id     = c.id
       LEFT JOIN modelos_iphone m ON p.modelo_iphone_id = m.id
       WHERE p.id = $1`,
      [id]
    );

    if (prod.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
    }

    // Variantes: fuente de verdad para precios y atributos comerciales
    const variantes = await pool.query(
      `SELECT id, sku, color, almacenamiento, condicion,
              precio_compra, precio_venta, stock_minimo, activo
       FROM variantes_producto
       WHERE producto_id = $1
       ORDER BY condicion, almacenamiento, color`,
      [id]
    );

    res.json({ success: true, data: { ...prod.rows[0], variantes: variantes.rows } });
  } catch (err) {
    next(err);
  }
};

// POST /api/productos
const createProducto = async (req, res, next) => {
  try {
    const errores = validarCampos(req.body);
    if (errores.length > 0) {
      return res.status(400).json({ success: false, message: errores.join(' ') });
    }

    const { codigo, nombre, tipo, descripcion, categoria_id,
            modelo_iphone_id, marca, modelos_compatibles } = req.body;

    // stock_minimo en productos se conserva por compatibilidad pero
    // los precios comerciales viven en variantes_producto.
    let stock_minimo;
    try {
      stock_minimo = parseStockMinimo(req.body.stock_minimo);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    const dup = await pool.query(
      'SELECT id FROM productos WHERE codigo = $1',
      [codigo.trim()]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Ya existe un producto con ese código SKU.' });
    }

    const errorRef = await validarReferencias(categoria_id, modelo_iphone_id, tipo);
    if (errorRef) {
      return res.status(400).json({ success: false, message: errorRef });
    }

    const slug = await slugUnicoProducto(nombre.trim());

    const result = await pool.query(
      `INSERT INTO productos
         (codigo, nombre, tipo, descripcion, categoria_id,
          modelo_iphone_id, marca, stock_minimo, modelos_compatibles, slug)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id, codigo, nombre, tipo, marca, descripcion,
                 stock_minimo, slug, activo, created_at`,
      [
        codigo.trim(),
        nombre.trim(),
        tipo,
        trimSafe(descripcion),
        categoria_id,
        tipo === 'iphone' ? (modelo_iphone_id || null) : null,
        tipo === 'iphone' ? 'Apple' : trimSafe(marca),
        stock_minimo,
        trimSafe(modelos_compatibles),
        slug,
      ]
    );

    registrarAuditoria(req.user, 'productos', result.rows[0].id, 'crear', null, result.rows[0]);

    res.status(201).json({
      success: true,
      data:    result.rows[0],
      message: 'Producto registrado correctamente.',
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/productos/:id
const updateProducto = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'El ID debe ser un número.' });
    }

    const errores = validarCampos(req.body);
    if (errores.length > 0) {
      return res.status(400).json({ success: false, message: errores.join(' ') });
    }

    const { codigo, nombre, tipo, descripcion, categoria_id,
            modelo_iphone_id, marca, modelos_compatibles } = req.body;

    let stock_minimo;
    try {
      stock_minimo = parseStockMinimo(req.body.stock_minimo);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    const dup = await pool.query(
      'SELECT id FROM productos WHERE codigo = $1 AND id <> $2',
      [codigo.trim(), id]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Ya existe otro producto con ese código SKU.' });
    }

    const actual = await pool.query('SELECT * FROM productos WHERE id = $1', [id]);
    if (actual.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
    }

    const errorRef = await validarReferencias(categoria_id, modelo_iphone_id, tipo);
    if (errorRef) {
      return res.status(400).json({ success: false, message: errorRef });
    }

    // El slug solo cambia si cambia el nombre; se conserva para no romper enlaces públicos.
    const slug = nombre.trim() !== actual.rows[0].nombre || !actual.rows[0].slug
      ? await slugUnicoProducto(nombre.trim(), id)
      : actual.rows[0].slug;

    const result = await pool.query(
      `UPDATE productos SET
         codigo=$1, nombre=$2, tipo=$3, descripcion=$4, categoria_id=$5,
         modelo_iphone_id=$6, marca=$7, stock_minimo=$8,
         modelos_compatibles=$9, slug=$10, updated_at=NOW()
       WHERE id=$11
       RETURNING id, codigo, nombre, tipo, marca, stock_minimo, slug, activo, updated_at`,
      [
        codigo.trim(), nombre.trim(), tipo,
        trimSafe(descripcion), categoria_id,
        tipo === 'iphone' ? (modelo_iphone_id || null) : null,
        tipo === 'iphone' ? 'Apple' : trimSafe(marca), stock_minimo,
        trimSafe(modelos_compatibles), slug, id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
    }

    registrarAuditoria(req.user, 'productos', id, 'editar', actual.rows[0], result.rows[0]);

    res.json({ success: true, data: result.rows[0], message: 'Producto actualizado correctamente.' });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/productos/:id/estado
const toggleEstadoProducto = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'El ID debe ser un número.' });
    }

    const { activo } = req.body;
    if (typeof activo !== 'boolean') {
      return res.status(400).json({ success: false, message: 'El campo activo debe ser true o false.' });
    }

    const result = await pool.query(
      'UPDATE productos SET activo=$1, updated_at=NOW() WHERE id=$2 RETURNING id, nombre, tipo, activo',
      [activo, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
    }

    registrarAuditoria(req.user, 'productos', id, 'estado', { activo: !activo }, result.rows[0]);

    const estado = activo ? 'activado' : 'desactivado';
    res.json({ success: true, data: result.rows[0], message: `Producto ${estado} correctamente.` });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProductos, getProductoById,
  createProducto, updateProducto, toggleEstadoProducto,
};
