import { Routes } from '@angular/router';
import { sessionGuard, passwordGuard, rolesGuard } from './core/auth';
import { MODULES } from './core/modules';
import { ADMIN, SUPERVISORS, readers } from './core/permissions';
import { Catalog } from './features/catalog';
import { Login, ChangePassword, Recovery } from './features/session-pages';
import { Dashboard, Diagnostics, ExtraModules } from './features/dashboard';
import { AdminUsers } from './features/admin-users';
import { Inventory, Cash } from './features/operations';
import { ModulePage } from './features/module-page';
import { PointOfSale, Orders, Sales } from './features/sales';
import { Reports } from './features/reports';

export const routes: Routes = [
  {path: '', pathMatch: 'full', redirectTo: 'login'},
  {path: 'catalogo', component: Catalog},
  {path: 'login', component: Login},
  {path: 'recuperar', component: Recovery},
  {path: 'cambiar-clave', component: ChangePassword, canActivate: [passwordGuard]},
  {path: 'dashboard', component: Dashboard, canActivate: [sessionGuard]},
  {path: 'modulos', component: ExtraModules, canActivate: [sessionGuard]},
  {path: 'diagnostico', component: Diagnostics, canActivate: [sessionGuard]},
  {path: 'usuarios', component: AdminUsers, canActivate: [rolesGuard(ADMIN)]},
  {path: 'usuarios/nuevo', component: AdminUsers, data: {new: true}, canActivate: [rolesGuard(ADMIN)]},
  {path: 'usuarios-crud', pathMatch: 'full', redirectTo: 'usuarios'},
  {path: 'inventario', component: Inventory, canActivate: [rolesGuard(SUPERVISORS)]},
  {path: 'caja', component: Cash, canActivate: [sessionGuard]},
  {path: 'reportes', component: Reports, canActivate: [rolesGuard(SUPERVISORS)]},
  {path: 'pedidos/nuevo', component: PointOfSale, data: {order: true}, canActivate: [sessionGuard]},
  {path: 'pedidos', component: Orders, canActivate: [sessionGuard]},
  {path: 'ventas/nueva', component: PointOfSale, canActivate: [sessionGuard]},
  {path: 'ventas', component: Sales, canActivate: [sessionGuard]},
  {path: 'categorias/nueva', component: ModulePage, data: {module: 'categorias', new: true}, canActivate: [rolesGuard(ADMIN)]},
  ...MODULES.filter(m => !['usuarios', 'pedidos', 'ventas'].includes(m.path)).map(m => ({
    path: m.path, component: ModulePage, data: {module: m.path}, canActivate: [rolesGuard(readers(m.path))],
  })),
  {path: '**', redirectTo: 'login'},
];
