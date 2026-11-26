import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  insertIndexAtX,
  shelfAtY,
  type FrontLayout,
  type ShelfBand,
  type TankBox,
} from '../../domain/layout';
import type { ID, Tank } from '../../domain/types';

export interface TankMove {
  tankId: ID;
  shelfId: ID;
  index: number;
}

interface DragState {
  tankId: ID;
  pointerId: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  dragging: boolean;
  target: { shelfId: ID; index: number } | null;
}

/** Pixels a pointer must travel before a press becomes a drag (otherwise it's a click). */
const DRAG_THRESHOLD_PX = 8;
const PAD = { left: 104, right: 16, top: 16, bottom: 12 };
const POST_PX = 6;
const MIN_SCALE = 1.5;
const MAX_SCALE = 6;

/** Front view of one rack, drawn to scale. Draws whatever `layout` says; no layout math here. */
@Component({
  selector: 'app-rack-drawing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full' },
  template: `
    <svg
      #svg
      [attr.width]="svgWidth()"
      [attr.height]="svgHeight()"
      class="block select-none"
      role="group"
      aria-label="Rack front view"
      (pointermove)="onPointerMove($event)"
      (pointerup)="onPointerUp($event)"
      (pointercancel)="drag.set(null)"
    >
      @let L = layout();
      @let s = scale();

      <!-- Uprights -->
      <rect [attr.x]="PAD.left - POST_PX" [attr.y]="PAD.top" [attr.width]="POST_PX" [attr.height]="L.heightCm * s" class="fill-muted/50" />
      <rect [attr.x]="X(L.rackWidthCm)" [attr.y]="PAD.top" [attr.width]="POST_PX" [attr.height]="L.heightCm * s" class="fill-muted/50" />

      @for (band of L.shelves; track band.shelfId) {
        @if (drag()?.target?.shelfId === band.shelfId) {
          <rect [attr.x]="X(0)" [attr.y]="Y(band.y)" [attr.width]="L.widthCm * s" [attr.height]="band.bandHeight * s" class="fill-accent/5" />
        }

        <!-- Shelf label -->
        <text [attr.x]="PAD.left - 14" [attr.y]="Y(band.barY) - 4" text-anchor="end" class="fill-ink text-[13px] font-medium">{{ band.label }}</text>
        @if (band.clearanceCm != null) {
          <text [attr.x]="PAD.left - 14" [attr.y]="Y(band.barY) + 12" text-anchor="end" class="fill-muted text-[11px]">↕ {{ band.clearanceCm }} cm</text>
          <line
            [attr.x1]="X(0)" [attr.x2]="X(L.rackWidthCm)"
            [attr.y1]="Y(band.barY - band.clearanceCm)" [attr.y2]="Y(band.barY - band.clearanceCm)"
            class="stroke-muted/40" stroke-dasharray="4 4"
          />
        }

        <!-- Shelf bar, with the overflowing part in amber -->
        <rect [attr.x]="X(0)" [attr.y]="Y(band.barY)" [attr.width]="L.rackWidthCm * s" [attr.height]="barPx()" class="fill-muted/60" />
        @if (band.totalLengthCm > L.rackWidthCm) {
          <rect
            [attr.x]="X(L.rackWidthCm) + POST_PX" [attr.y]="Y(band.barY)"
            [attr.width]="(band.totalLengthCm - L.rackWidthCm) * s" [attr.height]="barPx()"
            class="fill-warn/70"
          />
        }

        @for (box of band.tanks; track box.tankId) {
          @let t = tankMap().get(box.tankId);
          @let count = counts().get(box.tankId) ?? 0;
          @let isDragged = ghost()?.box?.tankId === box.tankId;
          <g
            role="button"
            tabindex="0"
            [attr.aria-label]="(t?.name ?? 'Tank') + ', ' + count + ' fish'"
            [class.opacity-30]="isDragged"
            class="cursor-grab outline-none focus-visible:[&>rect:first-child]:stroke-[3px]"
            style="touch-action: none"
            (pointerdown)="onPointerDown($event, box.tankId)"
            (keydown.enter)="tankSelected.emit(box.tankId)"
            (keydown.space)="$event.preventDefault(); tankSelected.emit(box.tankId)"
          >
            <rect
              [attr.x]="X(box.x) + 1" [attr.y]="Y(box.y)" [attr.width]="Math.max(box.w * s - 2, 2)" [attr.height]="box.h * s"
              rx="2"
              class="fill-panel"
              [class.stroke-accent]="!isWarn(box)"
              [class.stroke-warn]="isWarn(box)"
              [attr.stroke-width]="box.tankId === selectedTankId() ? 3 : 1.5"
            />
            <!-- Water -->
            <rect
              [attr.x]="X(box.x) + 2" [attr.y]="Y(box.y + box.h * 0.15)" [attr.width]="Math.max(box.w * s - 4, 1)" [attr.height]="box.h * 0.85 * s - 1"
              class="pointer-events-none fill-accent/15"
            />
            @if (box.w * s > 48 && box.h * s > 24) {
              <text
                [attr.x]="X(box.x + box.w / 2)" [attr.y]="Y(box.y + box.h / 2) + 4"
                text-anchor="middle" class="pointer-events-none fill-ink text-[12px] font-medium"
              >{{ truncate(t?.name ?? '', box.w * s) }}</text>
            }
            @if (count > 0) {
              <g class="pointer-events-none">
                <rect [attr.x]="X(box.x + box.w) - badgeWidth(count) - 3" [attr.y]="Y(box.y) + 3" [attr.width]="badgeWidth(count)" height="18" rx="9" class="fill-accent" />
                <text [attr.x]="X(box.x + box.w) - badgeWidth(count) / 2 - 3" [attr.y]="Y(box.y) + 16" text-anchor="middle" class="fill-panel text-[11px] font-semibold">{{ count }}</text>
              </g>
            }
          </g>
        }
      }

      <!-- Dragged copy, drawn last so it stays above every shelf -->
      @if (ghost(); as g) {
        <g [attr.transform]="g.transform" class="pointer-events-none opacity-90">
          <rect
            [attr.x]="X(g.box.x) + 1" [attr.y]="Y(g.box.y)" [attr.width]="Math.max(g.box.w * s - 2, 2)" [attr.height]="g.box.h * s"
            rx="2" class="fill-panel stroke-accent" stroke-width="2" stroke-dasharray="6 3"
          />
          <rect
            [attr.x]="X(g.box.x) + 2" [attr.y]="Y(g.box.y + g.box.h * 0.15)" [attr.width]="Math.max(g.box.w * s - 4, 1)" [attr.height]="g.box.h * 0.85 * s - 1"
            class="fill-accent/20"
          />
          @if (g.box.w * s > 48 && g.box.h * s > 24) {
            <text
              [attr.x]="X(g.box.x + g.box.w / 2)" [attr.y]="Y(g.box.y + g.box.h / 2) + 4"
              text-anchor="middle" class="fill-ink text-[12px] font-medium"
            >{{ truncate(g.name, g.box.w * s) }}</text>
          }
        </g>
      }

      <!-- Drop indicator -->
      @if (dropIndicator(); as ind) {
        <line [attr.x1]="ind.x" [attr.x2]="ind.x" [attr.y1]="ind.y1" [attr.y2]="ind.y2" class="stroke-accent" stroke-width="3" stroke-linecap="round" />
      }
    </svg>
  `,
})
export class RackDrawing {
  readonly layout = input.required<FrontLayout>();
  readonly tanks = input.required<readonly Tank[]>();
  readonly counts = input<ReadonlyMap<ID, number>>(new Map());
  readonly selectedTankId = input<ID | null>(null);

  readonly tankSelected = output<ID>();
  readonly tankMoved = output<TankMove>();

  protected readonly PAD = PAD;
  protected readonly POST_PX = POST_PX;
  protected readonly Math = Math;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly hostWidth = signal(800);
  protected readonly drag = signal<DragState | null>(null);

  protected readonly tankMap = computed(() => new Map(this.tanks().map((t) => [t.id, t])));

  protected readonly scale = computed(() => {
    const available = this.hostWidth() - PAD.left - PAD.right - POST_PX;
    const s = available / Math.max(this.layout().widthCm, 1);
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));
  });
  protected readonly svgWidth = computed(
    () => PAD.left + this.layout().widthCm * this.scale() + POST_PX + PAD.right,
  );
  protected readonly svgHeight = computed(
    () => PAD.top + this.layout().heightCm * this.scale() + PAD.bottom,
  );
  protected readonly barPx = computed(() => Math.max(this.layout().barCm * this.scale(), 4));

  protected readonly dropIndicator = computed(() => {
    const d = this.drag();
    if (!d?.dragging || !d.target) return null;
    const band = this.layout().shelves.find((b) => b.shelfId === d.target!.shelfId);
    if (!band) return null;
    const others = band.tanks.filter((b) => b.tankId !== d.tankId);
    const xCm = this.insertionX(others, d.target.index);
    return { x: this.X(xCm), y1: this.Y(band.y), y2: this.Y(band.barY) };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.host.nativeElement;
      this.hostWidth.set(el.clientWidth);
      const ro = new ResizeObserver(([entry]) => this.hostWidth.set(entry.contentRect.width));
      ro.observe(el);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }

  protected X(cm: number): number {
    return PAD.left + cm * this.scale();
  }
  protected Y(cm: number): number {
    return PAD.top + cm * this.scale();
  }

  /** The tank being dragged, with its offset. The original stays in place (it holds pointer capture). */
  protected readonly ghost = computed(() => {
    const d = this.drag();
    if (!d?.dragging) return null;
    for (const band of this.layout().shelves) {
      const box = band.tanks.find((b) => b.tankId === d.tankId);
      if (box) {
        return {
          box,
          name: this.tankMap().get(d.tankId)?.name ?? '',
          transform: `translate(${d.dx} ${d.dy})`,
        };
      }
    }
    return null;
  });

  protected isWarn(box: TankBox): boolean {
    return box.tooTall || box.overflowing;
  }

  protected badgeWidth(count: number): number {
    return 12 + String(count).length * 7;
  }

  protected truncate(name: string, widthPx: number): string {
    const maxChars = Math.max(Math.floor((widthPx - 12) / 7), 1);
    return name.length > maxChars ? name.slice(0, Math.max(maxChars - 1, 1)) + '…' : name;
  }

  private insertionX(others: readonly TankBox[], index: number): number {
    if (others.length === 0) return 0;
    if (index < others.length) return others[index].x;
    const last = others[others.length - 1];
    return last.x + last.w;
  }

  private toCm(ev: PointerEvent): { x: number; y: number } {
    const rect = this.svg().nativeElement.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left - PAD.left) / this.scale(),
      y: (ev.clientY - rect.top - PAD.top) / this.scale(),
    };
  }

  protected onPointerDown(ev: PointerEvent, tankId: ID): void {
    if (ev.button !== 0) return;
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
    this.drag.set({
      tankId,
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      dx: 0,
      dy: 0,
      dragging: false,
      target: null,
    });
  }

  protected onPointerMove(ev: PointerEvent): void {
    const d = this.drag();
    if (!d || d.pointerId !== ev.pointerId) return;
    const dx = ev.clientX - d.startX;
    const dy = ev.clientY - d.startY;
    const dragging = d.dragging || Math.hypot(dx, dy) > DRAG_THRESHOLD_PX;
    let target = d.target;
    if (dragging) {
      const pt = this.toCm(ev);
      const band: ShelfBand | undefined = shelfAtY(this.layout(), pt.y);
      target = band ? { shelfId: band.shelfId, index: insertIndexAtX(band, pt.x, d.tankId) } : null;
    }
    this.drag.set({ ...d, dx, dy, dragging, target });
  }

  protected onPointerUp(ev: PointerEvent): void {
    const d = this.drag();
    if (!d || d.pointerId !== ev.pointerId) return;
    this.drag.set(null);
    if (!d.dragging) {
      this.tankSelected.emit(d.tankId);
    } else if (d.target) {
      this.tankMoved.emit({ tankId: d.tankId, shelfId: d.target.shelfId, index: d.target.index });
    }
  }
}
