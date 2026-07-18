import * as SQLite from 'expo-sqlite';
import type { ItemCategory, ItemEvent, ItemMilestone, ItemWithMilestones, ManagedItem, NewItemInput } from './types';

const databaseName = 'lifeline.db';
const workspaceId = 'local-mobile-workspace';

export async function openLifeLineDatabase() {
  const db = await SQLite.openDatabaseAsync(databaseName);
  await db.execAsync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS managed_items (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      name TEXT,
      category TEXT NOT NULL,
      purchase_date TEXT,
      opened_date TEXT,
      started_date TEXT,
      memo TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS item_events (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES managed_items(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      event_date TEXT NOT NULL,
      note TEXT
    );
    CREATE TABLE IF NOT EXISTS item_milestones (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES managed_items(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      target_date TEXT,
      status TEXT NOT NULL,
      note TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_mobile_milestones_target_date ON item_milestones(target_date);
    CREATE INDEX IF NOT EXISTS idx_mobile_items_status ON managed_items(status);
  `);
  await seedSampleData(db);
  return db;
}

export async function seedSampleData(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM managed_items');
  if ((row?.count ?? 0) > 0) return;

  const now = new Date().toISOString();
  const samples: Array<{
    id: string;
    name: string | null;
    category: ItemCategory;
    purchaseDate: string | null;
    openedDate: string | null;
    startedDate: string | null;
    targetDate: string | null;
    memo: string | null;
    milestoneLabel: string;
  }> = [
    {
      id: 'sample-emergency-water',
      name: '防災用の水',
      category: 'emergency',
      purchaseDate: '2026-07-01',
      openedDate: null,
      startedDate: null,
      targetDate: '2026-07-25',
      memo: '印字期限と点検日を別々に管理する例。',
      milestoneLabel: '印字期限',
    },
    {
      id: 'sample-filter',
      name: '換気扇フィルター',
      category: 'maintenance',
      purchaseDate: '2026-06-01',
      openedDate: null,
      startedDate: '2026-06-15',
      targetDate: '2026-08-15',
      memo: 'メーカー説明書を確認してください。',
      milestoneLabel: '次回交換',
    },
    {
      id: 'sample-unknown',
      name: null,
      category: 'other',
      purchaseDate: null,
      openedDate: null,
      startedDate: null,
      targetDate: null,
      memo: '名称または目標日をあとで確認するアイテム。',
      milestoneLabel: '目標日未設定',
    },
  ];

  for (const sample of samples) {
    await db.runAsync(
      `INSERT INTO managed_items (
        id, workspace_id, name, category, purchase_date, opened_date, started_date, memo, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      sample.id,
      workspaceId,
      sample.name,
      sample.category,
      sample.purchaseDate,
      sample.openedDate,
      sample.startedDate,
      sample.memo,
      now,
      now,
    );
    await db.runAsync(
      'INSERT INTO item_events (id, item_id, event_type, event_date, note) VALUES (?, ?, ?, ?, ?)',
      `${sample.id}-registered`,
      sample.id,
      'registered',
      sample.purchaseDate ?? now.slice(0, 10),
      'サンプルデータ',
    );
    await db.runAsync(
      'INSERT INTO item_milestones (id, item_id, label, target_date, status, note) VALUES (?, ?, ?, ?, ?, ?)',
      `${sample.id}-milestone`,
      sample.id,
      sample.milestoneLabel,
      sample.targetDate,
      'active',
      sample.targetDate ? 'この日付はサンプルの目安です。' : '目標日を確認してください。',
    );
  }

  await db.runAsync(
    'INSERT INTO item_milestones (id, item_id, label, target_date, status, note) VALUES (?, ?, ?, ?, ?, ?)',
    'sample-emergency-water-inspection',
    'sample-emergency-water',
    '定期点検',
    '2026-08-01',
    'active',
    '半年ごとの点検例。',
  );
}

export async function listItems(db: SQLite.SQLiteDatabase): Promise<ItemWithMilestones[]> {
  const items = await db.getAllAsync<DbItemRow>(
    "SELECT * FROM managed_items WHERE status = 'active' ORDER BY updated_at DESC, created_at DESC",
  );
  const result: ItemWithMilestones[] = [];
  for (const row of items) {
    result.push({
      ...mapItem(row),
      milestones: await listMilestones(db, row.id),
    });
  }
  return result;
}

export async function findItem(db: SQLite.SQLiteDatabase, itemId: string): Promise<ItemWithMilestones | null> {
  const row = await db.getFirstAsync<DbItemRow>('SELECT * FROM managed_items WHERE id = ?', itemId);
  if (!row) return null;
  return {
    ...mapItem(row),
    milestones: await listMilestones(db, itemId),
  };
}

export async function listEvents(db: SQLite.SQLiteDatabase, itemId: string): Promise<ItemEvent[]> {
  const rows = await db.getAllAsync<DbEventRow>(
    'SELECT * FROM item_events WHERE item_id = ? ORDER BY event_date DESC, id DESC',
    itemId,
  );
  return rows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    eventType: row.event_type as ItemEvent['eventType'],
    eventDate: row.event_date,
    note: row.note,
  }));
}

export async function createItem(db: SQLite.SQLiteDatabase, input: NewItemInput) {
  const now = new Date().toISOString();
  const id = `item-${Date.now()}`;
  const displayName = input.name.trim() || null;
  await db.runAsync(
    `INSERT INTO managed_items (
      id, workspace_id, name, category, purchase_date, opened_date, started_date, memo, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    id,
    workspaceId,
    displayName,
    input.category,
    normalizeDate(input.purchaseDate),
    normalizeDate(input.openedDate),
    normalizeDate(input.startedDate),
    input.memo.trim() || null,
    now,
    now,
  );

  await addEventIfDate(db, id, 'purchased', input.purchaseDate, '購入日');
  await addEventIfDate(db, id, 'opened', input.openedDate, '開封日');
  await addEventIfDate(db, id, 'started', input.startedDate, '使用開始日');
  await db.runAsync(
    'INSERT INTO item_events (id, item_id, event_type, event_date, note) VALUES (?, ?, ?, ?, ?)',
    `${id}-registered`,
    id,
    'registered',
    now.slice(0, 10),
    'モバイルアプリから登録',
  );

  await db.runAsync(
    'INSERT INTO item_milestones (id, item_id, label, target_date, status, note) VALUES (?, ?, ?, ?, ?, ?)',
    `${id}-target`,
    id,
    input.targetDate.trim() ? '目標日' : '目標日未設定',
    normalizeDate(input.targetDate),
    'active',
    input.targetDate.trim() ? 'ユーザー入力の目標日です。' : 'あとで目標日を確認してください。',
  );

  return id;
}

async function addEventIfDate(
  db: SQLite.SQLiteDatabase,
  itemId: string,
  eventType: ItemEvent['eventType'],
  value: string,
  note: string,
) {
  const date = normalizeDate(value);
  if (!date) return;
  await db.runAsync(
    'INSERT INTO item_events (id, item_id, event_type, event_date, note) VALUES (?, ?, ?, ?, ?)',
    `${itemId}-${eventType}`,
    itemId,
    eventType,
    date,
    note,
  );
}

async function listMilestones(db: SQLite.SQLiteDatabase, itemId: string): Promise<ItemMilestone[]> {
  const rows = await db.getAllAsync<DbMilestoneRow>(
    'SELECT * FROM item_milestones WHERE item_id = ? ORDER BY target_date IS NULL, target_date ASC, id ASC',
    itemId,
  );
  return rows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    label: row.label,
    targetDate: row.target_date,
    status: row.status as ItemMilestone['status'],
    note: row.note,
  }));
}

function normalizeDate(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapItem(row: DbItemRow): ManagedItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category as ItemCategory,
    purchaseDate: row.purchase_date,
    openedDate: row.opened_date,
    startedDate: row.started_date,
    memo: row.memo,
    status: row.status as ManagedItem['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface DbItemRow {
  id: string;
  name: string | null;
  category: string;
  purchase_date: string | null;
  opened_date: string | null;
  started_date: string | null;
  memo: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface DbEventRow {
  id: string;
  item_id: string;
  event_type: string;
  event_date: string;
  note: string | null;
}

interface DbMilestoneRow {
  id: string;
  item_id: string;
  label: string;
  target_date: string | null;
  status: string;
  note: string | null;
}
