const router = require('express').Router();
const { getAuditoria } = require('../controllers/auditoria.controller');
const { verifyToken, verifyRole } = require('../middlewares/auth');

router.use(verifyToken);

// Historial de auditoría — solo administradores
router.get('/', verifyRole('admin'), getAuditoria);

module.exports = router;
