import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';
import { RoomStore } from '../../state/room.store';

@Component({
  selector: 'app-top-view',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-empty-state [title]="store.room()?.name ?? 'Fish room'" />
  `,
})
export class TopView {
  protected readonly store = inject(RoomStore);
}
