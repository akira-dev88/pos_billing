const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs-extra');

async function runMigrations() {
    console.log('🚀 Running database migrations...\n');
    
    const dbPath = path.resolve(__dirname, '../database/pos.db');
    const migrationsPath = __dirname;
    
    // Ensure database directory exists
    await fs.ensureDir(path.dirname(dbPath));
    
    // Get list of migration files
    const migrationFiles = await fs.readdir(migrationsPath);
    const migrations = migrationFiles
        .filter(file => file.endsWith('.js') && file !== 'run.js' && file !== 'migration-runner.js')
        .sort();
    
    console.log(`📁 Found ${migrations.length} migration files:`, migrations.join(', '));
    console.log('');
    
    // Connect to database
    const db = new sqlite3.Database(dbPath);
    
    // Create migrations table if it doesn't exist
    await new Promise((resolve, reject) => {
        db.run(`
            CREATE TABLE IF NOT EXISTS migrations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `, (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
    
    // Get executed migrations
    const executedMigrations = await new Promise((resolve, reject) => {
        db.all("SELECT name FROM migrations", (err, rows) => {
            if (err) reject(err);
            else resolve(rows.map(row => row.name));
        });
    });
    
    console.log('📋 Previously executed migrations:', executedMigrations.length ? executedMigrations.join(', ') : 'none');
    console.log('');
    
    // Run each migration
    for (const file of migrations) {
        const migrationName = file.replace('.js', '');
        
        if (!executedMigrations.includes(migrationName)) {
            console.log(`⚙️  Running migration: ${file}`);
            
            try {
                const migration = require(path.join(migrationsPath, file));
                
                if (migration.up) {
                    await migration.up();
                    
                    // Record migration
                    await new Promise((resolve, reject) => {
                        db.run("INSERT INTO migrations (name) VALUES (?)", [migrationName], (err) => {
                            if (err) reject(err);
                            else resolve();
                        });
                    });
                    
                    console.log(`✅ Completed migration: ${file}\n`);
                }
            } catch (error) {
                console.error(`❌ Migration failed: ${file}`, error);
                db.close();
                process.exit(1);
            }
        } else {
            console.log(`⏭️  Skipping already executed migration: ${file}`);
        }
    }
    
    console.log('\n✅ All migrations completed successfully');
    db.close();
}

// Run migrations
runMigrations().catch(console.error);