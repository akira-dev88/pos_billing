const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

async function up() {
    console.log('   Running migration: 002_seed_data');
    
    const dbPath = path.resolve(__dirname, '../database/pos.db');
    const db = new sqlite3.Database(dbPath);
    
    return new Promise((resolve, reject) => {
        db.serialize(async () => {
            try {
                // Insert default admin user
                const hashedPassword = await bcrypt.hash('admin123', 10);
                db.run(`
                    INSERT OR IGNORE INTO users (username, password, role, full_name, email)
                    VALUES (?, ?, 'admin', 'System Administrator', 'admin@pos.com')
                `, ['admin', hashedPassword]);

                // Insert default cashier user
                const cashierPassword = await bcrypt.hash('cashier123', 10);
                db.run(`
                    INSERT OR IGNORE INTO users (username, password, role, full_name, email)
                    VALUES (?, ?, 'cashier', 'John Cashier', 'cashier@pos.com')
                `, ['cashier', cashierPassword]);

                // Insert categories
                const categories = [
                    ['Electronics', 'Electronic items and accessories'],
                    ['Groceries', 'Food and grocery items'],
                    ['Clothing', 'Apparel and fashion items'],
                    ['Beverages', 'Drinks and beverages'],
                    ['Stationery', 'Office and school supplies']
                ];
                
                categories.forEach(([name, description]) => {
                    db.run(`
                        INSERT OR IGNORE INTO categories (name, description)
                        VALUES (?, ?)
                    `, [name, description]);
                });

                // Insert sample products
                const products = [
                    ['123456789', 'Laptop', 'High-performance laptop', 999.99, 800.00, 1, 10, 'pcs'],
                    ['987654321', 'Rice 5kg', 'Premium quality rice', 12.99, 10.00, 2, 50, 'bag'],
                    ['456789123', 'T-Shirt', 'Cotton t-shirt', 19.99, 15.00, 3, 30, 'pcs'],
                    ['789123456', 'Coffee 500g', 'Arabica coffee beans', 8.99, 6.00, 4, 25, 'pack'],
                    ['321654987', 'Notebook', 'A5 ruled notebook', 3.99, 2.50, 5, 100, 'pcs']
                ];
                
                products.forEach(([barcode, name, description, price, cost_price, category_id, quantity, unit]) => {
                    db.run(`
                        INSERT OR IGNORE INTO products (barcode, name, description, price, cost_price, category_id, quantity, unit)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `, [barcode, name, description, price, cost_price, category_id, quantity, unit]);
                });

                // Insert sample customers
                const customers = [
                    ['08123456789', 'John Doe', 'john@email.com', 'Jakarta', 100],
                    ['08987654321', 'Jane Smith', 'jane@email.com', 'Surabaya', 50]
                ];
                
                customers.forEach(([phone, name, email, address, points]) => {
                    db.run(`
                        INSERT OR IGNORE INTO customers (phone, name, email, address, loyalty_points)
                        VALUES (?, ?, ?, ?, ?)
                    `, [phone, name, email, address, points]);
                });

                console.log('   ✅ 002_seed_data completed');
                resolve();
            } catch (error) {
                reject(error);
            }
        });
    });
}

module.exports = { up };