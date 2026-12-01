import { Component, DestroyRef, OnInit, computed, inject, input, model, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { message } from '../core/api';
import { Auth } from '../core/auth';
import {
  Client, METHODS, Operations, Order, Product, SERVICES, Sale, Shift, canPay, dateTime,
  emptyPayment, label, money, nextState, paymentBody,
} from '../core/operation';
import { SUPERVISORS } from '../core/permissions';

@Component({standalone: true, imports: [FormsModule], selector: 'app-checkout-fields', templateUrl: './checkout-fields.html'})
export class CheckoutFields {
  total = input.required<number>();
  value = model.required<ReturnType<typeof emptyPayment>>();
  methods = METHODS;
  label = label;
  money = money;
  canPay = canPay;

  setMethod(metodo: string) { this.value.set({...emptyPayment(), metodo}); }
  setCash(efectivoRecibido: number | null) { this.value.update(v => ({...v, efectivoRecibido})); }
  setReference(referencia: string) { this.value.update(v => ({...v, referencia})); }
}

@Component({standalone: true, selector: 'app-receipt', templateUrl: './receipt.html'})
export class Receipt {
  sale = input.required<Sale>();
  closed = output<void>();
  label = label;
  dateTime = dateTime;
  money = money;
  print() { window.print(); }
}

@Component({standalone: true, imports: [RouterLink, FormsModule, CheckoutFields, Receipt], templateUrl: './point-of-sale.html'})
export class PointOfSale implements OnInit {
  private api = inject(Operations);
  order = inject(ActivatedRoute).snapshot.data['order'] === true;
  products = signal<Product[]>([]);
  clients = signal<Client[]>([]);
  cart = signal<{id: number; qty: number}[]>([]);
  active = signal(false);
  loading = signal(false);
  saving = signal(false);
  ready = signal(false);
  error = signal('');
  receipt = signal<Sale | null>(null);
  savedOrder = signal<Order | null>(null);
  services = SERVICES;
  money = money;
  label = label;
  selected: number | null = null;
  client: number | null = null;
  search = '';
  service = 'para_llevar';
  notes = '';
  payment = emptyPayment();
  total = computed(() => this.cart().reduce((sum, item) =>
    sum + Math.round((this.product(item.id)?.precio ?? 0) * 100) * item.qty, 0) / 100);
  validCart = computed(() => this.cart().length > 0 && this.cart().every(item =>
    Number.isInteger(item.qty) && item.qty > 0 && item.qty <= this.limit(item.id)));

  ngOnInit() { void this.load(); }
  product(id: number) { return this.products().find(p => p.idProducto === id); }
  limit(id: number) { return Math.min(this.product(id)?.stock ?? 0, 1000); }
  suggestions() { return this.products().filter(p => p.nombre.toLowerCase().includes(this.search.trim().toLowerCase())); }
  canSubmit() { return this.order || (this.active() && canPay(this.payment, this.total())); }

  async load() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const [choices, shifts] = await Promise.all([
        this.api.choices(),
        this.order ? Promise.resolve([]) : this.api.get<Shift[]>('/turnos?abiertos=true&propios=true'),
      ]);
      this.products.set(choices.products);
      this.clients.set(choices.clients);
      this.active.set(shifts.some(t => t.idUsuarioApertura === this.currentUser));
      this.ready.set(true);
    } catch (error) {
      this.ready.set(false);
      this.error.set(message(error));
    } finally { this.loading.set(false); }
  }

  private currentUser = inject(Auth).session()?.idUsuario;

  add() {
    const id = this.selected;
    if (!id) return;
    const current = this.cart().find(i => i.id === id);
    if ((current?.qty ?? 0) >= this.limit(id) || (!current && this.cart().length >= 100)) {
      this.error.set('La cantidad supera las existencias o el límite del carrito.');
      return;
    }
    this.error.set('');
    if (current) this.quantity(id, current.qty + 1);
    else this.cart.update(items => [...items, {id, qty: 1}]);
    this.selected = null;
  }

  quantity(id: number, qty: number | null) {
    this.cart.update(items => items.map(item => item.id === id ? {...item, qty: qty ?? 0} : item));
  }
  remove(id: number) { this.cart.update(items => items.filter(item => item.id !== id)); }

  async submit() {
    if (this.saving() || !this.ready() || !this.validCart() || !this.canSubmit()) return;
    if (!this.order && !window.confirm('¿Confirmar el cobro por ' + money(this.total()) + '?')) return;
    this.saving.set(true);
    this.error.set('');
    this.savedOrder.set(null);
    try {
      const data = {
        idCliente: this.client, tipoServicio: this.service, notas: this.notes,
        partidas: this.cart().map(item => ({idProducto: item.id, cantidad: item.qty})),
      };
      if (this.order) this.savedOrder.set(await this.api.post<Order>('/pedidos', data));
      else this.receipt.set(await this.api.post<Sale>('/ventas', {...data, pago: paymentBody(this.payment, this.total())}));
      this.cart.set([]);
      this.payment = emptyPayment();
      this.client = null;
      this.notes = '';
      const saved = this.savedOrder();
      await this.load();
      this.savedOrder.set(saved);
    } catch (error) { this.error.set(message(error)); }
    finally { this.saving.set(false); }
  }
}

abstract class OperationList<T extends {folio: string; cliente: string | null}> {
  protected api = inject(Operations);
  protected route = inject(ActivatedRoute);
  protected auth = inject(Auth);
  get turno() { return this.idParam('turno'); }
  protected destroy = inject(DestroyRef);
  private generation = 0;
  readonly rows = signal<T[]>([]);
  readonly search = signal('');
  readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    return this.rows().filter(row => [row.folio, row.cliente].some(v => v?.toLowerCase().includes(search)));
  });
  readonly busy = signal(false);
  readonly error = signal('');
  readonly more = signal(false);
  readonly receipt = signal<Sale | null>(null);
  readonly receiptLoading = signal(false);
  readonly label = label;
  readonly money = money;
  readonly dateTime = dateTime;

  protected abstract path: string;
  protected abstract identifier(row: T): number;

  supervisor() { const role = this.auth.rol; return role !== null && SUPERVISORS.includes(role); }

  protected idParam(key: string) {
    const value = Number(this.route.snapshot.queryParamMap.get(key));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }

  async load(older = false) {
    if (older && this.busy()) return;
    const generation = ++this.generation;
    this.busy.set(true);
    this.error.set('');
    try {
      const query = new URLSearchParams();
      if (this.turno) query.set('idTurno', String(this.turno));
      const last = this.rows().at(-1);
      if (older && last) query.set('antes', String(this.identifier(last)));
      const data = await this.api.get<T[]>(this.path + '?' + query);
      if (generation !== this.generation) return;
      this.rows.update(rows => older ? [...rows, ...data] : data);
      this.more.set(data.length === 50);
    } catch (error) { if (generation === this.generation) this.error.set(message(error)); }
    finally { if (generation === this.generation) this.busy.set(false); }
  }

  async openReceipt(id: number) {
    if (this.receiptLoading()) return;
    this.receiptLoading.set(true);
    this.error.set('');
    try { this.receipt.set(await this.api.get<Sale>('/ventas/' + id)); }
    catch (error) { this.error.set(message(error)); }
    finally { this.receiptLoading.set(false); }
  }
}

@Component({standalone: true, imports: [RouterLink, FormsModule, Receipt], templateUrl: './sales-list.html'})
export class Sales extends OperationList<Sale> implements OnInit {
  protected path = '/ventas';
  protected identifier(row: Sale) { return row.idVenta; }
  ngOnInit() { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => void this.load()); }
  open(id: number) { return this.openReceipt(id); }
}

@Component({standalone: true, imports: [RouterLink, FormsModule, CheckoutFields, Receipt], templateUrl: './orders.html'})
export class Orders extends OperationList<Order> implements OnInit {
  protected path = '/pedidos';
  protected identifier(row: Order) { return row.idPedido; }
  detail = signal<Order | null>(null);
  detailLoading = signal(false);
  mode = signal<'view' | 'edit' | 'pay' | 'cancel'>('view');
  clients = signal<Client[]>([]);
  saving = signal(false);
  formError = signal('');
  feedback = signal('');
  services = SERVICES;
  payment = emptyPayment();
  client: number | null = null;
  service = '';
  notes = '';
  reason = '';
  refundReference = '';
  restock = false;

  ngOnInit() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
      void this.load();
      const order = this.idParam('pedido');
      if (order) void this.open(order);
    });
  }

  async open(id: number) {
    if (this.detailLoading()) return;
    this.detailLoading.set(true);
    this.error.set('');
    this.feedback.set('');
    this.setMode('view');
    try { this.detail.set(await this.api.get<Order>('/pedidos/' + id)); }
    catch (error) { this.error.set(message(error)); }
    finally { this.detailLoading.set(false); }
  }
  close() { this.detail.set(null); this.setMode('view'); }
  setMode(mode: 'view' | 'edit' | 'pay' | 'cancel') {
    this.mode.set(mode);
    this.formError.set('');
    this.feedback.set('');
    if (mode === 'cancel') {
      this.reason = '';
      this.refundReference = '';
      this.restock = false;
    }
  }
  next(order: Order) {
    const next = nextState[order.estado];
    return next === 'entregado' && order.estadoVenta !== 'pagada' ? '' : next;
  }
  async edit(order: Order) {
    this.saving.set(true);
    this.formError.set('');
    try {
      this.clients.set((await this.api.get<Client[]>('/clientes'))
        .filter(client => client.activo || client.idCliente === order.idCliente));
      this.client = order.idCliente;
      this.service = order.tipoServicio;
      this.notes = order.notas || '';
      this.setMode('edit');
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }

  async preparePayment() {
    this.saving.set(true);
    this.formError.set('');
    try {
      const shifts = await this.api.get<Shift[]>('/turnos?abiertos=true&propios=true');
      if (!shifts.some(t => t.idUsuarioApertura === this.auth.session()?.idUsuario)) {
        this.formError.set('Abre tu turno en Caja antes de cobrar.');
        return;
      }
      this.payment = emptyPayment();
      this.setMode('pay');
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }

  advance(estado: string) { return this.change('estado', {estado}, 'Estado del pedido actualizado.'); }
  canSubmit(order: Order) {
    if (this.mode() === 'pay') return canPay(this.payment, order.total);
    if (this.mode() === 'cancel') return !!this.reason.trim();
    return this.mode() === 'edit';
  }
  async submit(order: Order) {
    if (this.saving() || !this.canSubmit(order)) return;
    if (this.mode() === 'edit') {
      return this.change('edicion', {idCliente: this.client, tipoServicio: this.service, notas: this.notes}, 'Pedido actualizado.');
    }
    if (this.mode() === 'cancel') {
      if (!window.confirm('¿Confirmar la cancelación del pedido ' + order.folio + '?')) return;
      return this.change('cancelacion', {
        motivo: this.reason, reintegrarInventario: this.restock, referenciaDevolucion: this.refundReference,
      }, 'Pedido cancelado.');
    }
    if (!window.confirm('¿Confirmar el cobro por ' + money(order.total) + '?')) return;
    this.saving.set(true);
    this.formError.set('');
    try {
      this.receipt.set(await this.api.post<Sale>('/pedidos/' + order.idPedido + '/cobro', paymentBody(this.payment, order.total)));
      this.close();
      await this.load();
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }

  private async change(action: string, body: object, feedback: string) {
    const order = this.detail();
    if (!order || this.saving()) return;
    this.saving.set(true);
    this.formError.set('');
    try {
      this.detail.set(await this.api.post<Order>('/pedidos/' + order.idPedido + '/' + action, body));
      this.setMode('view');
      this.feedback.set(feedback);
      await this.load();
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }
}
