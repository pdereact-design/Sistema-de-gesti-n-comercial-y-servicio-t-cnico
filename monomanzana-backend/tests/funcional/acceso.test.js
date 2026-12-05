// Pruebas del Sprint 1: acceso, permisos por rol, catálogo público y búsqueda.

'use strict';

const { test, before, after, describe } = require('node:test');
const assert  = require('node:assert/strict');
const { crearEntorno, destruirDB } = require('../setup/db-test');
const { crearServidor, request, tokenPara } = require('../setup/server-test');

process.env.DB_NAME = 'monomanzana_test';

let pool, srv, base;
let tokenAdmin, tokenVentas, tokenTecnico;

before(async () => {
  pool = await crearEntorno();

  delete require.cache[require.resolve('../../src/config/db')];
  const app = require('../../src/app');
  srv  = await crearServidor(app);
  base = srv.baseUrl;

  const { rows } = await pool.query(`
    SELECT u.id, u.email, r.nombre AS rol
    FROM usuarios u JOIN roles r ON u.rol_id = r.id
    WHERE u.email IN ('admin@test.com', 'ventas@test.com', 'tecnico@test.com')
  `);
  tokenAdmin   = tokenPara(rows.find(u => u.rol === 'admin'));
  tokenVentas  = tokenPara(rows.find(u => u.rol === 'ventas'));
  tokenTecnico = tokenPara(rows.find(u => u.rol === 'tecnico'));
});

after(async () => {
  if (srv)  await srv.cerrar();
  if (pool) await destruirDB(pool);
});

const req = (method, ruta, body, token) => request(base, method, ruta, body, token);

describe('Acceso — autenticación', () => {
  test('login con credenciales correctas devuelve token y usuario', async () => {
    const res = await req('POST', '/api/auth/login',
      { email: 'admin@test.com', password: 'TestAdmin123' });
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.rol, 'admin');
  });

  test('login con contraseña incorrecta devuelve 401', async () => {
    const res = await req('POST', '/api/auth/login',
      { email: 'admin@test.com', password: 'mala12345' });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  test('login sin email o password devuelve 400', async () => {
    const res = await req('POST', '/api/auth/login', { email: 'admin@test.com' });
    assert.equal(res.status, 400);
  });

  test('endpoint protegido sin token devuelve 401', async () => {
    const res = await req('GET', '/api/ventas');
    assert.equal(res.status, 401);
  });

  test('/api/auth/me devuelve el usuario autenticado', async () => {
    const res = await req('GET', '/api/auth/me', null, tokenAdmin);
    assert.equal(res.status, 200);
    assert.equal(res.body.usuario.email, 'admin@test.com');
    assert.equal(res.body.usuario.password, undefined);
  });
});

describe('Permisos por rol', () => {
  test('GET /api/usuarios: solo admin (403 para ventas y técnico)', async () => {
    assert.equal((await req('GET', '/api/usuarios', null, tokenAdmin)).status, 200);
    assert.equal((await req('GET', '/api/usuarios', null, tokenVentas)).status, 403);
    assert.equal((await req('GET', '/api/usuarios', null, tokenTecnico)).status, 403);
  });

  test('POST /api/caja/abrir: técnico no autorizado (403)', async () => {
    const res = await req('POST', '/api/caja/abrir', { monto_apertura: 100 }, tokenTecnico);
    assert.equal(res.status, 403);
  });

  test('GET /api/ventas: admin y ventas sí, técnico no', async () => {
    assert.equal((await req('GET', '/api/ventas', null, tokenAdmin)).status, 200);
    assert.equal((await req('GET', '/api/ventas', null, tokenVentas)).status, 200);
    assert.equal((await req('GET', '/api/ventas', null, tokenTecnico)).status, 403);
  });
});

describe('Catálogo público y búsqueda', () => {
  test('GET /api/catalogo/publico responde sin autenticación', async () => {
    const res = await req('GET', '/api/catalogo/publico');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
  });

  test('búsqueda por nombre devuelve el producto', async () => {
    const res = await req('GET', '/api/catalogo/publico?buscar=iPhone%2014');
    const nombres = res.body.data.map(p => p.nombre);
    assert.ok(nombres.includes('iPhone 14 Test'));
  });

  test('búsqueda por código de producto devuelve el producto', async () => {
    const res = await req('GET', '/api/catalogo/publico?buscar=IPH-TEST-001');
    const codigos = res.body.data.map(p => p.codigo ?? p.nombre);
    assert.ok(res.body.data.length > 0);
  });

  test('búsqueda por SKU de variante devuelve el producto', async () => {
    const res = await req('GET', '/api/catalogo/publico?buscar=IPH-TEST-001-VAR');
    assert.ok(res.body.data.length > 0);
    assert.ok(res.body.data.some(p => p.nombre === 'iPhone 14 Test'));
  });

  test('búsqueda sin coincidencias devuelve lista vacía', async () => {
    const res = await req('GET', '/api/catalogo/publico?buscar=zzz-no-existe-zzz');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 0);
  });

  test('el catálogo público no expone costos ni datos internos', async () => {
    const res = await req('GET', '/api/catalogo/publico');
    const json = JSON.stringify(res.body);
    assert.ok(!json.includes('precio_compra'));
    assert.ok(!json.includes('costo'));
  });
});
