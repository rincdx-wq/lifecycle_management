import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeMilestone,
  createInMemoryDatabase,
  disableMilestone,
  ItemRepository,
  postponeMilestone,
  proposeNextReplacement,
  registerItemWithTemplate,
  TemplateRepository,
} from '../src/index.js';

function repositories() {
  const db = createInMemoryDatabase();
  const itemRepository = new ItemRepository(db);
  const templateRepository = new TemplateRepository(db);
  templateRepository.seedSystemTemplates();
  return { itemRepository, templateRepository };
}

test('registers an item with template default milestones and optional photo without requiring a name', () => {
  const repos = repositories();
  const result = registerItemWithTemplate(repos, {
    templateId: '00000000-0000-4000-8000-000000000006',
    name: null,
    registeredAt: '2026-07-18T00:00:00.000Z',
    baseDate: '2026-07-18',
    photoUrl: 'file:///local/emergency-kit.jpg',
  });

  assert.equal(result.item.name, null);
  assert.equal(result.item.category, 'emergency');
  assert.equal(result.registeredEvent.eventType, 'registered');
  assert.equal(result.milestones.length, 2);
  assert.deepEqual(
    result.milestones.map((milestone) => milestone.milestoneType),
    ['best_before', 'inspection'],
  );
  assert.equal(repos.itemRepository.listPhotos(result.item.id).length, 1);
});

test('completes, postpones, and disables milestones independently', () => {
  const repos = repositories();
  const item = repos.itemRepository.createItem({ category: 'emergency' });
  const expiry = repos.itemRepository.addMilestone({
    itemId: item.id,
    milestoneType: 'best_before',
    label: '印字期限',
    targetDate: '2027-07-01',
    datePrecision: 'month',
  });
  const inspection = repos.itemRepository.addMilestone({
    itemId: item.id,
    milestoneType: 'inspection',
    label: '定期点検',
    targetDate: '2026-08-01',
    datePrecision: 'day',
  });

  completeMilestone(repos.itemRepository, inspection.id, '2026-07-18T09:00:00.000Z');
  postponeMilestone(repos.itemRepository, expiry.id, '2027-08-01', '印字確認を後日に実施');

  const [updatedInspection, updatedExpiry] = repos.itemRepository.listMilestones(item.id);
  assert.equal(updatedInspection.status, 'completed');
  assert.equal(updatedExpiry.status, 'postponed');
  assert.equal(updatedExpiry.targetDate, '2027-08-01');

  disableMilestone(repos.itemRepository, updatedExpiry.id, '通知不要');
  assert.equal(repos.itemRepository.findMilestoneById(updatedExpiry.id).status, 'disabled');
});

test('proposes but does not save the next replacement cycle automatically', () => {
  const repos = repositories();
  const item = repos.itemRepository.createItem({ category: 'maintenance', name: 'filter' });
  const current = repos.itemRepository.addMilestone({
    itemId: item.id,
    milestoneType: 'replacement',
    label: '次回交換',
    baseDate: '2026-07-18',
    durationValue: 6,
    durationUnit: 'month',
    targetDate: '2027-01-18',
    datePrecision: 'day',
    isEstimated: true,
  });

  completeMilestone(repos.itemRepository, current.id, '2027-01-18T10:00:00.000Z');
  const proposal = proposeNextReplacement(current, '2027-01-18');

  assert.equal(proposal.targetDate, '2027-07-18');
  assert.equal(repos.itemRepository.listMilestones(item.id).length, 1);
});
