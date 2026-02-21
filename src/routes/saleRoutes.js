const express = require('express');
const router = express.Router();
const saleController = require('../controllers/saleController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

router.use(authenticateToken);

router.post('/', authorizeRole('admin', 'cashier'), saleController.create);
router.get('/', authorizeRole('admin', 'manager'), saleController.getAll);
router.get('/:id', authorizeRole('admin', 'manager', 'cashier'), saleController.getOne);

module.exports = router;