const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbDir = process.env.DB_PATH
  ? path.dirname(process.env.DB_PATH)
  : fs.existsSync('/data')
    ? '/data'
    : path.join(__dirname);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dbDir, 'detox.db');
const db = new Database(dbPath);
console.log(`DB: ${dbPath}`);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('synchronous = NORMAL');
db.pragma('cache_size = -16000');
db.pragma('busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT,
    email TEXT UNIQUE NOT NULL,
    password TEXT,
    google_id TEXT UNIQUE,
    avatar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS schedules (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    is_active INTEGER DEFAULT 0,
    is_template INTEGER DEFAULT 0,
    template_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS schedule_items (
    id TEXT PRIMARY KEY,
    schedule_id TEXT NOT NULL,
    time TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    category TEXT DEFAULT 'general',
    sort_order INTEGER DEFAULT 0,
    FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS daily_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    mood INTEGER DEFAULT 0,
    energy INTEGER DEFAULT 0,
    journal TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, date)
  );

  CREATE TABLE IF NOT EXISTS completed_tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    task_id TEXT NOT NULL,
    completed INTEGER DEFAULT 0,
    notes TEXT DEFAULT '',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, date, task_id)
  );

  CREATE TABLE IF NOT EXISTS avoided_habits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    habit_name TEXT NOT NULL,
    avoided INTEGER DEFAULT 0,
    urge_strength INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, date, habit_name)
  );

  CREATE TABLE IF NOT EXISTS custom_habits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    icon TEXT DEFAULT '\u2713',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS trading_journal (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,
    pair TEXT NOT NULL,
    direction TEXT,
    entry_price REAL,
    exit_price REAL,
    profit_loss REAL,
    notes TEXT DEFAULT '',
    emotion TEXT DEFAULT '',
    setup TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Indexes for performance
const indexes = [
  'CREATE INDEX IF NOT EXISTS idx_schedules_user ON schedules(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_schedules_active ON schedules(user_id, is_active)',
  'CREATE INDEX IF NOT EXISTS idx_sched_items_sched ON schedule_items(schedule_id)',
  'CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date ON daily_logs(user_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_tasks_user_date ON completed_tasks(user_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_habits_user_date ON avoided_habits(user_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_custom_habits_user ON custom_habits(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_trades_user_date ON trading_journal(user_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
];
indexes.forEach(idx => { try { db.exec(idx) } catch {} });

module.exports = db;
