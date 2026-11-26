import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Detail panel: a right-hand side panel on desktop, a bottom sheet below the md breakpoint.
 * Place it as the last child of a flex row so it sits beside the main content.
 */
@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'fixed inset-x-0 bottom-0 z-20 flex max-h-[75vh] flex-col rounded-t-2xl border-t border-line bg-panel shadow-2xl ' +
      'md:static md:z-auto md:max-h-none md:w-96 md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:shadow-none',
    role: 'complementary',
    '[attr.aria-label]': 'heading()',
    '(document:keydown.escape)': 'closed.emit()',
  },
  template: `
    <header class="flex items-center gap-2 border-b border-line px-4 py-3">
      <h2 class="min-w-0 flex-1 truncate text-base font-semibold">{{ heading() }}</h2>
      <button
        type="button"
        class="grid size-10 place-items-center rounded-md text-muted hover:bg-line/60 hover:text-ink"
        aria-label="Close panel"
        title="Close (Esc)"
        (click)="closed.emit()"
      >
        <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
        </svg>
      </button>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto p-4">
      <ng-content />
    </div>
  `,
})
export class Panel {
  readonly heading = input.required<string>();
  readonly closed = output<void>();
}
