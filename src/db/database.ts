import path from 'node:path';
import Database from 'better-sqlite3';
import fs from 'fs-extra';

export interface FileRecord {
  id: string;
  original_name: string;
  stored_name: string;
  mime_type: string | null;
  size: number;
  sha256: string | null;
  source_device: string | null;
  storage_key: string;
  created_at: string;
  expires_at: string | null;
  downloaded_count: number;
}

export interface NewFileRecord {
  id: string;
  original_name: string;
  stored_name: string;
  mime_type: string | null;
  size: number;
  sha256: string | null;
  source_device: string | null;
  storage_key: string;
  created_at: string;
  expires_at: string | null;
}

export class FileDatabase {
  private db: Database.Database;

  constructor(databasePath: string) {
    fs.ensureDirSync(path.dirname(databasePath));
    this.db = new Database(databasePath);
    this.db.pragma('journal_mode = WAL');
    this.migrate();
  }

  close() {
    this.db.close();
  }

  insertFile(file: NewFileRecord) {
    this.db
      .prepare(
        `INSERT INTO files (
          id,
          original_name,
          stored_name,
          mime_type,
          size,
          sha256,
          source_device,
          storage_key,
          created_at,
          expires_at
        ) VALUES (
          @id,
          @original_name,
          @stored_name,
          @mime_type,
          @size,
          @sha256,
          @source_device,
          @storage_key,
          @created_at,
          @expires_at
        )`,
      )
      .run(file);
  }

  listFiles(): FileRecord[] {
    return this.db
      .prepare(
        `SELECT *
         FROM files
         ORDER BY datetime(created_at) DESC`,
      )
      .all() as FileRecord[];
  }

  getFile(id: string): FileRecord | undefined {
    return this.db
      .prepare('SELECT * FROM files WHERE id = ?')
      .get(id) as FileRecord | undefined;
  }

  deleteFile(id: string) {
    this.db.prepare('DELETE FROM files WHERE id = ?').run(id);
  }

  incrementDownloadedCount(id: string) {
    this.db
      .prepare(
        `UPDATE files
         SET downloaded_count = downloaded_count + 1
         WHERE id = ?`,
      )
      .run(id);
  }

  getExpiredFiles(nowIso: string): FileRecord[] {
    return this.db
      .prepare(
        `SELECT *
         FROM files
         WHERE expires_at IS NOT NULL
           AND datetime(expires_at) <= datetime(?)`,
      )
      .all(nowIso) as FileRecord[];
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS files (
        id TEXT PRIMARY KEY,
        original_name TEXT NOT NULL,
        stored_name TEXT NOT NULL,
        mime_type TEXT,
        size INTEGER NOT NULL,
        sha256 TEXT,
        source_device TEXT,
        storage_key TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NULL,
        downloaded_count INTEGER DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_files_created_at
        ON files(created_at);

      CREATE INDEX IF NOT EXISTS idx_files_expires_at
        ON files(expires_at);
    `);
  }
}
