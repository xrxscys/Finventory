// Core data model. Plain JSON-friendly objects only (no classes, no Dates),
// so the same shapes can be ported to Dart and round-tripped through backups.

export type ID = string;

export interface Room {
  id: ID;
  name: string;
  widthCm: number;
  depthCm: number;
}

export interface Shelf {
  id: ID;
  label: string;
  clearanceCm?: number;
}

export interface Rack {
  id: ID;
  roomId: ID;
  name: string;
  widthCm: number;
  depthCm: number;
  x: number;
  y: number;
  rotation: 0 | 90;
  /** index 0 = bottom shelf */
  shelves: Shelf[];
}

export interface Tank {
  id: ID;
  rackId: ID;
  shelfId: ID;
  order: number;
  name: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  notes?: string;
}

export const STAGES = ['adult', 'juvenile', 'fry', 'colony', 'other'] as const;
export type Stage = (typeof STAGES)[number];

export const SEXES = ['male', 'female', 'mixed', 'unknown'] as const;
export type Sex = (typeof SEXES)[number];

export interface StockEntry {
  id: ID;
  tankId: ID;
  species: string;
  variant?: string;
  stage: Stage;
  count: number;
  batchDate?: string;
  sex?: Sex;
  notes?: string;
}

export const EVENT_TYPES = ['add', 'birth', 'transfer', 'loss', 'sold', 'edit'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export interface StockEvent {
  id: ID;
  type: EventType;
  timestamp: string;
  species: string;
  variant?: string;
  stage: Stage;
  batchDate?: string;
  /** fish moved/added/removed; for 'edit', the new count */
  count: number;
  /** set for: transfer, loss, sold, edit */
  fromTankId?: ID;
  /** set for: transfer, add, birth */
  toTankId?: ID;
  note?: string;
  undone?: boolean;
}

export interface Settings {
  id: 'settings';
  gridCm: number;
  lastBackupAt?: string;
}

export const SCHEMA_VERSION = 1;

export interface Backup {
  app: 'finventory';
  schemaVersion: number;
  exportedAt: string;
  rooms: Room[];
  racks: Rack[];
  tanks: Tank[];
  stock: StockEntry[];
  events: StockEvent[];
  settings: Settings;
}
