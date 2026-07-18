import type { ItemWithMilestones } from './types';

export function getDisplayName(item: Pick<ItemWithMilestones, 'name'>) {
  return item.name?.trim() || '名称未設定';
}

export function nearestTargetDate(item: ItemWithMilestones) {
  return item.milestones
    .filter((milestone) => milestone.status === 'active' && milestone.targetDate)
    .map((milestone) => milestone.targetDate as string)
    .sort()[0] ?? null;
}

export function hasUnknownTarget(item: ItemWithMilestones) {
  return item.milestones.some((milestone) => milestone.status === 'active' && !milestone.targetDate);
}

export function isDueSoon(item: ItemWithMilestones, today = todayISO(), rangeDays = 14) {
  const nearest = nearestTargetDate(item);
  if (!nearest) return false;
  const todayDate = parseISODate(today);
  const limit = new Date(todayDate);
  limit.setDate(limit.getDate() + rangeDays);
  return nearest <= formatISODate(limit);
}

export function categoryLabel(category: string) {
  const labels: Record<string, string> = {
    food: '食品',
    cosmetic: '化粧品',
    household: '日用品',
    consumable: '消耗品',
    maintenance: '交換品',
    medical: '医療関連',
    pet: 'ペット',
    emergency: '防災用品',
    other: 'その他',
  };
  return labels[category] ?? category;
}

export function todayISO() {
  return formatISODate(new Date());
}

function parseISODate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
