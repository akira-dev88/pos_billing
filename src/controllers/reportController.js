const Sale = require('../models/Sale');
const Product = require('../models/Product');
const db = require('../config/database');

const reportController = {
    async getSalesReport(req, res) {
        try {
            const { start_date, end_date } = req.query;
            
            const sales = await Sale.findAll({ start_date, end_date });
            
            const summary = {
                total_sales: sales.length,
                total_revenue: sales.reduce((sum, sale) => sum + sale.total, 0),
                average_sale: sales.length > 0 
                    ? sales.reduce((sum, sale) => sum + sale.total, 0) / sales.length 
                    : 0,
                by_payment_method: {
                    cash: sales.filter(s => s.payment_method === 'cash').length,
                    card: sales.filter(s => s.payment_method === 'card').length,
                    mobile: sales.filter(s => s.payment_method === 'mobile_payment').length
                }
            };
            
            res.json({
                period: { start_date, end_date },
                summary,
                sales
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    async getInventoryReport(req, res) {
        try {
            const products = await Product.findAll({ is_active: 1 });
            
            const lowStock = products.filter(p => p.quantity <= p.min_stock);
            const outOfStock = products.filter(p => p.quantity === 0);
            
            const summary = {
                total_products: products.length,
                total_value: products.reduce((sum, p) => sum + (p.price * p.quantity), 0),
                low_stock_count: lowStock.length,
                out_of_stock_count: outOfStock.length
            };
            
            res.json({
                summary,
                low_stock: lowStock,
                out_of_stock: outOfStock,
                all_products: products
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    async getDailySummary(req, res) {
        try {
            const date = req.query.date || new Date().toISOString().split('T')[0];
            
            const sales = await db.allAsync(`
                SELECT 
                    COUNT(*) as transaction_count,
                    SUM(total) as total_revenue,
                    AVG(total) as average_sale,
                    SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END) as cash_total,
                    SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END) as card_total,
                    SUM(CASE WHEN payment_method = 'mobile_payment' THEN total ELSE 0 END) as mobile_total
                FROM sales 
                WHERE DATE(created_at) = DATE(?)
            `, [date]);
            
            const topProducts = await db.allAsync(`
                SELECT 
                    p.id,
                    p.name,
                    SUM(si.quantity) as total_sold,
                    SUM(si.subtotal) as total_revenue
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                JOIN sales s ON si.sale_id = s.id
                WHERE DATE(s.created_at) = DATE(?)
                GROUP BY p.id, p.name
                ORDER BY total_sold DESC
                LIMIT 5
            `, [date]);
            
            res.json({
                date,
                summary: sales[0],
                top_products: topProducts
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = reportController;