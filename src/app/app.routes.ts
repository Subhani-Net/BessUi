import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent) },
  { path: 'supply', loadComponent: () => import('./pages/supply/supply.component').then(m => m.SupplyComponent) },
  { path: 'consumer', loadComponent: () => import('./pages/consumer/consumer.component').then(m => m.ConsumerComponent) },
  { path: 'compare', loadComponent: () => import('./pages/compare/compare.component').then(m => m.CompareComponent) },
  { path: '**', redirectTo: '' }
];
