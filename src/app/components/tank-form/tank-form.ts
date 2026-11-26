import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { ID, Rack, Tank } from '../../domain/types';
import { approxWaterLiters, formatLiters, volumeLiters } from '../../domain/units';

export interface TankFormValue {
  name: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  shelfId: ID;
  notes: string;
}

const DIM = [Validators.required, Validators.min(1), Validators.max(1000)];

@Component({
  selector: 'app-tank-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4">
      <label class="field">
        <span>Name</span>
        <input class="input" formControlName="name" autocomplete="off" required />
      </label>

      <div class="grid grid-cols-3 gap-3">
        <label class="field">
          <span>Length (cm)</span>
          <input class="input" type="number" inputmode="decimal" min="1" formControlName="lengthCm" />
        </label>
        <label class="field">
          <span>Width (cm)</span>
          <input class="input" type="number" inputmode="decimal" min="1" formControlName="widthCm" />
        </label>
        <label class="field">
          <span>Height (cm)</span>
          <input class="input" type="number" inputmode="decimal" min="1" formControlName="heightCm" />
        </label>
      </div>
      <p class="-mt-2 text-sm text-muted">{{ volumeText() }}</p>

      <label class="field">
        <span>Shelf</span>
        <select class="input" formControlName="shelfId">
          @for (shelf of shelvesTopFirst(); track shelf.id) {
            <option [value]="shelf.id">{{ shelf.label }}</option>
          }
        </select>
      </label>

      <label class="field">
        <span>Notes</span>
        <textarea class="input min-h-20 py-2" rows="3" formControlName="notes"></textarea>
      </label>

      @if (error()) {
        <p class="error-box" role="alert">{{ error() }}</p>
      }

      <div class="flex flex-wrap items-center gap-2">
        <button type="submit" class="btn btn-primary" [disabled]="form.invalid || busy()">
          {{ tank() ? 'Save aquarium' : 'Add aquarium' }}
        </button>
        <button type="button" class="btn" (click)="cancelled.emit()">Cancel</button>
      </div>
    </form>
  `,
})
export class TankForm {
  readonly rack = input.required<Rack>();
  readonly tank = input<Tank>();
  readonly defaultShelfId = input<ID>();
  readonly suggestedName = input('Tank 1');
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly saved = output<TankFormValue>();
  readonly cancelled = output<void>();

  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    lengthCm: [60, DIM],
    widthCm: [30, DIM],
    heightCm: [36, DIM],
    shelfId: ['', Validators.required],
    notes: ['', Validators.maxLength(1000)],
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  protected readonly shelvesTopFirst = computed(() => [...this.rack().shelves].reverse());

  protected readonly volumeText = computed(() => {
    const v = this.value();
    const dims = { lengthCm: v.lengthCm ?? 0, widthCm: v.widthCm ?? 0, heightCm: v.heightCm ?? 0 };
    if (!dims.lengthCm || !dims.widthCm || !dims.heightCm) return '';
    return `${formatLiters(volumeLiters(dims))} · approx. ${formatLiters(approxWaterLiters(dims))} water`;
  });

  private readonly identity = computed(() => `${this.rack().id}/${this.tank()?.id ?? 'new'}`);

  constructor() {
    // Reset only when a different rack/tank is shown, not on every live DB re-emit.
    effect(() => {
      this.identity();
      untracked(() => {
        const tank = this.tank();
        const rack = this.rack();
        const shelfId = this.defaultShelfId() ?? rack.shelves[0]?.id ?? '';
        const name = this.suggestedName();
        this.form.reset({
          name: tank?.name ?? name,
          lengthCm: tank?.lengthCm ?? 60,
          widthCm: tank?.widthCm ?? 30,
          heightCm: tank?.heightCm ?? 36,
          shelfId: tank?.shelfId ?? shelfId,
          notes: tank?.notes ?? '',
        });
      });
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saved.emit(this.form.getRawValue());
  }
}
