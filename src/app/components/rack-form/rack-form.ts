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
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  type FormControl,
  type FormGroup,
} from '@angular/forms';
import { defaultShelfLabels } from '../../domain/shelves';
import type { Rack } from '../../domain/types';

export interface RackFormValue {
  name: string;
  widthCm: number;
  depthCm: number;
  /** Bottom shelf first. */
  shelves: { label: string; clearanceCm: number | null }[];
}

type ShelfGroup = FormGroup<{ label: FormControl<string>; clearanceCm: FormControl<number | null> }>;

const MAX_SHELVES = 12;

@Component({
  selector: 'app-rack-form',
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
          <span>Width (cm)</span>
          <input class="input" type="number" inputmode="decimal" min="10" formControlName="widthCm" />
        </label>
        <label class="field">
          <span>Depth (cm)</span>
          <input class="input" type="number" inputmode="decimal" min="10" formControlName="depthCm" />
        </label>
        <label class="field">
          <span>Shelves</span>
          <input class="input" type="number" inputmode="numeric" min="1" [max]="maxShelves" formControlName="shelfCount" />
        </label>
      </div>

      <fieldset class="flex flex-col gap-2" formArrayName="shelves">
        <legend class="mb-1 text-sm font-medium text-muted">Shelves, top to bottom · clearance is optional</legend>
        @for (i of shelfIndexesTopFirst(); track i) {
          <div class="grid grid-cols-[1fr_7rem] gap-2" [formGroupName]="i">
            <input class="input" formControlName="label" [attr.aria-label]="'Shelf ' + (i + 1) + ' label'" />
            <input
              class="input"
              type="number"
              inputmode="decimal"
              min="0"
              placeholder="Clearance"
              formControlName="clearanceCm"
              [attr.aria-label]="'Shelf ' + (i + 1) + ' clearance in cm'"
            />
          </div>
        }
      </fieldset>

      @if (error()) {
        <p class="error-box" role="alert">{{ error() }}</p>
      }

      <div class="flex flex-wrap items-center gap-2">
        <button type="submit" class="btn btn-primary" [disabled]="form.invalid || busy()">
          {{ rack() ? 'Save rack' : 'Add rack' }}
        </button>
        <button type="button" class="btn" (click)="cancelled.emit()">Cancel</button>
        @if (rack()) {
          <button type="button" class="btn btn-danger ml-auto" [disabled]="busy()" (click)="removed.emit()">
            Delete rack
          </button>
        }
      </div>
    </form>
  `,
})
export class RackForm {
  readonly rack = input<Rack>();
  readonly suggestedName = input('Rack A');
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly saved = output<RackFormValue>();
  readonly cancelled = output<void>();
  readonly removed = output<void>();

  protected readonly maxShelves = MAX_SHELVES;
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    widthCm: [120, [Validators.required, Validators.min(10), Validators.max(2000)]],
    depthCm: [45, [Validators.required, Validators.min(10), Validators.max(2000)]],
    shelfCount: [3, [Validators.required, Validators.min(1), Validators.max(MAX_SHELVES)]],
    shelves: this.fb.array<ShelfGroup>([]),
  });

  private readonly shelfCount = toSignal(this.form.controls.shelfCount.valueChanges, {
    initialValue: this.form.controls.shelfCount.value,
  });

  protected readonly shelfIndexesTopFirst = computed(() => {
    const n = this.form.controls.shelves.length;
    this.shelfCount(); // re-run when the count changes
    return Array.from({ length: n }, (_, i) => n - 1 - i);
  });

  private readonly identity = computed(() => this.rack()?.id ?? 'new');

  constructor() {
    // Reset only when a different rack (or "new rack") is shown, not on every live DB re-emit.
    effect(() => {
      this.identity();
      untracked(() => this.reset(this.rack(), this.suggestedName()));
    });

    this.form.controls.shelfCount.valueChanges.subscribe((count) => this.resizeShelves(count));
  }

  private shelfGroup(label: string, clearanceCm: number | null): ShelfGroup {
    return this.fb.group({
      label: this.fb.control(label, Validators.maxLength(40)),
      clearanceCm: this.fb.control<number | null>(clearanceCm, Validators.min(0)),
    });
  }

  private reset(rack: Rack | undefined, suggestedName: string): void {
    const shelves = this.form.controls.shelves;
    shelves.clear({ emitEvent: false });
    const source = rack
      ? rack.shelves.map((s) => ({ label: s.label, clearanceCm: s.clearanceCm ?? null }))
      : defaultShelfLabels(3).map((label) => ({ label, clearanceCm: null }));
    for (const s of source) shelves.push(this.shelfGroup(s.label, s.clearanceCm), { emitEvent: false });

    this.form.reset(
      {
        name: rack?.name ?? suggestedName,
        widthCm: rack?.widthCm ?? 120,
        depthCm: rack?.depthCm ?? 45,
        shelfCount: source.length,
      },
      { emitEvent: false },
    );
    this.form.controls.shelfCount.setValue(source.length);
  }

  /** Adds/removes shelves at the top, and relabels shelves that still have default names. */
  private resizeShelves(rawCount: number): void {
    const count = Math.round(rawCount);
    if (!Number.isFinite(count) || count < 1 || count > MAX_SHELVES) return;
    const shelves = this.form.controls.shelves;
    const oldDefaults = defaultShelfLabels(shelves.length);
    const newDefaults = defaultShelfLabels(count);

    while (shelves.length > count) shelves.removeAt(shelves.length - 1, { emitEvent: false });
    shelves.controls.forEach((g, i) => {
      if (g.controls.label.value === oldDefaults[i]) g.controls.label.setValue(newDefaults[i]);
    });
    while (shelves.length < count) {
      shelves.push(this.shelfGroup(newDefaults[shelves.length], null), { emitEvent: false });
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saved.emit({
      name: v.name,
      widthCm: v.widthCm,
      depthCm: v.depthCm,
      shelves: v.shelves.map((s) => ({ label: s.label, clearanceCm: s.clearanceCm })),
    });
  }
}
