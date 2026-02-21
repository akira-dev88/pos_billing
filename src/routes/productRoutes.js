const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', productController.getAll);
router.get('/:id', productController.getOne);
router.post('/', authorizeRole('admin', 'manager'), productController.create);
router.put('/:id', authorizeRole('admin', 'manager'), productController.update);
router.delete('/:id', authorizeRole('admin'), productController.delete);

module.exports = router;