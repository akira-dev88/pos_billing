const db = require('../config/database');

class Customer {
    static async create(customerData) {
        const { phone, name, email, address } = customerData;
        
        const result = await db.runAsync(`
            INSERT INTO customers (phone, name, email, address)
            VALUES (?, ?, ?, ?)
        `, [phone, name, email, address]);
        
        return { id: result.id, ...customerData };
    }

    static async findAll() {
        return await db.allAsync('SELECT * FROM customers ORDER BY name');
    }

    static async findById(id) {
        return await db.getAsync('SELECT * FROM customers WHERE id = ?', [id]);
    }

    static async findByPhone(phone) {
        return await db.getAsync('SELECT * FROM customers WHERE phone = ?', [phone]);
    }

    static async update(id, customerData) {
        const fields = [];
        const values = [];
        
        Object.entries(customerData).forEach(([key, value]) => {
            if (value !== undefined) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        });
        
        if (fields.length === 0) return null;
        
        values.push(id);
        const query = `UPDATE customers SET ${fields.join(', ')} WHERE id = ?`;
        
        await db.runAsync(query, values);
        return await this.findById(id);
    }
}

module.exports = Customer;