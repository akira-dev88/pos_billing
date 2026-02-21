const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs-extra');

class MigrationRunner {
    constructor() {
        this.dbPath = path.resolve(__dirname, '../database/pos.db');
        this.migrationsPath = __dirname;
    }

    async ensureDatabaseDirectory() {
        await fs.ensureDir(path.dirname(this.dbPath));
        console.log(`✅ Database directory ensured: ${path.dirname(this.dbPath)}`);
    }

    async getExecutedMigrations() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='migrations'", (err, table) => {
                if (err) {
                    reject(err);
                    return;
                }
                
                if (!table) {
                    resolve([]);
                    db.close();
                    return;
                }
                
                db.all("SELECT name FROM migrations ORDER BY id", (err, rows) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(rows.map(row => row.name));
                    }
                    db.close();
                });
            });
        });
    }

    async runMigrations() {
        console.log('\n🚀 Starting database migrations...\n');
        
        try {
            await this.ensureDatabaseDirectory();
            
            const migrationFiles = await fs.readdir(this.migrationsPath);
            const migrations = migrationFiles
                .filter(file => file.endsWith('.js') && !file.includes('migration-runner'))
                .sort();
            
            console.log(`📁 Found ${migrations.length} migration files:`, migrations.join(', '));
            
            const executedMigrations = await this.getExecutedMigrations();
            
            for (const file of migrations) {
                const migrationName = file.replace('.js', '');
                
                if (!executedMigrations.includes(migrationName)) {
                    console.log(`\n⚙️  Running migration: ${file}`);
                    
                    const migration = require(path.join(this.migrationsPath, file));
                    
                    if (migration.up) {
                        await migration.up();
                        await this.recordMigration(migrationName);
                        console.log(`✅ Completed migration: ${file}`);
                    }
                } else {
                    console.log(`⏭️  Skipping already executed migration: ${file}`);
                }
            }
            
            console.log('\n✅ All migrations completed successfully\n');
            
        } catch (error) {
            console.error('\n❌ Migration failed:', error);
            throw error;
        }
    }

    async recordMigration(name) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            db.run(`
                CREATE TABLE IF NOT EXISTS migrations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT UNIQUE NOT NULL,
                    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `, (err) => {
                if (err) {
                    reject(err);
                    return;
                }
                
                db.run("INSERT INTO migrations (name) VALUES (?)", [name], (err) => {
                    db.close();
                    if (err) reject(err);
                    else resolve();
                });
            });
        });
    }
}

module.exports = MigrationRunner;