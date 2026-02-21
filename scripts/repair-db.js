const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs-extra');
const bcrypt = require('bcryptjs');

async function repairDatabase() {
    console.log('🔧 Starting Database Repair...\n');
    
    const dbPath = path.resolve(__dirname, '../database/pos.db');
    const dbDir = path.dirname(dbPath);
    
    // Ensure database directory exists
    await fs.ensureDir(dbDir);
    console.log(`✅ Database directory: ${dbDir}`);
    
    // Delete existing database to start fresh
    if (await fs.pathExists(dbPath)) {
        await fs.remove(dbPath);
        console.log('🗑️  Old database removed');
    }
    
    // Create new database
    const db = new sqlite3.Database(dbPath);
    
    // Enable foreign keys
    db.run("PRAGMA foreign_keys = ON");
    
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            try {
                console.log('\n📋 Creating tables...');
                
                // Create Users table
                db.run(`
                    CREATE TABLE users (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        username TEXT UNIQUE NOT NULL,
                        password TEXT NOT NULL,
                        role TEXT CHECK(role IN ('admin', 'cashier', 'manager')) NOT NULL,
                        full_name TEXT NOT NULL,
                        email TEXT UNIQUE,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        is_active BOOLEAN DEFAULT 1
                    )
                `);
                console.log('   ✅ Users table created');

                // Create Categories table
                db.run(`
                    CREATE TABLE categories (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        name TEXT UNIQUE NOT NULL,
                        description TEXT,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                console.log('   ✅ Categories table created');

                // Create Products table
                db.run(`
                    CREATE TABLE products (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        barcode TEXT UNIQUE,
                        name TEXT NOT NULL,
                        description TEXT,
                        price DECIMAL(10,2) NOT NULL,
                        cost_price DECIMAL(10,2),
                        category_id INTEGER,
                        quantity INTEGER DEFAULT 0,
                        min_stock INTEGER DEFAULT 5,
                        unit TEXT DEFAULT 'pcs',
                        is_active BOOLEAN DEFAULT 1,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (category_id) REFERENCES categories(id)
                    )
                `);
                console.log('   ✅ Products table created');

                // Create Customers table
                db.run(`
                    CREATE TABLE customers (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        phone TEXT UNIQUE,
                        name TEXT NOT NULL,
                        email TEXT,
                        address TEXT,
                        loyalty_points INTEGER DEFAULT 0,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                console.log('   ✅ Customers table created');

                // Create Sales table
                db.run(`
                    CREATE TABLE sales (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        invoice_number TEXT UNIQUE NOT NULL,
                        customer_id INTEGER,
                        user_id INTEGER NOT NULL,
                        subtotal DECIMAL(10,2) NOT NULL,
                        tax DECIMAL(10,2) DEFAULT 0,
                        discount DECIMAL(10,2) DEFAULT 0,
                        total DECIMAL(10,2) NOT NULL,
                        payment_method TEXT CHECK(payment_method IN ('cash', 'card', 'mobile_payment')),
                        payment_status TEXT DEFAULT 'completed',
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (customer_id) REFERENCES customers(id),
                        FOREIGN KEY (user_id) REFERENCES users(id)
                    )
                `);
                console.log('   ✅ Sales table created');

                // Create Sale Items table
                db.run(`
                    CREATE TABLE sale_items (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        sale_id INTEGER NOT NULL,
                        product_id INTEGER NOT NULL,
                        quantity INTEGER NOT NULL,
                        price DECIMAL(10,2) NOT NULL,
                        subtotal DECIMAL(10,2) NOT NULL,
                        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
                        FOREIGN KEY (product_id) REFERENCES products(id)
                    )
                `);
                console.log('   ✅ Sale Items table created');

                // Create Inventory Transactions table
                db.run(`
                    CREATE TABLE inventory_transactions (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        product_id INTEGER NOT NULL,
                        quantity_change INTEGER NOT NULL,
                        transaction_type TEXT CHECK(transaction_type IN ('purchase', 'sale', 'adjustment', 'return')),
                        reference_id INTEGER,
                        notes TEXT,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        user_id INTEGER,
                        FOREIGN KEY (product_id) REFERENCES products(id),
                        FOREIGN KEY (user_id) REFERENCES users(id)
                    )
                `);
                console.log('   ✅ Inventory Transactions table created');

                // Create migrations table
                db.run(`
                    CREATE TABLE migrations (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        name TEXT UNIQUE NOT NULL,
                        executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                console.log('   ✅ Migrations table created');

                console.log('\n🌱 Seeding initial data...');
                
                // Insert default admin user
                const hashedPassword = bcrypt.hashSync('admin123', 10);
                db.run(`
                    INSERT INTO users (username, password, role, full_name, email)
                    VALUES (?, ?, 'admin', 'System Administrator', 'admin@pos.com')
                `, ['admin', hashedPassword]);
                console.log('   ✅ Admin user created');

                // Insert default cashier user
                const cashierPassword = bcrypt.hashSync('cashier123', 10);
                db.run(`
                    INSERT INTO users (username, password, role, full_name, email)
                    VALUES (?, ?, 'cashier', 'John Cashier', 'cashier@pos.com')
                `, ['cashier', cashierPassword]);
                console.log('   ✅ Cashier user created');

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
                        INSERT INTO categories (name, description)
                        VALUES (?, ?)
                    `, [name, description]);
                });
                console.log('   ✅ Categories seeded');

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
                        INSERT INTO products (barcode, name, description, price, cost_price, category_id, quantity, unit)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `, [barcode, name, description, price, cost_price, category_id, quantity, unit]);
                });
                console.log('   ✅ Products seeded');

                // Insert sample customers
                const customers = [
                    ['08123456789', 'John Doe', 'john@email.com', 'Jakarta', 100],
                    ['08987654321', 'Jane Smith', 'jane@email.com', 'Surabaya', 50]
                ];
                
                customers.forEach(([phone, name, email, address, points]) => {
                    db.run(`
                        INSERT INTO customers (phone, name, email, address, loyalty_points)
                        VALUES (?, ?, ?, ?, ?)
                    `, [phone, name, email, address, points]);
                });
                console.log('   ✅ Customers seeded');

                // Verify
                db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
                    if (err) {
                        console.error('❌ Verification failed:', err);
                        reject(err);
                    } else {
                        console.log(`\n✅ Database repair complete! Found ${row.count} users.`);
                        console.log('\n📊 You can now login with:');
                        console.log('   👤 Admin: admin / admin123');
                        console.log('   👤 Cashier: cashier / cashier123');
                        resolve();
                    }
                    db.close();
                });

            } catch (error) {
                console.error('❌ Error during repair:', error);
                reject(error);
                db.close();
            }
        });
    });
}

// Run if called directly
if (require.main === module) {
    repairDatabase().catch(console.error);
}

module.exports = repairDatabase;