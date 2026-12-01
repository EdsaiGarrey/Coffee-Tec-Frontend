import type { Rol } from './auth';

export const OPERATORS: Rol[] = ['admin', 'gerente', 'empleado'];
export const SUPERVISORS: Rol[] = ['admin', 'gerente'];
export const ADMIN: Rol[] = ['admin'];

const staffCatalog = new Set(['productos', 'categorias', 'clientes']);
const managedBySupervisor = new Set([
  'proveedores', 'insumos', 'detalle-insumo-producto', 'movimientos-inventario',
  'empleados', 'cajas', 'pagos', 'detalles-venta', 'detalles-pedido', 'detalles-pago', 'movimientos-caja',
]);
const catalogWrite = new Set(['productos', 'proveedores', 'insumos', 'detalle-insumo-producto']);
const adminWrite = new Set(['categorias', 'clientes', 'empleados']);

export function readers(path: string): Rol[] {
  if (staffCatalog.has(path)) return OPERATORS;
  return managedBySupervisor.has(path) ? SUPERVISORS : ADMIN;
}

export function may(rol: Rol | null, path: string, action: 'create' | 'update' | 'delete'): boolean {
  if (!rol) return false;
  if (rol === 'empleado') return path === 'clientes' && action === 'create';
  if (path === 'movimientos-inventario') return action === 'create';
  return catalogWrite.has(path) || (rol === 'admin' && adminWrite.has(path));
}
