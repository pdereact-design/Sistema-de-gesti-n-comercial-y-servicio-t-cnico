
const router = require('express').Router();

const {
  getInventario,
  getInventarioByVariante,
  getAlertas,
  getMovimientos,
  getUnidades,
  entrada,
  salida,
  ajuste,
  cambiarEstadoUnidad,
  actualizarImeiUnidad,
} = require('../controllers/inventario.controller');

const { verifyToken, verifyRole } = require('../middlewares/auth');

// Todas las rutas requieren autenticación
router.use(verifyToken);

// Consultas
router.get('/', verifyRole('admin', 'ventas', 'almacen', 'tecnico'), getInventario);
router.get('/alertas', verifyRole('admin', 'ventas', 'almacen', 'tecnico'), getAlertas);
router.get('/movimientos', verifyRole('admin', 'ventas', 'almacen', 'tecnico'), getMovimientos);
router.get('/unidades', verifyRole('admin', 'ventas', 'almacen', 'tecnico'), getUnidades);

// Operaciones de inventario
router.post('/entrada', verifyRole('admin', 'almacen'), entrada);
router.post('/salida', verifyRole('admin', 'almacen'), salida);
router.post('/ajuste', verifyRole('admin', 'almacen'), ajuste);

// Editar IMEI
router.patch(
  '/unidades/:id/imei',
  verifyRole('admin', 'almacen'),
  actualizarImeiUnidad
);

// Cambiar estado
router.patch(
  '/unidades/:id/estado',
  verifyRole('admin', 'almacen', 'tecnico'),
  cambiarEstadoUnidad
);

// Consulta por variante (debe quedar al final)
router.get(
  '/:varianteId',
  verifyRole('admin', 'ventas', 'almacen', 'tecnico'),
  getInventarioByVariante
);

module.exports = router;
