import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'data', 'tracker.db');

let db;

export function getDb() {
  if (!db) {
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

export function initDb() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS competitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      frequency TEXT DEFAULT 'weekly',
      last_checked TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS extra_pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competitor_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competitor_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      page_url TEXT NOT NULL,
      checked_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competitor_id INTEGER NOT NULL,
      snapshot_old_id INTEGER,
      snapshot_new_id INTEGER NOT NULL,
      page_url TEXT NOT NULL,
      diff_added TEXT,
      diff_removed TEXT,
      detected_at TEXT DEFAULT (datetime('now')),
      note TEXT,
      FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE,
      FOREIGN KEY (snapshot_old_id) REFERENCES snapshots(id),
      FOREIGN KEY (snapshot_new_id) REFERENCES snapshots(id)
    );

    CREATE INDEX IF NOT EXISTS idx_snapshots_competitor ON snapshots(competitor_id, page_url, checked_at);
    CREATE INDEX IF NOT EXISTS idx_changes_competitor ON changes(competitor_id, detected_at);
  `);

  seedCompetitors(db);
}

const PRELOADED = [
  { name: 'Little Joys', url: 'https://littlejoys.in' },
  { name: 'Troovy', url: 'https://troovyfoods.com' },
  { name: 'Whole Truth', url: 'https://thewholetruthfoods.com' },
  { name: 'Slurrp Farm', url: 'https://slurrpfarm.com' },
  { name: 'Tummy Friendly Foods', url: 'https://tummyfriendlyfoods.com' },
  { name: 'PediaSure', url: 'https://pediasure.co.in' },
  { name: 'Horlicks', url: 'https://horlicks.in' },
  { name: 'Bournvita', url: 'https://bournvita.com' },
];

function seedCompetitors(db) {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO competitors (name, url, frequency) VALUES (?, ?, ?)'
  );
  for (const c of PRELOADED) {
    insert.run(c.name, c.url, 'weekly');
  }
}
