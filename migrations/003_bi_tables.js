const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

async function up() {
    console.log('   Running migration: 003_bi_tables');
    
    const dbPath = path.resolve(__dirname, '../database/pos.db');
    const db = new sqlite3.Database(dbPath);
    
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            try {
                // Enable foreign keys
                db.run("PRAGMA foreign_keys = ON");

                // Daily Sales Aggregates for faster reporting
                db.run(`
                    CREATE TABLE IF NOT EXISTS daily_sales_aggregates (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        sale_date DATE UNIQUE NOT NULL,
                        total_transactions INTEGER DEFAULT 0,
                        total_revenue DECIMAL(10,2) DEFAULT 0,
                        total_items_sold INTEGER DEFAULT 0,
                        average_transaction_value DECIMAL(10,2) DEFAULT 0,
                        cash_total DECIMAL(10,2) DEFAULT 0,
                        card_total DECIMAL(10,2) DEFAULT 0,
                        mobile_total DECIMAL(10,2) DEFAULT 0,
                        peak_hour INTEGER,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `, (err) => {
                    if (err) console.error('Error creating daily_sales_aggregates:', err);
                    else console.log('   ✅ daily_sales_aggregates table created');
                });

                // Product Performance Tracking
                db.run(`
                    CREATE TABLE IF NOT EXISTS product_performance (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        product_id INTEGER NOT NULL,
                        sale_date DATE NOT NULL,
                        quantity_sold INTEGER DEFAULT 0,
                        revenue DECIMAL(10,2) DEFAULT 0,
                        profit DECIMAL(10,2) DEFAULT 0,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
                        UNIQUE(product_id, sale_date)
                    )
                `, (err) => {
                    if (err) console.error('Error creating product_performance:', err);
                    else console.log('   ✅ product_performance table created');
                });

                // Customer Insights
                db.run(`
                    CREATE TABLE IF NOT EXISTS customer_insights (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        customer_id INTEGER NOT NULL UNIQUE,
                        total_purchases INTEGER DEFAULT 0,
                        total_spent DECIMAL(10,2) DEFAULT 0,
                        average_purchase_value DECIMAL(10,2) DEFAULT 0,
                        first_purchase_date DATETIME,
                        last_purchase_date DATETIME,
                        preferred_payment_method TEXT,
                        customer_segment TEXT DEFAULT 'Regular',
                        predicted_ltv DECIMAL(10,2) DEFAULT 0,
                        churn_risk DECIMAL(5,2) DEFAULT 0,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
                    )
                `, (err) => {
                    if (err) console.error('Error creating customer_insights:', err);
                    else console.log('   ✅ customer_insights table created');
                });

                // Inventory Forecast
                db.run(`
                    CREATE TABLE IF NOT EXISTS inventory_forecast (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        product_id INTEGER NOT NULL,
                        forecast_date DATE NOT NULL,
                        predicted_demand INTEGER DEFAULT 0,
                        confidence_score DECIMAL(5,2) DEFAULT 0,
                        recommended_order INTEGER DEFAULT 0,
                        seasonality_factor DECIMAL(5,2) DEFAULT 1,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
                    )
                `, (err) => {
                    if (err) console.error('Error creating inventory_forecast:', err);
                    else console.log('   ✅ inventory_forecast table created');
                });

                // Employee Performance
                db.run(`
                    CREATE TABLE IF NOT EXISTS employee_performance (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL,
                        performance_date DATE NOT NULL,
                        transactions_processed INTEGER DEFAULT 0,
                        total_sales DECIMAL(10,2) DEFAULT 0,
                        average_transaction_value DECIMAL(10,2) DEFAULT 0,
                        customer_satisfaction_score DECIMAL(3,2),
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                        UNIQUE(user_id, performance_date)
                    )
                `, (err) => {
                    if (err) console.error('Error creating employee_performance:', err);
                    else console.log('   ✅ employee_performance table created');
                });

                // Price Optimization Suggestions
                db.run(`
                    CREATE TABLE IF NOT EXISTS price_optimization (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        product_id INTEGER NOT NULL,
                        current_price DECIMAL(10,2) NOT NULL,
                        suggested_price DECIMAL(10,2) NOT NULL,
                        confidence DECIMAL(5,2) DEFAULT 0,
                        reason TEXT,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        applied BOOLEAN DEFAULT 0,
                        applied_at DATETIME,
                        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
                    )
                `, (err) => {
                    if (err) console.error('Error creating price_optimization:', err);
                    else console.log('   ✅ price_optimization table created');
                });

                console.log('   ✅ All BI tables created');
                resolve();
            } catch (error) {
                console.error('Error creating BI tables:', error);
                reject(error);
            } finally {
                db.close();
            }
        });
    });
}

module.exports = { up };