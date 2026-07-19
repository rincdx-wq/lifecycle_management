export type ItemCategory =
  | 'food'
  | 'cosmetic'
  | 'household'
  | 'consumable'
  | 'maintenance'
  | 'medical'
  | 'pet'
  | 'emergency'
  | 'other';

export type ItemStatus = 'active' | 'completed' | 'disposed' | 'archived';
export type EventType = 'registered' | 'purchased' | 'opened' | 'started' | 'note';
export type MilestoneStatus = 'active' | 'completed' | 'postponed' | 'disabled' | 'superseded';

export interface ManagedItem {
  id: string;
  name: string | null;
  category: ItemCategory;
  purchaseDate: string | null;
  openedDate: string | null;
  startedDate: string | null;
  memo: string | null;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ItemEvent {
  id: string;
  itemId: string;
  eventType: EventType;
  eventDate: string;
  note: string | null;
}

export interface ItemMilestone {
  id: string;
  itemId: string;
  label: string;
  targetDate: string | null;
  status: MilestoneStatus;
  note: string | null;
}

export interface ItemWithMilestones extends ManagedItem {
  milestones: ItemMilestone[];
}

export interface NewItemInput {
  name: string;
  category: ItemCategory;
  purchaseDate: string;
  openedDate: string;
  startedDate: string;
  targetDate: string;
  memo: string;
}
