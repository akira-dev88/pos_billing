const db = require('../config/database');

class InventoryService {
    async adjustStock(productId, quantity, reason, userId) {
        await db.runAsync('BEGIN TRANSACTION');
        
        try {
            const product = await db.getAsync('SELECT * FROM products WHERE id = ?', [productId]);
            
            if (!product) {
                throw new Error('Product not found');
            }
            
            const newQuantity = product.quantity + quantity;
            
            if (newQuantity < 0) {
                throw new Error('Insufficient stock');
            }
            
            await db.runAsync(
                'UPDATE products SET quantity = ? WHERE id = ?',
                [newQuantity, productId]
            );
            
            await db.runAsync(`
                INSERT INTO inventory_transactions 
                (product_id, quantity_change, transaction_type, notes, user_id)
                VALUES (?, ?, 'adjustment', ?, ?)
            `, [productId, quantity, reason, userId]);
            
            await db.runAsync('COMMIT');
            
            return {
                product_id: productId,
                old_quantity: product.quantity,
                new_quantity: newQuantity,
                change: quantity
            };
            
        } catch (error) {
            await db.runAsync('ROLLBACK');
            throw error;
        }
    }

    async getTransactionHistory(productId, limit = 50) {
        return await db.allAsync(`
            SELECT 
                it.*,
                p.name as product_name,
                u.username as user_name
            FROM inventory_transactions it
            JOIN products p ON it.product_id = p.id
            LEFT JOIN users u ON it.user_id = u.id
            WHERE it.product_id = ?
            ORDER BY it.created_at DESC
            LIMIT ?
        `, [productId, limit]);
    }

    async getLowStockAlerts(threshold = null) {
        let query = `
            SELECT * FROM products 
            WHERE quantity <= min_stock AND is_active = 1
        `;
        
        if (threshold) {
            query = `
                SELECT * FROM products 
                WHERE quantity <= ? AND is_active = 1
            `;
            return await db.allAsync(query, [threshold]);
        }
        
        return await db.allAsync(query);
    }
}

module.exports = new InventoryService();