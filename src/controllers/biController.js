const biService = require('../services/biService');
const db = require('../config/database');

const biController = {
    async getCustomerInsights(req, res) {
        try {
            const insights = await biService.getCustomerSegments();
            res.json(insights);
        } catch (error) {
            console.error('Error in getCustomerInsights:', error);
            // Return empty data structure instead of error
            res.json({
                segments: [],
                top_customers: [],
                at_risk_customers: [],
                new_customers: []
            });
        }
    },

    async getPriceOptimizations(req, res) {
        try {
            const suggestions = await biService.optimizePrices();
            res.json(suggestions);
        } catch (error) {
            console.error('Error in getPriceOptimizations:', error);
            res.json([]);
        }
    },

    async getInventoryIntelligence(req, res) {
        try {
            const intelligence = await biService.getInventoryIntelligence();
            res.json(intelligence);
        } catch (error) {
            console.error('Error in getInventoryIntelligence:', error);
            res.json({
                stock_status_summary: {
                    out_of_stock: 0,
                    low_stock: 0,
                    healthy: 0,
                    slow_moving: 0,
                    dead_stock: 0
                },
                reorder_suggestions: [],
                slow_moving_items: [],
                profit_analysis: {
                    avg_margin: 0,
                    most_profitable: [],
                    least_profitable: []
                }
            });
        }
    },

    async getSalesForecast(req, res) {
        try {
            const { days = 7 } = req.query;
            const forecast = await biService.getSalesForecast(parseInt(days));
            res.json(forecast);
        } catch (error) {
            console.error('Error in getSalesForecast:', error);
            // Return dummy forecast
            const dummyForecast = [];
            const today = new Date();
            for (let i = 1; i <= 7; i++) {
                const date = new Date(today);
                date.setDate(date.getDate() + i);
                dummyForecast.push({
                    date: date.toISOString().split('T')[0],
                    predicted_revenue: 0,
                    confidence: 0,
                    day_of_week: date.toLocaleDateString('en-US', { weekday: 'long' })
                });
            }
            res.json(dummyForecast);
        }
    },

    async getBusinessHealth(req, res) {
        try {
            const health = await biService.getBusinessHealth();
            res.json(health);
        } catch (error) {
            console.error('Error in getBusinessHealth:', error);
            res.json({
                health_score: 0,
                status: 'Unknown',
                metrics: {
                    revenue_30d: 0,
                    growth_rate: 0,
                    active_customers_30d: 0,
                    low_stock_count: 0
                },
                recommendations: ['Unable to calculate business health at this time']
            });
        }
    },

    async getRealTimeMetrics(req, res) {
        try {
            const metrics = await biService.getRealTimeMetrics();
            res.json(metrics);
        } catch (error) {
            console.error('Error in getRealTimeMetrics:', error);
            res.json({
                todays_transactions: 0,
                todays_revenue: 0,
                avg_transaction_value: 0,
                unique_customers: 0,
                low_stock_alerts: 0,
                out_of_stock: 0,
                hourly_sales: [],
                top_products: []
            });
        }
    },

    async getEmployeePerformance(req, res) {
        try {
            const { start_date, end_date } = req.query;
            const performance = await biService.getEmployeePerformance(start_date, end_date);
            res.json(performance);
        } catch (error) {
            console.error('Error in getEmployeePerformance:', error);
            res.json([]);
        }
    },

    async getSalesAnalytics(req, res) {
        try {
            const { period = 'month' } = req.query;
            
            let groupBy, dateFormat;
            if (period === 'day') {
                groupBy = "strftime('%Y-%m-%d', created_at)";
                dateFormat = '%Y-%m-%d';
            } else if (period === 'week') {
                groupBy = "strftime('%Y-%W', created_at)";
                dateFormat = '%Y-%W';
            } else {
                groupBy = "strftime('%Y-%m', created_at)";
                dateFormat = '%Y-%m';
            }
            
            const analytics = await db.allAsync(`
                SELECT 
                    ${groupBy} as period,
                    COUNT(*) as transaction_count,
                    COALESCE(SUM(total), 0) as total_revenue,
                    COALESCE(AVG(total), 0) as average_sale,
                    COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END), 0) as cash_revenue,
                    COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END), 0) as card_revenue,
                    COALESCE(SUM(CASE WHEN payment_method = 'mobile_payment' THEN total ELSE 0 END), 0) as mobile_revenue,
                    COUNT(DISTINCT customer_id) as unique_customers
                FROM sales
                WHERE created_at >= DATE('now', '-12 months')
                GROUP BY period
                ORDER BY period DESC
            `);
            
            res.json(analytics);
        } catch (error) {
            console.error('Error in getSalesAnalytics:', error);
            res.json([]);
        }
    },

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
                        COALESCE(SUM(si.quantity), 0) as total_quantity,
                        COALESCE(SUM(si.subtotal), 0) as total_revenue,
                        COALESCE(AVG(si.price), 0) as avg_selling_price,
                        p.cost_price,
                        COALESCE(SUM((si.price - p.cost_price) * si.quantity), 0) as total_profit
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
                        WHEN total_revenue > 0 
                        THEN ROUND(total_profit * 100.0 / total_revenue, 2)
                        ELSE 0 
                    END as profit_margin
                FROM product_sales
                ORDER BY total_quantity DESC
            `);
            
            res.json(analytics);
        } catch (error) {
            console.error('Error in getProductAnalytics:', error);
            res.json([]);
        }
    },

    async getPeakHoursAnalysis(req, res) {
        try {
            const analysis = await db.allAsync(`
                SELECT 
                    strftime('%H', created_at) as hour,
                    COUNT(*) as transaction_count,
                    COALESCE(AVG(total), 0) as avg_transaction,
                    COALESCE(SUM(total), 0) as total_revenue
                FROM sales
                WHERE created_at >= DATE('now', '-30 days')
                GROUP BY hour
                ORDER BY hour
            `);
            
            res.json(analysis);
        } catch (error) {
            console.error('Error in getPeakHoursAnalysis:', error);
            // Return 24 hours of dummy data
            const dummyData = [];
            for (let i = 0; i < 24; i++) {
                dummyData.push({
                    hour: i.toString().padStart(2, '0'),
                    transaction_count: 0,
                    avg_transaction: 0,
                    total_revenue: 0
                });
            }
            res.json(dummyData);
        }
    },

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
                    COALESCE(ci.churn_risk, 0) as churn_risk,
                    julianday('now') - julianday(COALESCE(ci.last_purchase_date, 'now')) as days_inactive,
                    CASE 
                        WHEN COALESCE(ci.churn_risk, 0) >= 70 THEN 'Critical'
                        WHEN COALESCE(ci.churn_risk, 0) >= 50 THEN 'High'
                        WHEN COALESCE(ci.churn_risk, 0) >= 30 THEN 'Medium'
                        ELSE 'Low'
                    END as risk_level
                FROM customers c
                LEFT JOIN customer_insights ci ON c.id = ci.customer_id
                WHERE COALESCE(ci.churn_risk, 0) > 30
                ORDER BY ci.churn_risk DESC
            `);
            
            res.json(atRisk);
        } catch (error) {
            console.error('Error in getChurnPrediction:', error);
            res.json([]);
        }
    }
};

module.exports = biController;