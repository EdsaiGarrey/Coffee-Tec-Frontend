import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { message } from '../core/api';
import { Operations, SalesReport, label, money } from '../core/operation';

@Component({standalone: true, imports: [FormsModule], templateUrl: './reports.html'})
export class Reports implements OnInit {
  api = inject(Operations);
  report = signal<SalesReport | null>(null);
  busy = signal(false);
  error = signal('');
  from = '';
  to = '';
  label = label;
  money = money;
  totals = computed(() => (this.report()?.dias ?? []).reduce((value, day) => ({
    count: value.count + day.ventas,
    cents: value.cents + Math.round(day.importe * 100),
  }), {count: 0, cents: 0}));

  ngOnInit() { void this.load(); }
  async load() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const query = new URLSearchParams();
      if (this.from) query.set('desde', this.from);
      if (this.to) query.set('hasta', this.to);
      const data = await this.api.get<SalesReport>('/reportes/ventas?' + query);
      this.report.set(data);
      this.from = data.desde;
      this.to = data.hasta;
    } catch (error) { this.error.set(message(error)); }
    finally { this.busy.set(false); }
  }

  download(report: SalesReport) {
    const csv = ['Fecha,Ventas pagadas,Importe MXN', ...report.dias.map(day =>
      [day.fecha, day.ventas, day.importe.toFixed(2)].join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'CoffeeTec-ventas-' + report.desde + '-' + report.hasta + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
