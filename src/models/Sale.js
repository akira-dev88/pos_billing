const db = require('../config/database');

class Sale {
    static async create(saleData, items) {
        const invoiceNumber = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const { customer_id, user_id, subtotal, tax, discount, total, payment_method } = saleData;
        
        await db.runAsync('BEGIN TRANSACTION');
        
        try {
            const result = await db.runAsync(`
                INSERT INTO sales (invoice_number, customer_id, user_id, subtotal, tax, discount, total, payment_method)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [invoiceNumber, customer_id, user_id, subtotal, tax, discount, total, payment_method]);
            
            const saleId = result.id;
            
            for (const item of items) {
                await db.runAsync(`
                    INSERT INTO sale_items (sale_id, product_id, quantity, price, subtotal)
                    VALUES (?, ?, ?, ?, ?)
                `, [saleId, item.product_id, item.quantity, item.price, item.subtotal]);
                
                // Update inventory
                await db.runAsync(`
                    UPDATE products SET quantity = quantity - ? WHERE id = ?
                `, [item.quantity, item.product_id]);
            }
            
            await db.runAsync('COMMIT');
            
            return await this.findById(saleId);
        } catch (error) {
            await db.runAsync('ROLLBACK');
            throw error;
        }
    }

    static async findById(id) {
        const sale = await db.getAsync(`
            SELECT s.*, u.username as cashier_name, c.name as customer_name
            FROM sales s
            LEFT JOIN users u ON s.user_id = u.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.id = ?
        `, [id]);
        
        if (sale) {
            sale.items = await db.allAsync(`
                SELECT si.*, p.name as product_name, p.barcode
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
            `, [id]);
        }
        
        return sale;
    }

    static async findAll(filters = {}) {
        let query = `
            SELECT s.*, u.username as cashier_name, c.name as customer_name
            FROM sales s
            LEFT JOIN users u ON s.user_id = u.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE 1=1
        `;
        const params = [];
        
        if (filters.start_date) {
            query += ' AND DATE(s.created_at) >= DATE(?)';
            params.push(filters.start_date);
        }
        
        if (filters.end_date) {
            query += ' AND DATE(s.created_at) <= DATE(?)';
            params.push(filters.end_date);
        }
        
        query += ' ORDER BY s.created_at DESC';
        
        return await db.allAsync(query, params);
    }
}

module.exports = Sale;