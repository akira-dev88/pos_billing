const db = require('../config/database');
const { DateTime } = require('luxon'); // You'll need to install this: npm install luxon

class BIService {
    // Real-time Dashboard Metrics
    async getRealTimeMetrics() {
        const today = DateTime.now().toISODate();

        const metrics = await db.getAsync(`
            SELECT 
                COUNT(DISTINCT s.id) as todays_transactions,
                COALESCE(SUM(s.total), 0) as todays_revenue,
                COALESCE(AVG(s.total), 0) as avg_transaction_value,
                COUNT(DISTINCT s.customer_id) as unique_customers,
                (
                    SELECT COUNT(*) FROM products WHERE quantity <= min_stock
                ) as low_stock_alerts,
                (
                    SELECT COUNT(*) FROM products WHERE quantity = 0
                ) as out_of_stock
            FROM sales s
            WHERE DATE(s.created_at) = DATE(?)
        `, [today]);

        // Get real-time sales by hour
        const hourlySales = await db.allAsync(`
            SELECT 
                strftime('%H', created_at) as hour,
                COUNT(*) as transactions,
                SUM(total) as revenue
            FROM sales
            WHERE DATE(created_at) = DATE(?)
            GROUP BY hour
            ORDER BY hour
        `, [today]);

        // Get top selling products today
        const topProducts = await db.allAsync(`
            SELECT 
                p.id,
                p.name,
                SUM(si.quantity) as quantity_sold,
                SUM(si.subtotal) as revenue
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            JOIN sales s ON si.sale_id = s.id
            WHERE DATE(s.created_at) = DATE(?)
            GROUP BY p.id, p.name
            ORDER BY quantity_sold DESC
            LIMIT 5
        `, [today]);

        return {
            ...metrics,
            hourly_sales: hourlySales,
            top_products: topProducts,
            timestamp: DateTime.now().toISO()
        };
    }

    // Predictive Analytics
    async getSalesForecast(days = 7) {
        const forecast = [];

        for (let i = 1; i <= days; i++) {
            const forecastDate = DateTime.now().plus({ days: i }).toISODate();

            // Simple moving average forecast
            const historicalData = await db.allAsync(`
                SELECT 
                    DATE(created_at) as sale_date,
                    SUM(total) as daily_revenue
                FROM sales
                WHERE DATE(created_at) >= DATE('now', '-30 days')
                GROUP BY DATE(created_at)
                ORDER BY sale_date
            `);

            // Calculate moving average (last 7 days)
            const last7Days = historicalData.slice(-7);
            const avgRevenue = last7Days.reduce((sum, day) => sum + day.daily_revenue, 0) /
                (last7Days.length || 1);

            // Add seasonal factor (weekend effect)
            const dayOfWeek = DateTime.fromISO(forecastDate).weekday;
            const seasonalFactor = (dayOfWeek === 6 || dayOfWeek === 7) ? 1.3 : 1.0; // 30% more on weekends

            forecast.push({
                date: forecastDate,
                predicted_revenue: Math.round(avgRevenue * seasonalFactor * 100) / 100,
                confidence: Math.min(85, 100 - (i * 5)), // Confidence decreases with time
                day_of_week: DateTime.fromISO(forecastDate).toFormat('EEEE')
            });
        }

        return forecast;
    }

    // Customer Segmentation & Insights
    async getCustomerSegments() {
        try {
            // Check if table exists first
            const tableExists = await db.getAsync(`
                SELECT name FROM sqlite_master 
                WHERE type='table' AND name='customer_insights'
            `);

            if (!tableExists) {
                console.log('⚠️  customer_insights table does not exist yet');
                return {
                    segments: [],
                    top_customers: [],
                    at_risk_customers: [],
                    new_customers: []
                };
            }

            const segments = await db.allAsync(`
                SELECT 
                    customer_segment,
                    COUNT(*) as customer_count,
                    AVG(total_spent) as avg_spent,
                    SUM(total_spent) as total_value,
                    AVG(churn_risk) as avg_churn_risk
                FROM customer_insights
                GROUP BY customer_segment
            `);

            // Get detailed customer analytics
            const analytics = await db.allAsync(`
                SELECT 
                    c.id,
                    c.name,
                    c.phone,
                    c.email,
                    COALESCE(ci.total_purchases, 0) as total_purchases,
                    COALESCE(ci.total_spent, 0) as total_spent,
                    COALESCE(ci.average_purchase_value, 0) as average_purchase_value,
                    ci.last_purchase_date,
                    ci.customer_segment,
                    COALESCE(ci.churn_risk, 0) as churn_risk,
                    COALESCE(ci.predicted_ltv, 0) as predicted_ltv,
                    julianday('now') - julianday(COALESCE(ci.last_purchase_date, 'now')) as days_since_last_purchase
                FROM customers c
                LEFT JOIN customer_insights ci ON c.id = ci.customer_id
                ORDER BY ci.total_spent DESC
                LIMIT 50
            `);

            return {
                segments,
                top_customers: analytics.filter(c => c.customer_segment === 'VIP'),
                at_risk_customers: analytics.filter(c => c.churn_risk > 70),
                new_customers: analytics.filter(c =>
                    c.last_purchase_date &&
                    DateTime.fromISO(c.last_purchase_date) > DateTime.now().minus({ days: 30 })
                )
            };
        } catch (error) {
            console.error('Error in getCustomerSegments:', error);
            return {
                segments: [],
                top_customers: [],
                at_risk_customers: [],
                new_customers: []
            };
        }
    }

    async updateCustomerInsights() {
        await db.runAsync('BEGIN TRANSACTION');

        try {
            // Calculate customer metrics
            const customerMetrics = await db.allAsync(`
                SELECT 
                    s.customer_id,
                    COUNT(DISTINCT s.id) as purchase_count,
                    SUM(s.total) as total_spent,
                    AVG(s.total) as avg_purchase,
                    MIN(s.created_at) as first_purchase,
                    MAX(s.created_at) as last_purchase,
                    (
                        SELECT payment_method 
                        FROM sales s2 
                        WHERE s2.customer_id = s.customer_id 
                        GROUP BY payment_method 
                        ORDER BY COUNT(*) DESC 
                        LIMIT 1
                    ) as preferred_payment
                FROM sales s
                WHERE s.customer_id IS NOT NULL
                GROUP BY s.customer_id
            `);

            for (const metric of customerMetrics) {
                if (!metric.customer_id) continue;

                // Calculate days since last purchase
                const daysSinceLast = DateTime.now().diff(
                    DateTime.fromISO(metric.last_purchase),
                    'days'
                ).days;

                // Determine customer segment
                let segment = 'Regular';
                let churnRisk = 0;

                if (metric.total_spent > 1000) {
                    segment = 'VIP';
                } else if (metric.purchase_count > 10) {
                    segment = 'Loyal';
                } else if (metric.purchase_count === 1) {
                    segment = 'New';
                }

                // Calculate churn risk
                if (daysSinceLast > 90) {
                    churnRisk = 90;
                } else if (daysSinceLast > 60) {
                    churnRisk = 70;
                } else if (daysSinceLast > 30) {
                    churnRisk = 50;
                } else if (daysSinceLast > 14) {
                    churnRisk = 30;
                }

                // Calculate predicted LTV (simple model)
                const avgPurchaseFrequency = metric.purchase_count /
                    Math.max(1, (daysSinceLast / 30)); // purchases per month
                const predictedLtv = avgPurchaseFrequency * 12 * metric.avg_purchase * 3; // 3 year projection

                await db.runAsync(`
                    INSERT OR REPLACE INTO customer_insights (
                        customer_id, total_purchases, total_spent, average_purchase_value,
                        first_purchase_date, last_purchase_date, preferred_payment_method,
                        customer_segment, predicted_ltv, churn_risk
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    metric.customer_id,
                    metric.purchase_count,
                    metric.total_spent,
                    metric.avg_purchase,
                    metric.first_purchase,
                    metric.last_purchase,
                    metric.preferred_payment,
                    segment,
                    predictedLtv,
                    churnRisk
                ]);
            }

            await db.runAsync('COMMIT');
            console.log('✅ Customer insights updated');
        } catch (error) {
            await db.runAsync('ROLLBACK');
            throw error;
        }
    }

    // Inventory Intelligence
    async getInventoryIntelligence() {
        const analysis = await db.allAsync(`
            WITH product_stats AS (
                SELECT 
                    p.id,
                    p.name,
                    p.quantity,
                    p.min_stock,
                    p.price,
                    p.cost_price,
                    COALESCE(SUM(si.quantity), 0) as total_sold_30d,
                    COALESCE(AVG(si.quantity), 0) as avg_daily_sold,
                    julianday('now') - julianday(MAX(s.created_at)) as days_since_last_sale
                FROM products p
                LEFT JOIN sale_items si ON p.id = si.product_id
                LEFT JOIN sales s ON si.sale_id = s.id 
                    AND s.created_at >= DATE('now', '-30 days')
                GROUP BY p.id
            )
            SELECT 
                *,
                CASE 
                    WHEN quantity = 0 THEN 'Out of Stock'
                    WHEN quantity <= min_stock THEN 'Low Stock'
                    WHEN avg_daily_sold > 0 AND (quantity / avg_daily_sold) < 7 THEN 'Reorder Soon'
                    WHEN days_since_last_sale > 30 AND quantity > 0 THEN 'Slow Moving'
                    WHEN days_since_last_sale > 60 AND quantity > 0 THEN 'Dead Stock'
                    ELSE 'Healthy'
                END as stock_status,
                CASE 
                    WHEN avg_daily_sold > 0 
                    THEN ROUND(quantity / avg_daily_sold, 1)
                    ELSE 999
                END as days_of_stock_remaining,
                ROUND((price - cost_price) * 100.0 / NULLIF(cost_price, 0), 2) as profit_margin
            FROM product_stats
            ORDER BY 
                CASE stock_status
                    WHEN 'Out of Stock' THEN 1
                    WHEN 'Low Stock' THEN 2
                    WHEN 'Reorder Soon' THEN 3
                    ELSE 4
                END,
                days_of_stock_remaining
        `);

        // Generate reorder suggestions
        const reorderSuggestions = analysis
            .filter(p => p.stock_status === 'Low Stock' || p.stock_status === 'Reorder Soon')
            .map(p => ({
                product_id: p.id,
                product_name: p.name,
                current_stock: p.quantity,
                daily_sales_rate: p.avg_daily_sold,
                days_remaining: p.days_of_stock_remaining,
                suggested_order: Math.ceil(p.avg_daily_sold * 30), // Order 30 days worth
                urgency: p.days_of_stock_remaining < 3 ? 'High' : 'Medium'
            }));

        return {
            stock_status_summary: {
                out_of_stock: analysis.filter(p => p.stock_status === 'Out of Stock').length,
                low_stock: analysis.filter(p => p.stock_status === 'Low Stock').length,
                healthy: analysis.filter(p => p.stock_status === 'Healthy').length,
                slow_moving: analysis.filter(p => p.stock_status === 'Slow Moving').length,
                dead_stock: analysis.filter(p => p.stock_status === 'Dead Stock').length
            },
            reorder_suggestions: reorderSuggestions,
            slow_moving_items: analysis.filter(p => p.stock_status === 'Slow Moving' || p.stock_status === 'Dead Stock'),
            profit_analysis: {
                avg_margin: analysis.reduce((sum, p) => sum + (p.profit_margin || 0), 0) / analysis.length,
                most_profitable: analysis.sort((a, b) => (b.profit_margin || 0) - (a.profit_margin || 0)).slice(0, 5),
                least_profitable: analysis.sort((a, b) => (a.profit_margin || 0) - (b.profit_margin || 0)).slice(0, 5)
            }
        };
    }

    // Price Optimization Engine
    async optimizePrices() {
        try {
            // Check if table exists
            const tableExists = await db.getAsync(`
                SELECT name FROM sqlite_master 
                WHERE type='table' AND name='price_optimization'
            `);

            if (!tableExists) {
                console.log('⚠️  price_optimization table does not exist yet');
                return [];
            }

            const products = await db.allAsync(`
                SELECT 
                    p.id,
                    p.name,
                    p.price as current_price,
                    p.cost_price,
                    COALESCE(SUM(si.quantity), 0) as total_sold,
                    COUNT(DISTINCT s.id) as times_sold,
                    julianday('now') - julianday(MAX(s.created_at)) as days_since_last_sale
                FROM products p
                LEFT JOIN sale_items si ON p.id = si.product_id
                LEFT JOIN sales s ON si.sale_id = s.id
                WHERE p.is_active = 1
                GROUP BY p.id
            `);

            const suggestions = [];

            for (const product of products) {
                let suggestedPrice = product.current_price;
                let reason = '';
                let confidence = 0;

                // Price optimization logic
                if (product.total_sold === 0 && product.days_since_last_sale > 30) {
                    suggestedPrice = product.current_price * 0.8; // 20% off
                    reason = 'No recent sales - consider discount to clear stock';
                    confidence = 70;
                } else if (product.times_sold > 10 && product.days_since_last_sale < 7) {
                    suggestedPrice = product.current_price * 1.1; // 10% increase
                    reason = 'High demand - consider price increase';
                    confidence = 60;
                } else if (product.cost_price && (product.current_price - product.cost_price) / product.cost_price > 0.5) {
                    suggestedPrice = product.cost_price * 1.3; // 30% margin
                    reason = 'High margin - consider reducing price to increase volume';
                    confidence = 50;
                }

                if (suggestedPrice !== product.current_price) {
                    try {
                        await db.runAsync(`
                            INSERT INTO price_optimization 
                            (product_id, current_price, suggested_price, confidence, reason)
                            VALUES (?, ?, ?, ?, ?)
                        `, [
                            product.id,
                            product.current_price,
                            Math.round(suggestedPrice * 100) / 100,
                            confidence,
                            reason
                        ]);
                    } catch (insertError) {
                        console.log('Error inserting price optimization:', insertError.message);
                    }

                    suggestions.push({
                        product_id: product.id,
                        product_name: product.name,
                        current_price: product.current_price,
                        suggested_price: suggestedPrice,
                        reason,
                        confidence
                    });
                }
            }

            return suggestions;
        } catch (error) {
            console.error('Error in optimizePrices:', error);
            return [];
        }
    }

    // Employee Performance Analytics
    async getEmployeePerformance(startDate, endDate) {
        const performance = await db.allAsync(`
            SELECT 
                u.id,
                u.username,
                u.full_name,
                u.role,
                COUNT(DISTINCT s.id) as transactions,
                COALESCE(SUM(s.total), 0) as total_sales,
                COALESCE(AVG(s.total), 0) as avg_transaction,
                COUNT(DISTINCT s.customer_id) as unique_customers,
                MIN(s.created_at) as first_sale_time,
                MAX(s.created_at) as last_sale_time,
                (
                    SELECT payment_method 
                    FROM sales s2 
                    WHERE s2.user_id = u.id 
                    GROUP BY payment_method 
                    ORDER BY COUNT(*) DESC 
                    LIMIT 1
                ) as preferred_payment
            FROM users u
            LEFT JOIN sales s ON u.id = s.user_id
                AND DATE(s.created_at) BETWEEN DATE(?) AND DATE(?)
            WHERE u.role IN ('cashier', 'admin')
            GROUP BY u.id, u.username, u.full_name, u.role
            ORDER BY total_sales DESC
        `, [startDate || '1970-01-01', endDate || '2099-12-31']);

        return performance;
    }

    // Business Health Dashboard
    async getBusinessHealth() {
        const today = DateTime.now().toISODate();
        const thirtyDaysAgo = DateTime.now().minus({ days: 30 }).toISODate();

        // Calculate key metrics
        const metrics = await db.getAsync(`
            SELECT 
                (
                    SELECT SUM(total) FROM sales 
                    WHERE DATE(created_at) BETWEEN DATE(?) AND DATE(?)
                ) as revenue_30d,
                (
                    SELECT COUNT(*) FROM sales 
                    WHERE DATE(created_at) = DATE(?)
                ) as sales_today,
                (
                    SELECT COUNT(DISTINCT customer_id) FROM sales 
                    WHERE customer_id IS NOT NULL 
                    AND DATE(created_at) BETWEEN DATE(?) AND DATE(?)
                ) as active_customers_30d,
                (
                    SELECT AVG(total) FROM sales 
                    WHERE DATE(created_at) BETWEEN DATE(?) AND DATE(?)
                ) as avg_transaction_30d,
                (
                    SELECT COUNT(*) FROM products WHERE quantity <= min_stock
                ) as low_stock_count
        `, [thirtyDaysAgo, today, today, thirtyDaysAgo, today, thirtyDaysAgo, today]);

        // Calculate growth rates
        const previousPeriod = await db.getAsync(`
            SELECT SUM(total) as revenue
            FROM sales 
            WHERE DATE(created_at) BETWEEN DATE(?, '-30 days') AND DATE(?)
        `, [thirtyDaysAgo, thirtyDaysAgo]);

        const growthRate = previousPeriod.revenue ?
            ((metrics.revenue_30d - previousPeriod.revenue) / previousPeriod.revenue) * 100 : 0;

        // Health score (0-100)
        const healthScore = this.calculateHealthScore({
            ...metrics,
            growthRate,
            previousRevenue: previousPeriod.revenue
        });

        return {
            metrics: {
                ...metrics,
                growth_rate: Math.round(growthRate * 100) / 100
            },
            health_score: healthScore,
            status: healthScore >= 80 ? 'Excellent' : healthScore >= 60 ? 'Good' : healthScore >= 40 ? 'Fair' : 'Critical',
            recommendations: this.generateRecommendations(metrics, growthRate)
        };
    }

    calculateHealthScore(metrics) {
        let score = 0;

        // Revenue health (40 points)
        if (metrics.revenue_30d > 10000) score += 40;
        else if (metrics.revenue_30d > 5000) score += 30;
        else if (metrics.revenue_30d > 1000) score += 20;
        else score += 10;

        // Growth (30 points)
        if (metrics.growthRate > 20) score += 30;
        else if (metrics.growthRate > 10) score += 25;
        else if (metrics.growthRate > 0) score += 20;
        else if (metrics.growthRate > -10) score += 10;
        else score += 0;

        // Inventory health (30 points)
        const inventoryScore = 30 - (metrics.low_stock_count * 2);
        score += Math.max(0, Math.min(30, inventoryScore));

        return score;
    }

    generateRecommendations(metrics, growthRate) {
        const recommendations = [];

        if (growthRate < 0) {
            recommendations.push('Sales are declining - consider running promotions');
        }

        if (metrics.low_stock_count > 5) {
            recommendations.push(`${metrics.low_stock_count} products are low on stock - reorder soon`);
        }

        if (metrics.active_customers_30d < 10) {
            recommendations.push('Low customer engagement - implement loyalty program');
        }

        if (metrics.avg_transaction_30d < 20) {
            recommendations.push('Low average transaction value - consider upselling strategies');
        }

        return recommendations;
    }
}

module.exports = new BIService();