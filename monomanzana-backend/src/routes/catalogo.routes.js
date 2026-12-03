const router = require('express').Router();
const { getCatalogoPublico } = require('../controllers/catalogo.controller');

// Catálogo de solo lectura para visitantes sin iniciar sesión.
router.get('/publico', getCatalogoPublico);

module.exports = router;
