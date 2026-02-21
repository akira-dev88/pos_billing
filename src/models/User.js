const db = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
    static async create(userData) {
        const { username, password, role, full_name, email } = userData;
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const result = await db.runAsync(`
            INSERT INTO users (username, password, role, full_name, email)
            VALUES (?, ?, ?, ?, ?)
        `, [username, hashedPassword, role, full_name, email]);
        
        return { id: result.id, username, role, full_name, email };
    }

    static async findByUsername(username) {
        return await db.getAsync('SELECT * FROM users WHERE username = ? AND is_active = 1', [username]);
    }

    static async findById(id) {
        return await db.getAsync('SELECT id, username, role, full_name, email, created_at FROM users WHERE id = ?', [id]);
    }

    static async validatePassword(user, password) {
        return await bcrypt.compare(password, user.password);
    }
}

module.exports = User;