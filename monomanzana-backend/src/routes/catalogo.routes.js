const router = require('express').Router();
const { getCatalogoPublico, getEstadoServicioPublico } = require('../controllers/catalogo.controller');

// Catálogo de solo lectura para visitantes sin iniciar sesión.
router.get('/publico', getCatalogoPublico);

// Consulta pública del estado de una orden de servicio.
router.get('/servicio/estado', getEstadoServicioPublico);

module.exports = router;
