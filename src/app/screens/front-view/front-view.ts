import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Panel } from '../../components/panel/panel';
import { RackDrawing, type TankMove } from '../../components/rack-drawing/rack-drawing';
import { RackForm, type RackFormValue } from '../../components/rack-form/rack-form';
import { TankForm, type TankFormValue } from '../../components/tank-form/tank-form';
import { errorMessage } from '../../domain/errors';
import { frontLayout } from '../../domain/layout';
import { nextLetterName, nextNumberName } from '../../domain/rules';
import type { ID, Rack } from '../../domain/types';
import { approxWaterLiters, formatDimensions, formatLiters, volumeLiters } from '../../domain/units';
import { RoomStore } from '../../state/room.store';

type PanelState =
  | { kind: 'none' }
  | { kind: 'tank'; tankId: ID }
  | { kind: 'edit-tank'; tankId: ID }
  | { kind: 'new-tank' }
  | { kind: 'new-rack' }
  | { kind: 'edit-rack' };

@Component({
  selector: 'app-front-view',
  imports: [EmptyState, Panel, RackDrawing, RackForm, TankForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0' },
  templateUrl: './front-view.html',
})
export class FrontView {
  /** `?rack=<id>` query param (bound by the router). */
  readonly rackParam = input<string | undefined>(undefined, { alias: 'rack' });

  protected readonly store = inject(RoomStore);
  private readonly router = inject(Router);

  protected readonly panel = signal<PanelState>({ kind: 'none' });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly rack = computed<Rack | undefined>(
    () => this.store.rackById(this.rackParam()) ?? this.store.sortedRacks()[0],
  );
  protected readonly rackTanks = computed(() => {
    const rack = this.rack();
    return rack ? this.store.tanks().filter((t) => t.rackId === rack.id) : [];
  });
  protected readonly layout = computed(() => {
    const rack = this.rack();
    return rack ? frontLayout(rack, this.rackTanks()) : null;
  });

  protected readonly warnings = computed(() => {
    const layout = this.layout();
    const rack = this.rack();
    if (!layout || !rack) return [];
    const shelfLabel = (id: ID) => rack.shelves.find((s) => s.id === id)?.label ?? 'Shelf';
    const tankName = (id: ID) => this.store.tankById(id)?.name ?? 'Tank';
    return layout.warnings.map((w) =>
      w.kind === 'shelf-overflow'
        ? `${shelfLabel(w.shelfId)}: tanks are ${w.excessCm} cm longer than the rack.`
        : `${tankName(w.tankId)} is ${w.excessCm} cm taller than the ${shelfLabel(w.shelfId).toLowerCase()} shelf clearance.`,
    );
  });

  protected readonly selectedTankId = computed(() => {
    const p = this.panel();
    return p.kind === 'tank' || p.kind === 'edit-tank' ? p.tankId : null;
  });
  protected readonly selectedTank = computed(() => this.store.tankById(this.selectedTankId()));

  protected readonly tankDetails = computed(() => {
    const t = this.selectedTank();
    const rack = this.rack();
    if (!t || !rack) return null;
    return {
      tank: t,
      dims: formatDimensions(t),
      volume: formatLiters(volumeLiters(t)),
      water: formatLiters(approxWaterLiters(t)),
      shelf: rack.shelves.find((s) => s.id === t.shelfId)?.label ?? '—',
      fish: this.store.fishCountByTank().get(t.id) ?? 0,
    };
  });

  protected readonly panelHeading = computed(() => {
    const p = this.panel();
    switch (p.kind) {
      case 'new-rack':
        return 'New rack or table';
      case 'edit-rack':
        return `Edit ${this.rack()?.name ?? 'rack'}`;
      case 'new-tank':
        return 'New aquarium';
      case 'edit-tank':
        return `Edit ${this.selectedTank()?.name ?? 'aquarium'}`;
      case 'tank':
        return this.selectedTank()?.name ?? 'Aquarium';
      default:
        return '';
    }
  });

  protected readonly suggestedRackName = computed(() =>
    nextLetterName('Rack', this.store.racks().map((r) => r.name)),
  );
  protected readonly suggestedTankName = computed(() =>
    nextNumberName('Tank', this.store.tanks().map((t) => t.name)),
  );
  /** New tanks default to the top shelf that still has room. */
  protected readonly suggestedShelfId = computed(() => {
    const layout = this.layout();
    if (!layout) return undefined;
    const free = [...layout.shelves].reverse().find((b) => b.totalLengthCm < layout.rackWidthCm);
    return (free ?? layout.shelves[layout.shelves.length - 1])?.shelfId;
  });

  // ---- navigation & panel -------------------------------------------------

  protected selectRack(id: string): void {
    this.closePanel();
    void this.router.navigate([], { queryParams: { rack: id }, replaceUrl: true });
  }

  protected open(state: PanelState): void {
    this.error.set(null);
    this.panel.set(state);
  }

  protected closePanel(): void {
    this.error.set(null);
    this.panel.set({ kind: 'none' });
  }

  private async run<T>(action: () => Promise<T>): Promise<T | undefined> {
    this.busy.set(true);
    this.error.set(null);
    try {
      return await action();
    } catch (e) {
      this.error.set(errorMessage(e));
      return undefined;
    } finally {
      this.busy.set(false);
    }
  }

  // ---- racks ---------------------------------------------------------------

  protected async saveRack(value: RackFormValue): Promise<void> {
    const editing = this.panel().kind === 'edit-rack' ? this.rack() : undefined;
    const input = { name: value.name, widthCm: value.widthCm, depthCm: value.depthCm, shelves: value.shelves };
    if (editing) {
      const ok = await this.run(async () => {
        await this.store.updateRack(editing.id, input);
        return true;
      });
      if (ok) this.closePanel();
    } else {
      const rack = await this.run(() => this.store.addRack(input));
      if (rack) this.selectRack(rack.id);
    }
  }

  protected async deleteRack(): Promise<void> {
    const rack = this.rack();
    if (!rack) return;
    const tankCount = this.rackTanks().length;
    const detail = tankCount ? ` and its ${tankCount} empty aquarium${tankCount === 1 ? '' : 's'}` : '';
    if (!confirm(`Delete ${rack.name}${detail}? This can't be undone.`)) return;
    const ok = await this.run(async () => {
      await this.store.deleteRack(rack.id);
      return true;
    });
    if (ok) {
      this.closePanel();
      void this.router.navigate([], { queryParams: { rack: null }, replaceUrl: true });
    }
  }

  // ---- tanks ---------------------------------------------------------------

  protected async saveTank(value: TankFormValue): Promise<void> {
    const rack = this.rack();
    if (!rack) return;
    const p = this.panel();
    if (p.kind === 'edit-tank') {
      const ok = await this.run(async () => {
        await this.store.updateTank(p.tankId, value);
        return true;
      });
      if (ok) this.open({ kind: 'tank', tankId: p.tankId });
    } else {
      const tank = await this.run(() => this.store.addTank(rack.id, value));
      if (tank) this.open({ kind: 'tank', tankId: tank.id });
    }
  }

  protected async deleteTank(): Promise<void> {
    const tank = this.selectedTank();
    if (!tank || !confirm(`Delete ${tank.name}? This can't be undone.`)) return;
    const ok = await this.run(async () => {
      await this.store.deleteTank(tank.id);
      return true;
    });
    if (ok) this.closePanel();
  }

  protected async moveTank(move: TankMove): Promise<void> {
    await this.run(() => this.store.moveTank(move.tankId, move.shelfId, move.index));
  }
}
