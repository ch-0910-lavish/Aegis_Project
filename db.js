const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'aegis_exam.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('❌ Database Connection Error:', err.message);
    } else {
        console.log('⚡ Connected to AEGIS SQLite Database');
    }
});

db.serialize(() => {
    // Enable Foreign Key Constraints
    db.run(`PRAGMA foreign_keys = ON`);

    // Candidate Authentication Table
    db.run(`CREATE TABLE IF NOT EXISTS candidates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        roll_number TEXT UNIQUE NOT NULL,
        full_name TEXT NOT NULL,
        exam_type TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Exam Paper Vault & Multi-Server Encryption Storage
    db.run(`CREATE TABLE IF NOT EXISTS exam_sessions (
        session_id TEXT PRIMARY KEY,
        exam_type TEXT NOT NULL,
        cipher_text TEXT NOT NULL,
        encrypted_paper_json TEXT NOT NULL,
        status TEXT DEFAULT 'LOCKED',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Final Submissions & Marksheets
    db.run(`CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        roll_number TEXT NOT NULL,
        session_id TEXT NOT NULL,
        score INTEGER NOT NULL,
        total_marks INTEGER NOT NULL,
        percentage TEXT NOT NULL,
        violation_strikes INTEGER DEFAULT 0,
        status TEXT NOT NULL,
        submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (roll_number) REFERENCES candidates(roll_number) ON DELETE CASCADE,
        FOREIGN KEY (session_id) REFERENCES exam_sessions(session_id) ON DELETE CASCADE
    )`);

    // AI Proctoring & Forensic Scan Logs
    db.run(`CREATE TABLE IF NOT EXISTS proctoring_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        roll_number TEXT NOT NULL,
        event_type TEXT NOT NULL,
        details TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (roll_number) REFERENCES candidates(roll_number) ON DELETE CASCADE
    )`);

    // Performance Indexes for Fast Lookups
    db.run(`CREATE INDEX IF NOT EXISTS idx_submissions_roll ON submissions(roll_number)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_proctoring_roll ON proctoring_logs(roll_number)`);

    // Default Seed Candidate Data
    db.run(`INSERT OR IGNORE INTO candidates (roll_number, full_name, exam_type, password_hash) 
            VALUES ('REG-2026-001', 'Raj Singh', 'BTECH_ECE', '9999')`);
});

module.exports = db;