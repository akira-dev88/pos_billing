const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs-extra');

const dbPath = path.resolve(__dirname, '../../database/pos.db');

// Ensure database directory exists
fs.ensureDirSync(path.dirname(dbPath));

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err);
    } else {
        console.log('Connected to SQLite database');
        // Enable foreign keys
        db.run("PRAGMA foreign_keys = ON");
    }
});

// Promisify database operations
db.runAsync = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) {
                console.error('Error running SQL:', sql);
                console.error('Error:', err);
                reject(err);
            } else {
                resolve({ id: this.lastID, changes: this.changes });
            }
        });
    });
};

db.getAsync = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, result) => {
            if (err) {
                console.error('Error getting SQL:', sql);
                console.error('Error:', err);
                reject(err);
            } else {
                resolve(result);
            }
        });
    });
};

db.allAsync = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) {
                console.error('Error all SQL:', sql);
                console.error('Error:', err);
                reject(err);
            } else {
                resolve(rows);
            }
        });
    });
};

module.exports = db;