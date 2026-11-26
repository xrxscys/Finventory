import { Injectable, computed } from '@angular/core';
import {
  DEFAULT_SETTINGS,
  addRack,
  addTank,
  deleteRack,
  deleteTank,
  getRacks,
  getRooms,
  getSettings,
  getStock,
  getTanks,
  moveTankTo,
  updateRack,
  updateTank,
  type RackInput,
  type TankInput,
} from '../db/repository';
import type { ID, Rack, Room, Tank } from '../domain/types';
import { liveSignal } from './live';

/** Room layout state: room, racks, tanks and settings, kept live from IndexedDB. */
@Injectable({ providedIn: 'root' })
export class RoomStore {
  readonly rooms = liveSignal(getRooms, []);
  readonly racks = liveSignal(getRacks, []);
  readonly tanks = liveSignal(getTanks, []);
  readonly stock = liveSignal(getStock, []);
  readonly settings = liveSignal(getSettings, DEFAULT_SETTINGS);

  readonly room = computed<Room | undefined>(() => this.rooms()[0]);

  /** Racks sorted by name for pickers. */
  readonly sortedRacks = computed(() =>
    [...this.racks()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
  );

  /** Total fish per tank (for badges). */
  readonly fishCountByTank = computed(() => {
    const counts = new Map<ID, number>();
    for (const e of this.stock()) counts.set(e.tankId, (counts.get(e.tankId) ?? 0) + e.count);
    return counts;
  });

  rackById(id: ID | null | undefined): Rack | undefined {
    return id ? this.racks().find((r) => r.id === id) : undefined;
  }

  tankById(id: ID | null | undefined): Tank | undefined {
    return id ? this.tanks().find((t) => t.id === id) : undefined;
  }

  tanksOfRack(rackId: ID): Tank[] {
    return this.tanks().filter((t) => t.rackId === rackId);
  }

  // Actions: thin wrappers so screens never import the db layer.
  addRack(input: RackInput): Promise<Rack> {
    const room = this.room();
    if (!room) return Promise.reject(new Error('Room not loaded yet.'));
    return addRack(room.id, input);
  }
  updateRack = (id: ID, input: RackInput) => updateRack(id, input);
  deleteRack = (id: ID) => deleteRack(id);
  addTank = (rackId: ID, input: TankInput) => addTank(rackId, input);
  updateTank = (id: ID, input: TankInput) => updateTank(id, input);
  deleteTank = (id: ID) => deleteTank(id);
  moveTank = (tankId: ID, toShelfId: ID, toIndex: number) => moveTankTo(tankId, toShelfId, toIndex);
}
