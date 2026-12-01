import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, Row, message } from '../core/api';
import { Auth } from '../core/auth';
import { MODULES, editableFields, makePayload, recordPath } from '../core/modules';
import { Choice, Operations, dateTime, label, money } from '../core/operation';
import { may } from '../core/permissions';

const LOOKUP: Record<string, string> = {
  idCategoria: 'categorias', idProducto: 'productos', idInsumo: 'insumos', idProveedor: 'proveedores',
};
const RELATED: Record<string, {path: string; label: string}[]> = {
  insumos: [{path: '/inventario', label: 'Desglose de inventario'}, {path: '/proveedores', label: 'Proveedores'},
    {path: '/detalle-insumo-producto', label: 'Recetas'}, {path: '/movimientos-inventario', label: 'Movimientos'}],
  pagos: [{path: '/detalles-pago', label: 'Detalles de pagos'}, {path: '/ventas', label: 'Ventas'}],
  cajas: [{path: '/caja', label: 'Turnos y cortes de caja'}],
  'movimientos-inventario': [{path: '/inventario', label: 'Desglose de inventario'}],
};

@Component({standalone: true, imports: [FormsModule, RouterLink], templateUrl: './module-page.html'})
export class ModulePage implements OnInit {
  private api = inject(Api);
  private operations = inject(Operations);
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);
  readonly mod = MODULES.find(m => m.path === this.route.snapshot.data['module'])!;
  readonly isCatalog = ['productos', 'categorias'].includes(this.mod.path);
  readonly related = RELATED[this.mod.path] ?? [];
  readonly columns = this.mod.path === 'clientes' && this.auth.rol === 'empleado'
    ? ['nombre', 'activo'] : this.mod.path === 'productos' && this.auth.rol === 'gerente'
    ? ['idProducto', 'idCategoria', 'nombre', 'fechaCreacion'] : this.mod.columns;

  rows = signal<Row[]>([]);
  lookups = signal<Record<string, Row[]>>({});
  busy = signal(false);
  loaded = signal(false);
  detailBusy = signal(false);
  saving = signal(false);
  mode = signal<'create' | 'edit' | null>(null);
  deleteTarget = signal<Row | null>(null);
  selected = signal<Row | null>(null);
  error = signal('');
  success = signal('');
  formError = signal('');
  search = signal('');
  filter = signal('all');
  page = signal(1);
  values: Row = {};
  private editing: Row | null = null;
  label = label;
  filtered = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.rows().filter(row => this.safeKeys(row).some(k => this.format(k, row[k]).toLowerCase().includes(text))
      && (this.filter() === 'all' || (this.filter() === 'active') === (row['activo'] === true)));
  });
  maxPage = computed(() => Math.max(1, Math.ceil(this.filtered().length / 10)));
  pageRows = computed(() => this.filtered().slice((this.page() - 1) * 10, this.page() * 10));

  async ngOnInit() {
    await this.load();
    if (this.route.snapshot.data['new']) this.open('create');
  }
  allow(action: 'create' | 'update' | 'delete') { return may(this.auth.rol, this.mod.path, action); }
  title() { return this.mod.path === 'productos' && this.auth.rol === 'gerente' ? 'LISTA DE PRODUCTOS REGISTRADOS' : this.mod.label; }
  singular() {
    const names: Record<string, string> = {
      productos: 'producto', categorias: 'categoría', clientes: 'cliente', empleados: 'empleado',
      proveedores: 'proveedor', insumos: 'insumo', 'detalle-insumo-producto': 'receta',
      'movimientos-inventario': 'movimiento',
    };
    return names[this.mod.path] ?? 'registro';
  }
  newLabel() { return '+ ' + (['categorias', 'detalle-insumo-producto'].includes(this.mod.path) ? 'Nueva ' : 'Nuevo ') + this.singular(); }
  textLimit(key: string) { return ['nombre', 'correo', 'puesto', 'motivo', 'tipo'].includes(key) ? 40 : null; }
  lookupPath(key: string) { return LOOKUP[key]; }
  options(key: string): Choice[] {
    return (this.lookups()[key] ?? []).filter(row => row['activo'] !== false || row[key] === this.values[key])
      .map(row => ({id: Number(row[key]), name: String(row['nombre'])}));
  }
  image(value: unknown) { return typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value) ? value : ''; }
  hideImage(event: Event) { (event.target as HTMLImageElement).hidden = true; }
  safeKeys(row: Row) { return Object.keys(row).filter(k => !/(contras|password|token|hash|secret)/i.test(k)); }
  rowKey(row: Row) { return this.mod.ids.map(k => String(row[k])).join(' / '); }
  fieldLabel(k: string) {
    const names: Record<string, string> = {idCategoria: 'Categoría', idProveedor: 'Proveedor', idProducto: 'Producto',
      idInsumo: 'Insumo', stockActual: 'Stock actual', fechaHora: 'Fecha y hora', fechaCreacion: 'Fecha de registro'};
    return this.mod.fields.find(f => f.key === k)?.label ?? names[k]
      ?? k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
  }
  format(k: string, value: unknown): string {
    if (value == null) return '—';
    if (typeof value === 'boolean') return value ? 'Sí' : 'No';
    if (LOOKUP[k] && LOOKUP[k] !== this.mod.path) return String(this.lookups()[k]?.find(x => x[k] === value)?.['nombre'] ?? value);
    if (typeof value === 'number' && /precio|saldo|monto|subtotal|total|descuento|impuesto/i.test(k)) return money(value);
    if (typeof value === 'string' && /^fecha/.test(k) && value.includes('T')) return dateTime(value);
    return label(String(value));
  }
  formFields() { return editableFields(this.mod, this.mode() === 'edit'); }
  get path() { return this.mod.path === 'clientes' && this.auth.rol === 'empleado' ? '/operacion/clientes' : '/' + this.mod.path; }

  async load() {
    this.busy.set(true);
    this.error.set('');
    try {
      const rows = await this.api.get<Row[]>(this.path);
      this.rows.set(rows);
      this.loaded.set(true);
      const keys = Array.from(new Set([...this.mod.fields.map(f => f.key), ...this.columns].filter(k => LOOKUP[k])));
      const related = await Promise.allSettled(keys.map(k => this.api.get<Row[]>('/' + LOOKUP[k])));
      this.lookups.set(Object.fromEntries(keys.flatMap((k, i) => {
        const result = related[i];
        return result.status === 'fulfilled' ? [[k, result.value]] : [];
      })));
      if (related.some(result => result.status === 'rejected')) this.error.set('No se pudieron cargar todos los selectores. Actualiza el listado.');
      this.page.set(1);
    } catch (error) { this.loaded.set(false); this.error.set(message(error)); }
    finally { this.busy.set(false); }
  }
  async detail(row: Row) {
    if (this.path === '/operacion/clientes') { this.selected.set(row); return; }
    this.detailBusy.set(true);
    try { this.selected.set(await this.api.get<Row>(recordPath(this.mod, row))); }
    catch (error) { this.error.set(message(error)); }
    finally { this.detailBusy.set(false); }
  }
  open(mode: 'create' | 'edit', row: Row | null = null) {
    if (!this.allow(mode === 'create' ? 'create' : 'update')) return;
    this.mode.set(mode);
    this.editing = row;
    this.formError.set('');
    this.values = Object.fromEntries(this.formFields().map(f => [f.key,
      row?.[f.key] ?? f.initial ?? (f.kind === 'date' ? new Date().toLocaleDateString('en-CA') : '')]));
  }
  close() { this.mode.set(null); this.editing = null; }
  async save() {
    const mode = this.mode();
    if (!mode || this.saving() || !this.allow(mode === 'create' ? 'create' : 'update')) return;
    this.saving.set(true);
    this.formError.set('');
    this.success.set('');
    try {
      const body = makePayload(this.formFields(), this.values);
      if (this.mod.path === 'productos' && this.editing) body['stockEsperado'] = this.editing['stock'];
      if (this.mod.path === 'movimientos-inventario') {
        if (!window.confirm('¿Registrar el movimiento de inventario?')) return;
        await this.operations.post('/inventario/movimientos', body);
      } else {
        const path = this.editing ? recordPath(this.mod, this.editing) : '/' + this.mod.path;
        await this.api.call(this.editing ? 'PUT' : 'POST', path, body);
      }
      this.close();
      this.success.set('Registro guardado.');
      await this.load();
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }
  async remove(row: Row) {
    if (this.saving() || !this.allow('delete')) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    try {
      await this.api.call('DELETE', recordPath(this.mod, row));
      this.success.set('Registro eliminado.');
      this.deleteTarget.set(null);
      await this.load();
    } catch (error) { this.deleteTarget.set(null); this.error.set(message(error)); }
    finally { this.saving.set(false); }
  }
}
