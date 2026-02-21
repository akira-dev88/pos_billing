const db = require('../config/database');

class ReportService {
    async getSalesByPeriod(startDate, endDate) {
        return await db.allAsync(`
            SELECT 
                DATE(created_at) as date,
                COUNT(*) as transaction_count,
                SUM(total) as total_revenue,
                AVG(total) as average_sale
            FROM sales
            WHERE DATE(created_at) BETWEEN DATE(?) AND DATE(?)
            GROUP BY DATE(created_at)
            ORDER BY date DESC
        `, [startDate, endDate]);
    }

    async getTopProducts(limit = 10, startDate = null, endDate = null) {
        let query = `
            SELECT 
                p.id,
                p.name,
                p.barcode,
                COUNT(DISTINCT s.id) as times_sold,
                SUM(si.quantity) as total_quantity,
                SUM(si.subtotal) as total_revenue
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            JOIN sales s ON si.sale_id = s.id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (startDate && endDate) {
            query += ` AND DATE(s.created_at) BETWEEN DATE(?) AND DATE(?)`;
            params.push(startDate, endDate);
        }
        
        query += ` GROUP BY p.id, p.name, p.barcode
                   ORDER BY total_quantity DESC
                   LIMIT ?`;
        params.push(limit);
        
        return await db.allAsync(query, params);
    }

    async getCategoryPerformance() {
        return await db.allAsync(`
            SELECT 
                c.id,
                c.name,
                COUNT(DISTINCT p.id) as product_count,
                COUNT(DISTINCT s.id) as sales_count,
                SUM(si.quantity) as items_sold,
                SUM(si.subtotal) as revenue
            FROM categories c
            LEFT JOIN products p ON c.id = p.category_id
            LEFT JOIN sale_items si ON p.id = si.product_id
            LEFT JOIN sales s ON si.sale_id = s.id
            GROUP BY c.id, c.name
            ORDER BY revenue DESC
        `);
    }

    async getUserPerformance(userId = null, startDate = null, endDate = null) {
        let query = `
            SELECT 
                u.id,
                u.username,
                u.full_name,
                COUNT(s.id) as sales_count,
                SUM(s.total) as total_revenue,
                AVG(s.total) as average_sale
            FROM users u
            LEFT JOIN sales s ON u.id = s.user_id
            WHERE u.role IN ('cashier', 'admin')
        `;
        
        const params = [];
        
        if (userId) {
            query += ` AND u.id = ?`;
            params.push(userId);
        }
        
        if (startDate && endDate) {
            query += ` AND DATE(s.created_at) BETWEEN DATE(?) AND DATE(?)`;
            params.push(startDate, endDate);
        }
        
        query += ` GROUP BY u.id, u.username, u.full_name
                   ORDER BY total_revenue DESC`;
        
        return await db.allAsync(query, params);
    }
}

module.exports = new ReportService();