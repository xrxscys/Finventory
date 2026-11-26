import { nanoid } from 'nanoid';
import type { Rack, Room, Settings, Tank } from '../domain/types';
import { db } from './db';

/**
 * Storage interface used by the state layer. Nothing outside src/app/db/ touches Dexie.
 * A native port maps these same functions onto sqflite/Drift.
 */

export const DEFAULT_SETTINGS: Settings = { id: 'settings', gridCm: 50 };

/** Creates the default room and settings on first launch. Returns the room. */
export async function ensureSeeded(): Promise<Room> {
  return db.transaction('rw', [db.rooms, db.settings], async () => {
    const existing = await db.rooms.toCollection().first();
    if (!(await db.settings.get('settings'))) await db.settings.put(DEFAULT_SETTINGS);
    if (existing) return existing;
    const room: Room = { id: nanoid(), name: 'Fish room', widthCm: 400, depthCm: 300 };
    await db.rooms.put(room);
    return room;
  });
}

export const getRooms = (): Promise<Room[]> => db.rooms.toArray();
export const getRacks = (): Promise<Rack[]> => db.racks.toArray();
export const getTanks = (): Promise<Tank[]> => db.tanks.toArray();
export const getSettings = async (): Promise<Settings> =>
  (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;

/** Asks the browser not to evict our IndexedDB data. Returns whether storage is persistent. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
