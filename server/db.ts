import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

// Ensure data directory exists
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'pdfcraft.db');
export const db = new Database(dbPath);

// Enable WAL mode and foreign keys for concurrency & relational integrity
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function ensureColumnExists(table: string, column: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  const exists = columns.some((c) => c.name === column);
  if (!exists) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Initialize database schema with safe non-destructive migrations
export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT,
      avatar_url TEXT,
      provider TEXT NOT NULL DEFAULT 'email',
      google_id TEXT UNIQUE,
      role TEXT NOT NULL DEFAULT 'user',
      status TEXT NOT NULL DEFAULT 'active',
      last_login_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      user_agent TEXT,
      ip TEXT
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS page_views (
      id TEXT PRIMARY KEY,
      path TEXT NOT NULL,
      source TEXT NOT NULL,
      referrer TEXT,
      visitor_id TEXT,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tool_events (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      tool TEXT NOT NULL,
      action TEXT NOT NULL,
      file_name TEXT,
      original_bytes INTEGER NOT NULL DEFAULT 0,
      output_bytes INTEGER NOT NULL DEFAULT 0,
      bytes_saved INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
    CREATE INDEX IF NOT EXISTS idx_page_views_created_at ON page_views(created_at);
    CREATE INDEX IF NOT EXISTS idx_page_views_path ON page_views(path);
    CREATE INDEX IF NOT EXISTS idx_page_views_source ON page_views(source);
    CREATE INDEX IF NOT EXISTS idx_page_views_visitor_id ON page_views(visitor_id);
    CREATE INDEX IF NOT EXISTS idx_tool_events_created_at ON tool_events(created_at);
    CREATE INDEX IF NOT EXISTS idx_tool_events_tool ON tool_events(tool);
    CREATE INDEX IF NOT EXISTS idx_tool_events_user_id ON tool_events(user_id);
  `);

  // Non-destructive column migrations for pre-existing users table
  ensureColumnExists('users', 'role', "TEXT NOT NULL DEFAULT 'user'");
  ensureColumnExists('users', 'status', "TEXT NOT NULL DEFAULT 'active'");
  ensureColumnExists('users', 'last_login_at', 'INTEGER');
}

export interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  avatar_url: string | null;
  provider: 'email' | 'google';
  google_id: string | null;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  last_login_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface SessionRow {
  id: string;
  user_id: string;
  expires_at: number;
  created_at: number;
  user_agent?: string | null;
  ip?: string | null;
}

export interface PageViewRow {
  id: string;
  path: string;
  source: string;
  referrer: string | null;
  visitor_id: string | null;
  user_id: string | null;
  duration_ms: number;
  created_at: number;
}

export interface ToolEventRow {
  id: string;
  user_id: string | null;
  tool: string;
  action: string;
  file_name: string | null;
  original_bytes: number;
  output_bytes: number;
  bytes_saved: number;
  duration_ms: number;
  created_at: number;
}
