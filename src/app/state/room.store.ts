import type { Rack, Room } from '../domain/types';
import { Injectable, computed, signal } from '@angular/core';
import { DEFAULT_SETTINGS, getRacks, getRooms, getSettings, getTanks } from '../db/repository';
import { liveSignal } from './live';

/** Room layout state: room, racks, tanks and settings, kept live from IndexedDB. */
@Injectable({ providedIn: 'root' })
export class RoomStore {
  readonly rooms = liveSignal(getRooms, []);
  readonly racks = liveSignal(getRacks, []);
  readonly tanks = liveSignal(getTanks, []);
  readonly settings = liveSignal(getSettings, DEFAULT_SETTINGS);

  readonly room = computed<Room | undefined>(() => this.rooms()[0]);
  readonly selectedRackId = signal<string | null>(null);
  readonly selectedRack = computed<Rack | undefined>(
    () => this.racks().find((r) => r.id === this.selectedRackId()) ?? this.racks()[0],
  );
}
