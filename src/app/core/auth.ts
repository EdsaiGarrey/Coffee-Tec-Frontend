import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Api } from './api';
import { HttpErrorResponse } from '@angular/common/http';
export type Rol = 'admin'|'gerente'|'empleado';
export interface Sesion { idUsuario?: number; nombre?: string; usuario?: string; correo?: string; rol:string; debeCambiarClave:boolean; token?:string; }
export function roleOf(rol: string): Rol | null { const r=rol?.trim().toLowerCase(); return r==='administrador'||r==='admin'?'admin':r==='gerente'||r==='empleado'?r:null; }
@Injectable({providedIn:'root'})
export class Auth {
  api=inject(Api); router=inject(Router); session=signal<Sesion|null>(null); checking=signal(false); private pending:Promise<boolean>|null=null;
  constructor() {
    try { this.api.token = sessionStorage.getItem('coffeetec_token') || ''; } catch {}
    this.api.onExpired = () => {
      this.clear();
      void this.router.navigate(['/login'], {queryParams: {sesion: 'vencida'}});
    };
  }
  get rol(){return roleOf(this.session()?.rol||'');}
  clear(){this.api.token='';this.session.set(null);try{sessionStorage.removeItem('coffeetec_token');}catch{}}
  async login(correo:string,contrasena:string){
    this.clear();const s=await this.api.call<Sesion>('POST','/auth/login',{correo:correo.trim(),contrasena},false);
    if (!s.token||!/^[A-Za-z0-9_-]{43}$/.test(s.token)||!roleOf(s.rol)||typeof s.debeCambiarClave!=='boolean') throw new Error('Respuesta de sesión inválida');
    this.api.token=s.token;try{sessionStorage.setItem('coffeetec_token',s.token);}catch{}
    this.session.set(s);await this.router.navigateByUrl(s.debeCambiarClave?'/cambiar-clave':'/dashboard');
  }
  async restore():Promise<boolean>{
    if(!this.api.token)return false;
    if(this.pending)return this.pending;
    this.checking.set(true);
    this.pending=(async()=>{try{const s=await this.api.get<Sesion>('/auth/me');if(!roleOf(s.rol)||typeof s.debeCambiarClave!=='boolean'){this.clear();return false;}this.session.set(s);return true;}catch(e){if(e instanceof HttpErrorResponse&&(e.status===401||e.status===403))this.clear();return false;}finally{this.checking.set(false);}})();
    try{return await this.pending;}finally{this.pending=null;}
  }
  async change(actual:string,nueva:string){await this.api.call('POST','/auth/change-password',{contrasenaActual:actual,contrasenaNueva:nueva});this.clear();await this.router.navigateByUrl('/login');}
  async logout(){try{if(this.api.token)await this.api.call('POST','/auth/logout',{});}finally{this.clear();await this.router.navigateByUrl('/login');}}
}
export const sessionGuard:CanActivateFn=async()=>{const a=inject(Auth),r=inject(Router);if(!a.session()&&!(await a.restore()))return r.parseUrl('/login');return a.session()?.debeCambiarClave?r.parseUrl('/cambiar-clave'):true;};
export const passwordGuard:CanActivateFn=async()=>{const a=inject(Auth),r=inject(Router);return a.session()||await a.restore()?true:r.parseUrl('/login');};
export const rolesGuard = (roles: Rol[]): CanActivateFn => async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (!auth.session() && !(await auth.restore())) return router.parseUrl('/login');
  if (auth.session()?.debeCambiarClave) return router.parseUrl('/cambiar-clave');
  return auth.rol && roles.includes(auth.rol) ? true : router.parseUrl('/dashboard');
};
