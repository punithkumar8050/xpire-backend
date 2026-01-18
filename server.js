const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config(); // ✅ Loads the password from your .env file

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ==========================================
// ✅ TIDB CLOUD CONNECTION
// ==========================================
const db = mysql.createConnection({
    host: process.env.DB_HOST, 
    user: process.env.DB_USER,      
    password: process.env.DB_PASSWORD, 
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    ssl: {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true // ✅ TiDB requires secure connection
    }
});

db.connect(err => {
    if (err) {
        console.error('❌ Database connection failed:', err);
        return;
    }
    console.log('✅ Connected to TiDB Cloud successfully!');
    
    // Create Tables Automatically if they don't exist
    const userTable = `CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`;
    
    const itemTable = `CREATE TABLE IF NOT EXISTS items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT,
        platform_name VARCHAR(255),
        category VARCHAR(50),
        expiry_date DATE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`;

    db.query(userTable);
    db.query(itemTable);
});

// ==========================================
// API ROUTES
// ==========================================

app.get('/', (req, res) => {
    res.send("Xpire Backend is Live & Connected to TiDB!");
});

// 1. Login / Register
app.post('/api/users', (req, res) => {
    const { name } = req.body;
    if (!name) {
        db.query('INSERT INTO users (name) VALUES (?)', ['Guest'], (err, result) => {
            if (err) return res.status(500).send(err);
            res.json({ id: result.insertId, name: 'Guest' });
        });
        return;
    }
    db.query('SELECT * FROM users WHERE name = ? LIMIT 1', [name], (err, results) => {
        if (err) return res.status(500).send(err);
        if (results.length > 0) {
            res.json({ id: results[0].id, name: results[0].name });
        } else {
            db.query('INSERT INTO users (name) VALUES (?)', [name], (err, result) => {
                if (err) return res.status(500).send(err);
                res.json({ id: result.insertId, name: name });
            });
        }
    });
});

// 2. Add Item
app.post('/api/items', (req, res) => {
    const { user_id, platform_name, category, expiry_date } = req.body;
    db.query('INSERT INTO items (user_id, platform_name, category, expiry_date) VALUES (?, ?, ?, ?)', 
        [user_id, platform_name, category, expiry_date], (err, result) => {
        if (err) return res.status(500).send(err);
        res.json({ message: 'Item added' });
    });
});

// 3. Get Items
app.get('/api/items/:userId', (req, res) => {
    db.query('SELECT * FROM items WHERE user_id = ? ORDER BY expiry_date ASC', [req.params.userId], (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results);
    });
});

// 4. Delete Item
app.delete('/api/items/:id', (req, res) => {
    db.query('DELETE FROM items WHERE id = ?', [req.params.id], (err, result) => {
        if (err) return res.status(500).send(err);
        res.json({ message: 'Deleted' });
    });
});

// 5. Delete User
app.delete('/api/users/:id', (req, res) => {
    db.query('DELETE FROM users WHERE id = ?', [req.params.id], (err, result) => {
        if (err) return res.status(500).send(err);
        res.json({ message: 'User permanently deleted' });
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});