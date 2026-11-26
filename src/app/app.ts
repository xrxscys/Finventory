import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem {
  path: string;
  label: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  protected readonly nav: NavItem[] = [
    { path: '/room', label: 'Top view' },
    { path: '/front', label: 'Front view' },
    { path: '/stock', label: 'Stock' },
    { path: '/settings', label: 'Settings' },
  ];
}
