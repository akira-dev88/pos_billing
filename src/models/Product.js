const db = require('../config/database');

class Product {
    static async create(productData) {
        const { barcode, name, description, price, cost_price, category_id, quantity, min_stock, unit } = productData;
        
        const result = await db.runAsync(`
            INSERT INTO products (barcode, name, description, price, cost_price, category_id, quantity, min_stock, unit)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [barcode, name, description, price, cost_price, category_id, quantity, min_stock, unit]);
        
        return { id: result.id, ...productData };
    }

    static async findAll(filters = {}) {
        let query = 'SELECT * FROM products WHERE 1=1';
        const params = [];
        
        if (filters.category_id) {
            query += ' AND category_id = ?';
            params.push(filters.category_id);
        }
        
        if (filters.is_active !== undefined) {
            query += ' AND is_active = ?';
            params.push(filters.is_active);
        }
        
        query += ' ORDER BY name';
        
        return await db.allAsync(query, params);
    }

    static async findById(id) {
        return await db.getAsync('SELECT * FROM products WHERE id = ?', [id]);
    }

    static async findByBarcode(barcode) {
        return await db.getAsync('SELECT * FROM products WHERE barcode = ?', [barcode]);
    }

    static async update(id, productData) {
        const fields = [];
        const values = [];
        
        Object.entries(productData).forEach(([key, value]) => {
            if (value !== undefined) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        });
        
        if (fields.length === 0) return null;
        
        values.push(id);
        const query = `UPDATE products SET ${fields.join(', ')} WHERE id = ?`;
        
        await db.runAsync(query, values);
        return await this.findById(id);
    }

    static async delete(id) {
        return await db.runAsync('UPDATE products SET is_active = 0 WHERE id = ?', [id]);
    }
}

module.exports = Product;