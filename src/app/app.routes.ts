import { Routes } from '@angular/router';
import { sessionGuard, passwordGuard, rolesGuard } from './core/auth';
import { MODULES } from './core/modules';
import { Catalog } from './features/catalog';
import { Login, ChangePassword, Recovery } from './features/session-pages';
import { Dashboard, Diagnostics, ExtraModules } from './features/dashboard';
import { AdminUsers } from './features/admin-users';
import { Inventory, Cash } from './features/operations';
import { ModulePage } from './features/module-page';
export const routes:Routes=[
 {path:'',pathMatch:'full',redirectTo:'login'}, {path:'catalogo',component:Catalog},{path:'login',component:Login},{path:'recuperar',component:Recovery}, {path:'cambiar-clave',component:ChangePassword,canActivate:[passwordGuard]},
 {path:'modulos',component:ExtraModules,canActivate:[sessionGuard]}, {path:'dashboard',component:Dashboard,canActivate:[sessionGuard]}, {path:'diagnostico',component:Diagnostics,canActivate:[sessionGuard]},
 {path:'usuarios',component:AdminUsers,canActivate:[sessionGuard,rolesGuard(['admin'])]}, {path:'usuarios/nuevo',redirectTo:'usuarios'},
 {path:'inventario',component:Inventory,canActivate:[sessionGuard,rolesGuard(['admin'])]}, {path:'caja',component:Cash,canActivate:[sessionGuard]}, {path:'pedidos/nuevo',redirectTo:'pedidos'}, {path:'categorias/nueva',redirectTo:'categorias'},
 ...MODULES.map(m=>({path:m.path==='usuarios'?'usuarios-crud':m.path,component:ModulePage,data:{module:m.path},canActivate:[sessionGuard,...(['productos','pedidos','cajas','ventas','detalles-pedido','detalles-venta','pagos','detalles-pago','movimientos-caja'].includes(m.path)?[]:[rolesGuard(['admin'])])]})),
 {path:'**',redirectTo:'login'}
];
