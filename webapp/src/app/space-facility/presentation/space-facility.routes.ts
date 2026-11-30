import { Routes } from '@angular/router';

export const ACCESS_RECORDS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./views/access-records/access-records').then((m) => m.AccessRecordsPage) },
];

/** A8 · Espacios. */
export const SPACES_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./views/spaces/spaces').then((m) => m.SpacesPage) },
];

/** A9 · Reservas. */
export const RESERVATIONS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./views/reservations/reservations').then((m) => m.ReservationsPage) },
];

/** A10 · Jornadas del personal. */
export const WORK_SHIFTS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./views/work-shifts/work-shifts').then((m) => m.WorkShiftsPage) },
];
