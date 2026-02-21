const biService = require('../services/biService');
const db = require('../config/database');

const biController = {
    // Real-time dashboard
    async getRealTimeMetrics(req, res) {
        try {
            const metrics = await biService.getRealTimeMetrics();
            res.json(metrics);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Sales forecast
    async getSalesForecast(req, res) {
        try {
            const { days = 7 } = req.query;
            const forecast = await biService.getSalesForecast(parseInt(days));
            res.json(forecast);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Customer segments & insights
    async getCustomerInsights(req, res) {
        try {
            const insights = await biService.getCustomerSegments();
            res.json(insights);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Inventory intelligence
    async getInventoryIntelligence(req, res) {
        try {
            const intelligence = await biService.getInventoryIntelligence();
            res.json(intelligence);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Price optimization suggestions
    async getPriceOptimizations(req, res) {
        try {
            const suggestions = await biService.optimizePrices();
            res.json(suggestions);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Employee performance
    async getEmployeePerformance(req, res) {
        try {
            const { start_date, end_date } = req.query;
            const performance = await biService.getEmployeePerformance(start_date, end_date);
            res.json(performance);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Business health dashboard
    async getBusinessHealth(req, res) {
        try {
            const health = await biService.getBusinessHealth();
            res.json(health);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Advanced sales analytics
    async getSalesAnalytics(req, res) {
        try {
            const { period = 'month' } = req.query;
            
            let groupBy, dateFormat;
            if (period === 'day') {
                groupBy = 'strftime(\'%Y-%m-%d\', created_at)';
                dateFormat = '%Y-%m-%d';
            } else if (period === 'week') {
                groupBy = 'strftime(\'%Y-%W\', created_at)';
                dateFormat = '%Y-%W';
            } else {
                groupBy = 'strftime(\'%Y-%m\', created_at)';
                dateFormat = '%Y-%m';
            }
            
            const analytics = await db.allAsync(`
                SELECT 
                    ${groupBy} as period,
                    COUNT(*) as transaction_count,
                    SUM(total) as total_revenue,
                    AVG(total) as average_sale,
                    SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END) as cash_revenue,
                    SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END) as card_revenue,
                    SUM(CASE WHEN payment_method = 'mobile_payment' THEN total ELSE 0 END) as mobile_revenue,
                    COUNT(DISTINCT customer_id) as unique_customers
                FROM sales
                WHERE created_at >= DATE('now', '-12 months')
                GROUP BY period
                ORDER BY period DESC
            `);
            
            res.json(analytics);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Product performance analytics
    async getProductAnalytics(req, res) {
        try {
            const analytics = await db.allAsync(`
                WITH product_sales AS (
                    SELECT 
                        p.id,
                        p.name,
                        p.category_id,
                        c.name as category_name,
                        COUNT(DISTINCT s.id) as times_sold,
                        SUM(si.quantity) as total_quantity,
                        SUM(si.subtotal) as total_revenue,
                        AVG(si.price) as avg_selling_price,
                        p.cost_price,
                        SUM((si.price - p.cost_price) * si.quantity) as total_profit
                    FROM products p
                    LEFT JOIN sale_items si ON p.id = si.product_id
                    LEFT JOIN sales s ON si.sale_id = s.id
                    LEFT JOIN categories c ON p.category_id = c.id
                    WHERE s.created_at >= DATE('now', '-6 months') OR s.created_at IS NULL
                    GROUP BY p.id, p.name, p.category_id, c.name, p.cost_price
                )
                SELECT 
                    *,
                    CASE 
                        WHEN total_quantity > 0 
                        THEN ROUND(total_profit * 100.0 / total_revenue, 2)
                        ELSE 0 
                    END as profit_margin,
                    RANK() OVER (ORDER BY total_quantity DESC) as sales_rank
                FROM product_sales
                ORDER BY total_quantity DESC
            `);
            
            res.json(analytics);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Peak hours analysis
    async getPeakHoursAnalysis(req, res) {
        try {
            const analysis = await db.allAsync(`
                SELECT 
                    strftime('%H', created_at) as hour,
                    COUNT(*) as transaction_count,
                    AVG(total) as avg_transaction,
                    SUM(total) as total_revenue
                FROM sales
                WHERE created_at >= DATE('now', '-30 days')
                GROUP BY hour
                ORDER BY hour
            `);
            
            res.json(analysis);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // Customer churn prediction
    async getChurnPrediction(req, res) {
        try {
            await biService.updateCustomerInsights();
            
            const atRisk = await db.allAsync(`
                SELECT 
                    c.id,
                    c.name,
                    c.phone,
                    c.email,
                    ci.last_purchase_date,
                    ci.total_purchases,
                    ci.total_spent,
                    ci.churn_risk,
                    julianday('now') - julianday(ci.last_purchase_date) as days_inactive,
                    CASE 
                        WHEN ci.churn_risk >= 70 THEN 'Critical'
                        WHEN ci.churn_risk >= 50 THEN 'High'
                        WHEN ci.churn_risk >= 30 THEN 'Medium'
                        ELSE 'Low'
                    END as risk_level
                FROM customer_insights ci
                JOIN customers c ON ci.customer_id = c.id
                WHERE ci.churn_risk > 30
                ORDER BY ci.churn_risk DESC
            `);
            
            res.json(atRisk);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = biController;