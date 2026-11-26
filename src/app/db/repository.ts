import { nanoid } from 'nanoid';
import { UserError } from '../domain/errors';
import { cleanText } from '../domain/normalize';
import { moveTank, nextOrder } from '../domain/ordering';
import { suggestRackPosition } from '../domain/placement';
import { rackDeleteBlocker, shelfCountBlocker, tankDeleteBlocker } from '../domain/rules';
import { applyShelfEdits, type ShelfEdit } from '../domain/shelves';
import type { ID, Rack, Room, Settings, StockEntry, Tank } from '../domain/types';
import { db } from './db';

/**
 * Storage interface used by the state layer. Nothing outside src/app/db/ touches Dexie.
 * A native port maps these same functions onto sqflite/Drift.
 */

export const newId = (): ID => nanoid();

export const DEFAULT_SETTINGS: Settings = { id: 'settings', gridCm: 50 };

/** Creates the default room and settings on first launch. Returns the room. */
export async function ensureSeeded(): Promise<Room> {
  return db.transaction('rw', [db.rooms, db.settings], async () => {
    const existing = await db.rooms.toCollection().first();
    if (!(await db.settings.get('settings'))) await db.settings.put(DEFAULT_SETTINGS);
    if (existing) return existing;
    const room: Room = { id: newId(), name: 'Fish room', widthCm: 400, depthCm: 300 };
    await db.rooms.put(room);
    return room;
  });
}

// ---- reads ---------------------------------------------------------------

export const getRooms = (): Promise<Room[]> => db.rooms.toArray();
export const getRacks = (): Promise<Rack[]> => db.racks.toArray();
export const getTanks = (): Promise<Tank[]> => db.tanks.toArray();
export const getStock = (): Promise<StockEntry[]> => db.stock.toArray();
export const getSettings = async (): Promise<Settings> =>
  (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;

// ---- racks ---------------------------------------------------------------

export interface RackInput {
  name: string;
  widthCm: number;
  depthCm: number;
  /** Bottom shelf first. */
  shelves: ShelfEdit[];
}

export async function addRack(roomId: ID, input: RackInput): Promise<Rack> {
  return db.transaction('rw', [db.rooms, db.racks], async () => {
    const room = await db.rooms.get(roomId);
    if (!room) throw new UserError('Room not found.');
    const others = await db.racks.where('roomId').equals(roomId).toArray();
    const rack: Rack = {
      id: newId(),
      roomId,
      name: cleanText(input.name) ?? 'Rack',
      widthCm: input.widthCm,
      depthCm: input.depthCm,
      ...suggestRackPosition(room, others, input.widthCm, input.depthCm),
      rotation: 0,
      shelves: applyShelfEdits([], input.shelves, newId),
    };
    await db.racks.add(rack);
    return rack;
  });
}

export async function updateRack(id: ID, input: RackInput): Promise<void> {
  await db.transaction('rw', [db.racks, db.tanks], async () => {
    const rack = await db.racks.get(id);
    if (!rack) throw new UserError('Rack not found.');
    const tanks = await db.tanks.where('rackId').equals(id).toArray();
    const blocker = shelfCountBlocker(rack.shelves, input.shelves.length, tanks);
    if (blocker) throw new UserError(blocker);
    await db.racks.put({
      ...rack,
      name: cleanText(input.name) ?? rack.name,
      widthCm: input.widthCm,
      depthCm: input.depthCm,
      shelves: applyShelfEdits(rack.shelves, input.shelves, newId),
    });
  });
}

/** Deletes a rack and its (empty) tanks. */
export async function deleteRack(id: ID): Promise<void> {
  await db.transaction('rw', [db.racks, db.tanks, db.stock], async () => {
    const tanks = await db.tanks.where('rackId').equals(id).toArray();
    const stock = await db.stock.where('tankId').anyOf(tanks.map((t) => t.id)).toArray();
    const blocker = rackDeleteBlocker(id, tanks, stock);
    if (blocker) throw new UserError(blocker);
    // Remove leftover zero-count entries so nothing points at a deleted tank.
    await db.stock.bulkDelete(stock.map((e) => e.id));
    await db.tanks.bulkDelete(tanks.map((t) => t.id));
    await db.racks.delete(id);
  });
}

// ---- tanks ---------------------------------------------------------------

export interface TankInput {
  name: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  shelfId: ID;
  notes?: string;
}

async function requireShelf(rackId: ID, shelfId: ID): Promise<void> {
  const rack = await db.racks.get(rackId);
  if (!rack) throw new UserError('Rack not found.');
  if (!rack.shelves.some((s) => s.id === shelfId)) throw new UserError('Shelf not found.');
}

export async function addTank(rackId: ID, input: TankInput): Promise<Tank> {
  return db.transaction('rw', [db.racks, db.tanks], async () => {
    await requireShelf(rackId, input.shelfId);
    const siblings = await db.tanks.where('rackId').equals(rackId).toArray();
    const tank: Tank = {
      id: newId(),
      rackId,
      shelfId: input.shelfId,
      order: nextOrder(siblings, input.shelfId),
      name: cleanText(input.name) ?? 'Tank',
      lengthCm: input.lengthCm,
      widthCm: input.widthCm,
      heightCm: input.heightCm,
    };
    const notes = cleanText(input.notes);
    if (notes) tank.notes = notes;
    await db.tanks.add(tank);
    return tank;
  });
}

export async function updateTank(id: ID, input: TankInput): Promise<void> {
  await db.transaction('rw', [db.racks, db.tanks], async () => {
    const tank = await db.tanks.get(id);
    if (!tank) throw new UserError('Tank not found.');
    await requireShelf(tank.rackId, input.shelfId);
    const movedShelf = tank.shelfId !== input.shelfId;
    const siblings = movedShelf ? await db.tanks.where('rackId').equals(tank.rackId).toArray() : [];
    const next: Tank = {
      ...tank,
      name: cleanText(input.name) ?? tank.name,
      lengthCm: input.lengthCm,
      widthCm: input.widthCm,
      heightCm: input.heightCm,
      shelfId: input.shelfId,
      order: movedShelf ? nextOrder(siblings, input.shelfId) : tank.order,
    };
    const notes = cleanText(input.notes);
    if (notes) next.notes = notes;
    else delete next.notes;
    await db.tanks.put(next);
  });
}

export async function deleteTank(id: ID): Promise<void> {
  await db.transaction('rw', [db.tanks, db.stock], async () => {
    const stock = await db.stock.where('tankId').equals(id).toArray();
    const blocker = tankDeleteBlocker(id, stock);
    if (blocker) throw new UserError(blocker);
    await db.stock.bulkDelete(stock.map((e) => e.id));
    await db.tanks.delete(id);
  });
}

/** Drag-and-drop: moves a tank to `toIndex` on `toShelfId` within its rack. */
export async function moveTankTo(tankId: ID, toShelfId: ID, toIndex: number): Promise<void> {
  await db.transaction('rw', [db.racks, db.tanks], async () => {
    const tank = await db.tanks.get(tankId);
    if (!tank) throw new UserError('Tank not found.');
    await requireShelf(tank.rackId, toShelfId);
    const siblings = await db.tanks.where('rackId').equals(tank.rackId).toArray();
    const changes = moveTank(siblings, tankId, toShelfId, toIndex);
    await db.tanks.bulkUpdate(
      changes.map((c) => ({ key: c.id, changes: { shelfId: c.shelfId, order: c.order } })),
    );
  });
}

// ---- device --------------------------------------------------------------

/** Asks the browser not to evict our IndexedDB data. Returns whether storage is persistent. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
