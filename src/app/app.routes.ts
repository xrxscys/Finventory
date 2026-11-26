import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'front' },
  {
    path: 'room',
    title: 'Top view · Finventory',
    loadComponent: () => import('./screens/top-view/top-view').then((m) => m.TopView),
  },
  {
    path: 'front',
    title: 'Front view · Finventory',
    loadComponent: () => import('./screens/front-view/front-view').then((m) => m.FrontView),
  },
  {
    path: 'stock',
    title: 'Stock · Finventory',
    loadComponent: () => import('./screens/stock/stock').then((m) => m.StockOverview),
  },
  {
    path: 'settings',
    title: 'Settings · Finventory',
    loadComponent: () => import('./screens/settings/settings').then((m) => m.SettingsScreen),
  },
  { path: '**', redirectTo: 'front' },
];
