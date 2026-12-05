// Seed de catálogo de demostración.
// Puebla productos, variantes, unidades físicas (iPhone) e inventario
// (accesorios y repuestos) con datos realistas para la vista pública.
//
// Es idempotente: se puede ejecutar varias veces sin duplicar registros
// (productos por codigo, variantes por sku, unidades por IMEI).
//
// Uso:  node database/seed_catalogo.js

'use strict';

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// Genera slugs con la misma normalización de la migración 011.
function slugDe(nombre) {
  const slug = nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'producto';
}

// iPhone: el stock vive en unidades_fisicas (IMEI), no en inventario.
// Accesorio/repuesto: el stock vive en inventario por variante.
const CATALOGO = [
  {
    codigo: 'IPH-13-128-GRIS', nombre: 'iPhone 13 128GB', tipo: 'iphone', marca: 'Apple',
    categoria: 'iPhone', modelo: 'iPhone 13',
    descripcion: 'iPhone 13 seminuevo en excelente estado. Pantalla OLED de 6.1", cámara dual de 12 MP y batería duradera. Ideal como equipo de respaldo o primer iPhone.',
    variantes: [
      { sku: 'IPH13-128-GLS-SN', color: 'Gris', almacenamiento: '128GB', condicion: 'seminuevo',
        precio_compra: 950, precio_venta: 1450, stock_minimo: 1, unidades: 4 },
    ],
  },
  {
    codigo: 'IPH-14-128-NEG', nombre: 'iPhone 14 128GB', tipo: 'iphone', marca: 'Apple',
    categoria: 'iPhone', modelo: 'iPhone 14',
    descripcion: 'iPhone 14 seminuevo con carcasa intacta y batería certificada. Chip A15 Bionic, pantalla Super Retina XDR y soporte para MagSafe.',
    variantes: [
      { sku: 'IPH14-128-NEG-SN', color: 'Negro', almacenamiento: '128GB', condicion: 'seminuevo',
        precio_compra: 1150, precio_venta: 1750, stock_minimo: 1, unidades: 3 },
    ],
  },
  {
    codigo: 'IPH-15', nombre: 'iPhone 15', tipo: 'iphone', marca: 'Apple',
    categoria: 'iPhone', modelo: 'iPhone 15',
    descripcion: 'iPhone 15 nuevo sellado con garantía. Chip A16 Bionic, cámara de 48 MP, USB-C y hasta 26 horas de video. El equilibrio perfecto entre precio y tecnología.',
    variantes: [
      { sku: 'IPH15-128-NEG-NV', color: 'Negro', almacenamiento: '128GB', condicion: 'nuevo',
        precio_compra: 1500, precio_venta: 2200, stock_minimo: 1, unidades: 3 },
      { sku: 'IPH15-256-NEG-NV', color: 'Negro', almacenamiento: '256GB', condicion: 'nuevo',
        precio_compra: 1750, precio_venta: 2550, stock_minimo: 1, unidades: 2 },
      { sku: 'IPH15-128-AZU-NV', color: 'Azul', almacenamiento: '128GB', condicion: 'nuevo',
        precio_compra: 1500, precio_venta: 2200, stock_minimo: 1, unidades: 2 },
    ],
  },
  {
    codigo: 'IPH-15P', nombre: 'iPhone 15 Pro', tipo: 'iphone', marca: 'Apple',
    categoria: 'iPhone', modelo: 'iPhone 15 Pro',
    descripcion: 'iPhone 15 Pro nuevo. Titanio aeroespacial, chip A17 Pro, cámara Pro con zoom 5x y USB-C con velocidades ProRes. Para quienes exigen lo máximo.',
    variantes: [
      { sku: 'IPH15P-256-TIT-NV', color: 'Titanio Natural', almacenamiento: '256GB', condicion: 'nuevo',
        precio_compra: 2100, precio_venta: 2950, stock_minimo: 1, unidades: 2 },
    ],
  },
  {
    codigo: 'IPH-16', nombre: 'iPhone 16', tipo: 'iphone', marca: 'Apple',
    categoria: 'iPhone', modelo: 'iPhone 16',
    descripcion: 'iPhone 16 nuevo con Apple Intelligence. Chip A18, cámara Fusion de 48 MP, botón Action y batería para todo el día. El iPhone más equilibrado de la generación actual.',
    variantes: [
      { sku: 'IPH16-128-BLA-NV', color: 'Blanco', almacenamiento: '128GB', condicion: 'nuevo',
        precio_compra: 1900, precio_venta: 2700, stock_minimo: 1, unidades: 3 },
      { sku: 'IPH16-256-NEG-NV', color: 'Negro', almacenamiento: '256GB', condicion: 'nuevo',
        precio_compra: 2200, precio_venta: 3050, stock_minimo: 1, unidades: 2 },
    ],
  },
  {
    codigo: 'IPH-16P', nombre: 'iPhone 16 Pro', tipo: 'iphone', marca: 'Apple',
    categoria: 'iPhone', modelo: 'iPhone 16 Pro',
    descripcion: 'iPhone 16 Pro nuevo en color Negro. Chip A18 Pro, cámara de 48 MP con teleobjetivo 5x, marco de titanio y pantalla ProMotion de 120Hz.',
    variantes: [
      { sku: 'IPH16P-512-NEG-NV', color: 'Negro', almacenamiento: '512GB', condicion: 'nuevo',
        precio_compra: 3200, precio_venta: 4200, stock_minimo: 1, unidades: 1 },
    ],
  },
  {
    codigo: 'ACC-AIRPODS4', nombre: 'Audífonos AirPods 4', tipo: 'accesorio', marca: 'Apple',
    categoria: 'Accesorio', modelo: null,
    descripcion: 'AirPods 4 con estuche de carga USB-C. Sonido envolvente, audio adaptativo y hasta 30 horas de batería total. Compatibles con todos los iPhone.',
    variantes: [
      { sku: 'AIRPODS4-STD', color: 'Blanco', almacenamiento: null, condicion: null,
        precio_compra: 110, precio_venta: 189, stock_minimo: 3, stock: 8 },
    ],
  },
  {
    codigo: 'ACC-CARGADOR20W', nombre: 'Cargador rápido 20W USB-C', tipo: 'accesorio', marca: 'Apple',
    categoria: 'Accesorio', modelo: null,
    descripcion: 'Cargador compacto de 20W con USB-C Power Delivery. Carga un iPhone 15 hasta un 50% en unos 30 minutos. Incluye cable trenzado de 1 metro.',
    variantes: [
      { sku: 'CAR20W-BLA', color: 'Blanco', almacenamiento: null, condicion: null,
        precio_compra: 18, precio_venta: 45, stock_minimo: 5, stock: 15 },
      { sku: 'CAR20W-NEG', color: 'Negro', almacenamiento: null, condicion: null,
        precio_compra: 18, precio_venta: 45, stock_minimo: 5, stock: 10 },
    ],
  },
  {
    codigo: 'ACC-CABLE-USBC', nombre: 'Cable USB-C trenzado 1m', tipo: 'accesorio', marca: 'Genérica',
    categoria: 'Accesorio', modelo: null,
    descripcion: 'Cable USB-C a USB-C trenzado de nailon, más resistente que el estándar. Carga y datos hasta 480 Mbps. Ideal para carga rápida PD.',
    variantes: [
      { sku: 'CABLE-USBC-1M', color: 'Negro', almacenamiento: null, condicion: null,
        precio_compra: 6, precio_venta: 25, stock_minimo: 5, stock: 20 },
    ],
  },
  {
    codigo: 'ACC-TEMPLADO', nombre: 'Vidrio templado iPhone', tipo: 'accesorio', marca: 'Genérica',
    categoria: 'Accesorio', modelo: null,
    descripcion: 'Mica de vidrio templado con cobertura total, bordes curvos y dureza 9H. Compatible con iPhone 13 al 16. Instalación sin burbujas garantizada.',
    variantes: [
      { sku: 'TEMP-GEN-9H', color: 'Transparente', almacenamiento: null, condicion: null,
        precio_compra: 3, precio_venta: 15, stock_minimo: 10, stock: 25 },
    ],
  },
  {
    codigo: 'ACC-POWERBANK', nombre: 'Power bank 10000mAh', tipo: 'accesorio', marca: 'Genérica',
    categoria: 'Accesorio', modelo: null,
    descripcion: 'Batería externa de 10000mAh con carga rápida PD 22.5W y doble salida USB. Carga un iPhone 15 hasta un 60% adicional. Diseño slim para llevar en el bolsillo.',
    variantes: [
      { sku: 'PBANK-10K-BLA', color: 'Blanco', almacenamiento: null, condicion: null,
        precio_compra: 45, precio_venta: 120, stock_minimo: 3, stock: 12 },
    ],
  },
  {
    codigo: 'REP-PANTALLA-11', nombre: 'Pantalla iPhone 11', tipo: 'repuesto', marca: 'Genérica',
    categoria: 'Repuesto', modelo: 'iPhone 11',
    descripcion: 'Pantalla original para iPhone 11 con touch incluido. Para servicio técnico: cambio de pantalla por golpe o daño de imagen.',
    variantes: [
      { sku: 'REP-PANT-11', color: null, almacenamiento: null, condicion: null,
        precio_compra: 80, precio_venta: 180, stock_minimo: 2, stock: 4 },
    ],
  },
  {
    codigo: 'REP-BATERIA-12', nombre: 'Batería iPhone 12', tipo: 'repuesto', marca: 'Genérica',
    categoria: 'Repuesto', modelo: 'iPhone 12',
    descripcion: 'Batería de reemplazo para iPhone 12 con capacidad nominal. Incluye adhesivos y herramienta para la instalación en taller.',
    variantes: [
      { sku: 'REP-BAT-12', color: null, almacenamiento: null, condicion: null,
        precio_compra: 90, precio_venta: 220, stock_minimo: 2, stock: 6 },
    ],
  },
  {
    codigo: 'REP-CONECTOR-13', nombre: 'Conector de carga iPhone 13', tipo: 'repuesto', marca: 'Genérica',
    categoria: 'Repuesto', modelo: 'iPhone 13',
    descripcion: 'Puerto de carga Lightning/USB-C para iPhone 13. Soluciona fallas de carga intermitente o cable que no conecta.',
    variantes: [
      { sku: 'REP-CON-13', color: null, almacenamiento: null, condicion: null,
        precio_compra: 35, precio_venta: 90, stock_minimo: 2, stock: 5 },
    ],
  },
];

// IMEIs únicos con formato realista (15 dígitos, TAC 35).
let imeiSeq = 100000000000;
function siguienteImei() {
  imeiSeq += 1;
  return `35${String(imeiSeq).padStart(13, '0')}`;
}

async function seedProducto(client, p) {
  const slugBase = slugDe(p.nombre);
  const existe = await client.query('SELECT id, slug FROM productos WHERE codigo = $1', [p.codigo]);
  let productoId;
  let slug = existe.rows[0]?.slug;

  if (existe.rows.length) {
    productoId = existe.rows[0].id;
  } else {
    slug = slugBase;
    // Garantizar unicidad del slug agregando sufijo numérico si hace falta.
    for (let i = 2; ; i++) {
      const colision = await client.query('SELECT 1 FROM productos WHERE slug = $1', [slug]);
      if (!colision.rows.length) break;
      slug = `${slugBase}-${i}`;
    }
    const ins = await client.query(
      `INSERT INTO productos
         (codigo, nombre, descripcion, categoria_id, modelo_iphone_id, marca, tipo,
          precio_compra, precio_venta, slug)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id`,
      [
        p.codigo, p.nombre, p.descripcion,
        p.categoriaId, p.modeloId, p.marca, p.tipo,
        Math.min(...p.variantes.map(v => v.precio_compra)),
        Math.min(...p.variantes.map(v => v.precio_venta)),
        slug,
      ]
    );
    productoId = ins.rows[0].id;
  }

  for (const v of p.variantes) {
    const varExiste = await client.query('SELECT id FROM variantes_producto WHERE sku = $1', [v.sku]);
    let varianteId;
    if (varExiste.rows.length) {
      varianteId = varExiste.rows[0].id;
    } else {
      const ins = await client.query(
        `INSERT INTO variantes_producto
           (producto_id, sku, color, almacenamiento, condicion,
            precio_compra, precio_venta, stock_minimo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [productoId, v.sku, v.color, v.almacenamiento, v.condicion,
         v.precio_compra, v.precio_venta, v.stock_minimo]
      );
      varianteId = ins.rows[0].id;
    }

    if (p.tipo === 'iphone') {
      // Unidades físicas con IMEI único.
      const yaCreadas = await client.query(
        'SELECT COUNT(*)::int AS n FROM unidades_fisicas WHERE variante_id = $1', [varianteId]);
      const faltan = v.unidades - yaCreadas.rows[0].n;
      for (let i = 0; i < faltan; i++) {
        await client.query(
          `INSERT INTO unidades_fisicas (variante_id, tipo_identificador, identificador, estado)
           VALUES ($1, 'imei', $2, 'disponible')`,
          [varianteId, siguienteImei()]
        );
      }
    } else {
      // Inventario por variante para accesorios y repuestos.
      const inv = await client.query(
        'SELECT id FROM inventario WHERE variante_id = $1', [varianteId]);
      if (inv.rows.length) {
        await client.query('UPDATE inventario SET cantidad = $1, producto_id = $2 WHERE variante_id = $3',
          [v.stock, productoId, varianteId]);
      } else {
        await client.query(
          'INSERT INTO inventario (variante_id, producto_id, cantidad) VALUES ($1,$2,$3)',
          [varianteId, productoId, v.stock]
        );
      }
    }
  }
}

(async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cats = (await client.query('SELECT id, nombre FROM categorias')).rows;
    const mods = (await client.query('SELECT id, nombre FROM modelos_iphone')).rows;
    const catId = (nombre) => cats.find(c => c.nombre === nombre)?.id;
    const modId = (nombre) => mods.find(m => m.nombre === nombre)?.id;

    for (const p of CATALOGO) {
      p.categoriaId = catId(p.categoria);
      p.modeloId = p.modelo ? modId(p.modelo) : null;
      if (!p.categoriaId) throw new Error(`Categoría no encontrada: ${p.categoria}`);
      if (p.modelo && !p.modeloId) throw new Error(`Modelo no encontrado: ${p.modelo}`);
      await seedProducto(client, p);
      console.log(`✔ ${p.codigo} — ${p.nombre}`);
    }

    await client.query('COMMIT');
    console.log('\nCatálogo de demostración cargado correctamente.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error al cargar el catálogo:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
})();
