import Dexie, { type EntityTable } from 'dexie';
import type { Rack, Room, Settings, StockEntry, StockEvent, Tank } from '../domain/types';

/** The only file that defines the IndexedDB schema. Bump SCHEMA_VERSION in domain/types.ts with every new version here. */
export class FinventoryDb extends Dexie {
  rooms!: EntityTable<Room, 'id'>;
  racks!: EntityTable<Rack, 'id'>;
  tanks!: EntityTable<Tank, 'id'>;
  stock!: EntityTable<StockEntry, 'id'>;
  events!: EntityTable<StockEvent, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor() {
    super('finventory');
    this.version(1).stores({
      rooms: 'id',
      racks: 'id, roomId',
      tanks: 'id, rackId, shelfId',
      stock: 'id, tankId, species',
      events: 'id, timestamp, fromTankId, toTankId',
      settings: 'id',
    });
  }
}

export const db = new FinventoryDb();
