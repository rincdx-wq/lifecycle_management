import { addCalendarDuration, resolveTargetDate } from '../domain/dateService.js';

export function registerItemWithTemplate({ itemRepository, templateRepository }, input) {
  const template = input.templateId ? templateRepository.findById(input.templateId) : null;
  const item = itemRepository.createItem({
    ...input,
    category: input.category ?? template?.category ?? 'other',
    templateId: template?.id ?? input.templateId ?? null,
  });

  const registeredEvent = itemRepository.addEvent({
    itemId: item.id,
    eventType: 'registered',
    eventDate: input.registeredAt ?? item.registeredAt,
    source: input.source ?? 'manual',
  });

  if (input.photoUrl) {
    itemRepository.addPhoto({
      itemId: item.id,
      photoType: input.photoType ?? 'what',
      url: input.photoUrl,
      detectedCandidates: input.detectedCandidates ?? null,
    });
  }

  const baseDate = input.baseDate ?? item.registeredAt.slice(0, 10);
  const milestones = [];
  for (const defaultMilestone of template?.defaultMilestones ?? []) {
    const targetDate = defaultMilestone.targetDate
      ?? (defaultMilestone.durationValue && defaultMilestone.durationUnit
        ? addCalendarDuration(baseDate, defaultMilestone.durationValue, defaultMilestone.durationUnit)
        : null);

    milestones.push(itemRepository.addMilestone({
      itemId: item.id,
      milestoneType: defaultMilestone.milestoneType ?? 'custom',
      label: defaultMilestone.label ?? '目標日',
      baseEventId: registeredEvent.id,
      baseDate: defaultMilestone.durationValue ? baseDate : null,
      durationValue: defaultMilestone.durationValue ?? null,
      durationUnit: defaultMilestone.durationUnit ?? null,
      targetDate,
      datePrecision: targetDate ? (defaultMilestone.datePrecision ?? 'day') : 'unknown',
      isEstimated: defaultMilestone.isEstimated ?? false,
      status: defaultMilestone.status ?? 'active',
      confidenceScore: input.confidenceScore ?? null,
    }));
  }

  return { item, registeredEvent, milestones };
}

export function completeMilestone(itemRepository, milestoneId, completedAt = new Date().toISOString()) {
  return itemRepository.updateMilestoneStatus(milestoneId, 'completed', { completedAt });
}

export function postponeMilestone(itemRepository, milestoneId, targetDate, reason) {
  const before = itemRepository.findMilestoneById(milestoneId);
  const note = reason ? `postponed from ${before?.targetDate ?? 'unknown'}: ${reason}` : `postponed from ${before?.targetDate ?? 'unknown'}`;
  return itemRepository.updateMilestoneStatus(milestoneId, 'postponed', { targetDate, note });
}

export function disableMilestone(itemRepository, milestoneId, reason) {
  return itemRepository.updateMilestoneStatus(milestoneId, 'disabled', { note: reason ?? null });
}

export function proposeNextReplacement(milestone, replacedDate) {
  if (milestone.milestoneType !== 'replacement') return null;
  if (!milestone.durationValue || !milestone.durationUnit) return null;

  const baseDate = replacedDate ?? milestone.targetDate ?? resolveTargetDate(milestone);
  if (!baseDate) return null;

  return {
    itemId: milestone.itemId,
    milestoneType: 'replacement',
    label: milestone.label,
    baseDate,
    durationValue: milestone.durationValue,
    durationUnit: milestone.durationUnit,
    targetDate: addCalendarDuration(baseDate, milestone.durationValue, milestone.durationUnit),
    datePrecision: milestone.datePrecision,
    isEstimated: true,
    status: 'active',
    note: '交換完了後の次周期候補。ユーザー確認後に登録してください。',
  };
}
