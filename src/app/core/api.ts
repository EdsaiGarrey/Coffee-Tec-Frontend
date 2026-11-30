import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
export type Row = Record<string, unknown>;
export const API_BASE = ((window as Window & {COFFEE_TEC_API?: string}).COFFEE_TEC_API || 'https://coffee-tec-backend.onrender.com/CoffeeTecBackend/api').replace(/\/+$/, '');
export const ROOT = API_BASE.replace(/\/api$/, '');
export function message(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    const detail = typeof e.error?.error === 'string' ? ': ' + e.error.error : '';
    if (e.status === 0) return 'Sin respuesta visible al navegador (estado 0). Puede ser CORS/preflight rechazado o un fallo de red.';
    if (e.status === 401) return '401 · Sesión requerida o vencida' + detail;
    if (e.status === 403) return '403 · Operación no habilitada o permisos insuficientes' + detail;
    return `${e.status} · ${e.statusText || 'Error de la API'}${detail}`;
  }
  if (e instanceof Error && e.name === 'TimeoutError') return 'Tiempo de espera agotado. Render puede estar iniciando; vuelve a consultar.';
  return e instanceof Error ? e.message : 'Ocurrió un error inesperado';
}
@Injectable({providedIn:'root'})
export class Api {
  private http = inject(HttpClient);
  token = '';
  async call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
    if (!path.startsWith('/')) throw new Error('Ruta API inválida');
    const headers = new HttpHeaders(auth && this.token ? {Authorization:`Bearer ${this.token}`} : {});
    return firstValueFrom(this.http.request<T>(method, API_BASE + path, {body, headers}).pipe(timeout(90000)));
  }
  async get<T>(path:string, auth=true):Promise<T> {return this.call<T>('GET',path,undefined,auth);}
  async ping():Promise<string> {return firstValueFrom(this.http.get(ROOT+'/resources/jakartaee10',{responseType:'text'}).pipe(timeout(90000)));}
}
