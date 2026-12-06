// Pruebas de validación de entradas malformadas.
// Regresión de la auditoría: los filtros y bodies inválidos deben responder
// 400 con mensaje claro, nunca 500 por errores de PostgreSQL.

'use strict';

const { test, before, after, describe } = require('node:test');
const assert  = require('node:assert/strict');
const { crearEntorno, destruirDB } = require('../setup/db-test');
const { crearServidor, request, tokenPara } = require('../setup/server-test');

process.env.DB_NAME = 'monomanzana_test';

let pool, srv, base;
let tokenAdmin;

before(async () => {
  pool = await crearEntorno();

  delete require.cache[require.resolve('../../src/config/db')];
  const app = require('../../src/app');
  srv  = await crearServidor(app);
  base = srv.baseUrl;

  const { rows } = await pool.query(
    `SELECT u.id, u.email, r.nombre AS rol
     FROM usuarios u JOIN roles r ON u.rol_id = r.id
     WHERE u.email = 'admin@test.com'`
  );
  tokenAdmin = tokenPara(rows[0]);
});

after(async () => {
  if (srv)  await srv.cerrar();
  if (pool) await destruirDB(pool);
});

const req = (method, ruta, body, token = tokenAdmin) =>
  request(base, method, ruta, body, token);

describe('Filtros de listado — query params inválidos', () => {
  test('GET /api/ventas?limite=-5 no falla (200)', async () => {
    const res = await req('GET', '/api/ventas?limite=-5');
    assert.equal(res.status, 200);
  });

  test('GET /api/ventas?cliente_id=abc devuelve 400', async () => {
    const res = await req('GET', '/api/ventas?cliente_id=abc');
    assert.equal(res.status, 400);
  });

  test('GET /api/ventas?fecha_desde inválida devuelve 400', async () => {
    const res = await req('GET', '/api/ventas?fecha_desde=no-es-fecha');
    assert.equal(res.status, 400);
  });

  test('GET /api/ventas?fecha_hasta inválida devuelve 400', async () => {
    const res = await req('GET', '/api/ventas?fecha_hasta=2026-13-99');
    assert.equal(res.status, 400);
  });

  test('GET /api/servicio?tecnico_id=xyz devuelve 400', async () => {
    const res = await req('GET', '/api/servicio?tecnico_id=xyz');
    assert.equal(res.status, 400);
  });

  test('GET /api/servicio?cliente_id=abc devuelve 400', async () => {
    const res = await req('GET', '/api/servicio?cliente_id=abc');
    assert.equal(res.status, 400);
  });

  test('GET /api/servicio?fecha_desde inválida devuelve 400', async () => {
    const res = await req('GET', '/api/servicio?fecha_desde=bad');
    assert.equal(res.status, 400);
  });

  test('GET /api/servicio?limite=-5 no falla (200)', async () => {
    const res = await req('GET', '/api/servicio?limite=-5');
    assert.equal(res.status, 200);
  });

  test('GET /api/inventario/movimientos?variante_id=abc devuelve 400', async () => {
    const res = await req('GET', '/api/inventario/movimientos?variante_id=abc');
    assert.equal(res.status, 400);
  });

  test('GET /api/inventario/unidades?variante_id=abc devuelve 400', async () => {
    const res = await req('GET', '/api/inventario/unidades?variante_id=abc');
    assert.equal(res.status, 400);
  });

  test('GET /api/productos?categoria_id=abc devuelve 400', async () => {
    const res = await req('GET', '/api/productos?categoria_id=abc');
    assert.equal(res.status, 400);
  });

  test('GET /api/caja/movimientos?limite=-5 no falla (200 o 404 sin sesión)', async () => {
    const res = await req('GET', '/api/caja/movimientos?limite=-5');
    assert.ok([200, 404].includes(res.status));
  });
});

describe('POST /api/servicio — body inválido', () => {
  test('prioridad fuera de la lista devuelve 400', async () => {
    const res = await req('POST', '/api/servicio',
      { problema_reportado: 'No enciende', prioridad: 'urgente_x' });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /prioridad/);
  });

  test('fecha_estimada inválida devuelve 400', async () => {
    const res = await req('POST', '/api/servicio',
      { problema_reportado: 'No enciende', fecha_estimada: 'no-fecha' });
    assert.equal(res.status, 400);
  });

  test('cliente_id no numérico devuelve 400', async () => {
    const res = await req('POST', '/api/servicio',
      { problema_reportado: 'No enciende', cliente_id: 'abc' });
    assert.equal(res.status, 400);
  });

  test('tecnico_id no numérico devuelve 400', async () => {
    const res = await req('POST', '/api/servicio',
      { problema_reportado: 'No enciende', tecnico_id: 'abc' });
    assert.equal(res.status, 400);
  });

  test('imei mayor a 20 caracteres devuelve 400', async () => {
    const res = await req('POST', '/api/servicio',
      { problema_reportado: 'No enciende', imei: '1'.repeat(21) });
    assert.equal(res.status, 400);
  });

  test('orden válida con prioridad y fecha correctas devuelve 201', async () => {
    const res = await req('POST', '/api/servicio', {
      problema_reportado: 'Pantalla rota',
      prioridad: 'alta',
      fecha_estimada: '2026-12-20',
      imei: '356789104321098',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.prioridad, 'alta');
  });
});

describe('Inventario — variante_id inválido', () => {
  test('POST /api/inventario/entrada con variante_id=abc devuelve 400', async () => {
    const res = await req('POST', '/api/inventario/entrada',
      { variante_id: 'abc', cantidad: 1 });
    assert.equal(res.status, 400);
  });

  test('POST /api/inventario/salida con variante_id=abc devuelve 400', async () => {
    const res = await req('POST', '/api/inventario/salida',
      { variante_id: 'abc', cantidad: 1 });
    assert.equal(res.status, 400);
  });

  test('POST /api/inventario/ajuste con variante_id=abc devuelve 400', async () => {
    const res = await req('POST', '/api/inventario/ajuste',
      { variante_id: 'abc', cantidad_real: 1 });
    assert.equal(res.status, 400);
  });
});

describe('Otros bodies — ids inválidos', () => {
  test('PATCH /api/servicio/:id/tecnico con tecnico_id=abc devuelve 400', async () => {
    const res = await req('PATCH', '/api/servicio/1/tecnico', { tecnico_id: 'abc' });
    assert.equal(res.status, 400);
  });

  test('POST /api/usuarios con rol_id=abc devuelve 400', async () => {
    const res = await req('POST', '/api/usuarios', {
      nombre: 'X', apellido: 'Y', email: 'x@y.com',
      password: '12345678', rol_id: 'abc',
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/productos con categoria_id=abc devuelve 400', async () => {
    const res = await req('POST', '/api/productos', {
      nombre: 'Test', codigo: 'SKU-VAL-1', tipo: 'accesorio',
      categoria_id: 'abc', marca: 'M',
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/productos con categoria_id inexistente devuelve 400', async () => {
    const res = await req('POST', '/api/productos', {
      nombre: 'Test', codigo: 'SKU-VAL-2', tipo: 'accesorio',
      categoria_id: 99999, marca: 'M',
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/productos rechaza teléfonos iPhone con otra marca', async () => {
    const res = await req('POST', '/api/productos', {
      nombre: 'iPhone de prueba', codigo: 'IPH-TEST-MARCA', tipo: 'iphone',
      categoria_id: 1, modelo_iphone_id: 1, marca: 'Samsung',
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Apple/);
  });
});
