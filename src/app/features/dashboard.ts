import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, message, API_BASE } from '../core/api';
import { Auth } from '../core/auth';
import { MODULES } from '../core/modules';
import { Operations, Order, SalesReport, dateTime, label, money } from '../core/operation';
import { readers } from '../core/permissions';
import { HttpErrorResponse } from '@angular/common/http';

@Component({standalone: true, imports: [RouterLink], templateUrl: './dashboard.html'})
export class Dashboard implements OnInit {
  auth = inject(Auth);
  api = inject(Operations);
  busy = signal(false);
  reportError = signal('');
  ordersError = signal('');
  report = signal<SalesReport | null>(null);
  orders = signal<Order[] | null>(null);
  colors = ['#7b4f2e','#cf9b5e','#e4cfb0','#aa7950','#f1e2cc','#9d7148'];
  shortcuts = [
    {route: '/ventas', label: 'Ventas', desc: 'Registro de ventas', icon: '$'},
    {route: '/pedidos', label: 'Pedidos', desc: 'Gestionar pedidos', icon: '▤'},
    {route: '/caja', label: 'Caja', desc: 'Operación de caja', icon: '▣'},
  ];
  money = money;
  dateTime = dateTime;
  label = label;
  total = computed(() => (this.report()?.categorias ?? []).reduce((sum, c) => sum + c.importe, 0));
  gradient = computed(() => {
    let pos = 0;
    return 'conic-gradient(' + (this.report()?.categorias ?? []).map((c, i) => {
      const start = pos;
      pos += c.importe / this.total() * 100;
      return this.colors[i % this.colors.length] + ' ' + start + '% ' + pos + '%';
    }).join(',') + ')';
  });
  height(importe: number) { return importe / Math.max(1, ...(this.report()?.dias ?? []).map(x => x.importe)) * 145; }
  line() { return (this.report()?.dias ?? []).map((d, i) => (58 + i * 52) + ',' + (180 - this.height(d.importe))).join(' '); }
  weekday(value: string) { return new Date(value + 'T12:00:00Z').toLocaleDateString('es-MX', {weekday: 'short', timeZone: 'UTC'}); }
  ngOnInit() { void this.load(); }
  async load() {
    if (this.busy()) return;
    this.busy.set(true);
    this.reportError.set('');
    this.ordersError.set('');
    try {
      const [report, orders] = await Promise.allSettled([
        this.auth.rol === 'empleado' ? Promise.resolve(null) : this.api.get<SalesReport>('/reportes/ventas'),
        this.auth.rol === 'admin' ? Promise.resolve(null) : this.api.get<Order[]>('/pedidos'),
      ]);
      this.report.set(report.status === 'fulfilled' ? report.value : null);
      this.orders.set(orders.status === 'fulfilled' ? orders.value?.slice(0, 5) ?? null : null);
      if (report.status === 'rejected') this.reportError.set(message(report.reason));
      if (orders.status === 'rejected') this.ordersError.set(message(orders.reason));
    } finally { this.busy.set(false); }
  }
}

@Component({standalone: true, imports: [RouterLink], templateUrl: './extra-modules.html'})
export class ExtraModules {
  auth = inject(Auth);
  modules = computed(() => {
    const role = this.auth.rol;
    if (!role) return [];
    const catalog = MODULES.filter(m => !['usuarios', 'ventas', 'pedidos'].includes(m.path) && readers(m.path).includes(role))
      .map(m => ({path: m.path, label: m.label, group: m.group}));
    return [{path: 'ventas', label: 'Ventas', group: 'Operación'}, {path: 'pedidos', label: 'Pedidos', group: 'Operación'},
      {path: 'caja', label: 'Turnos de caja', group: 'Operación'}, ...catalog,
      ...(role === 'empleado' ? [] : [
        {path: 'inventario', label: 'Desglose de inventario', group: 'Inventario'},
        {path: 'reportes', label: 'Reportes', group: 'Operación'},
      ]), ...(role === 'admin' ? [{path: 'usuarios', label: 'Administración de usuarios', group: 'Personas'}] : [])];
  });
}
interface Check{path:string;name:string;state:string;code:number|null;duration:number|null;note:string;}
@Component({standalone:true,template:`<div class="section-head"><div><div class="eyebrow">SISTEMA / DIAGNÓSTICO</div><h1>Estado de las APIs</h1><p class="muted">Comprobaciones de lectura sin crear, editar ni eliminar registros.</p></div><button class="button" [disabled]="running()" (click)="run()">{{running()?'Comprobando…':'Ejecutar comprobaciones'}}</button></div><div class="notice">Estado de las consultas disponibles para tu cuenta.</div><div class="metrics"><div class="card metric"><small>Lecturas correctas</small><strong>{{ok()}}</strong></div><div class="card metric"><small>Restricciones 403</small><strong>{{blocked()}}</strong></div><div class="card metric"><small>Comprobaciones</small><strong>{{finished()}} / {{checks().length}}</strong></div></div><div class="card table-card"><div class="toolbar"><code>{{base}}</code></div><div class="table-scroll"><table><thead><tr><th>Servicio</th><th>Ruta</th><th>Estado</th><th>Tiempo</th><th>Resultado</th></tr></thead><tbody>@for(c of checks();track c.path){<tr><td>{{c.name}}</td><td><code>{{c.path}}</code></td><td><span class="pill" [class.muted-pill]="c.code!==200">{{c.code??c.state}}</span></td><td>{{c.duration===null?'—':c.duration+' ms'}}</td><td>{{c.note}}</td></tr>}</tbody></table></div></div>`})
export class Diagnostics{api=inject(Api);auth=inject(Auth);base=API_BASE;running=signal(false);checks=signal<Check[]>([]);ok=computed(()=>this.checks().filter(c=>c.code===200).length);blocked=computed(()=>this.checks().filter(c=>c.code===403).length);finished=computed(()=>this.checks().filter(c=>c.state!=='Pendiente').length);constructor(){const paths=[{path:'/resources/jakartaee10',name:'Ping Jakarta EE'},{path:'/auth/me',name:'Sesión actual'},
    {path:'/operacion/pedidos',name:'Pedidos'}, {path:'/operacion/ventas',name:'Ventas'},
    {path:'/operacion/turnos',name:'Turnos de caja'}, {path:'/operacion/clientes',name:'Clientes'},
    ...MODULES.filter(m=> !['usuarios', 'pedidos', 'ventas', 'clientes'].includes(m.path) && this.auth.rol && readers(m.path).includes(this.auth.rol))
      .map(m=>({path:'/'+m.path,name:m.label})),
    ...(this.auth.rol==='admin'?[{path:'/prueba-conexion',name:'Conexión BD'},{path:'/admin/usuarios',name:'Administración de usuarios'}]:[])];this.checks.set(paths.map(p=>({...p,state:'Pendiente',code:null,duration:null,note:'—'})));}async run(){if(this.running())return;this.running.set(true);this.checks.update(a=>a.map(c=>({...c,state:'Pendiente',code:null,duration:null,note:'—'})));try{for(const c of this.checks()){const t=performance.now();let code:number|null=null,note='';try{if(c.path==='/resources/jakartaee10')await this.api.ping();else await this.api.get(c.path);code=200;note='Respuesta recibida; lectura permitida.';}catch(e){code=e instanceof HttpErrorResponse?e.status:null;note=message(e);}this.checks.update(a=>a.map(x=>x.path===c.path?{...x,state:'Finalizado',code,duration:Math.round(performance.now()-t),note}:x));}}finally{this.running.set(false);}}}
