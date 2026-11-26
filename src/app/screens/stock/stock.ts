import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';

@Component({
  selector: 'app-stock-overview',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-empty-state
      title="No fish yet"
      message="Add an aquarium and stock it to see totals here."
    />
  `,
})
export class StockOverview {}
