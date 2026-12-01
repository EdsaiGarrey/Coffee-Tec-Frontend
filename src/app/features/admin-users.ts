import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api, message } from '../core/api';
import { dateTime } from '../core/operation';
import { passwordValid } from '../core/password-policy';
import { PasswordRequirements } from './password-requirements';

interface Account {
  idUsuario: number; nombre: string; usuario: string; correo: string; rol: string;
  activo: boolean; debeCambiarClave: boolean; fecha: string;
}

@Component({standalone: true, imports: [FormsModule, PasswordRequirements], templateUrl: './admin-users.html'})
export class AdminUsers implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  rows = signal<Account[]>([]);
  search = signal('');
  roleFilter = signal('');
  loaded = signal(false);
  busy = signal(false);
  saving = signal(false);
  error = signal('');
  success = signal('');
  formError = signal('');
  mode = signal<'new' | 'edit' | 'reset' | null>(null);
  formOpen = computed(() => this.mode() !== null);
  stats = computed(() => [
    {label: 'Usuarios registrados', count: this.rows().length},
    {label: 'Administradores', count: this.rows().filter(x => !this.managed(x)).length},
    {label: 'Gerentes', count: this.rows().filter(x => x.rol === 'gerente').length},
    {label: 'Empleados', count: this.rows().filter(x => x.rol === 'empleado').length},
  ]);
  filtered = computed(() => this.rows().filter(x => (!this.roleFilter() || x.rol === this.roleFilter())
    && [x.nombre, x.usuario, x.correo].some(v => v.toLowerCase().includes(this.search().trim().toLowerCase()))));
  dateTime = dateTime;
  data = this.blank();
  confirmation = '';
  showPassword = false;
  validPassword() { return passwordValid(this.data.contrasena, null, this.confirmation); }
  private id: number | null = null;

  ngOnInit() {
    if (this.route.snapshot.data['new']) this.open('new');
    void this.load();
  }
  title() { return this.mode() === 'new' ? 'Creación de usuarios' : this.mode() === 'edit' ? 'Editar usuario' : 'Restablecer contraseña'; }
  managed(row: Account) { return ['empleado', 'gerente'].includes(row.rol); }
  blank() { return {nombre: '', usuario: '', correo: '', rol: 'empleado', activo: true, contrasena: ''}; }

  open(mode: 'new' | 'edit' | 'reset', row?: Account) {
    this.mode.set(mode);
    this.confirmation = ''; this.showPassword = false;
    this.data = row ? {...row, contrasena: ''} : this.blank();
    this.id = row?.idUsuario ?? null;
    this.formError.set('');
  }
  close() { this.confirmation = ''; this.showPassword = false; this.mode.set(null); this.data = this.blank(); this.id = null; this.formError.set(''); }

  async load() {
    this.busy.set(true);
    this.error.set('');
    try {
      this.rows.set(await this.api.get<Account[]>('/admin/usuarios'));
      this.loaded.set(true);
    } catch (error) { this.error.set(message(error)); this.loaded.set(false); }
    finally { this.busy.set(false); }
  }
  async save() {
    const mode = this.mode();
    if (!mode || this.saving()) return;
    const {nombre, usuario, correo, rol, activo, contrasena} = this.data;
    if (mode !== 'edit' && !this.validPassword()) {
      this.formError.set('Completa todos los requisitos de contraseña.');
      return;
    }
    if (!window.confirm('¿Confirmar el cambio en la cuenta?')) return;
    this.formError.set('');
    this.success.set('');
    this.saving.set(true);
    try {
      const profile = {nombre: nombre.trim(), usuario: usuario.trim(), correo: correo.trim().toLowerCase(), rol};
      const path = '/admin/usuarios' + (mode === 'new' ? '' : '/' + this.id + (mode === 'edit' ? '/perfil' : '/clave'));
      await this.api.call('POST', path, mode === 'reset' ? {contrasena} : mode === 'edit' ? {...profile, activo} : {...profile, contrasena});
      this.close();
      this.success.set(mode === 'new' ? 'Usuario registrado.' : mode === 'edit' ? 'Cuenta actualizada.' : 'Contraseña temporal registrada.');
      await this.load();
    } catch (error) { this.formError.set(message(error)); }
    finally { this.saving.set(false); }
  }
}
