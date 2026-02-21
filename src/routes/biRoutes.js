const express = require('express');
const router = express.Router();
const biController = require('../controllers/biController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

router.use(authenticateToken);
router.use(authorizeRole('admin', 'manager'));

// Real-time metrics
router.get('/realtime', biController.getRealTimeMetrics);

// Sales forecast
router.get('/forecast', biController.getSalesForecast);

// Customer insights
router.get('/customers/insights', biController.getCustomerInsights);

// Inventory intelligence
router.get('/inventory/intelligence', biController.getInventoryIntelligence);

// Price optimization
router.get('/pricing/optimizations', biController.getPriceOptimizations);

// Employee performance
router.get('/employees/performance', biController.getEmployeePerformance);

// Business health
router.get('/business/health', biController.getBusinessHealth);

// Sales analytics
router.get('/analytics/sales', biController.getSalesAnalytics);

// Product analytics
router.get('/analytics/products', biController.getProductAnalytics);

// Peak hours analysis
router.get('/analytics/peak-hours', biController.getPeakHoursAnalysis);

// Churn prediction
router.get('/customers/churn-prediction', biController.getChurnPrediction);

module.exports = router;