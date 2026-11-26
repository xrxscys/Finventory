import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';
import { RoomStore } from '../../state/room.store';

@Component({
  selector: 'app-front-view',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.selectedRack(); as rack) {
      <h1 class="p-4 text-lg font-semibold">{{ rack.name }}</h1>
    } @else {
      <app-empty-state
        title="Add your first rack"
        message="Racks and tables hold your aquariums."
      />
    }
  `,
})
export class FrontView {
  protected readonly store = inject(RoomStore);
}
