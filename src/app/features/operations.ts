import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api, Row, message } from '../core/api';
import { Auth } from '../core/auth';
import { METHODS, Operations, Register, Shift, amountValid, dateTime, label, money } from '../core/operation';
import { SUPERVISORS } from '../core/permissions';
function today(v:unknown){return new Date(String(v)).toDateString()===new Date().toDateString();}
@Component({standalone:true,imports:[RouterLink,FormsModule],template:`<div class="section-head"><h1>Desglose de Inventario</h1><button class="secondary" (click)="load()" [disabled]="busy()">Actualizar</button></div><div class="metrics inventory-metrics"><div class="card metric"><small>Total de insumos</small><strong>{{ready()?rows().length:'—'}}</strong></div><div class="card metric"><small>Bajo stock</small><strong>{{ready()?low():'—'}}</strong></div><div class="card metric"><small>Entradas del día</small><strong>{{movesReady()?entries():'—'}}</strong></div><div class="card metric"><small>Salidas del día</small><strong>{{movesReady()?exits():'—'}}</strong></div></div><section class="card inventory-card"><div class="section-head"><h2>Desglose de Inventario</h2><input placeholder="Filtrar por nombre o unidad" aria-label="Filtrar insumos" [ngModel]="search()" (ngModelChange)="search.set($event)"></div>@if(error()){<p class="notice">{{error()}}</p>}<div class="table-scroll"><table><thead><tr><th>Insumo</th><th>Unidad</th><th>Stock Actual</th><th>Última Mov.</th></tr></thead><tbody>@for(r of filtered();track r['idInsumo']){<tr><td>{{r['nombre']}}</td><td>{{r['unidadMedida']}}</td><td>{{r['stockActual']}} {{r['unidadMedida']}}</td><td>{{last(r['idInsumo'])}}</td></tr>}@empty{<tr><td colspan="4" class="empty">{{busy()?'Consultando…':ready()?'No hay insumos.':'Inventario no disponible desde el servidor.'}}</td></tr>}</tbody></table></div><div class="related"><a routerLink="/insumos">Administrar insumos</a><a routerLink="/proveedores">Proveedores</a><a routerLink="/detalle-insumo-producto">Recetas</a><a routerLink="/movimientos-inventario">Movimientos</a></div></section>`})
export class Inventory implements OnInit{api=inject(Api);rows=signal<Row[]>([]);moves=signal<Row[]>([]);ready=signal(false);movesReady=signal(false);busy=signal(false);error=signal('');search=signal('');low=computed(()=>this.rows().filter(r=>Number(r['stockActual'])<=Number(r['stockMinimo'])).length);entries=computed(()=>this.moves().filter(r=>r['tipo']==='entrada'&&today(r['fechaHora'])).length);exits=computed(()=>this.moves().filter(r=>r['tipo']==='salida'&&today(r['fechaHora'])).length);filtered=computed(()=>this.rows().filter(r=>(String(r['nombre'])+' '+String(r['unidadMedida'])).toLowerCase().includes(this.search().toLowerCase())));last(id:unknown){const r=[...this.moves()].filter(x=>x['idInsumo']===id).sort((a,b)=>String(b['fechaHora']).localeCompare(String(a['fechaHora'])))[0];return r?`${r['tipo']}: ${new Date(String(r['fechaHora'])).toLocaleString('es-MX')}`:'—';}ngOnInit(){void this.load();}async load(){if(this.busy())return;this.busy.set(true);this.error.set('');this.ready.set(false);this.movesReady.set(false);this.rows.set([]);this.moves.set([]);try{const [r,m]=await Promise.allSettled([this.api.get<Row[]>('/insumos'),this.api.get<Row[]>('/movimientos-inventario')]);if(r.status==='fulfilled'&&Array.isArray(r.value)){this.rows.set(r.value);this.ready.set(true);}else this.error.set(r.status==='rejected'?message(r.reason):'Respuesta inválida de insumos.');if(m.status==='fulfilled'&&Array.isArray(m.value)){this.moves.set(m.value);this.movesReady.set(true);}else if(!this.error())this.error.set('Movimientos de inventario no disponibles.');}finally{this.busy.set(false);}}}

type CashAction = 'open' | 'close' | 'movement' | 'register';

@Component({standalone: true, imports: [RouterLink, FormsModule], templateUrl: './cash.html'})
export class Cash implements OnInit {
  private api = inject(Operations);
  private auth = inject(Auth);
  boxes = signal<Register[]>([]);
  shifts = signal<Shift[]>([]);
  openShifts = signal<Shift[]>([]);
  selected = signal<Shift | null>(null);
  available = computed(() => this.boxes().filter(c => c.estado === 'cerrada'));
  myShift = computed(() => this.openShifts().find(t => t.idUsuarioApertura === this.auth.session()?.idUsuario));
  busy = signal(false);
  detailBusy = signal(false);
  saving = signal(false);
  ready = signal(false);
  more = signal(false);
  error = signal('');
  formError = signal('');
  success = signal('');
  filter = signal('');
  form = signal<CashAction | null>(null);
  moves = computed(() => (this.selected()?.movimientos ?? []).filter(m => !this.filter() || m.metodo === this.filter()));
  titles = {open: 'Abrir turno', close: 'Cerrar turno', movement: 'Registrar movimiento de caja', register: 'Nueva caja'};
  amountLabels = {open: 'Monto inicial', close: 'Efectivo contado', movement: 'Monto'};
  methods = METHODS;
  filters = ['', ...METHODS];
  money = money;
  label = label;
  dateTime = dateTime;
  registerId: number | null = null;
  amount: number | null = null;
  concept = '';
  kind = 'ingreso';

  ngOnInit() { void this.load(); }
  supervisor() { const rol = this.auth.rol; return rol !== null && SUPERVISORS.includes(rol); }
  isAdmin() { return this.auth.rol === 'admin'; }

  async load(older = false) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const last = this.shifts().at(-1);
      const [boxes, shifts, active] = await Promise.all([
        this.api.get<Register[]>('/cajas'),
        this.api.get<Shift[]>('/turnos' + (older && last ? '?antes=' + last.idTurno : '')),
        this.api.get<Shift[]>('/turnos?abiertos=true'),
      ]);
      this.boxes.set(boxes);
      this.openShifts.set(active);
      this.shifts.update(previous => older ? [...previous, ...shifts] : shifts);
      this.more.set(shifts.length === 50);
      this.ready.set(true);
      const focus = this.selected() ?? this.myShift() ?? active[0];
      if (!older && focus) await this.see(focus.idTurno);
    } catch (error) { this.error.set(message(error)); this.ready.set(false); }
    finally { this.busy.set(false); }
  }
  async see(id: number) {
    if (this.detailBusy()) return;
    this.detailBusy.set(true);
    this.error.set('');
    try {
      this.selected.set(await this.api.get<Shift>('/turnos/' + id));
      this.filter.set('');
    } catch (error) { this.error.set(message(error)); }
    finally { this.detailBusy.set(false); }
  }
  start(action: CashAction) {
    this.formError.set('');
    this.success.set('');
    this.registerId = null;
    this.amount = null;
    this.concept = '';
    this.kind = 'ingreso';
    this.form.set(action);
  }
  valid(action: CashAction) {
    if (action === 'register') return !!this.concept.trim();
    if (!amountValid(this.amount)) return false;
    if (action === 'open') return !!this.registerId;
    if (action === 'close') return !!this.selected() && !this.selected()?.fechaCierre;
    return this.amount! > 0 && !!this.concept.trim() && !this.selected()?.fechaCierre;
  }
  async submit(action: CashAction) {
    if (this.saving() || !this.valid(action)) return;
    if (!window.confirm('¿Confirmar la operación de caja?')) return;
    this.saving.set(true);
    this.formError.set('');
    try {
      const id = this.selected()?.idTurno;
      const amount = this.amount;
      if (action === 'register') await this.api.post('/cajas', {nombre: this.concept});
      if (action === 'open') this.selected.set(await this.api.post<Shift>('/turnos', {idCaja: this.registerId, saldoInicial: amount}));
      if (action === 'close') this.selected.set(await this.api.post<Shift>('/turnos/' + id + '/cierre', {saldoContado: amount}));
      if (action === 'movement') this.selected.set(await this.api.post<Shift>('/turnos/' + id + '/movimientos',
        {tipo: this.kind, concepto: this.concept, monto: amount}));
      this.form.set(null);
      this.success.set({register: 'Caja registrada.', open: 'Turno abierto.', close: 'Corte de caja registrado.', movement: 'Movimiento registrado.'}[action]);
      await this.load();
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }
}
