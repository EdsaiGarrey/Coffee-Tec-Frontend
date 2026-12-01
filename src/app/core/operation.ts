import { Injectable, inject } from '@angular/core';
import { Api } from './api';
import { Auth } from './auth';

export interface Choice { id: number; name: string; }
export interface Product {
  idProducto: number; nombre: string; precio: number; stock: number; activo: boolean; idCategoria: number;
}
export interface Client { idCliente: number; nombre: string; activo: boolean; }
export interface Item { idPartida: number; nombre: string; cantidad: number; precioUnitario: number; subtotal: number; }
export interface Cancellation { motivo: string; inventarioReintegrado: boolean; }
export interface Order {
  idPedido: number; folio: string; cliente: string | null; idCliente: number | null; tipoServicio: string;
  estado: string; fechaHora: string; responsable: string | null; notas: string | null; total: number;
  idVenta: number | null; estadoVenta: string | null; reversible: boolean; idTurno: number | null;
  partidas?: Item[]; cancelacion?: Cancellation | null;
}
export interface Sale {
  idVenta: number; idPedido: number; folio: string; cliente: string | null; estado: string; total: number;
  fechaHora: string; responsable: string | null; caja: string | null; cambio: number | null;
  efectivoRecibido: number | null; descuento: number; impuesto: number; idTurno: number | null;
  partidas?: Item[]; pagos?: {idDetallePago: number; metodo: string; monto: number; referencia: string | null}[];
  cancelacion?: Cancellation | null;
}
export interface Register { idCaja: number; nombre: string; estado: string; }
export interface Shift {
  idTurno: number; idCaja: number; caja: string; idUsuarioApertura: number; responsable: string;
  fechaApertura: string; fechaCierre: string | null; saldoInicial: number;
  saldoContado: number | null; saldoEsperado: number | null; diferencia?: number;
  porMetodo?: Record<string, number>;
  movimientos?: { idMovimientoCaja: number; fechaHora: string; tipo: string; concepto: string; monto: number; metodo: string }[];
}
export interface SalesReport {
  desde: string; hasta: string; zonaHoraria: string;
  dias: { fecha: string; importe: number; ventas: number }[];
  categorias: { categoria: string; importe: number; unidades: number }[];
  metodos: { metodo: string; importe: number }[];
}

export const SERVICES = ['para_llevar', 'en_mesa', 'entrega'];
export const METHODS = ['efectivo', 'tarjeta', 'transferencia', 'otro'];
const labels: Record<string, string> = {
  para_llevar: 'Para llevar', en_mesa: 'En mesa', entrega: 'Entrega',
  pendiente: 'Pendiente', en_preparacion: 'En preparación', listo: 'Listo', entregado: 'Entregado',
  cancelado: 'Cancelado', pagada: 'Pagada', reembolsada: 'Reembolsada', cancelada: 'Cancelada',
  efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', otro: 'Otro',
  entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste', ingreso: 'Ingreso', egreso: 'Egreso',
};
export const label = (key: string) => labels[key] || key;
export const money = (value: number) => value.toLocaleString('es-MX', {style: 'currency', currency: 'MXN'});
export const dateTime = (value: string | null) => value ? new Date(value).toLocaleString('es-MX') : '—';
export const nextState: Record<string, string> = {pendiente: 'en_preparacion', en_preparacion: 'listo', listo: 'entregado'};
export const amountValid = (value: number | null, scale = 2) =>
  value !== null && Number.isFinite(value) && value >= 0 && value < 10 ** (14 - scale)
    && Number(value.toFixed(scale)) === value;

export interface Payment { metodo: string; efectivoRecibido: number | null; referencia: string; }
export const emptyPayment = (): Payment => ({metodo: 'efectivo', efectivoRecibido: null, referencia: ''});
export const canPay = (p: Payment, total: number) => p.metodo === 'efectivo'
  ? amountValid(p.efectivoRecibido) && p.efectivoRecibido! >= total
  : total === 0 || (p.referencia.trim().length > 0 && p.referencia.trim().length <= 40);
export const paymentBody = (p: Payment, total: number) => ({
  metodo: p.metodo, totalConfirmado: total,
  ...(p.metodo === 'efectivo' ? {efectivoRecibido: p.efectivoRecibido} : {referencia: p.referencia.trim()}),
});

@Injectable({providedIn: 'root'})
export class Operations {
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly pending = new Map<string, string>();

  get<T>(path: string) {
    return this.api.get<T>('/operacion' + path);
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    const value = new TextEncoder().encode(JSON.stringify(body));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', value));
    const signature = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    const id = 'coffeetec_operacion:' + this.auth.session()?.idUsuario + ':' + path + ':' + signature;
    let key = this.pending.get(id);
    try { key ??= sessionStorage.getItem(id) ?? undefined; } catch {}
    key ??= crypto.randomUUID();
    this.pending.set(id, key);
    try { sessionStorage.setItem(id, key); } catch {}
    const result = await this.api.call<T>('POST', '/operacion' + path, body, true, {'Idempotency-Key': key});
    this.pending.delete(id);
    try { sessionStorage.removeItem(id); } catch {}
    return result;
  }

  async choices(): Promise<{products: Product[]; clients: Client[]}> {
    const [products, categories, clients] = await Promise.all([
      this.api.get<Product[]>('/productos'),
      this.api.get<{idCategoria: number; activo: boolean}[]>('/categorias'),
      this.get<Client[]>('/clientes'),
    ]);
    const activeCategories = new Set(categories.filter(row => row.activo).map(row => row.idCategoria));
    return {
      products: products.filter(row => row.activo && activeCategories.has(row.idCategoria)),
      clients: clients.filter(row => row.activo),
    };
  }
}
