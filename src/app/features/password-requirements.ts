import { Component, Input } from '@angular/core';
import { passwordRequirements } from '../core/password-policy';

@Component({
  selector: 'coffee-password-requirements',
  standalone: true,
  template: `<section class="requirements" aria-label="Requisitos de contraseña">
    <strong>La contraseña debe cumplir los siguientes requisitos:</strong>
    <ul>@for (rule of rules(); track rule.label) {
      <li [class.met]="rule.met"><span aria-hidden="true">{{rule.met ? '☑' : '☐'}}</span>
        <span>{{rule.label}} <span class="sr-only">{{rule.met ? 'Cumplido' : 'Pendiente'}}</span></span></li>
    }</ul>
  </section>`,
  styles: [`
    :host { display: block; margin: 12px 0; }
    .requirements { padding: 12px; background: #F7F0E9; border: 1px solid #DCD1C1; border-radius: 6px; font-size: .875rem; }
    strong { color: #84501F; font-weight: 600; }
    ul { list-style: none; margin: 8px 0 0; padding: 0; }
    li { display: flex; align-items: baseline; gap: 8px; margin: 5px 0; color: #a53830; }
    li.met { color: #27654b; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
  `]
})
export class PasswordRequirements {
  @Input() value = '';
  @Input() actual: string | null = null;
  @Input() confirmation: string | null = null;
  rules() { return passwordRequirements(this.value, this.actual, this.confirmation); }
}
