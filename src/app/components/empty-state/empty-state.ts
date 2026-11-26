import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Centered message inviting the user to act. Projected content becomes the action area. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
      <h2 class="text-xl font-semibold">{{ title() }}</h2>
      <p class="text-muted">{{ message() }}</p>
      <ng-content />
    </div>
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input('');
}
