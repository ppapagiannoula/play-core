import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'PLAY//CORE', loadComponent: () => import('./features/home.component').then((m) => m.HomeComponent) },
  { path: 'library', title: 'Library · PLAY//CORE', loadComponent: () => import('./features/library.component').then((m) => m.LibraryComponent) },
  { path: 'discover', title: 'Discover · PLAY//CORE', loadComponent: () => import('./features/discover.component').then((m) => m.DiscoverComponent) },
  { path: 'game/:id', title: 'Game · PLAY//CORE', loadComponent: () => import('./features/detail.component').then((m) => m.DetailComponent) },
  { path: 'play/:id', title: 'Now playing · PLAY//CORE', loadComponent: () => import('./features/play/play.component').then((m) => m.PlayComponent) },
  { path: 'trophies', title: 'Trophies · PLAY//CORE', loadComponent: () => import('./features/trophies.component').then((m) => m.TrophiesComponent) },
  { path: 'memory', title: 'Memory card · PLAY//CORE', loadComponent: () => import('./features/memory.component').then((m) => m.MemoryComponent) },
  { path: 'link', title: 'Phone link · PLAY//CORE', loadComponent: () => import('./features/link.component').then((m) => m.LinkComponent) },
  { path: 'settings', title: 'Settings · PLAY//CORE', loadComponent: () => import('./features/settings.component').then((m) => m.SettingsComponent) },
  { path: 'system', title: 'System · PLAY//CORE', loadComponent: () => import('./features/system.component').then((m) => m.SystemComponent) },
  { path: '**', redirectTo: '' },
];
