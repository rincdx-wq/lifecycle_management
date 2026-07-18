import { randomUUID } from 'node:crypto';
import { systemTemplates } from '../local/systemTemplates.js';

const localWorkspaceId = '00000000-0000-4000-8000-100000000000';
const json = (value) => JSON.stringify(value ?? null);
const parseJson = (value) => (value ? JSON.parse(value) : null);
const now = () => new Date().toISOString();

export class TemplateRepository {
  constructor(db) {
    this.db = db;
  }

  seedSystemTemplates() {
    const statement = this.db.prepare(`
      INSERT INTO item_templates (
        id, name, category, required_fields, quick_actions, default_milestones,
        safety_message, is_system, version
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        category = excluded.category,
        required_fields = excluded.required_fields,
        quick_actions = excluded.quick_actions,
        default_milestones = excluded.default_milestones,
        safety_message = excluded.safety_message,
        is_system = excluded.is_system,
        version = excluded.version
      WHERE item_templates.is_system = 1
    `);

    for (const template of systemTemplates) {
      statement.run(
        template.id,
        template.name,
        template.category,
        json(template.requiredFields),
        json(template.quickActions),
        json(template.defaultMilestones),
        template.safetyMessage,
        template.isSystem ? 1 : 0,
        template.version,
      );
    }
  }

  listSystemTemplates() {
    return this.db
      .prepare('SELECT * FROM item_templates WHERE is_system = 1 ORDER BY id')
      .all()
      .map(rowToTemplate);
  }

  findById(id) {
    const row = this.db.prepare('SELECT * FROM item_templates WHERE id = ?').get(id);
    return row ? rowToTemplate(row) : null;
  }
}

export class ItemRepository {
  constructor(db) {
    this.db = db;
  }

  createItem(input) {
    const timestamp = now();
    const item = {
      id: input.id ?? randomUUID(),
      workspaceId: input.workspaceId ?? localWorkspaceId,
      templateId: input.templateId ?? null,
      name: input.name ?? null,
      category: input.category,
      storageLocation: input.storageLocation ?? null,
      quantity: input.quantity ?? null,
      unit: input.unit ?? null,
      manufacturer: input.manufacturer ?? null,
      modelNumber: input.modelNumber ?? null,
      status: input.status ?? 'active',
      confidenceScore: input.confidenceScore ?? null,
      registeredAt: input.registeredAt ?? timestamp,
      memo: input.memo ?? null,
      createdAt: input.createdAt ?? timestamp,
      updatedAt: input.updatedAt ?? timestamp,
      deletedAt: input.deletedAt ?? null,
    };

    this.db.prepare(`
      INSERT INTO managed_items (
        id, workspace_id, template_id, name, category, storage_location, quantity,
        unit, manufacturer, model_number, status, confidence_score, registered_at,
        memo, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      item.id,
      item.workspaceId,
      item.templateId,
      item.name,
      item.category,
      item.storageLocation,
      item.quantity,
      item.unit,
      item.manufacturer,
      item.modelNumber,
      item.status,
      item.confidenceScore,
      item.registeredAt,
      item.memo,
      item.createdAt,
      item.updatedAt,
      item.deletedAt,
    );

    return item;
  }

  findItemById(id) {
    const row = this.db.prepare('SELECT * FROM managed_items WHERE id = ?').get(id);
    return row ? rowToItem(row) : null;
  }

  addEvent(input) {
    const timestamp = now();
    const event = {
      id: input.id ?? randomUUID(),
      itemId: input.itemId,
      eventType: input.eventType,
      eventDate: input.eventDate,
      newState: input.newState ?? null,
      source: input.source ?? 'manual',
      note: input.note ?? null,
      createdAt: input.createdAt ?? timestamp,
      updatedAt: input.updatedAt ?? timestamp,
    };

    this.db.prepare(`
      INSERT INTO item_events (
        id, item_id, event_type, event_date, new_state, source, note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event.id,
      event.itemId,
      event.eventType,
      event.eventDate,
      json(event.newState),
      event.source,
      event.note,
      event.createdAt,
      event.updatedAt,
    );

    return event;
  }

  listEvents(itemId) {
    return this.db
      .prepare('SELECT * FROM item_events WHERE item_id = ? ORDER BY event_date, created_at, id')
      .all(itemId)
      .map(rowToEvent);
  }

  addMilestone(input) {
    const timestamp = now();
    const milestone = {
      id: input.id ?? randomUUID(),
      itemId: input.itemId,
      milestoneType: input.milestoneType,
      label: input.label,
      baseEventId: input.baseEventId ?? null,
      baseDate: input.baseDate ?? null,
      durationValue: input.durationValue ?? null,
      durationUnit: input.durationUnit ?? null,
      targetDate: input.targetDate ?? null,
      datePrecision: input.datePrecision ?? 'unknown',
      isEstimated: input.isEstimated ?? false,
      status: input.status ?? 'active',
      confidenceScore: input.confidenceScore ?? null,
      completedAt: input.completedAt ?? null,
      note: input.note ?? null,
      createdAt: input.createdAt ?? timestamp,
      updatedAt: input.updatedAt ?? timestamp,
    };

    this.db.prepare(`
      INSERT INTO item_milestones (
        id, item_id, milestone_type, label, base_event_id, base_date, duration_value,
        duration_unit, target_date, date_precision, is_estimated, status, confidence_score,
        completed_at, note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      milestone.id,
      milestone.itemId,
      milestone.milestoneType,
      milestone.label,
      milestone.baseEventId,
      milestone.baseDate,
      milestone.durationValue,
      milestone.durationUnit,
      milestone.targetDate,
      milestone.datePrecision,
      milestone.isEstimated ? 1 : 0,
      milestone.status,
      milestone.confidenceScore,
      milestone.completedAt,
      milestone.note,
      milestone.createdAt,
      milestone.updatedAt,
    );

    return milestone;
  }

  findMilestoneById(id) {
    const row = this.db.prepare('SELECT * FROM item_milestones WHERE id = ?').get(id);
    return row ? rowToMilestone(row) : null;
  }

  listMilestones(itemId) {
    return this.db
      .prepare('SELECT * FROM item_milestones WHERE item_id = ? ORDER BY target_date, id')
      .all(itemId)
      .map(rowToMilestone);
  }

  updateMilestoneStatus(id, status, options = {}) {
    const timestamp = now();
    this.db.prepare(`
      UPDATE item_milestones
      SET status = ?, target_date = COALESCE(?, target_date), completed_at = ?, note = COALESCE(?, note), updated_at = ?
      WHERE id = ?
    `).run(
      status,
      options.targetDate ?? null,
      status === 'completed' ? (options.completedAt ?? timestamp) : (options.completedAt ?? null),
      options.note ?? null,
      timestamp,
      id,
    );
    return this.findMilestoneById(id);
  }

  addPhoto(input) {
    const photo = {
      id: input.id ?? randomUUID(),
      itemId: input.itemId,
      photoType: input.photoType ?? 'other',
      url: input.url,
      ocrText: input.ocrText ?? null,
      detectedCandidates: input.detectedCandidates ?? null,
      createdAt: input.createdAt ?? now(),
    };

    this.db.prepare(`
      INSERT INTO photos (id, item_id, photo_type, url, ocr_text, detected_candidates, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      photo.id,
      photo.itemId,
      photo.photoType,
      photo.url,
      photo.ocrText,
      json(photo.detectedCandidates),
      photo.createdAt,
    );

    return photo;
  }

  listPhotos(itemId) {
    return this.db
      .prepare('SELECT * FROM photos WHERE item_id = ? ORDER BY created_at, id')
      .all(itemId)
      .map(rowToPhoto);
  }

  archiveItem(itemId) {
    this.db.prepare("UPDATE managed_items SET status = 'archived', updated_at = ? WHERE id = ?").run(now(), itemId);
    return this.findItemById(itemId);
  }

  disposeItem(itemId) {
    const timestamp = now();
    this.db.prepare("UPDATE managed_items SET status = 'disposed', updated_at = ? WHERE id = ?").run(timestamp, itemId);
    this.db.prepare(`
      UPDATE item_milestones
      SET status = 'disabled', updated_at = ?
      WHERE item_id = ? AND status IN ('active', 'postponed')
    `).run(timestamp, itemId);
    return this.findItemById(itemId);
  }
}

function rowToTemplate(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    requiredFields: parseJson(row.required_fields),
    quickActions: parseJson(row.quick_actions),
    defaultMilestones: parseJson(row.default_milestones),
    safetyMessage: row.safety_message,
    isSystem: Boolean(row.is_system),
    version: row.version,
  };
}

function rowToItem(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    templateId: row.template_id,
    name: row.name,
    category: row.category,
    storageLocation: row.storage_location,
    quantity: row.quantity,
    unit: row.unit,
    manufacturer: row.manufacturer,
    modelNumber: row.model_number,
    status: row.status,
    confidenceScore: row.confidence_score,
    registeredAt: row.registered_at,
    memo: row.memo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function rowToEvent(row) {
  return {
    id: row.id,
    itemId: row.item_id,
    eventType: row.event_type,
    eventDate: row.event_date,
    newState: parseJson(row.new_state),
    source: row.source,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToMilestone(row) {
  return {
    id: row.id,
    itemId: row.item_id,
    milestoneType: row.milestone_type,
    label: row.label,
    baseEventId: row.base_event_id,
    baseDate: row.base_date,
    durationValue: row.duration_value,
    durationUnit: row.duration_unit,
    targetDate: row.target_date,
    datePrecision: row.date_precision,
    isEstimated: Boolean(row.is_estimated),
    status: row.status,
    confidenceScore: row.confidence_score,
    completedAt: row.completed_at,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPhoto(row) {
  return {
    id: row.id,
    itemId: row.item_id,
    photoType: row.photo_type,
    url: row.url,
    ocrText: row.ocr_text,
    detectedCandidates: parseJson(row.detected_candidates),
    createdAt: row.created_at,
  };
}
