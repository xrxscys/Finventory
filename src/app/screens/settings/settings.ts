import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RoomStore } from '../../state/room.store';

@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-xl space-y-2 p-6">
      <h1 class="text-xl font-semibold">Settings</h1>
      @if (store.room(); as room) {
        <p class="text-muted">
          {{ room.name }} · {{ room.widthCm }} × {{ room.depthCm }} cm · grid
          {{ store.settings().gridCm }} cm
        </p>
      }    </section>
  `,
})
export class SettingsScreen {
  protected readonly store = inject(RoomStore);
}
