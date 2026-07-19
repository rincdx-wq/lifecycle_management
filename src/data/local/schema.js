import { DatabaseSync } from 'node:sqlite';
export const schemaVersion = 1;
export function migrate(db) { db.exec(`PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS managed_items (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, template_id TEXT, name TEXT, category TEXT NOT NULL, storage_location TEXT, quantity REAL, unit TEXT, manufacturer TEXT, model_number TEXT, status TEXT NOT NULL, confidence_score REAL, registered_at TEXT NOT NULL, memo TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE IF NOT EXISTS item_events (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES managed_items(id) ON DELETE CASCADE, event_type TEXT NOT NULL, event_date TEXT NOT NULL, new_state TEXT, source TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS item_milestones (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES managed_items(id) ON DELETE CASCADE, milestone_type TEXT NOT NULL, label TEXT NOT NULL, base_event_id TEXT REFERENCES item_events(id) ON DELETE SET NULL, base_date TEXT, duration_value REAL, duration_unit TEXT, target_date TEXT, date_precision TEXT NOT NULL, is_estimated INTEGER NOT NULL, status TEXT NOT NULL, confidence_score REAL, completed_at TEXT, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES managed_items(id) ON DELETE CASCADE, photo_type TEXT NOT NULL, url TEXT NOT NULL, ocr_text TEXT, detected_candidates TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS item_templates (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, required_fields TEXT NOT NULL, quick_actions TEXT NOT NULL, default_milestones TEXT NOT NULL, safety_message TEXT, is_system INTEGER NOT NULL, version INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_events_item_id ON item_events(item_id);
CREATE INDEX IF NOT EXISTS idx_milestones_item_id ON item_milestones(item_id);
CREATE INDEX IF NOT EXISTS idx_milestones_target_date ON item_milestones(target_date);
CREATE INDEX IF NOT EXISTS idx_milestones_status ON item_milestones(status);
CREATE INDEX IF NOT EXISTS idx_items_updated_at ON managed_items(updated_at);
PRAGMA user_version = ${schemaVersion};`); }
export function createInMemoryDatabase() { const db = new DatabaseSync(':memory:'); migrate(db); return db; }
